import { holdLatitude } from './mercator';
import type { NeatMapObject } from './model';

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
 * The position `forward` meters ahead of an object's center along its bearing and `right` meters
 * to its right, by a local east-north approximation at its latitude, which is exact enough for a
 * box a few meters long. Latitudes are held to the Web Mercator limit, and longitudes are
 * continuous (past 180 on the antimeridian, never a jump across the world).
 */
export function objectPoint(
  object: Pick<NeatMapObject, 'lon' | 'lat' | 'bearing'>,
): (forward: number, right: number) => LonLat {
  const lat0 = holdLatitude(object.lat);
  const dLatPerMeter = 1 / METERS_PER_DEGREE;
  const dLonPerMeter = 1 / (METERS_PER_DEGREE * Math.cos((lat0 * Math.PI) / 180));
  const bearing = (object.bearing * Math.PI) / 180;
  // The heading and its right-hand side as east and north components.
  const forwardE = Math.sin(bearing);
  const forwardN = Math.cos(bearing);
  const rightE = forwardN;
  const rightN = -forwardE;
  return (forward, right) => [
    object.lon + (forward * forwardE + right * rightE) * dLonPerMeter,
    holdLatitude(lat0 + (forward * forwardN + right * rightN) * dLatPerMeter),
  ];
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
