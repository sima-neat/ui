import { MEAN_EARTH_RADIUS, mercatorY } from './mercator';
import type { NeatMapRoute, NeatMapWaypoint } from './model';
import { distinctRoutes, measureRoute, routeShare, waypointFeatures } from './routes';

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

describe('distinctRoutes', () => {
  const route = (id: NeatMapRoute['id'], alternative = false): NeatMapRoute => ({
    id,
    lonLat: path(9, 48, 9.1, 48.1),
    alternative,
  });

  it('keeps the first route of each id, in order, and tells of each one it leaves out', () => {
    const [a, b, a2, alt, b2] = [route('a'), route(2), route('a'), route('alt', true), route(2)];
    const left: NeatMapRoute[] = [];
    expect(distinctRoutes([a, b, a2, alt, b2], (r) => left.push(r))).toEqual([a, b, alt]);
    expect(left).toEqual([a2, b2]);
  });

  it('tells of the same route given twice', () => {
    const a = route('a');
    const left: NeatMapRoute[] = [];
    expect(distinctRoutes([a, a], (r) => left.push(r))).toEqual([a]);
    expect(left).toEqual([a]);
  });

  it('tells an id 1 from an id "1"', () => {
    expect(distinctRoutes([route(1), route('1')])).toHaveLength(2);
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

describe('waypointFeatures', () => {
  const at = (lon: number, over: Partial<NeatMapWaypoint> = {}): NeatMapWaypoint => ({
    lon,
    lat: 48,
    ...over,
  });
  const route = (waypoints: NeatMapWaypoint[], over: Partial<NeatMapRoute> = {}): NeatMapRoute => ({
    id: 'r',
    lonLat: path(9, 48, 10, 48),
    waypoints,
    ...over,
  });
  const kinds = (r: NeatMapRoute) =>
    waypointFeatures(r).map((f) => [f.properties.kind, f.properties.number]);

  it('makes the first the start, the last the end and those between stops numbered from 1', () => {
    expect(kinds(route([at(9), at(9.5), at(10)]))).toEqual([
      ['start', ''],
      ['stop', '1'],
      ['end', ''],
    ]);
    expect(kinds(route([at(9), at(9.2), at(9.4), at(9.6), at(10)])).map(([, n]) => n)).toEqual([
      '',
      '1',
      '2',
      '3',
      '',
    ]);
  });

  it('makes a single waypoint an end', () => {
    expect(kinds(route([at(9)]))).toEqual([['end', '']]);
  });

  it('carries the route, the index, the name and whether it is passed, at its position', () => {
    const [start, end] = waypointFeatures(
      route([at(9, { name: 'Depot', passed: true }), at(10)], { id: 7 }),
    );
    expect(start.geometry).toEqual({ type: 'Point', coordinates: [9, 48] });
    expect(start.properties).toEqual({
      route: 7,
      waypoint: 0,
      kind: 'start',
      number: '',
      name: 'Depot',
      passed: true,
    });
    expect(end.properties).toMatchObject({ waypoint: 1, name: '', passed: false });
  });

  it('leaves out a waypoint with a position that is no finite number, the rest keeping theirs', () => {
    const features = waypointFeatures(route([at(9), at(NaN), at(9.5), at(10)]));
    expect(features.map((f) => [f.properties.waypoint, f.properties.number])).toEqual([
      [0, ''],
      [2, '2'],
      [3, ''],
    ]);
  });

  it('makes none for an alternative or a route without waypoints', () => {
    expect(waypointFeatures(route([at(9), at(10)], { alternative: true }))).toEqual([]);
    expect(waypointFeatures(route([], { waypoints: undefined }))).toEqual([]);
  });
});
