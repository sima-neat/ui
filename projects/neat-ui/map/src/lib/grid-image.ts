/*
 * A grid's cells as the image the map lays over its bounds, by the bird's-eye view's rule: a pixel
 * per cell in the label's color, as opaque as the cell's value (0 to 255) times the grids' alpha,
 * a cell of 0 clear. A grid the map cannot place (cells that do not fill it, bounds outside the
 * world) is drawn as nothing and said once in dev mode, never thrown for: a half-built frame still
 * draws what it can.
 */
import { isDevMode } from '@angular/core';
import { ɵGRID_ALPHA as GRID_ALPHA, type ɵLabelLook as LabelLook } from '@sima-palette/ui';

import { MAX_LATITUDE } from './mercator';
import type { NeatMapGrid } from './model';

/** The problems already said, so each is said once however often the frame comes. */
const said = new Set<string>();

/** Why `grid` cannot be drawn, or null where it can. */
function problemOf({ columns, rows, cells, bounds }: NeatMapGrid): string | null {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns <= 0 || rows <= 0) {
    return `its columns and rows (${columns} × ${rows}) are not whole numbers above 0`;
  }
  if (cells.length !== columns * rows) {
    return `its cells hold ${cells.length} values, not columns × rows = ${columns * rows}`;
  }
  const { west, south, east, north } = bounds;
  const onMap = (lat: number) => Math.abs(lat) <= MAX_LATITUDE;
  if (
    ![west, south, east, north].every(Number.isFinite) ||
    !(west < east && south < north && onMap(south) && onMap(north))
  ) {
    return (
      `its bounds (west ${west}, south ${south}, east ${east}, north ${north}) are outside the ` +
      `world: west below east, south below north, latitudes within ±${MAX_LATITUDE}`
    );
  }
  return null;
}

/**
 * `grid`'s image, row 0 at the top (north), in `look`'s color; null where the color does not parse
 * or the grid cannot be drawn (said once in dev mode).
 */
export function gridImage(grid: NeatMapGrid, look: LabelLook): ImageData | null {
  const problem = problemOf(grid);
  if (problem) {
    const message = `neat-map: a grid of "${grid.label}" is drawn as nothing: ${problem}`;
    if (isDevMode() && !said.has(message)) {
      said.add(message);
      console.warn(message);
    }
    return null;
  }
  if (!look.rgb) return null;
  const [red, green, blue] = look.rgb;
  const { columns, rows, cells } = grid;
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
