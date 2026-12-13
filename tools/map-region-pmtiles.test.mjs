// The map region command's PMTiles writer and merge (projects/neat-ui/bin/map-region/
// pmtiles-file.mjs, merge.mjs): what it writes is read back with the `pmtiles` package itself.
import assert from 'node:assert/strict';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { PMTiles, tileIdToZxy, zxyToTileId } from 'pmtiles';
import { RegionError } from '../projects/neat-ui/bin/map-region/args.mjs';
import { mergeArchives, mergeMetadata } from '../projects/neat-ui/bin/map-region/merge.mjs';
import {
  openArchive,
  tilesPerZoom,
  writeArchive,
} from '../projects/neat-ui/bin/map-region/pmtiles-file.mjs';
import { scratch } from './map-region-fixtures.mjs';

const folders = scratch();
afterEach(() => folders.cleanup());

const INFO = {
  metadata: { name: 'test', vector_layers: [{ id: 'water', fields: {} }] },
  tileType: 1,
  tileCompression: 2,
  minZoom: 12,
  maxZoom: 16,
  bounds: { west: 9.17, south: 48.76, east: 9.2, north: 48.78 },
  center: { lon: 9.185, lat: 48.77 },
  centerZoom: 14,
};

/** The `pmtiles` package's reader over a file; `close` it after. */
async function reader(path) {
  const file = await open(path);
  const source = {
    getKey: () => path,
    async getBytes(offset, length) {
      const buf = Buffer.alloc(length);
      const { bytesRead } = await file.read(buf, 0, length, offset);
      return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + bytesRead) };
    },
  };
  return { archive: new PMTiles(source), close: () => file.close() };
}

/** A tile's text, as the `pmtiles` package returns it (decompressed), or undefined. */
async function tileText(archive, z, x, y) {
  const response = await archive.getZxy(z, x, y);
  return response && Buffer.from(response.data).toString();
}

const tile = (z, x, y, text = `${z}/${x}/${y}`) => ({
  tileId: zxyToTileId(z, x, y),
  data: gzipSync(text),
});

test('an archive written is the one the pmtiles package reads: header, metadata and tiles', async () => {
  const path = join(folders.dir(), 'a.pmtiles');
  const tiles = [tile(12, 2152, 1410), tile(13, 4304, 2820), tile(13, 4305, 2820)].sort(
    (a, b) => a.tileId - b.tileId,
  );
  const counts = await writeArchive(path, tiles, INFO);
  assert.deepEqual(counts, { numAddressedTiles: 3, numTileEntries: 3, numTileContents: 3 });

  const { archive, close } = await reader(path);
  try {
    const header = await archive.getHeader();
    assert.equal(header.specVersion, 3);
    assert.equal(header.clustered, true);
    assert.deepEqual(
      [header.tileType, header.tileCompression, header.internalCompression],
      [1, 2, 2],
    );
    assert.deepEqual([header.minZoom, header.maxZoom, header.centerZoom], [12, 16, 14]);
    assert.deepEqual(
      [header.minLon, header.minLat, header.maxLon, header.maxLat],
      [9.17, 48.76, 9.2, 48.78],
    );
    assert.deepEqual([header.centerLon, header.centerLat], [9.185, 48.77]);
    assert.deepEqual(await archive.getMetadata(), INFO.metadata);
    assert.equal(await tileText(archive, 12, 2152, 1410), '12/2152/1410');
    assert.equal(await tileText(archive, 13, 4305, 2820), '13/4305/2820');
    assert.equal(await tileText(archive, 13, 4304, 2821), undefined);
  } finally {
    await close();
  }
});

test('equal contents are stored once, and a run of them is one entry', async () => {
  const path = join(folders.dir(), 'a.pmtiles');
  const sea = 'only water';
  const tiles = [
    tile(14, 0, 0, sea),
    tile(14, 1, 0, sea),
    tile(14, 1, 1, sea),
    tile(14, 0, 1, 'land'),
    tile(14, 2, 0, sea),
  ].sort((a, b) => a.tileId - b.tileId);
  const counts = await writeArchive(path, tiles, INFO);
  assert.equal(counts.numAddressedTiles, 5);
  assert.equal(counts.numTileContents, 2);
  assert.ok(counts.numTileEntries < 5);
  const { archive, close } = await reader(path);
  try {
    for (const { tileId } of tiles) {
      const [z, x, y] = tileIdToZxy(tileId);
      assert.equal(await tileText(archive, z, x, y), x === 0 && y === 1 ? 'land' : sea);
    }
  } finally {
    await close();
  }
});

test('a directory too large for the first 16 kB goes into leaves the pmtiles package follows', async () => {
  const path = join(folders.dir(), 'a.pmtiles');
  // 40,000 tiles scattered over zoom 12 with contents of many lengths, from a seeded generator, so
  // the directory compresses about as badly as a real one of that size.
  let seed = 1;
  const random = (n) => {
    seed = (seed * 48271) % 2147483647; // Park and Miller's, exact in doubles
    return seed % n;
  };
  const byId = new Map();
  while (byId.size < 40000) {
    const [x, y] = [random(4096), random(4096)];
    byId.set(zxyToTileId(12, x, y), [x, y, '.'.repeat(random(200))]);
  }
  const tiles = [...byId]
    .sort(([a], [b]) => a - b)
    .map(([, [x, y, padding]]) => tile(12, x, y, `12/${x}/${y}${padding}`));
  await writeArchive(path, tiles, { ...INFO, minZoom: 12, maxZoom: 12 });
  const own = await openArchive(path);
  try {
    assert.ok(own.header.leafDirectoryLength > 0, 'written with leaves');
    assert.ok(own.header.rootDirectoryOffset + own.header.rootDirectoryLength <= 16384);
    assert.deepEqual(await tilesPerZoom(own), { 12: 40000 });
  } finally {
    await own.close();
  }
  const { archive, close } = await reader(path);
  try {
    for (const [x, y, padding] of [...byId.values()].filter((_, i) => i % 4000 === 0)) {
      assert.equal(await tileText(archive, 12, x, y), `12/${x}/${y}${padding}`);
    }
    const free = [...Array(4096).keys()].find((x) => !byId.has(zxyToTileId(12, x, 0)));
    assert.equal(await tileText(archive, 12, free, 0), undefined);
  } finally {
    await close();
  }
});

test('tiles out of order, or an existing file, are refused', async () => {
  const dir = folders.dir();
  await assert.rejects(
    writeArchive(join(dir, 'a.pmtiles'), [tile(13, 1, 1), tile(12, 1, 1)], INFO),
    /out of order or repeated/,
  );
  const path = join(dir, 'b.pmtiles');
  await writeArchive(path, [tile(12, 1, 1)], INFO);
  await assert.rejects(writeArchive(path, [tile(12, 1, 1)], INFO), /EEXIST/);
});

test('merged metadata: one list of layers with all their fields and zooms, and the keys all agree on', () => {
  const merged = mergeMetadata([
    {
      name: 'OpenMapTiles',
      'planetiler:osm:osmosisreplicationurl': 'https://example/stuttgart/updates',
      vector_layers: [
        { id: 'water', fields: { class: 'String' }, minzoom: 12, maxzoom: 16 },
        { id: 'poi', fields: { name: 'String' }, minzoom: 14, maxzoom: 16 },
      ],
    },
    {
      name: 'OpenMapTiles',
      'planetiler:osm:osmosisreplicationurl': 'https://example/monaco/updates',
      vector_layers: [
        { id: 'water', fields: { intermittent: 'Number' }, minzoom: 13, maxzoom: 14 },
        { id: 'building', fields: {}, minzoom: 13, maxzoom: 16 },
      ],
    },
  ]);
  assert.deepEqual(merged, {
    vector_layers: [
      {
        id: 'water',
        fields: { class: 'String', intermittent: 'Number' },
        minzoom: 12,
        maxzoom: 16,
      },
      { id: 'poi', fields: { name: 'String' }, minzoom: 14, maxzoom: 16 },
      { id: 'building', fields: {}, minzoom: 13, maxzoom: 16 },
    ],
    name: 'OpenMapTiles',
  });
});

test('merged metadata: no zoom for a layer where neither cut gives one', () => {
  const merged = mergeMetadata([
    { vector_layers: [{ id: 'extras', fields: { kind: 'String' } }] },
    { vector_layers: [{ id: 'extras', fields: {} }] },
  ]);
  assert.deepEqual(merged.vector_layers, [{ id: 'extras', fields: { kind: 'String' } }]);
});

test('archives of different places merge into one with the tiles of both', async () => {
  const dir = folders.dir();
  const stuttgart = join(dir, 'stuttgart.pmtiles');
  const monaco = join(dir, 'monaco.pmtiles');
  await writeArchive(stuttgart, [tile(12, 2152, 1410), tile(16, 34440, 22568)], INFO);
  await writeArchive(monaco, [tile(12, 2132, 1493), tile(13, 4265, 2986)], {
    ...INFO,
    metadata: { name: 'test', vector_layers: [{ id: 'poi', fields: {} }] },
    minZoom: 12,
    maxZoom: 13,
    bounds: { west: 7.42, south: 43.73, east: 7.43, north: 43.74 },
  });
  const merged = join(dir, 'merged.pmtiles');
  const counts = await mergeArchives(
    [
      { path: stuttgart, label: 'stuttgart-regbez (--around a)' },
      { path: monaco, label: 'monaco (--around b)' },
    ],
    merged,
  );
  assert.equal(counts.numAddressedTiles, 4);
  const { archive, close } = await reader(merged);
  try {
    for (const [z, x, y] of [
      [12, 2152, 1410],
      [16, 34440, 22568],
      [12, 2132, 1493],
      [13, 4265, 2986],
    ]) {
      assert.equal(await tileText(archive, z, x, y), `${z}/${x}/${y}`);
    }
    const header = await archive.getHeader();
    assert.deepEqual(
      [header.minLon, header.minLat, header.maxLon, header.maxLat],
      [7.42, 43.73, 9.2, 48.78],
    );
    assert.deepEqual([header.minZoom, header.maxZoom], [12, 16]);
    assert.deepEqual(
      (await archive.getMetadata()).vector_layers.map((layer) => layer.id),
      ['water', 'poi'],
    );
  } finally {
    await close();
  }
});

test('an archive whose equal tiles are one entry, a run, merges with each of its tiles', async () => {
  const dir = folders.dir();
  const sea = join(dir, 'sea.pmtiles');
  const land = join(dir, 'land.pmtiles');
  // Four tiles of consecutive tile ids with one content, as open water is: one entry, a run of 4.
  const first = zxyToTileId(14, 8600, 5640);
  const water = [0, 1, 2, 3].map((i) => ({ tileId: first + i, data: gzipSync('water') }));
  const runTiles = water.map(({ tileId }) => tileIdToZxy(tileId));
  await writeArchive(sea, water, INFO);
  await writeArchive(land, [tile(12, 2152, 1410)], INFO);
  const { archive: written, close: closeWritten } = await reader(sea);
  try {
    const header = await written.getHeader();
    assert.equal(header.numTileEntries, 1, 'the four tiles are one entry');
  } finally {
    await closeWritten();
  }
  const merged = join(dir, 'merged.pmtiles');
  const counts = await mergeArchives(
    [
      { path: sea, label: 'sea (--box a)' },
      { path: land, label: 'land (--box b)' },
    ],
    merged,
  );
  assert.equal(counts.numAddressedTiles, 5);
  const { archive, close } = await reader(merged);
  try {
    for (const [z, x, y] of runTiles) {
      assert.equal(await tileText(archive, z, x, y), 'water', `${z}/${x}/${y}`);
    }
    assert.equal(await tileText(archive, 12, 2152, 1410), '12/2152/1410');
    const [z, x, y] = tileIdToZxy(first + 4);
    assert.equal(await tileText(archive, z, x, y), undefined, 'none past the run');
  } finally {
    await close();
  }
});

test('two archives with the same tile are refused, naming the extracts and shapes of both', async () => {
  const dir = folders.dir();
  const a = join(dir, 'a.pmtiles');
  const b = join(dir, 'b.pmtiles');
  await writeArchive(a, [tile(12, 2152, 1410, 'from a')], INFO);
  await writeArchive(b, [tile(12, 2152, 1410, 'from b'), tile(13, 1, 1)], INFO);
  const merged = join(dir, 'merged.pmtiles');
  await assert.rejects(
    mergeArchives(
      [
        { path: a, label: 'west.osm.pbf (--box 1)' },
        { path: b, label: 'east.osm.pbf (--box 2)' },
      ],
      merged,
    ),
    (error) =>
      error instanceof RegionError &&
      error.message ===
        'tile 12/2152/1410 is in both the cut of west.osm.pbf (--box 1) and that of east.osm.pbf ' +
          '(--box 2). Shapes from different extracts must not share a tile: move them apart, or ' +
          'raise --minzoom.',
  );
  await assert.rejects(open(merged), /ENOENT/, 'nothing is written');
});
