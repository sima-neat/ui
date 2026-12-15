import type { NeatMapRouteId } from './model';
import { mercatorX, mercatorY, nearestLongitude } from './mercator';
import type { RouteMeasure } from './routes';

/** A route as the layer draws it. */
export interface MapRouteLine {
  readonly id: NeatMapRouteId;
  /** Its path as measured, the same object while the route's `lonLat` is the same array. */
  readonly measure: RouteMeasure;
  /** The share of its drawn length driven (`routeShare`), or null for none. */
  readonly share: number | null;
}

/** Floats a segment takes: from x, y, to x, y, then the share of its route's length at each end. */
export const ROUTE_SEGMENT_FLOATS = 6;

/** The routes' segments, as the layer uploads them. */
export interface RouteGeometry {
  /** The first route's first point, in Mercator: 0 to 1 from the world's north-west corner. */
  readonly origin: readonly [x: number, y: number];
  /** `ROUTE_SEGMENT_FLOATS` floats a segment, its positions relative to the origin. */
  readonly segments: Float32Array;
  /** Each route's segments in `segments`, in the order of the routes. */
  readonly ranges: readonly RouteRange[];
}

/** A route's segments: the first one's index and how many. */
export interface RouteRange {
  readonly first: number;
  readonly count: number;
}

/**
 * `routes` as the layer draws them: each route's segments in Mercator relative to the first route's
 * first point, each route on the origin's side of the antimeridian (its own points are continuous
 * already, `measureRoute`), and each end's share of its route's Mercator length, which is what
 * `routeShare` gives. A route of no length is one segment of no length, which draws as a dot.
 */
export function routeGeometry(routes: readonly MapRouteLine[]): RouteGeometry {
  const count = routes.reduce((sum, { measure }) => sum + measure.coordinates.length - 1, 0);
  const segments = new Float32Array(count * ROUTE_SEGMENT_FLOATS);
  if (routes.length === 0) return { origin: [0, 0], segments, ranges: [] };
  const [originLon, originLat] = routes[0].measure.coordinates[0];
  const ox = mercatorX(originLon);
  const oy = mercatorY(originLat);
  const ranges: RouteRange[] = [];
  let at = 0;
  for (const { measure } of routes) {
    const { coordinates, mercator } = measure;
    const last = coordinates.length - 1;
    const total = mercator[last];
    const shift = nearestLongitude(coordinates[0][0], originLon) - coordinates[0][0];
    const x = (i: number) => mercatorX(coordinates[i][0] + shift) - ox;
    const y = (i: number) => mercatorY(coordinates[i][1]) - oy;
    const share = (i: number) => (total > 0 ? mercator[i] / total : 0);
    ranges.push({ first: at / ROUTE_SEGMENT_FLOATS, count: last });
    for (let i = 0; i < last; i++) {
      segments.set([x(i), y(i), x(i + 1), y(i + 1), share(i), share(i + 1)], at);
      at += ROUTE_SEGMENT_FLOATS;
    }
  }
  return { origin: [ox, oy], segments, ranges };
}
