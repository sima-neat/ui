import { describe, expect, it } from 'vitest';

import { mercatorPerMeter, mercatorX, mercatorY } from './mercator';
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
    objectMatrix(car(over), size, origin, new Float64Array(16));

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

  it('stands the object on the ground at its elevation, in Mercator units at its latitude', () => {
    const matrix = place({ lat: 49.001, elevation: 250 }, [4, 2, 3])!;
    const perMeterThere = mercatorPerMeter(49.001);
    expect(apply(matrix, 0, 0, -0.5)[2] / perMeterThere).toBeCloseTo(250, 9);
    expect(apply(matrix, 0, 0, 0.5)[2] / perMeterThere).toBeCloseTo(253, 9);
  });

  it('takes an elevation that is no finite number as 0, and goes below 0 for one under the sea', () => {
    for (const elevation of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(apply(place({ elevation }, [4, 2, 3])!, 0, 0, -0.5)[2]).toBeCloseTo(0, 15);
    }
    expect(apply(place({ elevation: -20 })!, 0, 0, -0.5)[2] / perMeter).toBeCloseTo(-20, 9);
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
    )!;
    expect(apply(matrix, 0, 0, 0)[0]).toBeCloseTo(0.02 / 360, 12);
  });

  it('writes into the array it is given', () => {
    const out = new Float64Array(16);
    expect(objectMatrix(car(), [4, 2, 1.5], origin, out)).toBe(out);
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
    const matrix = objectMatrix(car(), [4, 2, 1.5], origin, new Float64Array(16))!;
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
    )!;
    const corners = boxCorners(matrix, new Float64Array(24));
    const ups = Array.from({ length: 8 }, (_, i) => corners[i * 3 + 2] / mercatorPerMeter(49));
    expect(Math.min(...ups)).toBeCloseTo(300, 9);
    expect(Math.max(...ups)).toBeCloseTo(301.5, 9);
  });
});
