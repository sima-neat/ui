// The terrain's smoothing (projects/neat-ui/bin/map-region/smooth.mjs): Terrarium's heights, the
// blur, and tiles smoothed with their neighbors so no seam shows. The tiles' codec is a stand-in
// that keeps images as they are, so these tests are about the heights; the main tests cut real
// WebP tiles through the command.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zxyToTileId } from 'pmtiles';
import {
  blurField,
  HEIGHT_STEP,
  metersPerPixel,
  smoothTiles,
  terrariumHeights,
  terrariumPixels,
} from '../projects/neat-ui/bin/map-region/smooth.mjs';

const close = (actual, expected, within, what) =>
  assert.ok(
    Math.abs(actual - expected) <= within,
    `${what}: ${actual}, not ${expected} ± ${within}`,
  );

test('Terrarium round-trips heights to the step, below sea level and up a mountain', () => {
  const heights = Float64Array.from([0, 200.04, 200.06, -10.5, 4807.81, -32768, 40000]);
  const back = terrariumHeights(terrariumPixels(heights));
  const expected = [0, 200, 200.1, -10.5, 4807.8, -32768, 32768 - 1 / 256];
  expected.forEach((meters, i) => close(back[i], meters, 1 / 256, `height ${i}`));
  const pixels = terrariumPixels(heights);
  assert.ok(
    [3, 7, 11].every((alpha) => pixels[alpha] === 255),
    'every pixel is opaque',
  );
  assert.equal(HEIGHT_STEP, 0.1);
});

test("a tile's pixel covers the ground of Web Mercator at its latitude", () => {
  close(metersPerPixel(0, 0, 512), 78271.517, 0.001, 'zoom 0 at the equator');
  close(metersPerPixel(14, 48.77, 512), 3.15, 0.01, 'zoom 14 at Stuttgart');
});

test('a blur keeps level ground level, also beside a place with no height', () => {
  const width = 9;
  const field = new Float64Array(width * width).fill(300);
  for (let y = 0; y < width; y++) field[y * width] = NaN;
  const blurred = blurField(field, width, width, 1.5);
  for (let i = 0; i < field.length; i++) {
    if (i % width === 0) assert.ok(Number.isNaN(blurred[i]), 'a place with no height keeps none');
    else close(blurred[i], 300, 1e-9, `place ${i}`);
  }
});

test('a blur eases a step evenly on both sides and keeps a slope as it is', () => {
  const width = 21;
  const step = new Float64Array(width * width);
  const slope = new Float64Array(width * width);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      step[y * width + x] = x < 10 ? 0 : 10;
      slope[y * width + x] = 2 * x;
    }
  }
  const eased = blurField(step, width, width, 1);
  const row = 10 * width;
  close(eased[row + 9] + eased[row + 10], 10, 1e-9, 'the two sides of the step');
  assert.ok(eased[row + 9] > 0 && eased[row + 10] < 10);
  close(eased[row + 2], 0, 1e-6, 'away from the step');
  const kept = blurField(slope, width, width, 2);
  close(kept[row + 10], 20, 1e-9, 'a slope in the middle');
});

/** The stand-in codec: a tile's data is its image, as `decode` gives one and `encode` takes one. */
const sameCodec = { decode: async (image) => image, encode: async (image) => image };

/** A Terrarium tile of `size` px at `zoom`/`x`/`y`, its heights `heightAt(px, py)`. */
function tile(zoom, x, y, size, heightAt) {
  const heights = new Float64Array(size * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) heights[py * size + px] = heightAt(px, py);
  }
  return {
    tileId: zxyToTileId(zoom, x, y),
    data: { data: terrariumPixels(heights), width: size, height: size },
  };
}

const heightsOf = (tile) => terrariumHeights(tile.data.data);

test('tiles are smoothed with their neighbors: a step on the edge between two is eased as in one', async () => {
  // Two tiles side by side at zoom 15 (a 32 px tile's pixel is about 16 m there), the ground
  // stepping up at the edge between them; blurred by 20 m, about 1.2 px.
  const size = 32;
  const left = tile(15, 17000, 11000, size, () => 100);
  const right = tile(15, 17001, 11000, size, () => 130);
  const lines = [];
  const smoothed = await smoothTiles([left, right], {
    meters: 20,
    codec: sameCodec,
    log: (line) => lines.push(line),
  });
  assert.deepEqual(
    smoothed.map((t) => t.tileId),
    [left.tileId, right.tileId],
    'in the order given',
  );
  const [a, b] = smoothed.map(heightsOf);
  const row = 5 * size;
  const lastOfLeft = a[row + size - 1];
  const firstOfRight = b[row];
  assert.ok(lastOfLeft > 100 && firstOfRight < 130, 'both sides of the edge are eased');
  close(lastOfLeft - 100, 130 - firstOfRight, HEIGHT_STEP, 'evenly, as a step inside one tile');
  close(a[row], 100, HEIGHT_STEP, "the left tile's far side is as it was");
  assert.match(lines.join('\n'), /^Smoothed the terrain at zoom 15 by 20 m: 2 tiles in \d+\.\d s$/);
});

test("a tile's edge with no neighbor is not pulled toward 0", async () => {
  const size = 16;
  const lone = tile(15, 17000, 11000, size, () => 250);
  const [smoothed] = await smoothTiles([lone], { meters: 30, codec: sameCodec, log: () => {} });
  for (const height of heightsOf(smoothed)) close(height, 250, HEIGHT_STEP, 'an edge pixel');
});

test('a zoom whose blur is under 0.3 px keeps its tiles as they are', async () => {
  // At zoom 10 a 16 px tile's pixel is about 1.6 km: 5 m is nothing there.
  const coarse = tile(10, 531, 357, 16, (px) => px);
  const [kept] = await smoothTiles([coarse], { meters: 5, codec: sameCodec, log: () => {} });
  assert.equal(kept.data, coarse.data);
});
