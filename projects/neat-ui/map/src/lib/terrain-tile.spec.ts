import { describe, expect, it } from 'vitest';

import { mercatorX, mercatorY } from './mercator';
import {
  type TerrainTile,
  terrainTileOf,
  tileCopyX,
  tileMatrix,
  tilePixelsPerCssPixel,
} from './terrain-tile';
import { KARLSRUHE } from './webgl.testing';

/** Where `matrix` (column-major, flat) puts a position, as clip space x, y. */
const clip = (matrix: ArrayLike<number>, x: number, y: number): [number, number] => {
  const w = matrix[3] * x + matrix[7] * y + matrix[15];
  return [
    (matrix[0] * x + matrix[4] * y + matrix[12]) / w,
    (matrix[1] * x + matrix[5] * y + matrix[13]) / w,
  ];
};

/** The tile at `z` that holds Karlsruhe. */
const karlsruheTile = (z: number): TerrainTile => ({
  x: Math.floor(mercatorX(KARLSRUHE.lon) * 2 ** z),
  y: Math.floor(mercatorY(KARLSRUHE.lat) * 2 ** z),
  z,
});

describe('a terrain tile’s matrix', () => {
  for (const z of [0, 14, 18]) {
    it(`maps the tile’s south-west corner to (-1, -1), its north-east to (1, 1), at z ${z}`, () => {
      const tile = karlsruheTile(z);
      const ox = mercatorX(KARLSRUHE.lon);
      const oy = mercatorY(KARLSRUHE.lat);
      const matrix = tileMatrix(tile, ox, oy, new Float32Array(16));
      const size = 1 / 2 ** z;
      const west = tile.x * size;
      const north = tile.y * size;
      // Positions relative to the origin, as the layers give them; Mercator y grows south.
      const at = (x: number, y: number) => clip(matrix, x - ox, y - oy);
      const [swX, swY] = at(west, north + size);
      const [neX, neY] = at(west + size, north);
      const [cX, cY] = at(west + size / 2, north + size / 2);
      const [nwX, nwY] = at(west, north);
      expect(swX).toBeCloseTo(-1, 5);
      expect(swY).toBeCloseTo(-1, 5);
      expect(neX).toBeCloseTo(1, 5);
      expect(neY).toBeCloseTo(1, 5);
      expect(cX).toBeCloseTo(0, 5);
      expect(cY).toBeCloseTo(0, 5);
      expect(nwX).toBeCloseTo(-1, 5);
      expect(nwY).toBeCloseTo(1, 5);
    });
  }

  it('places a position of the tile’s copy of the world, a wrap of 1 one world east', () => {
    const tile = { x: 0, y: 0, z: 0, wrap: 1 };
    // The origin on the world east of the first: the tile's own copy.
    const own = tileMatrix(tile, 1.25, 0.5, new Float32Array(16));
    expect(clip(own, 0, 0)).toEqual([-0.5, 0]);
    // The same origin on the first world lies a world west of the tile, 2 clip units a world.
    const west = tileMatrix(tile, 0.25, 0.5, new Float32Array(16));
    expect(clip(west, 0, 0)).toEqual([-2.5, 0]);
    expect(
      clip(tileMatrix({ ...tile, wrap: undefined }, 0.25, 0.5, new Float32Array(16)), 0, 0),
    ).toEqual([-0.5, 0]);
  });

  it('shrinks its clip space by a scale per axis, for a viewport with a margin around the tile', () => {
    const tile = { x: 0, y: 0, z: 0 };
    const matrix = tileMatrix(tile, 0, 0, new Float32Array(16), 0.8, 0.5);
    // The tile's corners land at ±0.8 across and ±0.5 up: the margin's part of the viewport stays out.
    expect(clip(matrix, 0, 1)).toEqual([-0.8, -0.5].map(Math.fround));
    expect(clip(matrix, 1, 0)).toEqual([0.8, 0.5].map(Math.fround));
    expect(clip(matrix, 0.5, 0.5)).toEqual([0, 0]);
    // One scale stands for both axes.
    expect(clip(tileMatrix(tile, 0, 0, new Float32Array(16), 0.8), 1, 0)).toEqual(
      [0.8, 0.8].map(Math.fround),
    );
  });

  it('writes into the array it is given, its third axis kept and no perspective', () => {
    const out = new Float32Array(16).fill(7);
    const matrix = tileMatrix({ x: 1, y: 2, z: 3 }, 0.2, 0.3, out);
    expect(matrix).toBe(out);
    expect([matrix[2], matrix[3], matrix[6], matrix[7], matrix[8], matrix[9], matrix[11]]).toEqual([
      0, 0, 0, 0, 0, 0, 0,
    ]);
    expect([matrix[10], matrix[14], matrix[15]]).toEqual([1, 0, 1]);
  });
});

describe('a terrain tile', () => {
  it('is MapLibre’s tile id, flat', () => {
    expect(
      terrainTileOf({ tileID: { canonical: { x: 3, y: 4, z: 5 }, wrap: -1 }, width: 2, height: 2 }),
    ).toEqual({ x: 3, y: 4, z: 5, wrap: -1 });
    expect(
      terrainTileOf({ tileID: { canonical: { x: 3, y: 4, z: 5 } }, width: 2, height: 2 }),
    ).toEqual({ x: 3, y: 4, z: 5, wrap: 0 });
  });

  it('takes an x on the copy of the world nearest its middle', () => {
    // The tile east of the antimeridian on the second world: a position just west of it is the first world's.
    expect(tileCopyX(0.999, { x: 0, y: 0, z: 14, wrap: 1 })).toBe(0.999);
    expect(tileCopyX(0.25, { x: 4, y: 4, z: 4, wrap: 1 })).toBe(1.25);
    expect(tileCopyX(0.25, { x: 4, y: 4, z: 4, wrap: -1 })).toBe(-0.75);
    expect(tileCopyX(0.25, { x: 4, y: 4, z: 4 })).toBe(0.25);
  });

  it('measures its pixels per CSS px of the map at its zoom: its framebuffer over its size on screen', () => {
    // At zoom 15 a tile of z 15 is 512 CSS px across: a 2048 px framebuffer has 4 px a CSS px.
    expect(tilePixelsPerCssPixel(15, 15, 2048)).toBe(4);
    // Half a zoom level up, the tile is √2 times larger on the screen.
    expect(tilePixelsPerCssPixel(15.5, 15, 2048)).toBeCloseTo(4 / Math.SQRT2, 12);
    expect(tilePixelsPerCssPixel(17, 15, 1024)).toBe(0.5);
  });
});
