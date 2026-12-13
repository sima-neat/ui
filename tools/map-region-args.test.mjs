// The map region command's command line (projects/neat-ui/bin/map-region/args.mjs) and the kit's
// list of named regions.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { helpText, parseArgs, RegionError } from '../projects/neat-ui/bin/map-region/args.mjs';
import { aroundBox, tileRange } from '../projects/neat-ui/bin/map-region/geo.mjs';
import { loadRegions } from '../projects/neat-ui/bin/map-region/main.mjs';

const REGIONS = [
  { id: 'one', name: 'One', boxes: [[9, 48, 9.1, 48.1]] },
  {
    id: 'two',
    name: 'Two',
    boxes: [
      [1, 2, 1.1, 2.1],
      [1.2, 2, 1.3, 2.1],
    ],
  },
];
const parse = (args) => parseArgs(args, { regions: REGIONS, cwd: '/work', home: '/home/user' });
const fails = (args, message) =>
  assert.throws(
    () => parse(args),
    (error) => {
      assert.ok(error instanceof RegionError, `${error}`);
      assert.match(error.message, message);
      return true;
    },
  );

test('the defaults: the current folder, zoom 12 to 16, the cache under ~/.cache, no --osm', () => {
  const options = parse(['--name', 'area', '--box', '9.17,48.76,9.20,48.78']);
  assert.deepEqual(options, {
    name: 'area',
    shapes: [
      { label: '--box 9.17,48.76,9.20,48.78', west: 9.17, south: 48.76, east: 9.2, north: 48.78 },
    ],
    osm: [],
    out: '/work',
    minzoom: 12,
    maxzoom: 16,
    cache: '/home/user/.cache/neat-map-region',
    planetiler: null,
    terrain: false,
    terrainMaxzoom: null,
    terrainSmooth: null,
    force: false,
  });
});

test('a value may start with "-", as a western or southern coordinate does', () => {
  const { shapes } = parse([
    '--name',
    'n',
    '--box',
    '-71.06,-42.36,-71.02,-42.33',
    '--around',
    '-71,-42,10x10',
  ]);
  assert.deepEqual(
    shapes.map(({ west, south }) => [west, south]),
    [
      [-71.06, -42.36],
      [shapes[1].west, shapes[1].south],
    ],
  );
  assert.ok(shapes[1].west < -71 && shapes[1].south < -42);
});

test('every option, the paths resolved against the current folder', () => {
  const options = parse([
    '--name=area',
    '--around',
    '9.187424,48.773854,2000x1000',
    '--osm',
    'a.osm.pbf',
    '--osm',
    '/data/b.osm.pbf',
    '--out',
    'tiles',
    '--minzoom',
    '13',
    '--maxzoom',
    '15',
    '--cache',
    '../cache',
    '--planetiler',
    'bin/planetiler.jar',
    '--force',
  ]);
  assert.deepEqual(options.osm, ['/work/a.osm.pbf', '/data/b.osm.pbf']);
  assert.equal(options.out, '/work/tiles');
  assert.equal(options.cache, '/cache');
  assert.equal(options.planetiler, '/work/bin/planetiler.jar');
  assert.deepEqual([options.minzoom, options.maxzoom, options.force], [13, 15, true]);
});

test('--around is a rectangle of its sizes in meters on the ground, centered on the point', () => {
  const [shape] = parse(['--name', 'a', '--around', '9.187424,48.773854,2000x1000']).shapes;
  assert.equal(shape.label, '--around 9.187424,48.773854,2000x1000');
  assert.ok(Math.abs((shape.west + shape.east) / 2 - 9.187424) < 1e-9);
  assert.ok(Math.abs((shape.south + shape.north) / 2 - 48.773854) < 1e-9);
  // At 48.77°, a degree of longitude is 73.49 km and one of latitude 111.19 km (WGS84).
  assert.ok(Math.abs((shape.east - shape.west) * 73494 - 2000) < 1, `${shape.east - shape.west}`);
  assert.ok(
    Math.abs((shape.north - shape.south) * 111194 - 1000) < 1,
    `${shape.north - shape.south}`,
  );
  // At the equator a degree of longitude is 111.32 km.
  const equator = aroundBox(0, 0, 1000, 1000);
  assert.ok(Math.abs((equator.east - equator.west) * 111319.5 - 1000) < 0.1);
});

test('--around whose box crosses ±180 or the latitude limit says so, not that its point is wrong', () => {
  assert.throws(
    () => parse(['--name', 'a', '--around', '179.999,0,2000x2000']),
    /the box around the point crosses the antimeridian/,
  );
  assert.throws(
    () => parse(['--name', 'a', '--around', '0,85.05,2000x2000']),
    /the box around the point reaches past ±85\.05/,
  );
});

test('shapes keep the order given, and a region brings its boxes where it stands', () => {
  const { shapes } = parse([
    '--name',
    'n',
    '--box',
    '0,0,1,1',
    'two',
    '--around',
    '5,5,10x10',
    'one',
  ]);
  assert.deepEqual(
    shapes.map((shape) => shape.label),
    ['--box 0,0,1,1', 'two (box 1)', 'two (box 2)', '--around 5,5,10x10', 'one'],
  );
});

test('a region alone names the files after itself; with anything more, --name is needed', () => {
  assert.equal(parse(['one']).name, 'one');
  assert.equal(parse(['one', '--name', 'other']).name, 'other');
  fails(['one', 'two'], /--name is needed/);
  fails(['one', '--box', '0,0,1,1'], /--name is needed/);
  fails(['--box', '0,0,1,1'], /--name is needed/);
});

test('mistakes are said in words a user can act on', () => {
  fails(['--name', 'n'], /no shapes: give --box, --around or a named region/);
  fails(['nowhere'], /no region "nowhere"; the kit's regions are one, two/);
  fails(
    ['--name', 'n', '--box', '1,2,3'],
    /--box takes west,south,east,north in degrees.*got "1,2,3"/,
  );
  fails(['--name', 'n', '--box', '1,2,3,x'], /--box takes/);
  fails(['--name', 'n', '--box', '3,2,1,4'], /west must be less than east.*antimeridian/);
  fails(['--name', 'n', '--box', '1,4,3,2'], /south must be less than north/);
  fails(['--name', 'n', '--box', '-181,0,1,1'], /longitude lies outside -180 to 180/);
  fails(['--name', 'n', '--box', '0,0,1,86'], /outside ±85.051129, Web Mercator's limit/);
  fails(['--name', 'n', '--around', '9,48,2000'], /--around takes lon,lat,WIDTHxHEIGHT.*meters/);
  fails(['--name', 'n', '--around', '9,48,0x10'], /sizes must be above 0/);
  fails(['--name', 'n', '--around', '9,90,10x10'], /latitude lies outside/);
  fails(['--name', 'a/b', '--box', '0,0,1,1'], /--name takes letters.*no folder/);
  fails(
    ['--name', 'n', '--box', '0,0,1,1', '--maxzoom', '17'],
    /--maxzoom takes a whole number from 0 to 16/,
  );
  fails(['--name', 'n', '--box', '0,0,1,1', '--minzoom', '1.5'], /--minzoom takes a whole number/);
  fails(
    ['--name', 'n', '--box', '0,0,1,1', '--minzoom', '15', '--maxzoom', '14'],
    /must not be above/,
  );
  fails(['--name', 'n', '--bounds', '0,0,1,1'], /Unknown option '--bounds'.*see --help/);
  fails(['--name'], /see --help/);
});

test('--help asks for nothing else and lists the regions', () => {
  assert.deepEqual(parse(['--help']), { help: true });
  assert.deepEqual(parse(['-h', 'nowhere']), { help: true });
  const text = helpText(REGIONS);
  assert.match(text, /npx neat-map-region --name <name> \[shapes\.\.\.\]/);
  assert.match(text, /\n {2}one {34}One\n {2}two {34}Two\n/);
});

test('the kit’s regions: unique ids, valid boxes, each with an https source and how its box was found', () => {
  const regions = loadRegions();
  assert.ok(regions.length > 0);
  assert.equal(new Set(regions.map((region) => region.id)).size, regions.length);
  for (const region of regions) {
    assert.match(region.id, /^(nuscenes|nuplan)-[a-z0-9-]+$/, region.id);
    assert.ok(region.name && region.derivation, region.id);
    assert.ok(region.source.length > 0 && region.source.every((url) => url.startsWith('https://')));
    // Each region parses alone, and is no larger than a dataset's map (a few km a side).
    const { shapes } = parseArgs([region.id], { regions, cwd: '/', home: '/' });
    for (const shape of shapes) {
      const range = tileRange(shape, 16);
      assert.ok(range.x1 - range.x0 < 40 && range.y1 - range.y0 < 40, region.id);
    }
  }
});

test('the nuScenes boxes are the devkit’s maps: their south-west corners and sizes in meters', () => {
  const regions = Object.fromEntries(loadRegions().map((region) => [region.id, region]));
  // From nuscenes-devkit's map_api.py: origin (lat, lon) and [width, height] in meters.
  const maps = {
    'nuscenes-boston-seaport': [42.336849169438615, -71.05785369873047, 2979.5, 2118.1],
    'nuscenes-singapore-one-north': [1.2882100868743724, 103.78475189208984, 1585.6, 2025.0],
    'nuscenes-singapore-queenstown': [1.2782562240223188, 103.76741409301758, 3228.6, 3687.1],
    'nuscenes-singapore-holland-village': [1.2993652317780957, 103.78217697143555, 2808.3, 2922.9],
  };
  for (const [id, [lat, lon, width, height]] of Object.entries(maps)) {
    const [[west, south, east, north]] = regions[id].boxes;
    assert.ok(west <= lon && lon - west < 1e-6 && south <= lat && lat - south < 1e-6, id);
    const meters = 6378137 * (Math.PI / 180);
    assert.ok(Math.abs((north - lat) * meters - height) < 0.2, id);
    assert.ok(Math.abs((east - lon) * meters * Math.cos((lat * Math.PI) / 180) - width) < 0.2, id);
  }
});

test('--terrain is opt-in; --terrain-maxzoom takes 13 to 17 and defaults to 15', () => {
  const plain = parse(['--name', 'a', '--box', '0,0,1,1']);
  assert.deepEqual([plain.terrain, plain.terrainMaxzoom], [false, null]);
  const on = parse(['--name', 'a', '--box', '0,0,1,1', '--terrain']);
  assert.deepEqual([on.terrain, on.terrainMaxzoom], [true, 15]);
  const high = parse(['--name', 'a', '--box', '0,0,1,1', '--terrain', '--terrain-maxzoom', '17']);
  assert.equal(high.terrainMaxzoom, 17);
  for (const bad of ['12', '18', '1.5', 'x']) {
    fails(
      ['--name', 'a', '--box', '0,0,1,1', '--terrain', '--terrain-maxzoom', bad],
      /--terrain-maxzoom takes a whole number from 13 to 17/,
    );
  }
  fails(['--name', 'a', '--box', '0,0,1,1', '--terrain-maxzoom', '14'], /needs --terrain/);
  fails(
    ['--name', 'a', '--box', '0,0,1,1', '--minzoom', '16', '--terrain', '--terrain-maxzoom', '15'],
    /--terrain-maxzoom \(15\) must not be below --minzoom \(16\)/,
  );
  assert.match(helpText(REGIONS), /--terrain\b/);
  assert.match(helpText(REGIONS), /--terrain-maxzoom/);
});

test('--terrain-smooth takes 0 to 50 meters, 5 by default, and needs --terrain', () => {
  const box = ['--name', 'a', '--box', '0,0,1,1'];
  assert.equal(parse([...box, '--terrain']).terrainSmooth, 5);
  assert.equal(parse([...box, '--terrain', '--terrain-smooth', '0']).terrainSmooth, 0);
  assert.equal(parse([...box, '--terrain', '--terrain-smooth', '2.5']).terrainSmooth, 2.5);
  assert.equal(parse([...box, '--terrain', '--terrain-smooth', '50']).terrainSmooth, 50);
  for (const bad of ['51', '-1', 'x', '', '1e3', '.5']) {
    fails(
      [...box, '--terrain', '--terrain-smooth', bad],
      /--terrain-smooth takes a number of meters from 0 to 50/,
    );
  }
  fails([...box, '--terrain-smooth', '5'], /--terrain-smooth needs --terrain/);
  assert.match(helpText(REGIONS), /--terrain-smooth <m>/);
});
