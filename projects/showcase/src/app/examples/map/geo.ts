import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
