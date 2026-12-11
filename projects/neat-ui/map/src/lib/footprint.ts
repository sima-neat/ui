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
/** The Web Mercator limit, which the map's latitudes never pass. */
const MAX_LAT = 85.0511;

const clampLat = (lat: number) => Math.min(MAX_LAT, Math.max(-MAX_LAT, lat));

/**
 * The object's rectangle and heading line in longitude and latitude, by a local east-north
 * approximation at its latitude, which is exact enough for a box a few meters long. Latitudes are
 * held to the Web Mercator limit, and longitudes are continuous (a footprint on the antimeridian
 * has longitudes past 180, never a jump across the world).
 */
export function footprint(object: NeatMapObject): Footprint {
  const lat0 = clampLat(object.lat);
  const dLatPerMeter = 1 / METERS_PER_DEGREE;
  const dLonPerMeter = 1 / (METERS_PER_DEGREE * Math.cos((lat0 * Math.PI) / 180));
  const bearing = (object.bearing * Math.PI) / 180;
  // The heading and its right-hand side as east and north components.
  const forwardE = Math.sin(bearing);
  const forwardN = Math.cos(bearing);
  const rightE = forwardN;
  const rightN = -forwardE;
  const at = (forward: number, right: number): LonLat => [
    object.lon + (forward * forwardE + right * rightE) * dLonPerMeter,
    clampLat(lat0 + (forward * forwardN + right * rightN) * dLatPerMeter),
  ];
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
