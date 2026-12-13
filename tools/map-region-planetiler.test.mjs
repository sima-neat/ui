// The map region command's Planetiler runs (projects/neat-ui/bin/map-region/planetiler.mjs) and
// the `.poly` file they read: the command lines, where Planetiler is found, and running it, with a
// stub in Planetiler's place that records its arguments.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { RegionError } from '../projects/neat-ui/bin/map-region/args.mjs';
import {
  baseArgs,
  extrasArgs,
  findPlanetiler,
  runPlanetiler,
} from '../projects/neat-ui/bin/map-region/planetiler.mjs';
import { polyText } from '../projects/neat-ui/bin/map-region/poly.mjs';
import { scratch, stubPlanetiler } from './map-region-fixtures.mjs';

const folders = scratch();
afterEach(() => folders.cleanup());

const COMMON = {
  osm: '/c/stuttgart.osm.pbf',
  poly: '/t/1.poly',
  minzoom: 12,
  maxzoom: 16,
  tmpdir: '/t/planetiler',
};

test('the .poly file has one closed ring per shape, longitude first, and ends twice', () => {
  const text = polyText('area stuttgart', [
    { label: 'a', west: 9.1, south: 48.7, east: 9.2, north: 48.8 },
    { label: 'b', west: -71.0578537, south: 42.33684917, east: -71.02, north: 42.36 },
  ]);
  assert.equal(
    text,
    [
      'area stuttgart',
      'shape_1',
      '   9.1 48.7',
      '   9.2 48.7',
      '   9.2 48.8',
      '   9.1 48.8',
      '   9.1 48.7',
      'END',
      'shape_2',
      '   -71.0578537 42.3368492',
      '   -71.02 42.3368492',
      '   -71.02 42.36',
      '   -71.0578537 42.36',
      '   -71.0578537 42.3368492',
      'END',
      'END',
      '',
    ].join('\n'),
  );
});

test('the base map: the OpenMapTiles profile with the flags the map needs', () => {
  assert.deepEqual(
    baseArgs({ ...COMMON, output: '/t/1-base.pmtiles', downloadDir: '/c/planetiler-sources' }),
    [
      '--osm-path=/c/stuttgart.osm.pbf',
      '--output=/t/1-base.pmtiles',
      '--polygon=/t/1.poly',
      '--minzoom=12',
      '--maxzoom=16',
      '--simplify-tolerance-at-max-zoom=0',
      '--building_hide_outlines_with_parts=true',
      '--download_dir=/c/planetiler-sources',
      '--tmpdir=/t/planetiler',
    ],
  );
});

test('the extras: the kit’s profile from zoom 15, or the minzoom when it is higher', () => {
  const args = (minzoom, maxzoom) =>
    extrasArgs({ ...COMMON, minzoom, maxzoom, profile: '/p/neat-map-extras.yml', output: '/t/e' });
  assert.deepEqual(args(12, 16), [
    '/p/neat-map-extras.yml',
    '--osm_local_path=/c/stuttgart.osm.pbf',
    '--output=/t/e',
    '--polygon=/t/1.poly',
    '--minzoom=15',
    '--maxzoom=16',
    '--tmpdir=/t/planetiler',
  ]);
  assert.ok(args(16, 16).includes('--minzoom=16'));
  assert.ok(args(15, 15).includes('--maxzoom=15'));
  assert.equal(args(12, 14), null, 'no extras below zoom 15');
});

test('Planetiler is found on the PATH, or given as an executable or a jar', () => {
  const dir = folders.dir();
  const stub = stubPlanetiler(dir, { log: join(dir, 'log') });
  assert.deepEqual(findPlanetiler(null, { env: { PATH: `/nowhere:${dir}` } }), {
    command: stub,
    args: [],
  });
  assert.deepEqual(findPlanetiler(stub, { env: { PATH: '' } }), { command: stub, args: [] });
  const jar = join(dir, 'planetiler.jar');
  writeFileSync(jar, '');
  assert.deepEqual(findPlanetiler(jar, { java: () => 25 }), {
    command: 'java',
    args: ['-jar', jar],
  });
});

test('without Planetiler, or with a jar and no Java 25, the message says how to get one', () => {
  const dir = folders.dir();
  const jar = join(dir, 'planetiler.jar');
  writeFileSync(jar, '');
  const fails = (run, message) =>
    assert.throws(run, (error) => error instanceof RegionError && message.test(error.message));
  fails(
    () => findPlanetiler(null, { env: { PATH: dir } }),
    /not on the PATH: install it \(`brew install planetiler`, or the single-file launcher from https:\/\/github.com\/onthegomap\/planetiler\/releases\/latest\).*Java 25/,
  );
  fails(
    () => findPlanetiler(join(dir, 'missing'), {}),
    /--planetiler .*missing: no such file; install it/,
  );
  fails(
    () => findPlanetiler(jar, { java: () => null }),
    /needs Java 25 or later, and there is no java on the PATH/,
  );
  fails(
    () => findPlanetiler(jar, { java: () => 21 }),
    /needs Java 25 or later, and the java on the PATH is 21/,
  );
});

test('a run passes the arguments and the working folder; a failure names what was being cut', async () => {
  const dir = folders.dir();
  const log = join(dir, 'log');
  writeFileSync(join(dir, 'shape.poly'), polyText('x', [{ west: 1, south: 2, east: 3, north: 4 }]));
  const args = ['--polygon=shape.poly', '--output=out.pmtiles', '--minzoom=1', '--maxzoom=2'];
  await runPlanetiler({ command: stubPlanetiler(dir, { log }), args: [] }, args, {
    cwd: dir,
    what: 'the base map of x',
  });
  const call = JSON.parse(readFileSync(log, 'utf8'));
  assert.deepEqual(call.args, args);
  assert.equal(call.cwd, dir);

  const failing = folders.dir();
  writeFileSync(
    join(failing, 'shape.poly'),
    polyText('x', [{ west: 1, south: 2, east: 3, north: 4 }]),
  );
  const planetiler = { command: stubPlanetiler(failing, { log, exitCode: 3 }), args: [] };
  await assert.rejects(
    runPlanetiler(planetiler, args, { cwd: failing, what: 'the extras of x' }),
    (error) =>
      error instanceof RegionError &&
      /Planetiler failed cutting the extras of x \(exit code 3\)/.test(error.message),
  );
  await assert.rejects(
    runPlanetiler({ command: join(failing, 'nothing'), args: [] }, [], { cwd: failing, what: 'x' }),
    /cannot run .*nothing/,
  );
});
