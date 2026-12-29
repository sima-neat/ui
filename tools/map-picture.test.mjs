import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ENCODING,
  LOOK,
  openProblem,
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

/** The README of the showcase's tiles, which says how the picture was drawn, on one line. */
const README = readFileSync(
  new URL('../projects/showcase/public/map/README.md', import.meta.url),
  'utf8',
).replace(/\s+/g, ' ');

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
      String.raw`src: 'map/showcase-picture\.webp',\s*bounds: \{ ` +
        `west: ${number}, south: ${number}, east: ${number}, north: ${number} \\}`,
    ),
  );
  assert.ok(written, 'area.ts holds AREA_PICTURE with its src and bounds');
  assert.deepEqual(written.slice(1).map(Number), [
    bounds.west,
    bounds.south,
    bounds.east,
    bounds.north,
  ]);
  // The repo's own path to it, whatever the platform's separator (`\` on Windows).
  const fromRoot = relative(fileURLToPath(new URL('..', import.meta.url)), OUTPUT);
  assert.equal(fromRoot.split(sep).join('/'), 'projects/showcase/public/map/showcase-picture.webp');
});

test('rounds to six decimals', () => {
  assert.deepEqual(roundBounds({ west: 9.1777128821, south: -48.7674536474 }), {
    west: 9.177713,
    south: -48.767454,
  });
});

test('is described in the README of the tiles as it draws: the view, the look, the encoding, the bounds', () => {
  const { center, zoom, size } = PICTURE;
  const { west, south, east, north } = roundBounds(pictureBounds(PICTURE));
  for (const said of [
    `\`${LOOK.basemap}\` with \`basemapLabels\` \`${LOOK.basemapLabels}\``,
    `centered on the middle of the area (${center.lon}, ${center.lat})`,
    `sets the map's \`zoom\` to ${zoom}`,
    `${size} × ${size} CSS px`,
    `quality ${ENCODING.quality} at effort ${ENCODING.effort}`,
    `west ${west}, south ${south}, east ${east}, north ${north}`,
  ]) {
    assert.ok(README.includes(said), `the README says: ${said}`);
  }
});

test('says what to do when the dev server is not there, and the first line of another error', () => {
  const address = 'http://localhost:4200/capture/map/looks';
  const refused = new Error(
    `page.goto: net::ERR_CONNECTION_REFUSED at ${address}\nCall log:\n  - navigating`,
  );
  assert.equal(
    openProblem(refused, address),
    `No dev server answers at ${address}: start it with \`npx ng serve showcase\`, or pass ` +
      '--url with its address',
  );
  const other = new Error('page.goto: net::ERR_NAME_NOT_RESOLVED at http://x/\nCall log:');
  assert.equal(
    openProblem(other, 'http://x/'),
    'Could not open http://x/: page.goto: net::ERR_NAME_NOT_RESOLVED at http://x/',
  );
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
