import { MercatorCoordinate } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';

import { holdLatitude, MAX_LATITUDE, mercatorX, mercatorY, nearestLongitude } from './mercator';

describe('Web Mercator', () => {
  it('converts to Web Mercator as MapLibre does', () => {
    for (const [lon, lat] of [
      [0, 0],
      [8.424319, 49.003269],
      [-122.4, 37.8],
      [179.99, -60],
    ]) {
      const theirs = MercatorCoordinate.fromLngLat([lon, lat]);
      expect(mercatorX(lon)).toBeCloseTo(theirs.x, 15);
      expect(mercatorY(lat)).toBeCloseTo(theirs.y, 15);
    }
  });

  it('holds a latitude to what the projection reaches, so a pole is no infinity', () => {
    expect(holdLatitude(90)).toBe(MAX_LATITUDE);
    expect(holdLatitude(-90)).toBe(-MAX_LATITUDE);
    expect(holdLatitude(49)).toBe(49);
    expect(mercatorY(90)).toBeCloseTo(mercatorY(85.051129), 12);
    expect(mercatorY(-90)).toBeCloseTo(mercatorY(-85.051129), 12);
    expect(Number.isFinite(mercatorY(90))).toBe(true);
  });

  it('takes a longitude on the copy of the world nearest a reference', () => {
    // -179.9° is 0.2° east of 179.9°, not 359.8° west of it.
    expect(nearestLongitude(-179.9, 179.9)).toBeCloseTo(180.1, 9);
    expect(nearestLongitude(179.9, -179.95)).toBeCloseTo(-180.1, 9);
    expect(nearestLongitude(8.4, 8)).toBe(8.4);
    expect(nearestLongitude(8.4, 8 + 720)).toBeCloseTo(728.4, 9);
  });
});
