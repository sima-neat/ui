// PMTiles v3 archives on disk (https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md):
// reading one with the `pmtiles` package, and writing one, which that package cannot. The writer
// takes the tiles in tile id order, stores each distinct content once, joins a run of tiles with
// the same content into one entry, and puts the directory in leaves when the root would not fit
// in the first 16 kB.
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { gzipSync } from 'node:zlib';
import { Compression, PMTiles, tileIdToZxy } from 'pmtiles';

/** The `pmtiles` package's `Source` over a local file, read with positioned reads. */
class LocalFile {
  constructor(file, path) {
    this.file = file;
    this.path = path;
  }

  getKey() {
    return this.path;
  }

  async getBytes(offset, length) {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await this.file.read(buf, 0, length, offset);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + bytesRead) };
  }
}

/**
 * Opens an archive for reading: `{ header, metadata, entries(), tile(entry), close() }`.
 * `entries()` yields every tile entry of the directories in tile id order (a run of `runLength`
 * tiles sharing one content), and `tile(entry)` reads an entry's content as stored (compressed as
 * the header's `tileCompression` says).
 */
export async function openArchive(path) {
  const file = await open(path);
  const source = new LocalFile(file, path);
  const archive = new PMTiles(source);
  try {
    const header = await archive.getHeader();
    const metadata = await archive.getMetadata();
    const directory = (offset, length) =>
      archive.cache.getDirectory(source, offset, length, header);
    async function* walk(entries) {
      for (const entry of entries) {
        if (entry.runLength > 0) yield entry;
        else yield* walk(await directory(header.leafDirectoryOffset + entry.offset, entry.length));
      }
    }
    return {
      header,
      metadata,
      entries: async function* entries() {
        yield* walk(await directory(header.rootDirectoryOffset, header.rootDirectoryLength));
      },
      tile: async (entry) =>
        new Uint8Array(
          (await source.getBytes(header.tileDataOffset + entry.offset, entry.length)).data,
        ),
      close: () => file.close(),
    };
  } catch (error) {
    await file.close();
    throw error;
  }
}

/** The number of tiles of an archive at each zoom: `{ [zoom]: count }`. */
export async function tilesPerZoom(archive) {
  const counts = {};
  for await (const entry of archive.entries()) {
    for (let i = 0; i < entry.runLength; i++) {
      const [zoom] = tileIdToZxy(entry.tileId + i);
      counts[zoom] = (counts[zoom] ?? 0) + 1;
    }
  }
  return counts;
}

/** The header's fixed size, and how much of the file's start the header and root may take. */
const HEADER_LENGTH = 127;
const ROOT_LIMIT = 16384;

/** Appends `value` as an unsigned varint. */
function pushVarint(bytes, value) {
  let rest = value;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  bytes.push(rest);
}

/** A directory's entries as the spec serializes them, gzip-compressed. */
function serializeDirectory(entries) {
  const bytes = [];
  pushVarint(bytes, entries.length);
  let lastId = 0;
  for (const entry of entries) {
    pushVarint(bytes, entry.tileId - lastId);
    lastId = entry.tileId;
  }
  for (const entry of entries) pushVarint(bytes, entry.runLength);
  for (const entry of entries) pushVarint(bytes, entry.length);
  entries.forEach((entry, i) => {
    const previous = entries[i - 1];
    const follows = previous && entry.offset === previous.offset + previous.length;
    pushVarint(bytes, follows ? 0 : entry.offset + 1);
  });
  return gzipSync(Uint8Array.from(bytes));
}

/**
 * The root directory and the leaves: the root alone while it fits in the first 16 kB, else leaves
 * of a size that doubles from 4096 entries until the root of their entries fits.
 */
function directories(entries) {
  const root = serializeDirectory(entries);
  if (HEADER_LENGTH + root.length <= ROOT_LIMIT) return { root, leaves: Buffer.alloc(0) };
  for (let size = 4096; ; size *= 2) {
    const leafParts = [];
    const rootEntries = [];
    let offset = 0;
    for (let start = 0; start < entries.length; start += size) {
      const leaf = serializeDirectory(entries.slice(start, start + size));
      rootEntries.push({
        tileId: entries[start].tileId,
        offset,
        length: leaf.length,
        runLength: 0,
      });
      leafParts.push(leaf);
      offset += leaf.length;
    }
    const leafRoot = serializeDirectory(rootEntries);
    if (HEADER_LENGTH + leafRoot.length <= ROOT_LIMIT) {
      return { root: leafRoot, leaves: Buffer.concat(leafParts) };
    }
  }
}

/** The 127-byte header. */
function headerBytes(fields) {
  const buf = Buffer.alloc(HEADER_LENGTH);
  buf.write('PMTiles', 0, 'ascii');
  buf.writeUInt8(3, 7);
  const sizes = [
    fields.rootDirectoryOffset,
    fields.rootDirectoryLength,
    fields.jsonMetadataOffset,
    fields.jsonMetadataLength,
    fields.leafDirectoryOffset,
    fields.leafDirectoryLength,
    fields.tileDataOffset,
    fields.tileDataLength,
    fields.numAddressedTiles,
    fields.numTileEntries,
    fields.numTileContents,
  ];
  sizes.forEach((value, i) => buf.writeBigUInt64LE(BigInt(value), 8 + i * 8));
  buf.writeUInt8(1, 96); // clustered: the contents lie in tile id order
  buf.writeUInt8(Compression.Gzip, 97);
  buf.writeUInt8(fields.tileCompression, 98);
  buf.writeUInt8(fields.tileType, 99);
  buf.writeUInt8(fields.minZoom, 100);
  buf.writeUInt8(fields.maxZoom, 101);
  const e7 = (degrees) => Math.round(degrees * 1e7);
  buf.writeInt32LE(e7(fields.bounds.west), 102);
  buf.writeInt32LE(e7(fields.bounds.south), 106);
  buf.writeInt32LE(e7(fields.bounds.east), 110);
  buf.writeInt32LE(e7(fields.bounds.north), 114);
  buf.writeUInt8(fields.centerZoom, 118);
  buf.writeInt32LE(e7(fields.center.lon), 119);
  buf.writeInt32LE(e7(fields.center.lat), 123);
  return buf;
}

/**
 * Writes an archive to `path`, a new file (an existing one is refused). `tiles` is an iterable,
 * sync or async, of `{ tileId, data }` in increasing tile id order, each `data` stored as given;
 * `info` is `{ metadata, tileType, tileCompression, minZoom, maxZoom, bounds, center,
 * centerZoom }`, `bounds` and `center` in degrees (`{ west, south, east, north }`, `{ lon, lat }`).
 * Returns the header's counts. The tiles' contents are held in memory until the file is written.
 */
export async function writeArchive(path, tiles, info) {
  const entries = [];
  const contents = [];
  const offsets = new Map();
  let dataLength = 0;
  let addressed = 0;
  let lastId = -1;
  for await (const { tileId, data } of tiles) {
    if (!(tileId > lastId)) throw new Error(`tile ${tileId} is out of order or repeated`);
    lastId = tileId;
    addressed++;
    const key = createHash('sha256').update(data).digest('base64');
    let offset = offsets.get(key);
    if (offset === undefined) {
      offset = dataLength;
      offsets.set(key, offset);
      contents.push(data);
      dataLength += data.length;
    }
    const last = entries.at(-1);
    if (last && last.offset === offset && last.tileId + last.runLength === tileId) {
      last.runLength++;
    } else {
      entries.push({ tileId, offset, length: data.length, runLength: 1 });
    }
  }

  const { root, leaves } = directories(entries);
  const metadata = gzipSync(Buffer.from(JSON.stringify(info.metadata)));
  const rootDirectoryOffset = HEADER_LENGTH;
  const jsonMetadataOffset = rootDirectoryOffset + root.length;
  const leafDirectoryOffset = jsonMetadataOffset + metadata.length;
  const tileDataOffset = leafDirectoryOffset + leaves.length;
  const counts = {
    numAddressedTiles: addressed,
    numTileEntries: entries.length,
    numTileContents: contents.length,
  };
  const header = headerBytes({
    ...info,
    ...counts,
    rootDirectoryOffset,
    rootDirectoryLength: root.length,
    jsonMetadataOffset,
    jsonMetadataLength: metadata.length,
    leafDirectoryOffset,
    leafDirectoryLength: leaves.length,
    tileDataOffset,
    tileDataLength: dataLength,
  });

  await pipeline(
    Readable.from([header, root, metadata, leaves, ...contents]),
    createWriteStream(path, { flags: 'wx' }),
  );
  return counts;
}
