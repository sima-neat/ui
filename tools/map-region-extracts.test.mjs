// Which extract the map region command cuts each shape from
// (projects/neat-ui/bin/map-region/extracts.mjs), against a small Geofabrik index, and the bounds
// of an `.osm.pbf` file's header (osm-pbf.mjs).
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { RegionError } from '../projects/neat-ui/bin/map-region/args.mjs';
import {
  fileExtract,
  geofabrikExtracts,
  groupShapes,
  polygonContains,
} from '../projects/neat-ui/bin/map-region/extracts.mjs';
import { tileRange } from '../projects/neat-ui/bin/map-region/geo.mjs';
import { osmPbfBounds } from '../projects/neat-ui/bin/map-region/osm-pbf.mjs';
import { POLY_STEP } from '../projects/neat-ui/bin/map-region/poly.mjs';
import { fixtureIndex, osmPbf, scratch } from './map-region-fixtures.mjs';

const folders = scratch();
afterEach(() => folders.cleanup());

const EXTRACTS = geofabrikExtracts(fixtureIndex());
const shape = (label, west, south, east, north) => ({ label, west, south, east, north });
const OPTIONS = {
  minzoom: 12,
  missing: (s) => `none holds ${s.label}`,
  apart: 'give one file',
};
const grouped = (shapes, options = {}) =>
  groupShapes(shapes, EXTRACTS, { ...OPTIONS, ...options }).map((group) => ({
    extract: group.extract.id,
    shapes: group.shapes.map((s) => s.label),
  }));

test('the index gives each extract its file, polygon and area', () => {
  const city = EXTRACTS.find((extract) => extract.id === 'city');
  assert.equal(city.url, 'https://download.example/country/city-latest.osm.pbf');
  assert.equal(city.name, 'The city');
  assert.equal(city.area, 1);
  assert.deepEqual(city.bounds, { west: 9, south: 48, east: 10, north: 49 });
  assert.equal(EXTRACTS.find((extract) => extract.id === 'lake').area, 96, 'less its hole');
});

test('a rectangle is inside a polygon only where no bay or hole of it cuts the rectangle', () => {
  const bay = fixtureIndex().features.find((f) => f.properties.id === 'bay').geometry
    .coordinates[0];
  assert.equal(polygonContains(bay, shape('', 15.5, 40.5, 19, 42)), true);
  assert.equal(polygonContains(bay, shape('', 15.5, 40.5, 16, 44)), true);
  assert.equal(polygonContains(bay, shape('', 18, 43, 19, 44)), false, 'in the cut corner');
  assert.equal(polygonContains(bay, shape('', 16, 41, 19, 44)), false, 'corners in, edge across');
  const lake = fixtureIndex().features.find((f) => f.properties.id === 'lake').geometry
    .coordinates[0];
  assert.equal(polygonContains(lake, shape('', 21, 41, 22, 42)), true);
  assert.equal(polygonContains(lake, shape('', 24.5, 44.5, 25, 45)), false, 'in the hole');
  assert.equal(polygonContains(lake, shape('', 23, 43, 27, 47)), false, 'around the hole');
});

test('each shape goes to the smallest extract that contains it, shapes of one extract together', () => {
  assert.deepEqual(
    grouped([
      shape('in city', 9.2, 48.2, 9.3, 48.3),
      shape('in country', 11, 47, 11.1, 47.1),
      shape('on the island', 1, 41, 1.1, 41.1),
      shape('also in city', 9.6, 48.6, 9.7, 48.7),
    ]),
    [
      { extract: 'city', shapes: ['in city', 'also in city'] },
      { extract: 'country', shapes: ['in country'] },
      { extract: 'island', shapes: ['on the island'] },
    ],
  );
  assert.deepEqual(grouped([shape('across city and country', 9.9, 48.5, 10.1, 48.6)]), [
    { extract: 'country', shapes: ['across city and country'] },
  ]);
});

test('a shape no extract contains is refused in the caller’s words', () => {
  assert.throws(
    () => grouped([shape('at sea', 50, 10, 51, 11)]),
    (error) => error instanceof RegionError && error.message === 'none holds at sea',
  );
});

test('shapes of two extracts that would share a tile are cut together from one that holds both', () => {
  // Just west of city's edge at 9°, in district, and in the same tile at zoom 12.
  const inCity = shape('in city', 9.01, 48.5, 9.02, 48.51);
  const besideCity = shape('beside city', 8.995, 48.5, 8.999, 48.51);
  assert.deepEqual(tileRange(inCity, 12).x0, tileRange(besideCity, 12).x0, 'one tile at zoom 12');
  assert.deepEqual(grouped([inCity, besideCity]), [
    { extract: 'country', shapes: ['in city', 'beside city'] },
  ]);
  // At zoom 16 their tiles are apart, so each keeps its smallest extract.
  assert.deepEqual(grouped([inCity, besideCity], { minzoom: 16 }), [
    { extract: 'city', shapes: ['in city'] },
    { extract: 'district', shapes: ['beside city'] },
  ]);
});

test('a group moved into a larger extract takes along a third group of that extract', () => {
  assert.deepEqual(
    grouped([
      shape('in city', 9.01, 48.5, 9.02, 48.51),
      shape('far in country', 11, 47, 11.1, 47.1),
      shape('beside city', 8.995, 48.5, 8.999, 48.51),
    ]),
    [{ extract: 'country', shapes: ['in city', 'far in country', 'beside city'] }],
  );
});

test('shapes that share a tile and no extract holds together are refused, naming both', () => {
  const files = [
    fileExtract('/d/west.osm.pbf', { west: 0, south: 0, east: 1, north: 1 }),
    fileExtract('/d/east.osm.pbf', { west: 1, south: 0, east: 2, north: 1 }),
  ];
  const near = [shape('--box a', 0.99, 0.5, 0.999, 0.51), shape('--box b', 1.001, 0.5, 1.01, 0.51)];
  assert.throws(
    () => groupShapes(near, files, OPTIONS),
    (error) =>
      error instanceof RegionError &&
      error.message ===
        '--box a (from west.osm.pbf) and --box b (from east.osm.pbf) share tile 12/2059/2042, and ' +
          'no extract holds both. Shapes from different extracts must not share a tile at any zoom ' +
          'from --minzoom (12) up: move them apart, raise --minzoom, or give one file.',
  );
  assert.equal(groupShapes(near, files, { ...OPTIONS, minzoom: 16 }).length, 2);
});

test('shapes of two extracts meeting on a tile edge are refused before anything is cut', () => {
  // Tile 2059's east edge at zoom 12, where the two files meet.
  const edge = (2060 * 360) / 4096 - 180;
  const files = [
    fileExtract('/d/west.osm.pbf', { west: 0, south: 0, east: edge, north: 1 }),
    fileExtract('/d/east.osm.pbf', { west: edge, south: 0, east: 2, north: 1 }),
  ];
  const a = shape('--box a', 1.03, 0.5, edge, 0.51);
  const b = shape('--box b', edge, 0.5, 1.08, 0.51);
  // By their boxes alone they share no tile; Planetiler may build tile 2060 for one or 2059 for
  // the other, as the .poly's rounding and floating point put the edge.
  assert.equal(tileRange(a, 12).x1, 2059);
  assert.equal(tileRange(b, 12).x0, 2060);
  assert.throws(
    () => groupShapes([a, b], files, OPTIONS),
    (error) =>
      error instanceof RegionError &&
      /^--box a \(from west\.osm\.pbf\) and --box b \(from east\.osm\.pbf\) share tile 12\/20(59|60)\/\d+, and no extract holds both/.test(
        error.message,
      ),
  );
  // A few centimeters off the edge on both sides, they are two cuts again.
  const westOf = shape('--box a', 1.03, 0.5, edge - 3 * POLY_STEP, 0.51);
  const eastOf = shape('--box b', edge + 3 * POLY_STEP, 0.5, 1.08, 0.51);
  assert.equal(groupShapes([westOf, eastOf], files, OPTIONS).length, 2);
});

test('a given file is the extract of the shapes inside its bounds, the smallest first', () => {
  const files = [
    fileExtract('/d/region.osm.pbf', { west: 8, south: 47, east: 11, north: 50 }),
    fileExtract('/d/city.osm.pbf', { west: 9, south: 48, east: 10, north: 49 }),
  ];
  const groups = groupShapes(
    [shape('a', 9.1, 48.1, 9.2, 48.2), shape('b', 8.1, 47.1, 8.2, 47.2)],
    files,
    OPTIONS,
  );
  assert.deepEqual(
    groups.map((group) => [group.extract.path, group.shapes.map((s) => s.label)]),
    [
      ['/d/city.osm.pbf', ['a']],
      ['/d/region.osm.pbf', ['b']],
    ],
  );
});

test('an .osm.pbf file’s header gives its bounds; a file without them is refused', async () => {
  const dir = folders.dir();
  const bounds = { west: 8.741474, south: 48.43158, east: 10.59518, north: 49.90021 };
  const file = join(dir, 'a.osm.pbf');
  writeFileSync(file, osmPbf(bounds));
  assert.deepEqual(await osmPbfBounds(file), bounds);
  const negative = { west: -71.5, south: -33.25, east: -70.25, north: -32.5 };
  writeFileSync(file, osmPbf(negative));
  assert.deepEqual(await osmPbfBounds(file), negative);

  const refused = async (content, message) => {
    writeFileSync(file, content);
    await assert.rejects(
      osmPbfBounds(file),
      (e) => e instanceof RegionError && message.test(e.message),
    );
  };
  await refused(osmPbf(null), /gives no bounds in its header/);
  await refused(Buffer.from('<?xml version="1.0"?><osm></osm>'), /is no \.osm\.pbf file/);
  await refused(Buffer.alloc(2), /ends early/);
  await assert.rejects(osmPbfBounds(join(dir, 'missing.osm.pbf')), /cannot read/);
});
