/*
 * A route's path as the map draws and measures it. The kit computes no route: the app hands over
 * the path (its planner's, or a routing service's) and how far along it the vehicle has driven, in
 * meters on the ground, and this unit turns that into the share of the drawn line's length that
 * MapLibre's `line-progress` counts, which is Web Mercator distance, not ground distance: along a
 * north–south route the two differ, so the split would otherwise land short or long of the meters.
 * A path is measured once per `lonLat` array (its running lengths), and a progress is then a search
 * and an interpolation. No Angular, no MapLibre.
 */
import { MEAN_EARTH_RADIUS, mercatorX, mercatorY, nearestLongitude } from './mercator';

/** A path as the map draws it, and its running lengths. */
export interface RouteMeasure {
  /**
   * The points in GeoJSON's order, those that are no finite number left out, each longitude the
   * one nearest the point before it, so the line never jumps across the world.
   */
  readonly coordinates: readonly [number, number][];
  /** Ground meters along the path at each point, great circle by great circle; the first is 0. */
  readonly meters: Float64Array;
  /** Web Mercator length (a world is 1) along the path at each point; the first is 0. */
  readonly mercator: Float64Array;
}

const RADIANS = Math.PI / 180;

/** The great-circle distance between two points in degrees, meters (the haversine formula). */
function groundMeters(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const dLat = (lat2 - lat1) * RADIANS;
  const dLon = (lon2 - lon1) * RADIANS;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RADIANS) * Math.cos(lat2 * RADIANS) * Math.sin(dLon / 2) ** 2;
  return 2 * MEAN_EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** `lonLat`'s path as drawn and its running lengths; null when fewer than two points are left. */
export function measureRoute(lonLat: Float64Array): RouteMeasure | null {
  const coordinates: [number, number][] = [];
  for (let i = 0; i + 1 < lonLat.length; i += 2) {
    const lon = lonLat[i];
    const lat = lonLat[i + 1];
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const before = coordinates.at(-1);
    coordinates.push([before ? nearestLongitude(lon, before[0]) : lon, lat]);
  }
  if (coordinates.length < 2) return null;
  const meters = new Float64Array(coordinates.length);
  const mercator = new Float64Array(coordinates.length);
  for (let i = 1; i < coordinates.length; i++) {
    const [lon0, lat0] = coordinates[i - 1];
    const [lon1, lat1] = coordinates[i];
    meters[i] = meters[i - 1] + groundMeters(lon0, lat0, lon1, lat1);
    mercator[i] =
      mercator[i - 1] +
      Math.hypot(mercatorX(lon1) - mercatorX(lon0), mercatorY(lat1) - mercatorY(lat0));
  }
  return { coordinates, meters, mercator };
}

/**
 * The share of the drawn line's length (`line-progress`, 0 to 1) at `progress` meters along the
 * path: held to the path, and null for a progress that is no finite number or a path of no length.
 */
export function routeShare(
  measure: RouteMeasure,
  progress: number | null | undefined,
): number | null {
  const { meters, mercator } = measure;
  const last = meters.length - 1;
  const total = mercator[last];
  if (progress === null || progress === undefined || !Number.isFinite(progress)) return null;
  if (!(total > 0)) return null;
  if (progress <= 0) return 0;
  if (progress >= meters[last]) return 1;
  // The segment holding `progress`: the last point at or before it.
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (meters[middle] <= progress) low = middle;
    else high = middle;
  }
  const length = meters[high] - meters[low];
  const along = length > 0 ? (progress - meters[low]) / length : 0;
  return (mercator[low] + along * (mercator[high] - mercator[low])) / total;
}
