import { isDevMode } from '@angular/core';
import { ɵGRID_ALPHA as GRID_ALPHA, type ɵLabelLook as LabelLook } from '@sima-palette/ui';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { gridImage } from './grid-image';
import { FakeImageData } from './image-data.testing';
import type { NeatMapGrid } from './model';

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
  /** The problems one map has said. */
  let said: Set<string>;
  const image = (g: NeatMapGrid, look = LOOK) => gridImage(g, look, said);
  const messages = () => warn.mock.calls.map(([message]) => message as string);

  beforeEach(() => {
    vi.stubGlobal('ImageData', FakeImageData);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    said = new Set();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    warn.mockRestore();
  });

  it('is a pixel per cell, row 0 at the top, in the label’s color', () => {
    const drawn = image(grid())!;
    expect([drawn.width, drawn.height]).toEqual([3, 2]);
    expect(drawn.data.length).toBe(24);
  });

  it('tints a cell as opaque as its value times the grids’ alpha, and leaves 0 clear', () => {
    const data = image(grid())!.data;
    const pixel = (i: number) => [...data.slice(4 * i, 4 * i + 4)];
    expect(pixel(0)).toEqual([0, 0, 0, 0]);
    expect(pixel(1)).toEqual([255, 128, 0, Math.round(128 * GRID_ALPHA)]);
    expect(pixel(2)).toEqual([255, 128, 0, Math.round(255 * GRID_ALPHA)]);
    expect(pixel(3)).toEqual([0, 0, 0, 0]);
  });

  it('is none where the color does not resolve to numbers, said once per label in dev mode', () => {
    expect(isDevMode()).toBe(true);
    const unresolved = { ...LOOK, color: 'var(--nowhere)', rgb: null };
    expect(image(grid(), unresolved)).toBeNull();
    expect(image(grid(), unresolved)).toBeNull();
    expect(messages()).toEqual([
      'neat-map: a grid of "drivable" is drawn as nothing: its label’s color (var(--nowhere)) does not resolve to numbers',
    ]);
  });

  it('draws a grid whose cells do not fill it as nothing, said once per label in dev mode', () => {
    expect(isDevMode()).toBe(true);
    expect(image(grid({ label: 'short', cells: new Uint8Array(5) }))).toBeNull();
    expect(image(grid({ label: 'short', cells: new Uint8Array(5) }))).toBeNull();
    expect(image(grid({ label: 'short', cells: new Uint8Array(7) }))).toBeNull();
    expect(messages()).toEqual([
      'neat-map: a grid of "short" is drawn as nothing: its cells hold 5 values, not columns × rows = 6',
    ]);
  });

  it('draws a grid without whole columns and rows as nothing', () => {
    for (const [columns, rows] of [
      [0, 2],
      [3, -1],
      [1.5, 4],
      [Number.NaN, 2],
    ]) {
      expect(image(grid({ label: 'sizes', columns, rows }))).toBeNull();
    }
    expect(messages()).toEqual([
      'neat-map: a grid of "sizes" is drawn as nothing: its columns and rows (0 × 2) are not whole numbers above 0',
    ]);
  });

  it('draws a grid whose bounds are outside the world as nothing, said once as it moves', () => {
    const outside = [
      { ...BOUNDS, west: Number.NaN },
      { ...BOUNDS, north: Number.POSITIVE_INFINITY },
      { ...BOUNDS, south: 49.1, north: 49 },
      { ...BOUNDS, west: 8.1, east: 8 },
      { ...BOUNDS, north: 86 },
      { ...BOUNDS, south: -90 },
      { ...BOUNDS, west: -180, east: 181 },
      // Too small for MapLibre's deepest tile: 0.3 m a side.
      { west: 8, south: 49, east: 8 + 360 / 2 ** 27, north: 49 + 360 / 2 ** 27 },
    ];
    for (const bounds of outside) {
      expect(image(grid({ label: 'outside', bounds }))).toBeNull();
    }
    expect(messages()).toHaveLength(1);
    expect(messages()[0]).toContain(
      'a grid of "outside" is drawn as nothing: its bounds (west NaN',
    );
  });

  it('says each label’s kind of problem once: another label or another kind is said too', () => {
    image(grid({ label: 'a', cells: new Uint8Array(1) }));
    image(grid({ label: 'b', cells: new Uint8Array(1) }));
    image(grid({ label: 'a', bounds: { ...BOUNDS, north: 89 } }));
    image(grid({ label: 'a', cells: new Uint8Array(2) }));
    expect(messages().map((m) => m.slice(0, 48))).toEqual([
      'neat-map: a grid of "a" is drawn as nothing: its',
      'neat-map: a grid of "b" is drawn as nothing: its',
      'neat-map: a grid of "a" is drawn as nothing: its',
    ]);
    expect(messages()[2]).toContain('its bounds');
  });

  it('keeps each map’s record apart: another map says the same problem again', () => {
    const short = grid({ label: 'short', cells: new Uint8Array(5) });
    gridImage(short, LOOK, said);
    gridImage(short, LOOK, new Set());
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('draws a grid across the antimeridian, or on another copy of the world', () => {
    for (const [west, east] of [
      [179.9, 180.05],
      [179.9, 180.1],
      [-180.1, -179.9],
      [530, 545],
    ]) {
      expect(
        image(grid({ bounds: { ...BOUNDS, west, east } })),
        `${west} to ${east}`,
      ).not.toBeNull();
    }
    expect(warn).not.toHaveBeenCalled();
  });
  it('gives the last image back for the same cells array, size and color, and else a new one', () => {
    const g = grid();
    const first = image(g)!;
    const last = { image: first, cells: g.cells, rgb: LOOK.rgb! };
    // A new grid object over the same cells, at new bounds: what a live frame gives.
    expect(gridImage({ ...g, bounds: { ...BOUNDS, west: 7.9 } }, LOOK, said, last)).toBe(first);
    const equalCells = gridImage({ ...g, cells: new Uint8Array(g.cells) }, LOOK, said, last);
    expect(equalCells).not.toBe(first);
    expect(Array.from(equalCells!.data)).toEqual(Array.from(first.data));
    expect(gridImage({ ...g, columns: 2, rows: 3 }, LOOK, said, last)).not.toBe(first);
    const red = { ...LOOK, rgb: [1, 0, 0] as const };
    expect(gridImage(g, red, said, last)).not.toBe(first);
  });

  it('gives no image back for a grid it can no longer draw, though its cells are the same', () => {
    const g = grid();
    const last = { image: image(g)!, cells: g.cells, rgb: LOOK.rgb! };
    const outside = { ...g, bounds: { ...BOUNDS, north: 90 } };
    expect(gridImage(outside, LOOK, said, last)).toBeNull();
    expect(gridImage(g, { ...LOOK, rgb: null }, said, last)).toBeNull();
  });
});
