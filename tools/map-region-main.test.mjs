// The map region command from end to end (projects/neat-ui/bin/map-region/main.mjs), with a stub
// in Planetiler's place and a fake `fetch` in Geofabrik's: nothing is downloaded and no Planetiler
// runs. Every folder it writes to is a test's own temporary folder.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { tileIdToZxy } from 'pmtiles';
import { RegionError } from '../projects/neat-ui/bin/map-region/args.mjs';
import { EXTRAS_PROFILE, main } from '../projects/neat-ui/bin/map-region/main.mjs';
import { openArchive } from '../projects/neat-ui/bin/map-region/pmtiles-file.mjs';
import { terrariumHeights } from '../projects/neat-ui/bin/map-region/smooth.mjs';
import { MAPTERHORN_LIST } from '../projects/neat-ui/bin/map-region/terrain.mjs';
import { webpCodec } from '../projects/neat-ui/bin/map-region/webp.mjs';
import {
  fixtureIndex,
  osmPbf,
  rangeServer,
  scratch,
  stubPlanetiler,
  TERRAIN_TILE_SIZE,
  terrainArchive,
  terrariumTile,
} from './map-region-fixtures.mjs';

const folders = scratch();
let savedTmpdir;
let temp;
beforeEach(() => {
  // The system's temporary folder is a test folder, which the command must leave empty.
  savedTmpdir = process.env.TMPDIR;
  temp = folders.dir();
  process.env.TMPDIR = temp;
});
afterEach(() => {
  process.env.TMPDIR = savedTmpdir;
  if (savedTmpdir === undefined) delete process.env.TMPDIR;
  folders.cleanup();
});

/** A run's world: a stub Planetiler and its log, the output and cache folders, the lines printed. */
function world() {
  const dir = folders.dir();
  const log = join(dir, 'planetiler.log');
  const planetiler = stubPlanetiler(dir, { log });
  const lines = [];
  return {
    dir,
    out: join(dir, 'out'),
    cache: join(dir, '.cache', 'neat-map-region'),
    lines,
    calls: () =>
      existsSync(log)
        ? readFileSync(log, 'utf8')
            .trim()
            .split('\n')
            .map((line) => JSON.parse(line))
        : [],
    run: (args, options = {}) =>
      main([...args, '--planetiler', planetiler], {
        cwd: dir,
        home: dir,
        log: (line) => lines.push(line),
        ...options,
      }),
  };
}

/** The tiles of an archive as "z/x/y" strings, and its metadata. */
async function contents(path) {
  const archive = await openArchive(path);
  try {
    const tiles = [];
    for await (const entry of archive.entries()) tiles.push(tileIdToZxy(entry.tileId).join('/'));
    return { tiles, metadata: archive.metadata };
  } finally {
    await archive.close();
  }
}

const STUTTGART = '--around=9.187424,48.773854,2000x2000';
const MONACO = '--around=7.425,43.735,800x800';

test('two shapes in two given extracts: four cuts, merged into one base map and one extras file', async () => {
  const w = world();
  const stuttgart = join(w.dir, 'stuttgart.osm.pbf');
  const monaco = join(w.dir, 'monaco.osm.pbf');
  writeFileSync(stuttgart, osmPbf({ west: 8.7, south: 48.4, east: 10.6, north: 49.9 }));
  writeFileSync(monaco, osmPbf({ west: 7.4, south: 43.5, east: 7.6, north: 43.76 }));
  await w.run([
    '--name',
    'two',
    STUTTGART,
    MONACO,
    '--osm',
    'monaco.osm.pbf',
    '--osm',
    stuttgart,
    '--out',
    'out',
  ]);

  const calls = w.calls();
  assert.equal(calls.length, 4);
  const [base1, extras1, base2] = calls;
  assert.ok(base1.args.includes(`--osm-path=${stuttgart}`));
  assert.ok(base1.args.includes('--building_hide_outlines_with_parts=true'));
  assert.ok(base1.args.includes(`--download_dir=${join(w.cache, 'planetiler-sources')}`));
  assert.equal(extras1.args[0], EXTRAS_PROFILE);
  assert.ok(existsSync(EXTRAS_PROFILE), 'the profile is the package’s own');
  assert.ok(extras1.args.includes(`--osm_local_path=${stuttgart}`));
  assert.ok(base2.args.includes(`--osm-path=${monaco}`));
  assert.match(base1.poly, /^two stuttgart\.osm\.pbf\nshape_1\n {3}9\.17\d+ 48\.76\d+\n/);
  assert.equal(base1.poly.match(/^shape_/gm).length, 1);
  assert.equal(base1.cwd, extras1.cwd, 'one temporary folder for the run');
  // On disk beside the cache, not in the system's temporary folder, which may be kept in memory.
  assert.ok(base1.cwd.startsWith(join(w.cache, 'tmp')));
  assert.deepEqual(readdirSync(join(w.cache, 'tmp')), [], 'the temporary folder is gone');
  assert.deepEqual(readdirSync(temp), [], 'nothing went to the system’s temporary folder');

  const base = await contents(join(w.out, 'two.pmtiles'));
  assert.equal(base.tiles.length, 10, 'zoom 12 to 16 of both');
  assert.ok(base.tiles.includes('12/2152/1410') && base.tiles.includes('12/2132/1493'));
  assert.equal(base.metadata.name, 'base');
  assert.equal(base.metadata.source, undefined, 'a key the cuts differ in is left out');
  const extras = await contents(join(w.out, 'two-extras.pmtiles'));
  assert.equal(extras.tiles.length, 4, 'zoom 15 and 16 of both');

  const printed = w.lines.join('\n');
  assert.ok(printed.includes(`${stuttgart} for --around 9.187424,48.773854,2000x2000`));
  assert.match(printed, /Merging the base maps of 2 extracts/);
  assert.match(printed, /two\.pmtiles {2}\d+ (B|kB), 10 tiles at zoom 12 to 16/);
  assert.match(printed, /two-extras\.pmtiles {2}\d+ (B|kB), 4 tiles at zoom 15 to 16/);
  assert.match(printed, /const tiles: NeatMapTiles = 'two\.pmtiles';/);
  assert.match(printed, /const extras: NeatMapTiles = 'two-extras\.pmtiles';/);
  assert.match(
    printed,
    /const panBounds: NeatMapBounds = \{ west: 7\.42\d*, south: 43\.73\d*, east: 9\.201\d*, north: 48\.782\d* \};/,
  );
  assert.match(printed, /const zoomExtent = \[12, 19\] as const;/);
  assert.match(printed, /--around 7\.425,43\.735,800x800: \{ lat: 43\.735, lon: 7\.425 \}/);
});

test('one extract: no merge, and below zoom 15 no extras', async () => {
  const w = world();
  writeFileSync(
    join(w.dir, 'a.osm.pbf'),
    osmPbf({ west: 8.7, south: 48.4, east: 10.6, north: 49.9 }),
  );
  await w.run(['--name', 'a', STUTTGART, '--osm', 'a.osm.pbf', '--maxzoom', '14', '--out', 'out']);
  assert.equal(w.calls().length, 1);
  assert.deepEqual(readdirSync(w.out), ['a.pmtiles']);
  assert.equal((await contents(join(w.out, 'a.pmtiles'))).tiles.length, 3);
  const printed = w.lines.join('\n');
  assert.doesNotMatch(printed, /Merging/);
  assert.match(printed, /no extras: they start at zoom 15, above --maxzoom 14/);
  assert.doesNotMatch(printed, /const extras/);
});

test('below zoom 15 an extras file of another run neither refuses the run nor is touched', async () => {
  const w = world();
  writeFileSync(
    join(w.dir, 'a.osm.pbf'),
    osmPbf({ west: 8.7, south: 48.4, east: 10.6, north: 49.9 }),
  );
  mkdirSync(w.out, { recursive: true });
  writeFileSync(join(w.out, 'a-extras.pmtiles'), 'an earlier run');
  await w.run(['--name', 'a', STUTTGART, '--osm', 'a.osm.pbf', '--maxzoom', '14', '--out', 'out']);
  assert.equal(readFileSync(join(w.out, 'a-extras.pmtiles'), 'utf8'), 'an earlier run');
  assert.match(w.lines.join('\n'), /a-extras\.pmtiles is left as it was: it is from another run/);
});

test('a shape outside every given file is refused before Planetiler runs', async () => {
  const w = world();
  writeFileSync(
    join(w.dir, 'a.osm.pbf'),
    osmPbf({ west: 8.7, south: 48.4, east: 10.6, north: 49.9 }),
  );
  await assert.rejects(
    w.run(['--name', 'a', MONACO, '--osm', 'a.osm.pbf']),
    (error) =>
      error instanceof RegionError &&
      /--around 7\.425,43\.735,800x800 lies outside the bounds of every --osm file: .*a\.osm\.pbf \(8\.7,48\.4,10\.6,49\.9\)/.test(
        error.message,
      ),
  );
  assert.deepEqual(w.calls(), []);
});

test('files already in --out are refused, and replaced with --force', async () => {
  const w = world();
  writeFileSync(
    join(w.dir, 'a.osm.pbf'),
    osmPbf({ west: 8.7, south: 48.4, east: 10.6, north: 49.9 }),
  );
  const args = ['--name', 'a', STUTTGART, '--osm', 'a.osm.pbf', '--out', 'out'];
  await w.run(args);
  await assert.rejects(
    w.run(args),
    /out\/a\.pmtiles exists; remove it, choose another --name, or pass --force/,
  );
  assert.equal(w.calls().length, 2, 'refused before Planetiler runs');
  writeFileSync(join(w.out, 'a-extras.pmtiles'), 'old');
  await w.run([...args, '--force']);
  assert.equal(w.calls().length, 4);
  assert.equal((await contents(join(w.out, 'a-extras.pmtiles'))).tiles.length, 2);
  assert.deepEqual(readdirSync(temp), []);
});

/** A fake of Geofabrik for `fetch`: its index, an extract and its `.md5`, and what was asked. */
function geofabrik({ md5 } = {}) {
  const extract = osmPbf({ west: 9, south: 48, east: 10, north: 49 });
  const sum = md5 ?? createHash('md5').update(extract).digest('hex');
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    if (url === 'https://download.geofabrik.de/index-v1.json') {
      return new Response(JSON.stringify(fixtureIndex()));
    }
    if (url === 'https://download.example/country/city-latest.osm.pbf.md5') {
      return new Response(`${sum}  city-latest.osm.pbf\n`);
    }
    if (url === 'https://download.example/country/city-latest.osm.pbf') {
      return new Response(extract, { headers: { 'content-length': String(extract.length) } });
    }
    return new Response('not found', { status: 404 });
  };
  return { fetch, asked, extract };
}

test('without --osm, the smallest Geofabrik extract is downloaded once and used again', async () => {
  const w = world();
  const fake = geofabrik();
  const args = ['--name', 'city', '--around', '9.5,48.5,1000x1000', '--out', 'out'];
  await w.run(args, { fetch: fake.fetch });
  const cached = join(w.cache, 'geofabrik', 'country', 'city-latest.osm.pbf');
  assert.deepEqual(readFileSync(cached), fake.extract);
  assert.ok(w.calls()[0].args.includes(`--osm-path=${cached}`));
  assert.match(w.lines.join('\n'), /The city \(city\) for --around 9\.5,48\.5,1000x1000/);
  assert.match(w.lines.join('\n'), /Downloading The city \(\d+ B\)/);

  await w.run([...args, '--force'], { fetch: fake.fetch });
  assert.deepEqual(fake.asked, [
    'https://download.geofabrik.de/index-v1.json',
    'https://download.example/country/city-latest.osm.pbf.md5',
    'https://download.example/country/city-latest.osm.pbf',
  ]);
  assert.match(w.lines.join('\n'), /Using The city from the cache/);
  assert.deepEqual(readdirSync(join(w.cache, 'geofabrik')).sort(), ['country', 'index-v1.json']);
  assert.deepEqual(readdirSync(join(w.cache, 'geofabrik', 'country')), ['city-latest.osm.pbf']);
});

test('a download that does not match its .md5 is refused and leaves nothing in the cache', async () => {
  const w = world();
  const fake = geofabrik({ md5: '0'.repeat(32) });
  await assert.rejects(
    w.run(['--name', 'city', '--around', '9.5,48.5,1000x1000'], { fetch: fake.fetch }),
    /city-latest\.osm\.pbf does not match its \.md5 .*try again/,
  );
  assert.deepEqual(readdirSync(join(w.cache, 'geofabrik', 'country')), []);
  assert.deepEqual(w.calls(), []);
});

test('no network says what to do instead', async () => {
  const w = world();
  const fetch = async () => {
    throw new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND') });
  };
  await assert.rejects(
    w.run(['--name', 'city', '--around', '9.5,48.5,1000x1000'], { fetch }),
    /cannot download https:\/\/download\.geofabrik\.de\/index-v1\.json \(getaddrinfo ENOTFOUND\); with no network, give the extracts with --osm/,
  );
});

/** The middle column of a terrain tile in the tests, where its ground steps up. */
const STEP_AT = TERRAIN_TILE_SIZE / 2;

/**
 * Mapterhorn as a fake server over the Stuttgart shape: the planet (zoom 0 to 12) and one area.
 * Its tiles are real ones, as the command smooths them by default: ground at 200 m that steps up
 * to 210 m in the middle of each tile.
 */
async function mapterhorn(w) {
  const tile = () => terrariumTile((px) => (px < STEP_AT ? 200 : 210));
  const shape = { west: 9.17, south: 48.76, east: 9.2, north: 48.78 };
  const planet = 'https://download.example/planet.pmtiles';
  const area = 'https://download.example/6-33-22.pmtiles';
  const item = (name, url, min_zoom, max_zoom) => ({ name, url, min_zoom, max_zoom });
  const list = {
    items: [item('planet.pmtiles', planet, 0, 12), item('6-33-22.pmtiles', area, 13, 15)],
  };
  const files = new Map([
    [MAPTERHORN_LIST, { data: Buffer.from(JSON.stringify(list)) }],
    [
      planet,
      {
        data: await terrainArchive(join(w.dir, 'planet.pmtiles'), {
          shapes: [shape],
          minZoom: 0,
          maxZoom: 12,
          label: 'planet',
          tile,
        }),
      },
    ],
    [
      area,
      {
        data: await terrainArchive(join(w.dir, 'area.pmtiles'), {
          shapes: [shape],
          minZoom: 13,
          maxZoom: 15,
          label: 'area',
          tile,
        }),
      },
    ],
  ]);
  return { files, ...rangeServer(files) };
}

/** A run with a given extract of Stuttgart, as the terrain tests need. */
function terrainRun(w, extra = [], options = {}) {
  writeFileSync(
    join(w.dir, 'a.osm.pbf'),
    osmPbf({ west: 8.7, south: 48.4, east: 10.6, north: 49.9 }),
  );
  return w.run(
    ['--name', 'a', STUTTGART, '--osm', 'a.osm.pbf', '--out', 'out', '--maxzoom', '14', ...extra],
    options,
  );
}

test('without --terrain nothing of Mapterhorn is asked and no terrain file is written', async () => {
  const w = world();
  const asked = [];
  await terrainRun(w, [], {
    fetch: async (url) => {
      asked.push(url);
      return new Response('no', { status: 500 });
    },
  });
  assert.deepEqual(asked, []);
  assert.deepEqual(readdirSync(w.out), ['a.pmtiles'], 'zoom 14: no extras either');
  assert.doesNotMatch(w.lines.join('\n'), /terrain|Mapterhorn/i);
});

test('--terrain writes a third file through the temporary folder and prints its value and credit', async () => {
  const w = world();
  const server = await mapterhorn(w);
  await terrainRun(w, ['--terrain'], { fetch: server.fetch });
  assert.deepEqual(readdirSync(w.out).sort(), ['a-terrain.pmtiles', 'a.pmtiles']);
  const terrain = await contents(join(w.out, 'a-terrain.pmtiles'));
  assert.equal(terrain.metadata.encoding, 'terrarium');
  assert.ok(terrain.tiles.some((tile) => tile.startsWith('15/')));
  assert.deepEqual(readdirSync(join(w.cache, 'tmp')), [], 'the temporary folder is gone');
  const printed = w.lines.join('\n');
  assert.match(printed, /a-terrain\.pmtiles {2}\d+ (B|kB), \d+ tiles at zoom \d+ to 15/);
  assert.match(printed, /const terrain: NeatMapTerrain = \{ tiles: 'a-terrain\.pmtiles' \};/);
  assert.match(printed, /Terrain: Mapterhorn/);
  assert.match(printed, /https:\/\/mapterhorn\.com\/attribution/);
});

/** The heights of a row of the terrain file's tile `zoom/x/y` (the first of the zoom unless given). */
async function terrainRow(path, zoom, row = 0) {
  const archive = await openArchive(path);
  try {
    for await (const entry of archive.entries()) {
      if (tileIdToZxy(entry.tileId)[0] !== zoom) continue;
      const image = await (await webpCodec()).decode(await archive.tile(entry));
      const heights = terrariumHeights(image.data);
      return [...heights.subarray(row * image.width, (row + 1) * image.width)];
    }
  } finally {
    await archive.close();
  }
  throw new Error(`no tile at zoom ${zoom}`);
}

test('--terrain smooths the heights by 5 m by default, and says so', async () => {
  const w = world();
  const server = await mapterhorn(w);
  await terrainRun(w, ['--terrain'], { fetch: server.fetch });
  const row = await terrainRow(join(w.out, 'a-terrain.pmtiles'), 15);
  // At zoom 15 a test tile's pixel is about 12.6 m, so 5 m is 0.4 px: the step is eased over the
  // pixels beside it, evenly, and the ground away from it stays where it was.
  const [before, after] = [row[STEP_AT - 1], row[STEP_AT]];
  assert.ok(before > 200 && before < 205, `${before} is raised toward the step`);
  assert.ok(after > 205 && after < 210, `${after} is lowered toward it`);
  assert.ok(Math.abs(before - 200 - (210 - after)) <= 0.1, 'evenly on both sides');
  assert.equal(row[STEP_AT - 4], 200);
  assert.equal(row[STEP_AT + 4], 210);
  assert.match(w.lines.join('\n'), /Smoothed the terrain at zoom 15 by 5 m: \d+ tiles in/);
});

test('--terrain-smooth 0 keeps the heights as Mapterhorn has them', async () => {
  const w = world();
  const server = await mapterhorn(w);
  await terrainRun(w, ['--terrain', '--terrain-smooth', '0'], { fetch: server.fetch });
  const row = await terrainRow(join(w.out, 'a-terrain.pmtiles'), 15);
  assert.deepEqual([row[STEP_AT - 1], row[STEP_AT]], [200, 210]);
  assert.doesNotMatch(w.lines.join('\n'), /Smoothed/);
});

test('--terrain-maxzoom limits the zooms of the terrain', async () => {
  const w = world();
  const server = await mapterhorn(w);
  await terrainRun(w, ['--terrain', '--terrain-maxzoom', '13'], { fetch: server.fetch });
  const { tiles } = await contents(join(w.out, 'a-terrain.pmtiles'));
  assert.ok(tiles.every((tile) => Number(tile.split('/')[0]) <= 13));
});

test('--terrain refuses an existing terrain file before anything is read, and --force replaces it', async () => {
  const w = world();
  const server = await mapterhorn(w);
  mkdirSync(w.out);
  writeFileSync(join(w.out, 'a-terrain.pmtiles'), 'old');
  await assert.rejects(
    terrainRun(w, ['--terrain'], { fetch: server.fetch }),
    /a-terrain\.pmtiles exists; remove it, choose another --name, or pass --force/,
  );
  assert.deepEqual(server.asked, []);
  await terrainRun(w, ['--terrain', '--force'], { fetch: server.fetch });
  assert.ok((await contents(join(w.out, 'a-terrain.pmtiles'))).tiles.length > 0);
});

test("--terrain asks for Mapterhorn's list before Planetiler runs, and fails at once without it", async () => {
  const w = world();
  const down = async () => new Response('unavailable', { status: 503 });
  await assert.rejects(
    terrainRun(w, ['--terrain'], { fetch: down }),
    (error) =>
      error instanceof RegionError &&
      error.message ===
        `cannot download ${MAPTERHORN_LIST}: HTTP 503; try again, or leave out --terrain`,
  );
  assert.deepEqual(w.calls(), [], 'no cut was made');
  assert.equal(existsSync(w.out) ? readdirSync(w.out).length : 0, 0, 'nothing in --out');
});

test('a terrain cut that fails midway leaves --out without any of the files', async () => {
  const w = world();
  const server = await mapterhorn(w);
  const failing = async (url, init) => {
    // The planet answers; the area archive, which holds the highest zooms, breaks.
    if (url.includes('6-33-22.pmtiles')) {
      throw new TypeError('fetch failed', { cause: new Error('connection reset') });
    }
    return server.fetch(url, init);
  };
  await assert.rejects(
    terrainRun(w, ['--terrain'], { fetch: failing }),
    (error) =>
      error instanceof RegionError &&
      /^cannot download https:\/\/download\.example\/6-33-22\.pmtiles \(connection reset\); try again, or leave out --terrain$/.test(
        error.message,
      ),
  );
  assert.equal(existsSync(w.out) ? readdirSync(w.out).length : 0, 0, 'nothing in --out');
  assert.deepEqual(readdirSync(join(w.cache, 'tmp')), [], 'the temporary folder is gone');
});
