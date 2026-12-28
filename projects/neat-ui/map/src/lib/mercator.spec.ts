import { MercatorCoordinate } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';

import {
  boundsProblem,
  heightPerMeter,
  holdLatitude,
  matrixAt,
  MAX_LATITUDE,
  mercatorPerMeter,
  mercatorX,
  mercatorY,
  nearestLongitude,
  nearestWorldCopy,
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

  it('takes a rectangle an image can cover, and says why it cannot cover another', () => {
    const area = { west: 9.17, south: 48.76, east: 9.2, north: 48.78 };
    expect(boundsProblem(area)).toBeNull();
    expect(boundsProblem({ ...area, north: MAX_LATITUDE, south: -MAX_LATITUDE })).toBeNull();
    for (const outside of [
      { ...area, east: 9.17 },
      { ...area, north: 48.75 },
      { ...area, north: 86 },
      { ...area, south: -90 },
      { ...area, west: Number.NaN },
      { ...area, east: Number.POSITIVE_INFINITY },
    ]) {
      expect(boundsProblem(outside), JSON.stringify(outside)).toMatch(/^its bounds \(west /);
    }
    expect(boundsProblem({ ...area, north: 86 })).toBe(
      'its bounds (west 9.17, south 48.76, east 9.2, north 86) are outside the world: west below ' +
        'east, south below north, latitudes within ±85.051129, at most 360° of longitude, and the ' +
        'middle of west and east at -180 or more and below 180',
    );
  });

  it('takes a rectangle across the antimeridian while its middle is on the world, as MapLibre places it', () => {
    const band = { south: -10, north: 10 };
    // MapLibre keeps an image in the tile around its middle, and throws for a middle off the world.
    for (const [west, east] of [
      [170, 185],
      [-190, -170],
      [-180, 180],
      [179, 180],
    ]) {
      expect(boundsProblem({ ...band, west, east }), `${west} to ${east}`).toBeNull();
    }
    for (const [west, east] of [
      [175, 185],
      [500, 520],
      [-200, -190],
      [-181, 180],
      [-170, 200],
    ]) {
      expect(boundsProblem({ ...band, west, east }), `${west} to ${east}`).toMatch(
        /^its bounds \(west /,
      );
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

  it('measures a meter of height as MapLibre does, by the mean radius, so the ground and an object agree', () => {
    for (const lat of [0, 49, -60, 85]) {
      const theirs = MercatorCoordinate.fromLngLat([8, lat], 1).z;
      expect(heightPerMeter(lat) / theirs).toBeCloseTo(1, 12);
    }
    expect(Number.isFinite(heightPerMeter(90))).toBe(true);
  });

  it('measures a meter at a pole as at the Mercator limit, a finite number', () => {
    expect(mercatorPerMeter(90)).toBe(mercatorPerMeter(MAX_LATITUDE));
    expect(Number.isFinite(mercatorPerMeter(-90))).toBe(true);
  });
});

describe('the custom layers’ origin', () => {
  it('takes an x on the copy of the world nearest the center', () => {
    expect(nearestWorldCopy(0.3, 0.4)).toBe(0.3);
    expect(nearestWorldCopy(0.9997, 0.0001)).toBeCloseTo(-0.0003, 12);
    expect(nearestWorldCopy(0.0001, 0.9997)).toBeCloseTo(1.0001, 12);
    expect(nearestWorldCopy(0.2, 2.1)).toBeCloseTo(2.2, 12);
  });

  it('moves a matrix by an origin in 64 bits, its other columns kept', () => {
    const main = Float64Array.from({ length: 16 }, (_, i) => i + 1);
    const moved = matrixAt(main, 2, 3, new Float32Array(16));
    expect(Array.from(moved.slice(0, 12))).toEqual(Array.from(main.slice(0, 12)));
    expect(Array.from(moved.slice(12))).toEqual([
      1 * 2 + 5 * 3 + 13,
      2 * 2 + 6 * 3 + 14,
      3 * 2 + 7 * 3 + 15,
      4 * 2 + 8 * 3 + 16,
    ]);
  });
});
