// The terrain the map region command cuts from Mapterhorn (https://mapterhorn.com): its list of
// archives, and the tiles of the shapes read from them by byte ranges, never a whole archive.
// Mapterhorn keeps zoom 0 to 12 in one planet archive and zoom 13 and up in area archives, each
// named by the zoom 6 tile it covers (`6-33-22.pmtiles`) and ending at a zoom of its own (13 to
// 18). Its tiles are Terrarium-encoded 512 px WebP, copied byte for byte into the command's file.
import { Compression, findTile, PMTiles, TileType, zxyToTileId } from 'pmtiles';
import { RegionError } from './args.mjs';
import { formatSize } from './download.mjs';
import { centerOf, tileRange, unionBounds } from './geo.mjs';
import { writeArchive } from './pmtiles-file.mjs';
import { smoothTiles } from './smooth.mjs';
import { webpCodec } from './webp.mjs';

/** Mapterhorn's list of its archives: the planet and the area archives, with their zooms. */
export const MAPTERHORN_LIST = 'https://download.mapterhorn.com/download_urls.json';

/** Where Mapterhorn asks to be credited. */
export const MAPTERHORN_ATTRIBUTION = 'https://mapterhorn.com/attribution';

/** The planet archive's name in the list. */
const PLANET_NAME = 'planet.pmtiles';
/** An area archive's name in the list: the tile it covers. */
const AREA_NAME = /^(\d+)-(\d+)-(\d+)\.pmtiles$/;

/** What a user can do when Mapterhorn cannot be read now. */
const RETRY = 'try again, or leave out --terrain';

/** A response of `fetch`, or a `RegionError` when there is no network. */
async function request(fetch, url, init) {
  try {
    return await fetch(url, init);
  } catch (error) {
    throw new RegionError(
      `cannot download ${url} (${error.cause?.message ?? error.message}); ${RETRY}`,
    );
  }
}

/**
 * The `pmtiles` package's `Source` over an archive on a server, read with the injected `fetch` by
 * byte ranges (the package's own `FetchSource` takes the global `fetch`). A range is answered 206;
 * 200, the whole file, only for a range from the start that the file is no longer than. An archive
 * whose `ETag` changes between reads is refused, since its directories and tiles would not match.
 */
class RangeSource {
  constructor(url, fetch) {
    this.url = url;
    this.fetch = fetch;
    this.etag = null;
  }

  getKey() {
    return this.url;
  }

  async getBytes(offset, length) {
    const response = await request(this.fetch, this.url, {
      headers: { range: `bytes=${offset}-${offset + length - 1}` },
    });
    if (response.status === 200) {
      const size = Number(response.headers.get('content-length'));
      if (offset !== 0 || !(size <= length)) {
        await response.body?.cancel();
        throw new RegionError(
          `${this.url} answers no range requests; try again later, or leave out --terrain`,
        );
      }
    } else if (response.status !== 206) {
      await response.body?.cancel();
      throw new RegionError(`cannot download ${this.url}: HTTP ${response.status}; ${RETRY}`);
    }
    const etag = response.headers.get('etag');
    if (etag && !etag.startsWith('W/')) {
      this.etag ??= etag;
      if (etag !== this.etag) {
        await response.body?.cancel();
        throw new RegionError(`${this.url} changed while it was read; try again`);
      }
    }
    let data;
    try {
      data = await response.arrayBuffer();
    } catch (error) {
      throw new RegionError(`the download of ${this.url} broke off (${error.message}); ${RETRY}`);
    }
    return { data };
  }
}

/**
 * An archive on a server, opened for looking up tiles: `entry(tileId)` gives where a tile's content
 * lies (`{ offset, length }` in the file) or null when the archive lacks it, and `bytes(entry)`
 * reads it as stored. Only uncompressed WebP tiles, Mapterhorn's, are taken. What the `pmtiles`
 * package throws for a file that is no archive it reads (a wrong magic number, a broken
 * directory) becomes a `RegionError` naming the file, as every failure of the command is.
 */
async function openRemote(url, fetch) {
  const source = new RangeSource(url, fetch);
  const archive = new PMTiles(source);
  const header = await unlessUnreadable(url, () => archive.getHeader());
  if (header.tileType !== TileType.Webp || header.tileCompression !== Compression.None) {
    throw new RegionError(
      `${url} holds no uncompressed WebP tiles (tile type ${header.tileType}, compression ${header.tileCompression}), which the command reads`,
    );
  }
  return {
    // The `pmtiles` package's own lookup (`getZxyAttempt`), stopping short of reading the tile.
    // `archive.cache.getDirectory` is no documented API of the package, which is why `pmtiles` is
    // pinned to an exact version: a new one is checked against this before it is taken.
    async entry(tileId) {
      let offset = header.rootDirectoryOffset;
      let length = header.rootDirectoryLength;
      for (let depth = 0; depth <= 3; depth++) {
        const directory = await unlessUnreadable(url, () =>
          archive.cache.getDirectory(source, offset, length, header),
        );
        const entry = findTile(directory, tileId);
        if (!entry) return null;
        if (entry.runLength > 0) {
          return { offset: header.tileDataOffset + entry.offset, length: entry.length };
        }
        offset = header.leafDirectoryOffset + entry.offset;
        length = entry.length;
      }
      throw new RegionError(`${url} nests its directories deeper than PMTiles allows`);
    },
    async bytes({ offset, length }) {
      const { data } = await source.getBytes(offset, length);
      if (data.byteLength !== length) {
        throw new RegionError(`the download of ${url} came short; ${RETRY}`);
      }
      return new Uint8Array(data);
    },
  };
}

/**
 * What `read` gives, or for an error of the `pmtiles` package a `RegionError` saying that `url` is
 * no archive the command reads; the command's own `RegionError`s (a failed download) pass as they
 * are.
 */
async function unlessUnreadable(url, read) {
  try {
    return await read();
  } catch (error) {
    if (error instanceof RegionError) throw error;
    throw new RegionError(`${url} is no PMTiles archive the command reads (${error.message})`);
  }
}

/** Whether a list item gives an address and whole zooms. */
const listed = (item) =>
  typeof item?.url === 'string' &&
  Number.isInteger(item.min_zoom) &&
  Number.isInteger(item.max_zoom);

/** A list item as an archive: its address, the tile it covers and its zooms. */
const archiveOf = (item, tile) => ({
  url: new URL(item.url, MAPTERHORN_LIST).href,
  tile,
  minzoom: item.min_zoom,
  maxzoom: item.max_zoom,
});

/**
 * Mapterhorn's archives, from its list: `{ planet, areas }`, each archive `{ url, tile, minzoom,
 * maxzoom }`, `tile` (`{ zoom, x, y }`) the tile it covers, 0/0/0 for the planet. Items of the list
 * that are neither the planet nor an area archive are left out. Rejects with a `RegionError` when
 * the list cannot be read.
 */
export async function terrainArchives({ fetch = globalThis.fetch } = {}) {
  const response = await request(fetch, MAPTERHORN_LIST);
  if (!response.ok) {
    throw new RegionError(`cannot download ${MAPTERHORN_LIST}: HTTP ${response.status}; ${RETRY}`);
  }
  let list;
  try {
    list = JSON.parse(await response.text());
  } catch {
    throw new RegionError(`${MAPTERHORN_LIST} is no JSON; try again later, or leave out --terrain`);
  }
  const items = (Array.isArray(list?.items) ? list.items : []).filter(listed);
  const planet = items.find((item) => item.name === PLANET_NAME);
  if (!planet) {
    throw new RegionError(
      `${MAPTERHORN_LIST} lists no planet archive; try again later, or leave out --terrain`,
    );
  }
  const areas = [];
  for (const item of items) {
    const name = AREA_NAME.exec(item.name);
    if (!name) continue;
    const [zoom, x, y] = name.slice(1).map(Number);
    areas.push(archiveOf(item, { zoom, x, y }));
  }
  return { planet: archiveOf(planet, { zoom: 0, x: 0, y: 0 }), areas };
}

/** Whether `tile` lies inside `cover`, a tile of its zoom or a lower one. */
function covers(cover, tile) {
  const levels = tile.zoom - cover.zoom;
  return (
    levels >= 0 &&
    Math.floor(tile.x / 2 ** levels) === cover.x &&
    Math.floor(tile.y / 2 ** levels) === cover.y
  );
}

/**
 * The tiles of `shapes` from `minzoom` to `maxzoom`, in tile id order: `{ tileId, tile, shapes }`,
 * `shapes` the indices of the shapes the tile belongs to.
 */
function shapeTiles(shapes, minzoom, maxzoom) {
  const tiles = new Map();
  for (let zoom = minzoom; zoom <= maxzoom; zoom++) {
    shapes.forEach((shape, index) => {
      const { x0, y0, x1, y1 } = tileRange(shape, zoom);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const tileId = zxyToTileId(zoom, x, y);
          if (!tiles.has(tileId)) tiles.set(tileId, { tileId, tile: { zoom, x, y }, shapes: [] });
          tiles.get(tileId).shapes.push(index);
        }
      }
    });
  }
  return [...tiles.values()].sort((a, b) => a.tileId - b.tileId);
}

/**
 * Cuts the terrain of `shapes` (rectangles in degrees, each with its `label`) from `minzoom` to
 * `maxzoom` out of Mapterhorn's archives `sources` (from `terrainArchives`) and writes it to
 * `output`, a new file: a tile at zoom 12 or lower from the planet, a higher one from the area
 * archive whose tile holds it while its zooms reach that far. It looks up every tile first and
 * logs how many it reads and their size, then reads them, one request at a time: a few seconds
 * for a city, and minutes for a region of thousands of tiles, where reading several at once would
 * pay. With `smooth` above 0 (meters) it
 * smooths their heights before writing them (`smoothTiles`); with 0, the default, it copies them
 * byte for byte. A shape whose terrain ends below
 * `maxzoom` (no area archive, or one that ends lower) is cut as far as there is terrain, and the
 * log says how far.
 *
 * Resolves to `{ tiles, maxzoom, bytes }`: the tiles written, the highest zoom among them and the
 * bytes of their contents, as read. Rejects with a `RegionError` when Mapterhorn cannot be read or
 * has no terrain for any shape at these zooms, and then writes nothing.
 */
export async function cutTerrain({
  shapes,
  minzoom,
  maxzoom,
  smooth = 0,
  sources,
  fetch = globalThis.fetch,
  output,
  log,
}) {
  const archives = [sources.planet, ...sources.areas];
  const opened = new Map();
  const open = (archive) => {
    if (!opened.has(archive.url)) opened.set(archive.url, openRemote(archive.url, fetch));
    return opened.get(archive.url);
  };

  const found = [];
  for (const wanted of shapeTiles(shapes, minzoom, maxzoom)) {
    const { zoom } = wanted.tile;
    const archive = archives.find(
      (candidate) =>
        candidate.minzoom <= zoom &&
        zoom <= candidate.maxzoom &&
        covers(candidate.tile, wanted.tile),
    );
    if (!archive) continue;
    const reader = await open(archive);
    const entry = await reader.entry(wanted.tileId);
    if (entry) found.push({ ...wanted, reader, entry });
  }
  if (found.length === 0) {
    throw new RegionError(
      `Mapterhorn has no terrain for ${shapes.map((shape) => shape.label).join(', ')} at zoom ${minzoom} to ${maxzoom}; leave out --terrain`,
    );
  }

  const zooms = found.map(({ tile }) => tile.zoom);
  const lowest = Math.min(...zooms);
  const highest = Math.max(...zooms);
  const bytes = found.reduce((sum, { entry }) => sum + entry.length, 0);
  log(
    `Reading ${found.length} terrain tiles (${formatSize(bytes)}) at zoom ${lowest} to ${highest} from Mapterhorn`,
  );
  shapes.forEach((shape, index) => {
    const own = found.filter((tile) => tile.shapes.includes(index)).map(({ tile }) => tile.zoom);
    const top = own.length ? Math.max(...own) : null;
    if (top === null) log(`Mapterhorn has no terrain for ${shape.label}`);
    else if (top < maxzoom) {
      log(
        `Mapterhorn's terrain for ${shape.label} goes up to zoom ${top}, not ${maxzoom}: above it, MapLibre enlarges the zoom ${top} tiles`,
      );
    }
  });

  async function* read() {
    for (const { tileId, reader, entry } of found)
      yield { tileId, data: await reader.bytes(entry) };
  }
  const tiles =
    smooth > 0
      ? await smoothTiles(await Array.fromAsync(read()), {
          meters: smooth,
          codec: await webpCodec(),
          log,
        })
      : read();
  const bounds = unionBounds(shapes);
  await writeArchive(output, tiles, {
    metadata: { encoding: 'terrarium', minzoom: lowest, maxzoom: highest },
    tileType: TileType.Webp,
    tileCompression: Compression.None,
    minZoom: lowest,
    maxZoom: highest,
    bounds,
    center: centerOf(bounds),
    centerZoom: lowest,
  });
  return { tiles: found.length, maxzoom: highest, bytes };
}
