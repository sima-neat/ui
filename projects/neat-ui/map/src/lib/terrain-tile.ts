/*
 * A terrain tile as the map's custom layers draw into it. While the terrain is on, MapLibre draws
 * the layers that implement `renderToTerrainTile` into a texture per terrain tile, which it drapes
 * over the terrain's mesh, instead of calling their `render`: the tile's framebuffer is its clip
 * space, (-1, -1) at its south-west corner and (1, 1) at its north-east, with no perspective, since
 * the drape gives the tilt. Here: the tile as MapLibre names it, its matrix from Mercator relative to
 * an origin, the copy of the world its layers draw on, and how many of its pixels a CSS px of the
 * map takes at the map's zoom, for what a layer sizes in screen pixels (the points).
 */
import type { CustomTerrainRenderInput } from 'maplibre-gl';

import { nearestWorldCopy, WORLD_SIZE } from './mercator';

/**
 * A terrain tile: `x`, `y` at zoom `z`, counted from the world's north-west corner, on the copy of
 * the world `wrap` worlds east of the first (0 unset).
 */
export interface TerrainTile {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly wrap?: number;
}

/** The tile of MapLibre's input to `renderToTerrainTile`. */
export const terrainTileOf = ({ tileID }: CustomTerrainRenderInput): TerrainTile => ({
  x: tileID.canonical.x,
  y: tileID.canonical.y,
  z: tileID.canonical.z,
  wrap: tileID.wrap ?? 0,
});

/**
 * The matrix (column-major) that takes a Mercator position relative to `originX`, `originY` to the
 * tile's clip space: the tile, `wrap` worlds east of the first, spans 2 clip units, its north edge at
 * y 1, since Mercator's y grows south and clip space's north. `clipScaleX` and `clipScaleY` shrink
 * that span to the tile's share of a viewport larger than the tile (a margin around it), so the
 * tile still lands on its framebuffer's pixels. Computed in 64 bits and given in 32, as `matrixAt`
 * moves the camera's. Written into `out`.
 */
export function tileMatrix(
  tile: TerrainTile,
  originX: number,
  originY: number,
  out: Float32Array,
  clipScaleX = 1,
  clipScaleY = clipScaleX,
): Float32Array {
  const tiles = 2 ** tile.z;
  const scale = 2 * tiles;
  const west = (tile.wrap ?? 0) + tile.x / tiles;
  const north = tile.y / tiles;
  out.fill(0);
  out[0] = scale * clipScaleX;
  out[5] = -scale * clipScaleY;
  out[10] = 1;
  out[12] = ((originX - west) * scale - 1) * clipScaleX;
  out[13] = (1 - (originY - north) * scale) * clipScaleY;
  out[15] = 1;
  return out;
}

/**
 * The Mercator x `x` on the copy of the world nearest the tile's middle: a layer draws relative to
 * its origin there, so every copy's tiles show what it draws, as MapLibre's own layers repeat, and
 * what a tile holds does not depend on where the camera is.
 */
export const tileCopyX = (x: number, tile: TerrainTile): number =>
  nearestWorldCopy(x, (tile.wrap ?? 0) + (tile.x + 0.5) / 2 ** tile.z);

/**
 * The tile's framebuffer pixels in a CSS px of the map at `zoom`: the framebuffer's `width` over
 * the tile's width on the screen, `WORLD_SIZE` CSS px at its own zoom `z`, twice that a zoom level
 * up.
 */
export const tilePixelsPerCssPixel = (zoom: number, z: number, width: number): number =>
  width / (WORLD_SIZE * 2 ** (zoom - z));
