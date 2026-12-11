/*
 * Web Mercator as MapLibre projects it: the one place its latitude limit is stated, the conversion
 * of a position to its coordinates, and the copy of the world a longitude is taken on.
 */

/** The latitude Web Mercator reaches, north and south: MapLibre's projection ends there. */
export const MAX_LATITUDE = 85.051129;

/** `lat` held to what the projection reaches. */
export const holdLatitude = (lat: number): number =>
  Math.min(Math.max(lat, -MAX_LATITUDE), MAX_LATITUDE);

/** A longitude in Web Mercator's x, 0 to 1 west to east within one world. */
export const mercatorX = (lon: number): number => (180 + lon) / 360;

/** A latitude in Web Mercator's y, 0 to 1 north to south, held to what the projection reaches. */
export function mercatorY(lat: number): number {
  const held = holdLatitude(lat);
  return (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (held * Math.PI) / 360))) / 360;
}

/**
 * `lon` on the copy of the world nearest `reference`: `lon` plus the whole turns that bring it
 * within 180° of it, so a position across the antimeridian stays beside the reference.
 */
export const nearestLongitude = (lon: number, reference: number): number =>
  lon + 360 * Math.round((reference - lon) / 360);
