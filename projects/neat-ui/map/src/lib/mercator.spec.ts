import { MercatorCoordinate } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';

import {
  holdLatitude,
  MAX_LATITUDE,
  mercatorPerMeter,
  mercatorX,
  mercatorY,
  nearestLongitude,
} from './mercator';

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

  it('measures a meter in Mercator units at a latitude, by Web Mercator’s circumference', () => {
    const circumference = 40075016.68557849;
    expect(mercatorPerMeter(0) * circumference).toBeCloseTo(1, 14);
    expect(mercatorPerMeter(49) * circumference * Math.cos((49 * Math.PI) / 180)).toBeCloseTo(
      1,
      14,
    );
  });

  it('measures a meter 0.11 % shorter than MapLibre, which takes the mean radius for it', () => {
    // MapLibre's meter is a 6371008.8 m radius's, Web Mercator's (and the footprints') 6378137 m.
    for (const lat of [0, 49, -60, 85]) {
      const theirs = MercatorCoordinate.fromLngLat([8, lat]).meterInMercatorCoordinateUnits();
      expect(mercatorPerMeter(lat) / theirs).toBeCloseTo(6371008.8 / 6378137, 12);
    }
  });

  it('measures a meter at a pole as at the Mercator limit, a finite number', () => {
    expect(mercatorPerMeter(90)).toBe(mercatorPerMeter(MAX_LATITUDE));
    expect(Number.isFinite(mercatorPerMeter(-90))).toBe(true);
  });
});
