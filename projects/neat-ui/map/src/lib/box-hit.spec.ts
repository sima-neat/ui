import { describe, expect, it } from 'vitest';

import { hitBox, hitFootprint, hitPolyline } from './box-hit';
import { heightPerMeter, mercatorPerMeter, mercatorX, mercatorY } from './mercator';
import { boxCorners, objectMatrix, type SceneObject } from './scene-geometry';

const WIDTH = 800;
const HEIGHT = 600;
const LON = 8.4;
const LAT = 49;
const PER_METER = mercatorPerMeter(LAT);
const ORIGIN = [mercatorX(LON), mercatorY(LAT)] as const;
/** Meters in a degree of latitude, by the local approximation: close enough to place test boxes. */
const METERS_PER_DEGREE = 111320;

/**
 * A camera as MapLibre's: a perspective of 36.87° (MapLibre's default field of view) times a view
 * that looks north at the origin from `distance` meters away, tilted `pitch` degrees from straight
 * down; column-major, from the scene's coordinates (x east, y south, z up, Mercator units) to clip
 * space.
 */
function camera(pitch: number, distance = 40): Float64Array {
  const p = (pitch * Math.PI) / 180;
  const d = distance * PER_METER;
  const eye = [0, d * Math.sin(p), d * Math.cos(p)];
  // The camera's right, up and back in the scene: east, north tilted up, and back toward the eye.
  const right = [1, 0, 0];
  const up = [0, -Math.cos(p), Math.sin(p)];
  const back = [0, Math.sin(p), Math.cos(p)];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const view = new Float64Array(16);
  [right, up, back].forEach((axis, row) => {
    view[row] = axis[0];
    view[4 + row] = axis[1];
    view[8 + row] = axis[2];
    view[12 + row] = -dot(axis, eye);
  });
  view[15] = 1;
  const t = Math.tan((36.87 * Math.PI) / 360);
  const near = d / 100;
  const far = d * 100;
  const perspective = new Float64Array(16);
  perspective[0] = 1 / ((WIDTH / HEIGHT) * t);
  perspective[5] = 1 / t;
  perspective[10] = (far + near) / (near - far);
  perspective[11] = -1;
  perspective[14] = (2 * far * near) / (near - far);
  const clip = new Float64Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += perspective[k * 4 + row] * view[column * 4 + k];
      clip[column * 4 + row] = sum;
    }
  }
  return clip;
}

/**
 * The point `x`, `y`, `z` of a box's unit frame on the screen, in CSS px, divided by its w whatever
 * its sign: where a test that forgot the camera's back would find it.
 */
function screen(clip: Float64Array, matrix: Float64Array, x: number, y: number, z: number) {
  const scene = [0, 1, 2].map(
    (row) => matrix[row] * x + matrix[4 + row] * y + matrix[8 + row] * z + matrix[12 + row],
  );
  const at = (row: number) =>
    clip[row] * scene[0] + clip[4 + row] * scene[1] + clip[8 + row] * scene[2] + clip[12 + row];
  const w = at(3);
  return { x: ((at(0) / w + 1) / 2) * WIDTH, y: ((1 - at(1) / w) / 2) * HEIGHT, w };
}

/** A box `north` and `east` meters from the origin, of the given size, and its matrix. */
function box(
  north: number,
  east: number,
  [length, width, height]: [number, number, number] = [4, 2, 1.5],
  bearing = 0,
) {
  const object: SceneObject = {
    lat: LAT + north / METERS_PER_DEGREE,
    lon: LON + east / (METERS_PER_DEGREE * Math.cos((LAT * Math.PI) / 180)),
    bearing,
    length,
    width,
    height,
  };
  const matrix = objectMatrix(
    object,
    [length, width, height],
    ORIGIN,
    new Float64Array(16),
    heightPerMeter(LAT),
  )!;
  return { matrix, corners: boxCorners(matrix, new Float64Array(24)) };
}

describe('hitBox', () => {
  it('holds a box’s center seen from above', () => {
    const clip = camera(0);
    const car = box(0, 0);
    const center = screen(clip, car.matrix, 0, 0, 0);
    expect(center.x).toBeCloseTo(WIDTH / 2, 6);
    expect(hitBox(clip, [car.corners], WIDTH, HEIGHT, center.x, center.y, 0)).toBe(0);
  });

  it('gives null where no box is', () => {
    const clip = camera(0);
    expect(hitBox(clip, [box(0, 0).corners], WIDTH, HEIGHT, 10, 10, 4)).toBeNull();
    expect(hitBox(clip, [], WIDTH, HEIGHT, WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
  });

  it('hits a tall box over its top at a tilt of 60°, though the ground there is behind it', () => {
    const clip = camera(60);
    const tall = box(0, 0, [4, 2, 10]);
    const top = screen(clip, tall.matrix, 0, 0, 0.5);
    // The ground under the point is beyond the box's back edge: higher on the screen than it.
    expect(top.y).toBeLessThan(screen(clip, tall.matrix, 0.5, 0, -0.5).y);
    expect(hitBox(clip, [tall.corners], WIDTH, HEIGHT, top.x, top.y, 0)).toBe(0);
  });

  it('hits the nearer of two boxes in line', () => {
    const clip = camera(60);
    const near = box(0, 0, [4, 2, 10]);
    const far = box(6, 0, [4, 2, 10]);
    const point = screen(clip, near.matrix, 0, 0, 0.4);
    // Both hold the point on their own.
    expect(hitBox(clip, [far.corners], WIDTH, HEIGHT, point.x, point.y, 0)).toBe(0);
    expect(hitBox(clip, [near.corners], WIDTH, HEIGHT, point.x, point.y, 0)).toBe(0);
    expect(hitBox(clip, [far.corners, near.corners], WIDTH, HEIGHT, point.x, point.y, 0)).toBe(1);
    expect(hitBox(clip, [near.corners, far.corners], WIDTH, HEIGHT, point.x, point.y, 0)).toBe(0);
  });

  it('hits a box within the tolerance of its outline, and not beyond', () => {
    const clip = camera(0);
    const car = box(0, 0);
    // Seen from straight above, the box's east side is a vertical edge at its top's east corners.
    const east = screen(clip, car.matrix, 0, -0.5, 0.5).x;
    const y = screen(clip, car.matrix, 0, 0, 0).y;
    expect(hitBox(clip, [car.corners], WIDTH, HEIGHT, east + 3, y, 4)).toBe(0);
    expect(hitBox(clip, [car.corners], WIDTH, HEIGHT, east + 5, y, 4)).toBeNull();
    expect(hitBox(clip, [car.corners], WIDTH, HEIGHT, east + 3, y, 0)).toBeNull();
  });

  it('hits the box under the point before a nearer one within the tolerance', () => {
    const clip = camera(0);
    const tall = box(0, 0, [4, 2, 10]);
    const low = box(0, 5);
    const center = screen(clip, low.matrix, 0, 0, 0);
    expect(hitBox(clip, [low.corners, tall.corners], WIDTH, HEIGHT, center.x, center.y, 100)).toBe(
      0,
    );
    // Off the low box, the nearer tall one within the tolerance wins.
    const beside = screen(clip, tall.matrix, 0, -0.5, 0.5);
    expect(
      hitBox(clip, [low.corners, tall.corners], WIDTH, HEIGHT, beside.x + 2, beside.y, 100),
    ).toBe(1);
  });

  it('hits the box under the point whichever way it is turned', () => {
    const clip = camera(45);
    const turned = box(0, 0, [4, 2, 1.5], 37);
    const front = screen(clip, turned.matrix, 0.4, 0, 0);
    expect(hitBox(clip, [turned.corners], WIDTH, HEIGHT, front.x, front.y, 0)).toBe(0);
  });

  it('never hits a box behind the camera, nor one reaching behind it', () => {
    const clip = camera(60);
    // The camera stands about 35 m south of the origin and 20 m up.
    const behind = box(-100, 0, [10, 10, 30]);
    const mirrored = screen(clip, behind.matrix, 0, 0, 0);
    expect(mirrored.w).toBeLessThan(0);
    expect(hitBox(clip, [behind.corners], WIDTH, HEIGHT, mirrored.x, mirrored.y, 4)).toBeNull();
    // From the camera's back to well in front of it: its front part fills the screen's bottom.
    const across = box(-30, 0, [60, 10, 30]);
    expect(screen(clip, across.matrix, 0.5, 0, 0).w).toBeGreaterThan(0);
    expect(screen(clip, across.matrix, -0.5, 0, 0).w).toBeLessThan(0);
    // The mean of its corners as a test that forgot the camera's back would put them: inside
    // their hull, so only the rule for a corner behind the camera keeps the box out.
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      screen(clip, across.matrix, i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5),
    );
    const meanX = corners.reduce((sum, corner) => sum + corner.x, 0) / 8;
    const meanY = corners.reduce((sum, corner) => sum + corner.y, 0) / 8;
    expect(hitBox(clip, [across.corners], WIDTH, HEIGHT, meanX, meanY, 4)).toBeNull();
  });
});

describe('hitFootprint', () => {
  /** A square footprint of side `size` with its top left at `x`, `y`, turned 45° with `turned`. */
  const square = (x: number, y: number, size = 10, turned = false): Float64Array => {
    if (!turned) return Float64Array.of(x, y, x + size, y, x + size, y + size, x, y + size);
    const h = size / 2;
    return Float64Array.of(x + h, y, x + 2 * h, y + h, x + h, y + 2 * h, x, y + h);
  };

  it('takes the topmost footprint under the point, the last drawn', () => {
    const footprints = [square(0, 0), square(5, 5), square(100, 100)];
    expect(hitFootprint(footprints, 3, 7, 7, 4)).toBe(1);
    expect(hitFootprint(footprints, 3, 2, 2, 4)).toBe(0);
    // Only the first `count` take part.
    expect(hitFootprint(footprints, 1, 7, 7, 4)).toBe(0);
  });

  it('takes the topmost within the tolerance when none is under the point', () => {
    const footprints = [square(0, 0), square(20, 0)];
    expect(hitFootprint(footprints, 2, 13, 5, 4)).toBe(0);
    expect(hitFootprint(footprints, 2, 17, 5, 4)).toBe(1);
    expect(hitFootprint(footprints, 2, 15, 5, 5)).toBe(1);
    expect(hitFootprint(footprints, 2, 15, 30, 4)).toBeNull();
  });

  it('follows a turned footprint by its corners, not its extent', () => {
    // The corner of the diamond's extent lies outside the diamond, more than 1 px from it.
    expect(hitFootprint([square(0, 0, 20, true)], 1, 2, 2, 1)).toBeNull();
    expect(hitFootprint([square(0, 0, 20, true)], 1, 10, 10, 0)).toBe(0);
  });

  it('leaves out a footprint with a corner that is no finite number', () => {
    const broken = square(0, 0);
    broken[3] = Number.NaN;
    expect(hitFootprint([square(0, 0), broken], 2, 5, 5, 4)).toBe(0);
  });
});

describe('hitPolyline', () => {
  /** A line along x from 100 to 300 at y 200, then up to y 100. */
  const bent = new Float64Array([100, 200, 300, 200, 300, 100]);

  it('hits a line within `reach` px of a point on it, and not beyond', () => {
    expect(hitPolyline([bent], 200, 200, 8)).toBe(0);
    expect(hitPolyline([bent], 200, 208, 8)).toBe(0);
    expect(hitPolyline([bent], 200, 208.01, 8)).toBeNull();
    expect(hitPolyline([bent], 305, 150, 8), 'its second segment').toBe(0);
  });

  it('hits round past the line’s ends, as it is drawn', () => {
    expect(hitPolyline([bent], 95, 195, 8)).toBe(0);
    expect(hitPolyline([bent], 93, 193, 8)).toBeNull();
  });

  it('takes the topmost line, the last, where two are within reach', () => {
    const below = new Float64Array([100, 202, 300, 202]);
    expect(hitPolyline([bent, below], 200, 201, 8)).toBe(1);
    expect(hitPolyline([below, bent], 200, 201, 8)).toBe(1);
    expect(hitPolyline([bent, below], 150, 190, 8)).toBeNull();
    expect(hitPolyline([bent, below], 250, 193, 8), 'only the first within reach').toBe(0);
  });

  it('leaves out a segment with a point that is no finite number', () => {
    const broken = new Float64Array([100, 200, NaN, 200, 300, 200]);
    expect(hitPolyline([broken], 150, 200, 8)).toBeNull();
    expect(hitPolyline([], 150, 200, 8)).toBeNull();
  });
});
