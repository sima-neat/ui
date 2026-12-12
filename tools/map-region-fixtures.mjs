// Fixtures for the map region command's tests (tools/map-region-*.test.mjs): a temporary folder per
// test, the header of an `.osm.pbf` file, a small Geofabrik index, and a stub of Planetiler that
// records how it was called and writes a small archive where Planetiler would write its tiles.
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

/** The system's temporary folder as it was when the tests started, whatever they set later. */
const TEMP = tmpdir();

/** A fresh folder for one test, removed by `cleanup()`; nothing else is ever removed. */
export function scratch() {
  const roots = [];
  return {
    dir(prefix = 'map-region-test-') {
      const root = mkdtempSync(join(TEMP, prefix));
      roots.push(root);
      return root;
    },
    cleanup() {
      for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
    },
  };
}

/** Protobuf's pieces: a varint, a field's key, a length-delimited field, a zigzag sint64. */
function varint(value) {
  const bytes = [];
  let rest = value;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  bytes.push(rest);
  return Buffer.from(bytes);
}
const key = (field, wire) => varint(field * 8 + wire);
const bytesField = (field, bytes) => Buffer.concat([key(field, 2), varint(bytes.length), bytes]);
const intField = (field, value) => Buffer.concat([key(field, 0), varint(value)]);
const zigzag = (value) => (value >= 0 ? value * 2 : -value * 2 - 1);

/**
 * The start of an `.osm.pbf` file whose header gives `bounds` (degrees): the length of the blob
 * header, the blob header of an `OSMHeader` and its zlib-compressed `HeaderBlock`. Without
 * `bounds` the header gives none.
 */
export function osmPbf(bounds) {
  const nano = (degrees) => zigzag(Math.round(degrees * 1e9));
  const bbox = bounds
    ? bytesField(
        1,
        Buffer.concat([
          intField(1, nano(bounds.west)),
          intField(2, nano(bounds.east)),
          intField(3, nano(bounds.north)),
          intField(4, nano(bounds.south)),
        ]),
      )
    : Buffer.alloc(0);
  const headerBlock = Buffer.concat([bbox, bytesField(4, Buffer.from('OsmSchema-V0.6'))]);
  const blob = Buffer.concat([
    intField(2, headerBlock.length),
    bytesField(3, deflateSync(headerBlock)),
  ]);
  const blobHeader = Buffer.concat([
    bytesField(1, Buffer.from('OSMHeader')),
    intField(3, blob.length),
  ]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(blobHeader.length);
  return Buffer.concat([length, blobHeader, blob]);
}

/** A square ring around a rectangle, as GeoJSON writes it (closed, counter-clockwise). */
const ring = ({ west, south, east, north }) => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
  [west, south],
];

/** A Geofabrik index feature: `rings` its polygon's rings (the outer first). */
const feature = (id, rings, parent) => ({
  type: 'Feature',
  properties: {
    id,
    name: `The ${id}`,
    ...(parent ? { parent } : {}),
    urls: { pbf: `https://download.example/${parent ? `${parent}/` : ''}${id}-latest.osm.pbf` },
  },
  geometry: { type: 'MultiPolygon', coordinates: [rings] },
});

/**
 * A small Geofabrik index: `continent` (0 to 20, 40 to 50), `country` (8 to 12, 46 to 50) inside
 * it, `city` (9 to 10, 48 to 49) and `district` (8.9 to 9, 48 to 49) inside that, `island` (0 to
 * 2, 40 to 42) inside the continent, `bay` (an L: 15 to 20, 40 to 45 without its corner 17.5 to
 * 20, 42.5 to 45) and `lake` (20 to 30, 40 to 50 with a hole 24 to 26, 44 to 46). `district` and
 * `city` share tiles at zoom 12 along their common edge.
 */
export function fixtureIndex() {
  return {
    type: 'FeatureCollection',
    features: [
      feature('continent', [ring({ west: 0, south: 40, east: 20, north: 50 })]),
      feature('country', [ring({ west: 8, south: 46, east: 12, north: 50 })], 'continent'),
      feature('city', [ring({ west: 9, south: 48, east: 10, north: 49 })], 'country'),
      feature('district', [ring({ west: 8.9, south: 48, east: 9, north: 49 })], 'country'),
      feature('island', [ring({ west: 0, south: 40, east: 2, north: 42 })], 'continent'),
      feature('bay', [
        [
          [15, 40],
          [20, 40],
          [20, 42.5],
          [17.5, 42.5],
          [17.5, 45],
          [15, 45],
          [15, 40],
        ],
      ]),
      feature('lake', [
        ring({ west: 20, south: 40, east: 30, north: 50 }),
        ring({ west: 24, south: 44, east: 26, north: 46 }),
      ]),
    ],
  };
}

/**
 * Writes a stub of Planetiler into `dir` and returns its path. Each call appends a line of JSON to
 * `log` (its arguments, its working folder and the text of its `--polygon` file) and writes an
 * archive at `--output`: one tile per zoom from `--minzoom` to `--maxzoom`, where the polygon's
 * first point lies, its content naming the tile and the run (`extras` when the first argument is a
 * profile). It exits with `exitCode` instead when that is not 0.
 */
export function stubPlanetiler(dir, { log, exitCode = 0 }) {
  const writer = new URL('../projects/neat-ui/bin/map-region/pmtiles-file.mjs', import.meta.url);
  const pmtiles = import.meta.resolve('pmtiles');
  const path = join(dir, 'planetiler');
  writeFileSync(
    path,
    `#!/usr/bin/env node
import { appendFileSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const { writeArchive } = await import(${JSON.stringify(writer.href)});
const { zxyToTileId } = await import(${JSON.stringify(pmtiles)});
const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith('--' + name + '='))?.slice(name.length + 3);
const poly = readFileSync(option('polygon'), 'utf8');
appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, cwd: process.cwd(), poly }) + '\\n');
if (${exitCode} !== 0) process.exit(${exitCode});
const [lon, lat] = poly.split('\\n')[2].trim().split(/\\s+/).map(Number);
const extras = !args[0].startsWith('--');
const tiles = [];
for (let z = Number(option('minzoom')); z <= Number(option('maxzoom')); z++) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const phi = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n);
  tiles.push({ tileId: zxyToTileId(z, x, y), data: gzipSync(z + '/' + x + '/' + y + (extras ? ' extras' : ' base')) });
}
tiles.sort((a, b) => a.tileId - b.tileId);
await writeArchive(option('output'), tiles, {
  metadata: { name: extras ? 'extras' : 'base', vector_layers: [{ id: extras ? 'extras' : 'water', fields: { kind: 'String' } }], source: option('osm-path') ?? option('osm_local_path') },
  tileType: 1, tileCompression: 2, minZoom: Number(option('minzoom')), maxZoom: Number(option('maxzoom')),
  bounds: { west: lon, south: lat, east: lon + 0.001, north: lat + 0.001 }, center: { lon, lat }, centerZoom: Number(option('minzoom')),
});
`,
  );
  chmodSync(path, 0o755);
  return path;
}
