import { holdLatitude } from './mercator';
import type { NeatMapObject, NeatMapTransform } from './model';

/** One position as `[lon, lat]`, in degrees: a GeoJSON position. */
export type LonLat = [lon: number, lat: number];

/** An object's outline and heading line on the map. */
export interface Footprint {
  /** The rotated rectangle's four corners, then the first again. */
  readonly ring: LonLat[];
  /** From the object's center to the middle of its front edge. */
  readonly heading: [LonLat, LonLat];
}

/** Meters in a degree of latitude (and of longitude on the equator), by the local approximation. */
const METERS_PER_DEGREE = 111320;

/**
 * The affine transform from meters around a position facing `bearing` (x forward, y to the left)
 * to longitude and latitude, by a local east-north approximation at its latitude: under a
 * centimeter off within a few hundred meters. Its latitude is held to the Web Mercator limit, and
 * longitudes are continuous (past 180 on the antimeridian, never a jump across the world). The one
 * place this approximation is stated: the footprints, the adapter from a vehicle's frame and the
 * transform an app takes (`neatMapTransformFromBev`) all use it.
 */
export function localTransform(
  pose: Pick<NeatMapObject, 'lon' | 'lat' | 'bearing'>,
): NeatMapTransform {
  const lat0 = holdLatitude(pose.lat);
  const dLatPerMeter = 1 / METERS_PER_DEGREE;
  const dLonPerMeter = 1 / (METERS_PER_DEGREE * Math.cos((lat0 * Math.PI) / 180));
  const bearing = (pose.bearing * Math.PI) / 180;
  // Forward is (sin, cos) and left (-cos, sin) as east and north components.
  const sin = Math.sin(bearing);
  const cos = Math.cos(bearing);
  return [
    sin * dLonPerMeter,
    cos * dLatPerMeter,
    -cos * dLonPerMeter,
    sin * dLatPerMeter,
    pose.lon,
    lat0,
  ];
}

/** `[lon, lat]` of the point x, y through `transform`. */
export const transformed = (transform: NeatMapTransform, x: number, y: number): LonLat => [
  transform[0] * x + transform[2] * y + transform[4],
  transform[1] * x + transform[3] * y + transform[5],
];

/**
 * The position `forward` meters ahead of an object's center along its bearing and `right` meters
 * to its right (`localTransform`), its latitude held to the Web Mercator limit.
 */
export function objectPoint(
  object: Pick<NeatMapObject, 'lon' | 'lat' | 'bearing'>,
): (forward: number, right: number) => LonLat {
  const transform = localTransform(object);
  return (forward, right) => {
    const [lon, lat] = transformed(transform, forward, -right);
    return [lon, holdLatitude(lat)];
  };
}

/** The object's rectangle and heading line in longitude and latitude (`objectPoint`). */
export function footprint(
  object: Pick<NeatMapObject, 'lon' | 'lat' | 'bearing' | 'length' | 'width'>,
): Footprint {
  const at = objectPoint(object);
  const halfLength = object.length / 2;
  const halfWidth = object.width / 2;
  const frontLeft = at(halfLength, -halfWidth);
  return {
    ring: [
      frontLeft,
      at(halfLength, halfWidth),
      at(-halfLength, halfWidth),
      at(-halfLength, -halfWidth),
      frontLeft,
    ],
    heading: [at(0, 0), at(halfLength, 0)],
  };
}
