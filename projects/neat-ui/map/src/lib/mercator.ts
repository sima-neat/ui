/*
 * Web Mercator as MapLibre projects it: the one place its latitude limit and the world's size in
 * CSS px are stated, the rectangles an image can cover on it and the copy of the world it is laid
 * on, the conversion of a position to its coordinates, a meter in its units, the copy of the world
 * a longitude or an x is taken on, and the camera's matrix moved to an origin, as the custom layers
 * draw relative to one.
 */
import type { NeatMapBounds } from './model';

/** The latitude Web Mercator reaches, north and south: MapLibre's projection ends there. */
export const MAX_LATITUDE = 85.051129;

/** `lat` held to what the projection reaches. */
export const holdLatitude = (lat: number): number =>
  Math.min(Math.max(lat, -MAX_LATITUDE), MAX_LATITUDE);

/**
 * The deepest tile zoom MapLibre has (`MAX_TILE_ZOOM`): it keeps an image in one tile, and throws
 * for an image that would need a deeper one.
 */
const MAX_TILE_ZOOM = 25;

/**
 * The zoom of the tile MapLibre keeps an image over `bounds` in, as its `getCoordinatesCenterTileID`
 * computes it: the deepest whose tiles are at least as large as the image's longer side in Web
 * Mercator (a world is 1), never below 0. It is above `MAX_TILE_ZOOM` exactly where that side is
 * 2⁻²⁶ of the world or less (a tile of zoom 26): 0.597 m at the equator, less by the cosine of the
 * latitude nearer the poles.
 */
function imageTileZoom({ west, south, east, north }: NeatMapBounds): number {
  const side = Math.max(mercatorX(east) - mercatorX(west), mercatorY(south) - mercatorY(north));
  return Math.max(0, Math.floor(-Math.log(side) / Math.LN2));
}

/**
 * The Mercator x of the middle of `bounds`' west and east, as MapLibre takes it to choose the tile
 * it keeps an image in: it places the image only where this is 0 or more and below 1.
 */
const mercatorMiddle = ({ west, east }: NeatMapBounds): number =>
  (mercatorX(west) + mercatorX(east)) / 2;

/**
 * Why an image cannot be laid over `bounds` (a grid's, a base picture's), in words with its values;
 * null where it can. It can where every edge is a finite number, west lies below east and south
 * below north, the latitudes are within the projection's, it spans at most 360° of longitude, and
 * its longer side in Web Mercator is more than 2⁻²⁶ of the world (`imageTileZoom`): MapLibre keeps
 * an image in one tile and throws for one smaller than its deepest tile allows, 0.6 m a side at the
 * equator. Its longitudes may lie on any copy of the world: the map lays it on the first
 * (`boundsOnWorld`), where MapLibre places it, and both last rules are taken there. Bounds whose
 * middle still falls off that copy are refused too: only rounding within about 1e-13° of ±180, or
 * longitudes too large for whole worlds to be taken off them exactly, leave it there.
 */
export function boundsProblem(bounds: NeatMapBounds): string | null {
  const { west, south, east, north } = bounds;
  const onMap = (lat: number) => Math.abs(lat) <= MAX_LATITUDE;
  const given = `its bounds (west ${west}, south ${south}, east ${east}, north ${north})`;
  if (!(
    [west, south, east, north].every(Number.isFinite) &&
    west < east &&
    south < north &&
    onMap(south) &&
    onMap(north) &&
    east - west <= 360
  )) {
    return (
      `${given} are outside the world: west below east, south below north, latitudes within ` +
      `±${MAX_LATITUDE}, and at most 360° of longitude`
    );
  }
  const laid = boundsOnWorld(bounds);
  if (imageTileZoom(laid) > MAX_TILE_ZOOM) {
    return (
      `${given} are too small for MapLibre to place an image: its longer side in Web Mercator ` +
      `must be more than 2⁻²⁶ of the world, 0.6 m at the equator`
    );
  }
  const middle = mercatorMiddle(laid);
  if (!(middle >= 0 && middle < 1)) {
    return (
      `${given} cannot be laid on the world for MapLibre: moved by whole worlds, the middle of ` +
      `west and east still falls off it, by rounding at ±180 or longitudes too large`
    );
  }
  return null;
}

/**
 * `bounds` moved a whole number of worlds east or west, so that the middle of its west and east
 * lies on the first copy of the world, -180 or more and below 180: the same place on the globe,
 * where MapLibre can place an image. It keeps an image in the tile around its middle and throws
 * for a middle off the world (`x=… outside of bounds`), so a rectangle across the antimeridian
 * given as 175 to 185 is laid as -185 to -175, and one given on another copy of the world, 530 to
 * 545, as 170 to 185. Bounds whose middle is there already are given back as they are.
 *
 * The worlds are counted from the middle in degrees, then checked as MapLibre checks it, in Web
 * Mercator (`mercatorMiddle`), where the two can round apart within about 1e-13° of ±180: one more
 * world is taken where that middle still falls off the world.
 */
export function boundsOnWorld(bounds: NeatMapBounds): NeatMapBounds {
  const moved = (worlds: number): NeatMapBounds =>
    worlds === 0
      ? bounds
      : { ...bounds, west: bounds.west - 360 * worlds, east: bounds.east - 360 * worlds };
  const worlds = Math.floor(((bounds.west + bounds.east) / 2 + 180) / 360);
  const laid = moved(worlds);
  const middle = mercatorMiddle(laid);
  return middle >= 1 ? moved(worlds + 1) : middle < 0 ? moved(worlds - 1) : laid;
}

/** The size of the world at zoom 0, in CSS px: MapLibre's tile size. */
export const WORLD_SIZE = 512;

/** A longitude in Web Mercator's x, 0 to 1 west to east within one world. */
export const mercatorX = (lon: number): number => (180 + lon) / 360;

/** A latitude in Web Mercator's y, 0 to 1 north to south, held to what the projection reaches. */
export function mercatorY(lat: number): number {
  const held = holdLatitude(lat);
  return (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (held * Math.PI) / 360))) / 360;
}

/**
 * The Earth's circumference at the equator in meters, Web Mercator's (2π × 6378137 m, EPSG:3857):
 * a world's width. The footprints' 111320 m a degree are its 360th.
 */
const EARTH_CIRCUMFERENCE = 40075016.68557849;

/**
 * Web Mercator units (a world is 1) in a meter at `lat`, along the ground and up: a meter is longer
 * in them the farther from the equator. The latitude is held to what the projection reaches, so a
 * pole gives a finite number. An object's size is measured by it; the ground's height under it by
 * `heightPerMeter`, MapLibre's.
 */
export const mercatorPerMeter = (lat: number): number =>
  1 / (EARTH_CIRCUMFERENCE * Math.cos((holdLatitude(lat) * Math.PI) / 180));

/**
 * The Earth's mean radius, meters: MapLibre's `earthRadius`, by which it measures heights, and a
 * route's length on the ground.
 */
export const MEAN_EARTH_RADIUS = 6371008.8;

/**
 * Web Mercator units in a meter of height as MapLibre draws heights at `lat`: its `MercatorCoordinate`
 * altitude, by the Earth's mean radius, so 0.11 % more than `mercatorPerMeter`. MapLibre draws the
 * terrain's mesh, and takes a custom layer's height, by this at the view's center (`pixelsPerMeter`),
 * so an object stands on the ground drawn under it only with its elevation measured so: by
 * `mercatorPerMeter`, a car on ground 500 m up stood 0.55 m in it.
 */
export const heightPerMeter = (lat: number): number =>
  1 / (2 * Math.PI * MEAN_EARTH_RADIUS * Math.cos((holdLatitude(lat) * Math.PI) / 180));

/**
 * `lon` on the copy of the world nearest `reference`: `lon` plus the whole turns that bring it
 * within 180° of it, so a position across the antimeridian stays beside the reference.
 */
export const nearestLongitude = (lon: number, reference: number): number =>
  lon + 360 * Math.round((reference - lon) / 360);

/**
 * `matrix` (column-major) moved to `x`, `y`, computed in 64 bits and given in 32: it takes a
 * position relative to `x`, `y` where `matrix` takes it whole. Written into `out`.
 */
export function matrixAt(
  matrix: ArrayLike<number>,
  x: number,
  y: number,
  out: Float32Array,
): Float32Array {
  for (let i = 0; i < 12; i++) out[i] = matrix[i];
  for (let row = 0; row < 4; row++) {
    out[12 + row] = matrix[row] * x + matrix[4 + row] * y + matrix[12 + row];
  }
  return out;
}

/**
 * The Mercator x `x` on the copy of the world nearest `centerX`, the x of the map's center: `x`
 * plus the whole worlds that bring it within half a world of it. A layer that draws relative to an
 * origin moves the camera's matrix to the origin's copy nearest the center, so what it draws shows
 * where the camera looks, across the antimeridian too.
 */
export const nearestWorldCopy = (x: number, centerX: number): number => x + Math.round(centerX - x);
