/*
 * A grid's cells as the image the map lays over its bounds, by the bird's-eye view's rule: a pixel
 * per cell in the label's color, as opaque as the cell's value (0 to 255) times the grids' alpha,
 * a cell of 0 clear. A grid the map cannot place (cells that do not fill it, bounds outside the
 * world) is drawn as nothing and said in dev mode, once per map, label and kind of problem, never
 * thrown for: a half-built frame still draws what it can.
 */
import { isDevMode } from '@angular/core';
import { ɵGRID_ALPHA as GRID_ALPHA, type ɵLabelLook as LabelLook } from '@sima-palette/ui';

import { MAX_LATITUDE } from './mercator';
import type { NeatMapGrid } from './model';

/** An image `gridImage` made, with the cells and the color it was made from. */
export interface GridPicture {
  readonly image: ImageData;
  readonly cells: Uint8Array;
  readonly rgb: NonNullable<LabelLook['rgb']>;
}

/** What keeps a grid from being drawn; a label's problem of one kind is said once per map. */
type ProblemKind = 'sizes' | 'cells' | 'bounds';

/** Why `grid` cannot be drawn, as its kind and the words with its values; null where it can. */
function problemOf({ columns, rows, cells, bounds }: NeatMapGrid): [ProblemKind, string] | null {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns <= 0 || rows <= 0) {
    return ['sizes', `its columns and rows (${columns} × ${rows}) are not whole numbers above 0`];
  }
  if (cells.length !== columns * rows) {
    return [
      'cells',
      `its cells hold ${cells.length} values, not columns × rows = ${columns * rows}`,
    ];
  }
  const { west, south, east, north } = bounds;
  const onMap = (lat: number) => Math.abs(lat) <= MAX_LATITUDE;
  if (
    ![west, south, east, north].every(Number.isFinite) ||
    !(west < east && south < north && onMap(south) && onMap(north))
  ) {
    return [
      'bounds',
      `its bounds (west ${west}, south ${south}, east ${east}, north ${north}) are outside the ` +
        `world: west below east, south below north, latitudes within ±${MAX_LATITUDE}`,
    ];
  }
  return null;
}

/**
 * `grid`'s image, row 0 at the top (north), in `look`'s color; null where the color does not parse
 * or the grid cannot be drawn. That is said in dev mode once per label and kind of problem, its
 * first values in the words, so a grid that moves with bad bounds is not said every frame: `said`
 * is the record of one map, which it keeps for its life.
 *
 * `last`, the image made for the same grid a frame before, is given back while its cells are the
 * same array, its size and its color the same: a frame of a live app is a new object each time,
 * and a new image would be a new texture for MapLibre on every frame. So cells are new only in a
 * new array, as `NeatMapGrid` says.
 */
export function gridImage(
  grid: NeatMapGrid,
  look: LabelLook,
  said: Set<string>,
  last?: GridPicture,
): ImageData | null {
  const problem = problemOf(grid);
  if (problem) {
    const [kind, words] = problem;
    const key = `${kind} ${grid.label}`;
    if (isDevMode() && !said.has(key)) {
      said.add(key);
      console.warn(`neat-map: a grid of "${grid.label}" is drawn as nothing: ${words}`);
    }
    return null;
  }
  if (!look.rgb) return null;
  const { columns, rows, cells } = grid;
  if (
    last?.cells === cells &&
    last.image.width === columns &&
    last.image.height === rows &&
    last.rgb.every((value, i) => value === look.rgb?.[i])
  ) {
    return last.image;
  }
  const [red, green, blue] = look.rgb;
  const data = new Uint8ClampedArray(4 * columns * rows);
  for (let i = 0; i < cells.length; i++) {
    const value = cells[i];
    if (value === 0) continue;
    const o = 4 * i;
    data[o] = red * 255;
    data[o + 1] = green * 255;
    data[o + 2] = blue * 255;
    data[o + 3] = value * GRID_ALPHA;
  }
  return new ImageData(data, columns, rows);
}
