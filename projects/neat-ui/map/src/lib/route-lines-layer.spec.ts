import { mercatorX, mercatorY } from './mercator';
import { ROUTE_SEGMENT_FLOATS, routeGeometry, type MapRouteLine } from './route-lines-layer';
import { measureRoute } from './routes';

const route = (id: string | number, share: number | null, ...pairs: number[]): MapRouteLine => ({
  id,
  measure: measureRoute(new Float64Array(pairs))!,
  share,
});

/** Segment `i`'s floats. */
const segment = (segments: Float32Array, i: number) =>
  Array.from(segments.subarray(i * ROUTE_SEGMENT_FLOATS, (i + 1) * ROUTE_SEGMENT_FLOATS));

describe('routeGeometry', () => {
  it('gives each route its range of segments, in order', () => {
    const geometry = routeGeometry([
      route('a', null, 8, 49, 8.001, 49, 8.001, 49.001),
      route('b', 0.5, 8.002, 49, 8.003, 49),
    ]);
    expect(geometry.ranges).toEqual([
      { first: 0, count: 2 },
      { first: 2, count: 1 },
    ]);
    expect(geometry.segments).toHaveLength(3 * ROUTE_SEGMENT_FLOATS);
  });

  it('places the segments in Mercator relative to the first route’s first point', () => {
    const geometry = routeGeometry([route('a', null, 8, 49, 8.001, 49.001)]);
    const ox = mercatorX(8);
    const oy = mercatorY(49);
    expect(geometry.origin).toEqual([ox, oy]);
    const [fromX, fromY, toX, toY] = segment(geometry.segments, 0);
    expect(fromX).toBe(0);
    expect(fromY).toBe(0);
    expect(toX).toBeCloseTo(mercatorX(8.001) - ox, 12);
    expect(toY).toBeCloseTo(mercatorY(49.001) - oy, 12);
  });

  it('gives each segment the share of its route’s length at its ends', () => {
    const line = route('a', null, 8, 49, 8.001, 49, 8.003, 49);
    const geometry = routeGeometry([line]);
    const total = line.measure.mercator[2];
    const first = segment(geometry.segments, 0);
    const second = segment(geometry.segments, 1);
    expect(first[4]).toBe(0);
    expect(first[5]).toBeCloseTo(line.measure.mercator[1] / total, 6);
    expect(first[5]).toBeCloseTo(1 / 3, 5);
    expect(second[4]).toBe(first[5]);
    expect(second[5]).toBe(1);
  });

  it('keeps a route across the antimeridian continuous, and a later one beside the first', () => {
    const geometry = routeGeometry([
      route('a', null, 179.999, 0, -179.999, 0),
      route('b', null, -179.998, 0.001, -179.997, 0.001),
    ]);
    const step = mercatorX(180.001) - mercatorX(179.999);
    expect(segment(geometry.segments, 0)[2]).toBeCloseTo(step, 12);
    // The second route starts just past the first one's end, not a world away.
    expect(segment(geometry.segments, 1)[0]).toBeCloseTo(
      mercatorX(180.002) - mercatorX(179.999),
      12,
    );
  });

  it('still draws a route of no length, as its round dot', () => {
    const geometry = routeGeometry([route('a', null, 8, 49, 8, 49)]);
    expect(geometry.ranges).toEqual([{ first: 0, count: 1 }]);
    expect(segment(geometry.segments, 0)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('draws nothing without routes', () => {
    const geometry = routeGeometry([]);
    expect(geometry.ranges).toEqual([]);
    expect(geometry.segments).toHaveLength(0);
  });
});
