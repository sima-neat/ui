import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ENCODING,
  LOOK,
  OUTPUT,
  parseArgs,
  PICTURE,
  pictureBounds,
  roundBounds,
  viewProblem,
} from './map-picture.mjs';

/** The examples' area, where `AREA_PICTURE` is written. */
const AREA = readFileSync(
  new URL('../projects/showcase/src/app/examples/map/area.ts', import.meta.url),
  'utf8',
);

test('computes the bounds MapLibre shows for the view', () => {
  // `map.getBounds()` of MapLibre 6.22 in Chrome, for a 1024 px square canvas at this view.
  const maplibre = {
    west: 9.1777128821048,
    south: 48.76745364740296,
    east: 9.197135117894447,
    north: 48.780253536755566,
  };
  const ours = pictureBounds(PICTURE);
  for (const edge of Object.keys(maplibre)) {
    assert.ok(Math.abs(ours[edge] - maplibre[edge]) < 1e-9, `${edge}: ${ours[edge]}`);
  }
});

test('puts the center in the middle: the same longitude each side, and more latitude north', () => {
  const { west, east, south, north } = pictureBounds(PICTURE);
  assert.ok(Math.abs((west + east) / 2 - PICTURE.center.lon) < 1e-12);
  // Web Mercator stretches toward the pole, so the north half spans fewer degrees.
  assert.ok(north - PICTURE.center.lat < PICTURE.center.lat - south);
  const twice = pictureBounds({ ...PICTURE, size: 2 * PICTURE.size });
  assert.ok(Math.abs(twice.east - twice.west - 2 * (east - west)) < 1e-9);
});

test('gives the bounds the examples’ AREA_PICTURE holds, and its address is the output', () => {
  const bounds = roundBounds(pictureBounds(PICTURE));
  const number = String.raw`([\d.]+)`;
  const written = AREA.match(
    new RegExp(
      String.raw`url: 'map/showcase-picture\.webp',\s*bounds: \{ ` +
        `west: ${number}, south: ${number}, east: ${number}, north: ${number} \\}`,
    ),
  );
  assert.ok(written, 'area.ts holds AREA_PICTURE with its url and bounds');
  assert.deepEqual(written.slice(1).map(Number), [
    bounds.west,
    bounds.south,
    bounds.east,
    bounds.north,
  ]);
  assert.match(OUTPUT, /projects\/showcase\/public\/map\/showcase-picture\.webp$/);
});

test('rounds to six decimals', () => {
  assert.deepEqual(roundBounds({ west: 9.1777128821, south: -48.7674536474 }), {
    west: 9.177713,
    south: -48.767454,
  });
});

test('encodes lossy at its smallest effort', () => {
  assert.deepEqual(ENCODING, { quality: 75, effort: 6 });
});

test('reads its options: the dev server, the output and the browser', () => {
  assert.deepEqual(parseArgs([]), {
    url: 'http://localhost:4200',
    out: OUTPUT,
    channel: 'chrome',
  });
  assert.deepEqual(
    parseArgs(['--url', 'http://127.0.0.1:4311/', '--out', 'p.webp', '--channel', 'chromium']),
    { url: 'http://127.0.0.1:4311', out: 'p.webp', channel: 'chromium' },
  );
  assert.throws(() => parseArgs(['--url']), /--url needs a value/);
  assert.throws(() => parseArgs(['--zoom', '16']), /unknown option --zoom/);
});

test('takes the map only in the picture’s view, and names what differs otherwise', () => {
  const view = { ...LOOK, center: { ...PICTURE.center }, zoom: PICTURE.zoom };
  assert.deepEqual(LOOK, { basemap: 'full', basemapLabels: 'none' });
  assert.equal(viewProblem(view), null);
  // The Looks example's own view, as a renamed field would leave it: its first look and its center.
  const looks = { basemap: 'full', basemapLabels: 'auto', center: { lat: 48.77866, lon: 9.17793 } };
  assert.equal(
    viewProblem({ ...looks, zoom: 16 }),
    'The map shows basemapLabels auto, not none; center 48.77866, 9.17793, not 48.773854, ' +
      "9.187424; zoom 16, not 15.178, not the picture's view: has the Looks example's `looks` or " +
      '`center` been renamed?',
  );
  assert.match(
    viewProblem({ ...view, basemap: 'quiet' }),
    /^The map shows basemap quiet, not full,/,
  );
  assert.match(viewProblem({ ...view, center: undefined }), /center undefined, undefined/);
  assert.equal(viewProblem({ ...view, zoom: PICTURE.zoom + 1e-12 }), null);
});
