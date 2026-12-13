/*
 * Where the 3D view draws each object: its size in meters, and the matrix that takes its
 * template (a 3D model's or the box's) from the template's own frame to the scene. Pure maths, for
 * the 3D layer and its hit test.
 *
 * The template's frame: centered on its bounding box, 1 long, 1 wide and 1 tall, x forward, y left
 * and z up. The scene: Web Mercator relative to an origin, x east, y south and z up, in Mercator
 * units (a world is 1), as MapLibre's camera matrix takes positions.
 */

import { mercatorPerMeter, mercatorX, mercatorY, nearestLongitude } from './mercator';

/** The height of a box whose object gives none, in meters: a car's. */
export const BOX_HEIGHT = 1.5;

/** What the 3D view reads of an object: a `NeatMapObject` is one. */
export interface SceneObject {
  readonly lon: number;
  readonly lat: number;
  /** Degrees clockwise from north. */
  readonly bearing: number;
  /** Meters along its heading. */
  readonly length: number;
  /** Meters across its heading. */
  readonly width: number;
  /** Meters tall, where the app gives it. */
  readonly height?: number;
  /**
   * Meters above the sea of the ground it stands on (the terrain's, exaggerated as drawn); 0
   * without, and for one that is no finite number.
   */
  readonly elevation?: number;
  /**
   * Radians its front stands above its back, up a slope, turning it about its left-right axis; 0
   * without, and for one that is no finite number.
   */
  readonly pitch?: number;
  /**
   * Radians its left side stands above its right, turning it about its front-back axis after the
   * pitch; 0 without, and for one that is no finite number.
   */
  readonly roll?: number;
}

/** A 3D model's length and width, each in its heights: its proportions. */
export interface ModelAspect {
  readonly length: number;
  readonly width: number;
}

const positive = (value: number): boolean => Number.isFinite(value) && value > 0;

/**
 * Whether `height` is one the 3D view draws an object at: a finite number above 0. Any other is
 * taken as none.
 */
export const isHeight = (height: number | undefined): height is number =>
  height !== undefined && positive(height);

/**
 * The object's length, width and height in meters, as drawn: a box `BOX_HEIGHT` tall, a 3D model
 * (`aspect`) as tall as its proportions make it for the object's length, and either stretched to
 * the object's own height where it gives one (`isHeight`; any other height is taken as none, so an
 * object drawn on a flat map never vanishes on a tilted one). Written into `out`; null where the
 * length or the width is no finite number above 0.
 */
export function objectSize(
  object: SceneObject,
  aspect: ModelAspect | null,
  out: Float64Array,
): Float64Array | null {
  const { length, width, height } = object;
  if (!positive(length) || !positive(width)) return null;
  out[0] = length;
  out[1] = width;
  out[2] = isHeight(height) ? height : aspect ? length / aspect.length : BOX_HEIGHT;
  return out;
}

/**
 * The column-major matrix that takes the template's frame to the scene, relative to `origin` (a
 * position in Mercator units): scaled to `size` (meters, measured in Mercator units at the object's
 * latitude), turned to its bearing, then by its `pitch` about its left-right axis and its `roll`
 * about its front-back axis, and standing on the ground: the middle of its bottom at its position
 * and its elevation, in Mercator units by `groundPerMeter`, the scale MapLibre draws the ground's
 * height by now (`heightPerMeter` at the view's center; at z 0 without an elevation). Its
 * longitude is taken on the copy of the world nearest the origin's. Written into `out`; null for a
 * position or a bearing that is no finite number.
 *
 * Its determinant is negative, and that is right: the template's frame turns counter-clockwise
 * from x to y seen from above, the scene's (east, then south) clockwise, so the matrix mirrors.
 */
export function objectMatrix(
  object: SceneObject,
  size: ArrayLike<number>,
  origin: readonly [x: number, y: number],
  out: Float64Array,
  groundPerMeter: number,
): Float64Array | null {
  const { lon, lat, bearing, elevation } = object;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || !Number.isFinite(bearing)) return null;
  const perMeter = mercatorPerMeter(lat);
  const length = size[0] * perMeter;
  const width = size[1] * perMeter;
  const height = size[2] * perMeter;
  const ground = finiteOr0(elevation) * groundPerMeter;
  const turn = (bearing * Math.PI) / 180;
  const sin = Math.sin(turn);
  const cos = Math.cos(turn);
  const pitch = finiteOr0(object.pitch);
  const roll = finiteOr0(object.roll);
  const [sinP, cosP, sinR, cosR] = [
    Math.sin(pitch),
    Math.cos(pitch),
    Math.sin(roll),
    Math.cos(roll),
  ];
  const originLon = origin[0] * 360 - 180;
  // Level, forward (x) goes to the bearing, (sin, -cos, 0) with north -y, left (y) to the bearing
  // less 90°, (-cos, -sin, 0), and up (z) is (0, 0, 1). The pitch turns forward toward up, then the
  // roll turns left toward the pitched up.
  out[0] = sin * cosP * length;
  out[1] = -cos * cosP * length;
  out[2] = sinP * length;
  out[3] = 0;
  out[4] = (-cos * cosR - sin * sinP * sinR) * width;
  out[5] = (-sin * cosR + cos * sinP * sinR) * width;
  out[6] = cosP * sinR * width;
  out[7] = 0;
  const up = [-sin * sinP * cosR + cos * sinR, cos * sinP * cosR + sin * sinR, cosP * cosR];
  out[8] = up[0] * height;
  out[9] = up[1] * height;
  out[10] = up[2] * height;
  out[11] = 0;
  // The center is half the height up from the middle of the bottom.
  out[12] = mercatorX(nearestLongitude(lon, originLon)) - origin[0] + (up[0] * height) / 2;
  out[13] = mercatorY(lat) - origin[1] + (up[1] * height) / 2;
  out[14] = ground + (up[2] * height) / 2;
  out[15] = 1;
  return out;
}

/** A number, or 0 for none or one that is no finite number. */
const finiteOr0 = (value: number | undefined): number =>
  value !== undefined && Number.isFinite(value) ? value : 0;

/**
 * The 8 corners of the template's unit box (each coordinate ±0.5) through `matrix`, as x, y, z
 * triples in the scene: corner `i` is at x +0.5 where bit 0 of `i` is set, y where bit 1 is, z
 * where bit 2 is. Written into `out`, 24 numbers.
 */
export function boxCorners(matrix: Float64Array, out: Float64Array): Float64Array {
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? 0.5 : -0.5;
    const y = i & 2 ? 0.5 : -0.5;
    const z = i & 4 ? 0.5 : -0.5;
    for (let row = 0; row < 3; row++) {
      out[i * 3 + row] =
        matrix[row] * x + matrix[4 + row] * y + matrix[8 + row] * z + matrix[12 + row];
    }
  }
  return out;
}
