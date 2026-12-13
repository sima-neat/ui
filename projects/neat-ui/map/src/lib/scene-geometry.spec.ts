import { describe, expect, it } from 'vitest';

import { heightPerMeter, mercatorPerMeter, mercatorX, mercatorY } from './mercator';
import {
  BOX_HEIGHT,
  boxCorners,
  isHeight,
  type ModelAspect,
  objectMatrix,
  objectSize,
  type SceneObject,
} from './scene-geometry';

const car = (over: Partial<SceneObject> = {}): SceneObject => ({
  lon: 8.4,
  lat: 49,
  bearing: 0,
  length: 4,
  width: 2,
  ...over,
});

/** `matrix` applied to the point `x`, `y`, `z` of the template's unit frame. */
function apply(matrix: Float64Array, x: number, y: number, z: number): [number, number, number] {
  const at = (row: number) =>
    matrix[row] * x + matrix[4 + row] * y + matrix[8 + row] * z + matrix[12 + row];
  return [at(0), at(1), at(2)];
}

/** The determinant of the matrix's upper-left 3 × 3: how it turns and scales. */
function determinant(m: Float64Array): number {
  return (
    m[0] * (m[5] * m[10] - m[9] * m[6]) -
    m[4] * (m[1] * m[10] - m[9] * m[2]) +
    m[8] * (m[1] * m[6] - m[5] * m[2])
  );
}

/** MapLibre's scale of the ground's height at a view centered at 49°. */
const GROUND = heightPerMeter(49);

describe('objectSize', () => {
  const size = (object: SceneObject, aspect: ModelAspect | null) =>
    objectSize(object, aspect, new Float64Array(3));

  it('stands a box without a height 1.5 m tall', () => {
    expect(BOX_HEIGHT).toBe(1.5);
    expect(size(car(), null)).toEqual(new Float64Array([4, 2, 1.5]));
  });

  it('gives a box its own height', () => {
    expect(size(car({ height: 3 }), null)).toEqual(new Float64Array([4, 2, 3]));
  });

  it('keeps a model’s proportion of height to length without a height', () => {
    const drawn = size(car({ length: 4.2, width: 1.9 }), { length: 2.8, width: 1.2 });
    expect(drawn?.[0]).toBe(4.2);
    expect(drawn?.[1]).toBe(1.9);
    expect(drawn?.[2]).toBeCloseTo(1.5, 12);
  });

  it('stretches a model to all three sizes given', () => {
    expect(size(car({ height: 2.5 }), { length: 2.8, width: 1.2 })).toEqual(
      new Float64Array([4, 2, 2.5]),
    );
  });

  it('writes into the array it is given and answers it', () => {
    const out = new Float64Array(3);
    expect(objectSize(car(), null, out)).toBe(out);
  });

  it('takes a height that is no finite number above 0 as none', () => {
    for (const height of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(size(car({ height }), null)).toEqual(new Float64Array([4, 2, BOX_HEIGHT]));
      expect(size(car({ height }), { length: 2, width: 1 })?.[2]).toBeCloseTo(2, 12);
      expect(isHeight(height)).toBe(false);
    }
    expect(isHeight(0.1)).toBe(true);
  });

  it('gives null for a length or width that is no finite number above 0', () => {
    for (const over of [
      { length: Number.NaN },
      { length: 0 },
      { width: -1 },
      { width: Number.POSITIVE_INFINITY },
    ]) {
      expect(size(car(over), null)).toBeNull();
      expect(size(car(over), { length: 2.8, width: 1.2 })).toBeNull();
    }
  });
});

describe('objectMatrix', () => {
  const origin = [mercatorX(8.4), mercatorY(49)] as const;
  const perMeter = mercatorPerMeter(49);
  const place = (over: Partial<SceneObject> = {}, size: [number, number, number] = [4, 2, 1.5]) =>
    objectMatrix(car(over), size, origin, new Float64Array(16), GROUND);

  it('puts the front north of the center at bearing 0, by half the length', () => {
    const matrix = place();
    const [x, y] = apply(matrix!, 0.5, 0, 0);
    expect(x / perMeter).toBeCloseTo(0, 9);
    expect(y / perMeter).toBeCloseTo(-2, 9);
  });

  it('puts the front east of the center at bearing 90', () => {
    const [x, y] = apply(place({ bearing: 90 })!, 0.5, 0, 0);
    expect(x / perMeter).toBeCloseTo(2, 9);
    expect(y / perMeter).toBeCloseTo(0, 9);
  });

  it('puts the left west of the center at bearing 0, by half the width', () => {
    const [x, y] = apply(place()!, 0, 0.5, 0);
    expect(x / perMeter).toBeCloseTo(-1, 9);
    expect(y / perMeter).toBeCloseTo(0, 9);
  });

  it('stands the object on the ground, its top at its height', () => {
    const matrix = place({}, [4, 2, 3])!;
    expect(apply(matrix, 0, 0, -0.5)[2]).toBeCloseTo(0, 15);
    expect(apply(matrix, 0, 0, 0.5)[2] / perMeter).toBeCloseTo(3, 9);
  });

  it('stands the object at its elevation by the ground’s scale, its own size by its latitude’s', () => {
    const matrix = place({ lat: 49.001, elevation: 250 }, [4, 2, 3])!;
    const foot = apply(matrix, 0, 0, -0.5)[2];
    expect(foot / GROUND).toBeCloseTo(250, 9);
    expect((apply(matrix, 0, 0, 0.5)[2] - foot) / mercatorPerMeter(49.001)).toBeCloseTo(3, 9);
  });

  describe('on a slope', () => {
    // A 10 % grade, and the bottom's middle at the position whatever the turn.
    const grade = Math.atan(0.1);
    const meters = (point: number[]) => point.map((value) => value / perMeter);
    const bottom = (matrix: Float64Array) => meters(apply(matrix, 0, 0, -0.5));

    it('raises its front by its pitch, the back as much lower, the middle of its bottom in place', () => {
      const matrix = place({ elevation: 200, pitch: grade }, [4, 2, 3])!;
      // The ground's 200 m, in the meters of the object's size.
      const ground = (200 * GROUND) / perMeter;
      const front = meters(apply(matrix, 0.5, 0, -0.5));
      const back = meters(apply(matrix, -0.5, 0, -0.5));
      expect(front[2] - back[2]).toBeCloseTo(4 * Math.sin(grade), 9);
      expect((front[2] + back[2]) / 2).toBeCloseTo(ground, 9);
      const [x, y, z] = bottom(matrix);
      expect([x, y]).toEqual([expect.closeTo(0, 9), expect.closeTo(0, 9)]);
      expect(z).toBeCloseTo(ground, 9);
      // Its top leans back over the slope, square to it.
      const top = meters(apply(matrix, 0, 0, 0.5));
      expect(top[1]).toBeCloseTo(3 * Math.sin(grade), 9);
      expect(top[2] - ground).toBeCloseTo(3 * Math.cos(grade), 9);
    });

    it('raises its left side by its roll, after its bearing', () => {
      const matrix = place({ bearing: 90, roll: grade }, [4, 2, 1.5])!;
      const left = meters(apply(matrix, 0, 0.5, -0.5));
      const right = meters(apply(matrix, 0, -0.5, -0.5));
      expect(left[2] - right[2]).toBeCloseTo(2 * Math.sin(grade), 9);
      // Facing east, the left side is north: -y.
      expect(left[1]).toBeLessThan(right[1]);
      const front = meters(apply(matrix, 0.5, 0, -0.5));
      expect(front[2]).toBeCloseTo(0, 9);
    });

    it('keeps its sizes and its mirror under a pitch and a roll together', () => {
      const matrix = place({ pitch: grade, roll: -grade / 2, bearing: 33 }, [4, 2, 1.5])!;
      const column = (at: number) => Math.hypot(matrix[at], matrix[at + 1], matrix[at + 2]);
      expect([column(0), column(4), column(8)].map((m) => m / perMeter)).toEqual([
        expect.closeTo(4, 9),
        expect.closeTo(2, 9),
        expect.closeTo(1.5, 9),
      ]);
      const dot = (a: number, b: number) =>
        matrix[a] * matrix[b] + matrix[a + 1] * matrix[b + 1] + matrix[a + 2] * matrix[b + 2];
      expect([dot(0, 4), dot(0, 8), dot(4, 8)].map((d) => d / perMeter ** 2)).toEqual([
        expect.closeTo(0, 9),
        expect.closeTo(0, 9),
        expect.closeTo(0, 9),
      ]);
    });

    it('stands level for a pitch or roll that is no finite number', () => {
      const level = place({}, [4, 2, 1.5])!;
      for (const angle of [Number.NaN, Number.POSITIVE_INFINITY]) {
        expect(Array.from(place({ pitch: angle, roll: angle }, [4, 2, 1.5])!)).toEqual(
          Array.from(level),
        );
      }
    });
  });

  it('takes an elevation that is no finite number as 0, and goes below 0 for one under the sea', () => {
    for (const elevation of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(apply(place({ elevation }, [4, 2, 3])!, 0, 0, -0.5)[2]).toBeCloseTo(0, 15);
    }
    expect(apply(place({ elevation: -20 })!, 0, 0, -0.5)[2] / GROUND).toBeCloseTo(-20, 9);
  });

  it('places the center relative to the origin', () => {
    const matrix = place({ lon: 8.401, lat: 49.001 })!;
    const [x, y, z] = apply(matrix, 0, 0, 0);
    expect(x).toBeCloseTo(mercatorX(8.401) - origin[0], 15);
    expect(y).toBeCloseTo(mercatorY(49.001) - origin[1], 15);
    expect(z / mercatorPerMeter(49.001)).toBeCloseTo(0.75, 9);
  });

  it('measures the object in Mercator units at its own latitude', () => {
    const [, y] = apply(place({ lat: 60 })!, 0.5, 0, 0);
    const [, center] = apply(place({ lat: 60 })!, 0, 0, 0);
    expect((center - y) / mercatorPerMeter(60)).toBeCloseTo(2, 9);
  });

  it('mirrors, since the scene’s y runs south: its determinant is negative', () => {
    expect(determinant(place()!)).toBeLessThan(0);
    expect(determinant(place({ bearing: 33 })!)).toBeLessThan(0);
  });

  it('takes a longitude across the antimeridian on the origin’s side', () => {
    const across = [mercatorX(179.99), mercatorY(0)] as const;
    const matrix = objectMatrix(
      car({ lon: -179.99, lat: 0 }),
      [4, 2, 1.5],
      across,
      new Float64Array(16),
      GROUND,
    )!;
    expect(apply(matrix, 0, 0, 0)[0]).toBeCloseTo(0.02 / 360, 12);
  });

  it('writes into the array it is given', () => {
    const out = new Float64Array(16);
    expect(objectMatrix(car(), [4, 2, 1.5], origin, out, GROUND)).toBe(out);
    expect(out[15]).toBe(1);
  });

  it('gives null for a position or a bearing that is no finite number', () => {
    for (const over of [
      { lon: Number.NaN },
      { lat: Number.POSITIVE_INFINITY },
      { bearing: Number.NaN },
    ]) {
      expect(place(over)).toBeNull();
    }
  });
});

describe('boxCorners', () => {
  it('gives the unit cube’s 8 corners through the matrix', () => {
    const origin = [mercatorX(8.4), mercatorY(49)] as const;
    const matrix = objectMatrix(car(), [4, 2, 1.5], origin, new Float64Array(16), GROUND)!;
    const corners = boxCorners(matrix, new Float64Array(24));
    expect(corners.length).toBe(24);
    const seen = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const east = corners[i * 3] / mercatorPerMeter(49);
      const south = corners[i * 3 + 1] / mercatorPerMeter(49);
      const up = corners[i * 3 + 2] / mercatorPerMeter(49);
      expect(Math.abs(east)).toBeCloseTo(1, 9);
      expect(Math.abs(south)).toBeCloseTo(2, 9);
      expect(Math.min(Math.abs(up), Math.abs(up - 1.5))).toBeCloseTo(0, 9);
      seen.add(`${Math.sign(east)} ${Math.sign(south)} ${up > 0.75}`);
    }
    expect(seen.size).toBe(8);
  });

  it('raises the corners with the object, so the hit test finds it where it stands', () => {
    const origin = [mercatorX(8.4), mercatorY(49)] as const;
    const matrix = objectMatrix(
      car({ elevation: 300 }),
      [4, 2, 1.5],
      origin,
      new Float64Array(16),
      GROUND,
    )!;
    const corners = boxCorners(matrix, new Float64Array(24));
    const ups = Array.from({ length: 8 }, (_, i) => corners[i * 3 + 2]);
    expect(Math.min(...ups) / GROUND).toBeCloseTo(300, 9);
    expect((Math.max(...ups) - Math.min(...ups)) / mercatorPerMeter(49)).toBeCloseTo(1.5, 9);
  });

  it('tilts the corners with the object on a slope', () => {
    const origin = [mercatorX(8.4), mercatorY(49)] as const;
    const pitch = Math.atan(0.1);
    const matrix = objectMatrix(car({ pitch }), [4, 2, 1.5], origin, new Float64Array(16), GROUND)!;
    const corners = boxCorners(matrix, new Float64Array(24));
    // Corner 1 is the front's bottom (x +0.5), corner 0 the back's.
    const rise = (corners[1 * 3 + 2] - corners[0 * 3 + 2]) / mercatorPerMeter(49);
    expect(rise).toBeCloseTo(4 * Math.sin(pitch), 9);
  });
});
