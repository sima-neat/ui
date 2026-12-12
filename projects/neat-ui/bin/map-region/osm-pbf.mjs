// The bounds an `.osm.pbf` file's header gives (https://wiki.openstreetmap.org/wiki/PBF_Format):
// the file's first blob is its `OSMHeader`, whose `HeaderBlock` holds a `HeaderBBox` in
// nanodegrees. Geofabrik's extracts carry one, the bounds of the polygon they were cut with.
import { open } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { RegionError } from './args.mjs';

/** A protobuf varint at `pos`: its value (as a Number, exact below 2^53) and the next position. */
function varint(buf, pos) {
  let value = 0;
  let scale = 1;
  for (;;) {
    if (pos >= buf.length) throw new Error('truncated varint');
    const byte = buf[pos++];
    value += (byte & 0x7f) * scale;
    if (byte < 0x80) return { value, pos };
    scale *= 128;
  }
}

/** The fields of a protobuf message: `[{ field, wire, value }]`, `value` a number or the bytes. */
function protobufFields(buf) {
  const fields = [];
  let pos = 0;
  while (pos < buf.length) {
    const key = varint(buf, pos);
    pos = key.pos;
    const field = Math.floor(key.value / 8);
    const wire = key.value % 8;
    if (wire === 0) {
      const read = varint(buf, pos);
      fields.push({ field, wire, value: read.value });
      pos = read.pos;
    } else if (wire === 2) {
      const length = varint(buf, pos);
      const end = length.pos + length.value;
      if (end > buf.length) throw new Error('truncated field');
      fields.push({ field, wire, value: buf.subarray(length.pos, end) });
      pos = end;
    } else if (wire === 1 || wire === 5) {
      pos += wire === 1 ? 8 : 4;
    } else {
      throw new Error(`unsupported wire type ${wire}`);
    }
  }
  return fields;
}

/** A zigzag-encoded sint64, as protobuf writes negative numbers. */
const unzigzag = (value) => (value % 2 === 0 ? value / 2 : -(value + 1) / 2);

/** Reads `length` bytes at `position` of an open file, refusing a short read. */
async function readExactly(file, position, length, path) {
  const buf = Buffer.alloc(length);
  const { bytesRead } = await file.read(buf, 0, length, position);
  if (bytesRead !== length) throw new RegionError(`${path} ends early: is it an .osm.pbf file?`);
  return buf;
}

/** The largest header a sane `.osm.pbf` has (the format allows 64 kB of blob header). */
const MAX_HEADER_BLOB = 32 * 1024 * 1024;

/**
 * The bounds in an `.osm.pbf` file's header, in degrees. Throws a `RegionError` for a file that
 * is no `.osm.pbf` or whose header gives no bounds.
 */
export async function osmPbfBounds(path) {
  const file = await open(path).catch(() => {
    throw new RegionError(`cannot read ${path}`);
  });
  try {
    const length = (await readExactly(file, 0, 4, path)).readUInt32BE(0);
    if (length === 0 || length > 64 * 1024) {
      throw new RegionError(`${path} is no .osm.pbf file`);
    }
    const blobHeader = protobufFields(await readExactly(file, 4, length, path));
    const type = blobHeader.find((f) => f.field === 1)?.value;
    const dataSize = blobHeader.find((f) => f.field === 3)?.value;
    if (!type || Buffer.from(type).toString() !== 'OSMHeader' || !dataSize) {
      throw new RegionError(`${path} is no .osm.pbf file: it does not start with an OSMHeader`);
    }
    if (dataSize > MAX_HEADER_BLOB) throw new RegionError(`${path}: its header is too large`);
    const blob = protobufFields(await readExactly(file, 4 + length, dataSize, path));
    const raw = blob.find((f) => f.field === 1)?.value;
    const zlib = blob.find((f) => f.field === 3)?.value;
    const header = raw ?? (zlib ? inflateSync(zlib) : null);
    if (!header) throw new RegionError(`${path}: its header is compressed in a way not supported`);
    const bbox = protobufFields(header).find((f) => f.field === 1 && f.wire === 2)?.value;
    if (!bbox) throw new RegionError(`${path} gives no bounds in its header`);
    const nano = Object.fromEntries(
      protobufFields(bbox).map(({ field, value }) => [field, unzigzag(value) / 1e9]),
    );
    if ([1, 2, 3, 4].some((field) => nano[field] === undefined)) {
      throw new RegionError(`${path} gives incomplete bounds in its header`);
    }
    return { west: nano[1], east: nano[2], north: nano[3], south: nano[4] };
  } catch (error) {
    if (error instanceof RegionError) throw error;
    throw new RegionError(`${path} is no readable .osm.pbf file (${error.message})`);
  } finally {
    await file.close();
  }
}
