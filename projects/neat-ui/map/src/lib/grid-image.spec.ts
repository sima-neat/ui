import { isDevMode } from '@angular/core';
import { ɵGRID_ALPHA as GRID_ALPHA, type ɵLabelLook as LabelLook } from '@sima-palette/ui';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { gridImage } from './grid-image';
import type { NeatMapGrid } from './model';

/**
 * jsdom has no `ImageData`: a stand-in with the browser's constructor and its check that the data
 * holds four bytes for every pixel.
 */
class FakeImageData {
  constructor(
    readonly data: Uint8ClampedArray,
    readonly width: number,
    readonly height: number,
  ) {
    if (data.length !== 4 * width * height)
      throw new RangeError('The data is not 4 × width × height');
  }
}

const LOOK: LabelLook = { color: 'the-color', rgb: [1, 0.5, 0], style: null, width: 2 };
const BOUNDS = { west: 8, south: 49, east: 8.1, north: 49.1 };

const grid = (over: Partial<NeatMapGrid> = {}): NeatMapGrid => ({
  label: 'drivable',
  cells: new Uint8Array([0, 128, 255, 0, 0, 0]),
  columns: 3,
  rows: 2,
  bounds: BOUNDS,
  ...over,
});

describe('gridImage', () => {
  let warn: MockInstance<typeof console.warn>;

  beforeEach(() => {
    vi.stubGlobal('ImageData', FakeImageData);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    warn.mockRestore();
  });

  it('is a pixel per cell, row 0 at the top, in the label’s color', () => {
    const image = gridImage(grid(), LOOK)!;
    expect([image.width, image.height]).toEqual([3, 2]);
    expect(image.data.length).toBe(24);
  });

  it('tints a cell as opaque as its value times the grids’ alpha, and leaves 0 clear', () => {
    const data = gridImage(grid(), LOOK)!.data;
    const pixel = (i: number) => [...data.slice(4 * i, 4 * i + 4)];
    expect(pixel(0)).toEqual([0, 0, 0, 0]);
    expect(pixel(1)).toEqual([255, 128, 0, Math.round(128 * GRID_ALPHA)]);
    expect(pixel(2)).toEqual([255, 128, 0, Math.round(255 * GRID_ALPHA)]);
    expect(pixel(3)).toEqual([0, 0, 0, 0]);
  });

  it('is none where the color does not parse, without a word', () => {
    expect(gridImage(grid(), { ...LOOK, rgb: null })).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('draws a grid whose cells do not fill it as nothing, said once in dev mode', () => {
    expect(isDevMode()).toBe(true);
    const short = grid({ label: 'short', cells: new Uint8Array(5) });
    expect(gridImage(short, LOOK)).toBeNull();
    expect(gridImage(short, LOOK)).toBeNull();
    expect(gridImage(grid({ label: 'short', cells: new Uint8Array(7) }), LOOK)).toBeNull();
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      'neat-map: a grid of "short" is drawn as nothing: its cells hold 5 values, not columns × rows = 6',
      'neat-map: a grid of "short" is drawn as nothing: its cells hold 7 values, not columns × rows = 6',
    ]);
  });

  it('draws a grid without whole columns and rows as nothing', () => {
    for (const [columns, rows] of [
      [0, 2],
      [3, -1],
      [1.5, 4],
      [Number.NaN, 2],
    ]) {
      expect(gridImage(grid({ label: 'sizes', columns, rows }), LOOK)).toBeNull();
    }
    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn.mock.calls[0][0]).toContain(
      'its columns and rows (0 × 2) are not whole numbers above 0',
    );
  });

  it('draws a grid whose bounds are outside the world as nothing', () => {
    const outside = [
      { ...BOUNDS, west: Number.NaN },
      { ...BOUNDS, north: Number.POSITIVE_INFINITY },
      { ...BOUNDS, south: 49.1, north: 49 },
      { ...BOUNDS, west: 8.1, east: 8 },
      { ...BOUNDS, north: 86 },
      { ...BOUNDS, south: -90 },
    ];
    for (const bounds of outside) {
      expect(gridImage(grid({ label: 'outside', bounds }), LOOK)).toBeNull();
    }
    expect(warn).toHaveBeenCalledTimes(outside.length);
    expect(warn.mock.calls[0][0]).toContain('is drawn as nothing: its bounds');
  });

  it('draws a grid across the antimeridian, its east past 180', () => {
    const across = grid({ bounds: { west: 179.9, south: 49, east: 180.1, north: 49.1 } });
    expect(gridImage(across, LOOK)).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });
});
