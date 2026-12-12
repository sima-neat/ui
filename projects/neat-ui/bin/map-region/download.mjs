// What the command downloads from Geofabrik (https://download.geofabrik.de): its index of
// extracts, kept a day, and the extracts themselves, each once, checked against its `.md5` and kept
// in the cache for later runs. A download goes to a folder of the command's own inside the cache
// and is moved into place only once it is whole and checked, so the cache never holds half a file.
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { RegionError } from './args.mjs';
import { makeTempDir, removeTempDir } from './temp.mjs';

/** Geofabrik's index of its extracts: GeoJSON, each extract's polygon and its file's address. */
export const GEOFABRIK_INDEX = 'https://download.geofabrik.de/index-v1.json';
/** How long a downloaded index is used before it is fetched again. */
export const INDEX_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** A size as people read it: "820 kB", "2.5 MB". */
export function formatSize(bytes) {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} kB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e9).toFixed(2)} GB`;
}

/** A response, or a `RegionError` saying what could not be fetched. */
async function get(fetch, url) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new RegionError(
      `cannot download ${url} (${error.cause?.message ?? error.message}); with no network, give the extracts with --osm`,
    );
  }
  if (!response.ok) throw new RegionError(`cannot download ${url}: HTTP ${response.status}`);
  return response;
}

/** Writes `text` to `path` through a folder of the command's own, so no half file is left. */
async function writeWhole(path, text) {
  await mkdir(dirname(path), { recursive: true });
  const dir = await makeTempDir(dirname(path));
  try {
    const part = join(dir, 'part');
    await writeFile(part, text);
    await rename(part, path);
  } finally {
    await removeTempDir(dir);
  }
}

/** Geofabrik's index, from the cache while it is younger than a day, else downloaded. */
export async function geofabrikIndex(cache, { fetch = globalThis.fetch, now = Date.now, log }) {
  const path = join(cache, 'geofabrik', 'index-v1.json');
  const cached = await stat(path).catch(() => null);
  if (cached && now() - cached.mtimeMs < INDEX_MAX_AGE_MS) {
    return JSON.parse(await readFile(path, 'utf8'));
  }
  log(`Downloading Geofabrik's index of extracts`);
  const text = await (await get(fetch, GEOFABRIK_INDEX)).text();
  let index;
  try {
    index = JSON.parse(text);
  } catch {
    throw new RegionError(`${GEOFABRIK_INDEX} is no JSON; try again later`);
  }
  if (!Array.isArray(index.features)) {
    throw new RegionError(`${GEOFABRIK_INDEX} lists no extracts; try again later`);
  }
  await writeWhole(path, text);
  return index;
}

/** A path segment of an extract's address that is safe as a file or folder name. */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Where the cache keeps an extract: its address's path under `<cache>/geofabrik`, such as
 * `geofabrik/europe/monaco-latest.osm.pbf`.
 */
export function extractPath(cache, url) {
  const segments = new URL(url).pathname.split('/').filter(Boolean);
  if (segments.length === 0 || !segments.every((segment) => SEGMENT.test(segment))) {
    throw new RegionError(`unexpected extract address ${url}`);
  }
  return join(cache, 'geofabrik', ...segments);
}

/**
 * The path of an extract in the cache, downloaded first if it is not there: the file is streamed
 * while its MD5 is computed, compared with Geofabrik's `.md5`, and only then moved into place.
 */
export async function ensureExtract(extract, cache, { fetch = globalThis.fetch, log }) {
  const path = extractPath(cache, extract.url);
  if (await stat(path).catch(() => null)) {
    log(`Using ${extract.name} from the cache: ${path}`);
    return path;
  }
  const expected = /^[0-9a-f]{32}\b/i.exec(
    (await (await get(fetch, `${extract.url}.md5`)).text()).trim(),
  );
  if (!expected) throw new RegionError(`${extract.url}.md5 holds no MD5 sum`);

  const response = await get(fetch, extract.url);
  const size = Number(response.headers.get('content-length'));
  log(`Downloading ${extract.name}${size ? ` (${formatSize(size)})` : ''}: ${extract.url}`);
  await mkdir(dirname(path), { recursive: true });
  const dir = await makeTempDir(dirname(path));
  try {
    const part = join(dir, 'part.osm.pbf');
    const hash = createHash('md5');
    const hashing = new Transform({
      transform(chunk, _encoding, done) {
        hash.update(chunk);
        done(null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(response.body), hashing, createWriteStream(part));
    const actual = hash.digest('hex');
    if (actual !== expected[0].toLowerCase()) {
      throw new RegionError(
        `the download of ${extract.url} does not match its .md5 (${actual}, not ${expected[0]}); try again`,
      );
    }
    await rename(part, path);
  } finally {
    await removeTempDir(dir);
  }
  return path;
}
