import { MEAN_EARTH_RADIUS, mercatorY } from './mercator';
import { measureRoute, routeShare } from './routes';

const path = (...pairs: number[]) => new Float64Array(pairs);
const R = MEAN_EARTH_RADIUS;

describe('measureRoute', () => {
  it('measures a north–south route in ground meters', () => {
    const measure = measureRoute(path(0, 0, 0, 30, 0, 60))!;
    expect(measure.meters[0]).toBe(0);
    expect(measure.meters[1]).toBeCloseTo((Math.PI * R) / 6, 0);
    expect(measure.meters[2]).toBeCloseTo((Math.PI * R) / 3, 0);
  });

  it('keeps longitudes continuous across the antimeridian', () => {
    const measure = measureRoute(path(179.9, 0, -179.9, 0))!;
    expect(measure.coordinates[0][0]).toBeCloseTo(179.9, 9);
    expect(measure.coordinates[1][0]).toBeCloseTo(180.1, 9);
    expect(measure.coordinates[1][1]).toBe(0);
    expect(measure.meters[1]).toBeCloseTo((0.2 * Math.PI * R) / 180, 0);
  });

  it('leaves out points that are no finite number', () => {
    expect(measureRoute(path(0, 0, NaN, 1, 0, 2))!.coordinates).toEqual([
      [0, 0],
      [0, 2],
    ]);
    expect(measureRoute(path(0, 0, 3, Infinity, 0, 2))!.coordinates).toHaveLength(2);
  });

  it('draws nothing for fewer than two points', () => {
    expect(measureRoute(path(0, 0))).toBeNull();
    expect(measureRoute(path())).toBeNull();
    expect(measureRoute(path(0, 0, NaN, NaN))).toBeNull();
  });
});

describe('routeShare', () => {
  it('turns progress into Web Mercator’s share, not the meters’ share', () => {
    const measure = measureRoute(path(0, 0, 0, 30, 0, 60))!;
    const share = routeShare(measure, (Math.PI * R) / 6)!;
    const expected = (mercatorY(0) - mercatorY(30)) / (mercatorY(0) - mercatorY(60));
    expect(share).toBeCloseTo(expected, 9);
    expect(share).toBeLessThan(0.45);
  });

  it('interpolates within a segment', () => {
    const measure = measureRoute(path(0, 0, 1, 0))!;
    expect(routeShare(measure, measure.meters[1] / 2)).toBeCloseTo(0.5, 9);
  });

  it('holds progress to the path', () => {
    const measure = measureRoute(path(0, 0, 1, 0, 1, 1))!;
    expect(routeShare(measure, -5)).toBe(0);
    expect(routeShare(measure, measure.meters[2] + 100)).toBe(1);
  });

  it('treats a progress that is no finite number as unset', () => {
    const measure = measureRoute(path(0, 0, 1, 0))!;
    for (const progress of [null, undefined, NaN, Infinity, -Infinity]) {
      expect(routeShare(measure, progress)).toBeNull();
    }
  });

  it('has no share for a path of no length', () => {
    const measure = measureRoute(path(1, 1, 1, 1))!;
    expect(measure.meters[1]).toBe(0);
    expect(routeShare(measure, 0)).toBeNull();
  });
});
