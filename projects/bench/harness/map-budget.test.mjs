import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectRow, mapMatrix, mapTable, passes, runUrl, splitArgs } from './map-budget.mjs';

test('the matrix holds both looks, and the full look under the data load, at throttle 1 and 4', () => {
  const matrix = mapMatrix();
  for (const throttle of [1, 4]) {
    for (const basemap of ['full', 'quiet']) {
      assert.ok(
        matrix.some(
          (run) => run.throttle === throttle && run.query.basemap === basemap && !run.query.objects,
        ),
        `${basemap} at ${throttle}`,
      );
    }
    assert.ok(
      matrix.some(
        (run) =>
          run.throttle === throttle &&
          run.query.basemap === 'full' &&
          run.query.objects === '100' &&
          run.query.points === '30000',
      ),
      `full with the load at ${throttle}`,
    );
  }
  assert.equal(matrix.length, 20);
  assert.equal(new Set(matrix.map((run) => `${run.name} ${run.throttle}`)).size, 20);
  assert.ok(matrix.some((run) => run.name === 'basemap full + load'));
  assert.deepEqual(
    mapMatrix({ board: true }).map((run) => run.throttle),
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  );
});

test('the load runs name the BEV budget, 100 objects and 30,000 points', () => {
  const load = mapMatrix().filter((run) => run.query.objects);
  assert.equal(load.length, 16);
  assert.ok(load.every((run) => run.query.points === '30000'));
  assert.ok(load.every((run) => run.name.includes('+ load')));
});

test('one run holds the same load at the same tilt over the terrain, at both throttles', () => {
  const tilted = mapMatrix().filter((run) => run.query.tilt === '60' && !run.query.terrain);
  const terrain = mapMatrix().filter(
    (run) => run.query.terrain && !run.query.slope && !run.query.route,
  );
  assert.deepEqual(
    terrain.map((run) => [run.name, run.query.terrain, run.throttle]),
    [
      ['full + load, tilted 60, terrain', '1', 1],
      ['full + load, tilted 60, terrain', '1', 4],
    ],
  );
  terrain.forEach((run, i) => {
    const { terrain: _terrain, ...rest } = run.query;
    assert.deepEqual(rest, tilted[i].query, 'the load and tilt of the run without terrain');
  });
});

test('one run holds the load at a tilt of 60 degrees, at both throttles', () => {
  const tilted = mapMatrix().filter((run) => run.query.tilt === '60' && !run.query.terrain);
  assert.deepEqual(
    tilted.map((run) => [run.name, run.query.basemap, run.throttle]),
    [
      ['full + load, tilted 60', 'full', 1],
      ['full + load, tilted 60', 'full', 4],
    ],
  );
  assert.equal(mapMatrix().filter((run) => run.query.tilt).length, 10);
});

test('two runs add a route to the load, flat and tilted over the terrain, at both throttles', () => {
  const routed = mapMatrix().filter((run) => run.query.route === '1');
  assert.deepEqual(
    routed.map((run) => [run.name, run.throttle]),
    [
      ['full + load + route', 1],
      ['full + load, tilted 60, terrain + route', 1],
      ['full + load + route', 4],
      ['full + load, tilted 60, terrain + route', 4],
    ],
  );
  const without = (name) =>
    mapMatrix().find((run) => run.name === name && run.throttle === 1).query;
  assert.deepEqual(routed[0].query, { ...without('basemap full + load'), route: '1' });
  assert.deepEqual(routed[1].query, {
    ...without('full + load, tilted 60, terrain'),
    route: '1',
  });
});

test('two runs hold the route still, so its line is drawn but never recolored', () => {
  const still = mapMatrix().filter((run) => run.query.route === 'still');
  assert.deepEqual(
    still.map((run) => [run.name, run.throttle]),
    [
      ['full + load + still route', 1],
      ['full + load, tilted 60, terrain + still route', 1],
      ['full + load + still route', 4],
      ['full + load, tilted 60, terrain + still route', 4],
    ],
  );
  const moving = mapMatrix().filter((run) => run.query.route === '1');
  still.forEach((run, i) =>
    assert.deepEqual(run.query, { ...moving[i].query, route: 'still' }, 'the moving run’s query'),
  );
});

test('one run stands the objects on the slope of the same terrain, at both throttles', () => {
  const level = mapMatrix().filter(
    (run) => run.query.terrain && !run.query.slope && !run.query.route,
  );
  const slope = mapMatrix().filter((run) => run.query.slope);
  assert.deepEqual(
    slope.map((run) => [run.name, run.query.slope, run.throttle]),
    [
      ['full + load, tilted 60, terrain, slope', '1', 1],
      ['full + load, tilted 60, terrain, slope', '1', 4],
    ],
  );
  slope.forEach((run, i) => {
    const { slope: _slope, ...rest } = run.query;
    assert.deepEqual(rest, level[i].query, 'the run over the terrain, level');
  });
});

test("a run's page address carries its query", () => {
  assert.equal(
    runUrl('http://127.0.0.1:5000/', { basemap: 'full', objects: '100', points: '30000' }),
    'http://127.0.0.1:5000/#/map?basemap=full&objects=100&points=30000',
  );
  assert.equal(
    runUrl('http://127.0.0.1:5000/', { basemap: 'quiet' }),
    'http://127.0.0.1:5000/#/map?basemap=quiet',
  );
});

const result = (tier, p95 = 17, droppedPct = 0) => ({
  hz: 60,
  tier,
  frames: { fps: 59.5, p50: 16.7, p95, p99: 20, worst: 31.2, droppedPct, dropped: 0 },
  script: { p50: 1, p95: 4.2, worst: 9.9 },
});

test('a run passes only when its frames are smooth', () => {
  assert.equal(passes(result('smooth')), true);
  assert.equal(passes(result('usable')), false);
  assert.equal(passes(result('failing')), false);
});

test('the table names each run and its numbers', () => {
  const table = mapTable([
    { name: 'basemap full', throttle: 4, result: result('usable', 25.4, 7.5) },
  ]);
  const lines = table.split('\n');
  assert.match(lines[0], /^\| Run \| CPU \|/);
  assert.match(lines[1], /^\|( ?-+ ?\|)+$/);
  assert.match(table, /\| basemap full \| 4× \| 60 \|/);
  assert.match(table, /25\.4/);
  assert.match(table, /7\.5/);
  assert.match(table, /31\.2/);
  assert.match(table, /4\.2/);
  assert.match(table, /usable, fail/);
});

test("the budget's own options are taken out of what the harness's parser reads", () => {
  assert.deepEqual(
    splitArgs(['--out', 'a.json', '--target', 'remote', '--only', 'full', '--ssh', 'u@b']),
    { own: { out: 'a.json', only: 'full' }, rest: ['--target', 'remote', '--ssh', 'u@b'] },
  );
});

const run = { name: 'basemap full', throttle: 1, query: { basemap: 'full' } };

test("a run the page could not measure is a failed row with the page's reason", async () => {
  const row = await collectRow(run, async () => ({ error: 'The map did not become idle' }));
  assert.deepEqual(row, { ...run, error: 'The map did not become idle' });
});

test('a run whose page published nothing is a failed row, and the campaign goes on', async () => {
  const row = await collectRow(run, async () => {
    throw new Error('Timeout 120000ms exceeded.\n  - waiting for function');
  });
  assert.equal(row.error, 'the page published nothing: Timeout 120000ms exceeded.');
  assert.equal(row.result, undefined);
});

test('a measured run is a row with its result', async () => {
  const row = await collectRow(run, async () => result('smooth'));
  assert.equal(row.error, undefined);
  assert.equal(row.result.tier, 'smooth');
});

test('the table shows a failed run with its reason beside the runs that measured', () => {
  const table = mapTable([
    { ...run, result: result('smooth') },
    { ...run, name: 'basemap quiet', error: 'no WebGL' },
  ]);
  const lines = table.split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[3], /^\| basemap quiet \| 1× \|( – \|)+ failed: no WebGL \|$/);
  assert.equal(lines[3].split('|').length, lines[0].split('|').length);
  assert.equal(passes(undefined), false);
});
