import { ImageSource, MercatorCoordinate } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';

import { boundsCoordinates } from './data-layers';
import {
  boundsOnWorld,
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
import type { NeatMapBounds } from './model';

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
      { ...area, west: -180, east: 180.5 },
    ]) {
      expect(boundsProblem(outside), JSON.stringify(outside)).toMatch(/^its bounds \(west /);
    }
    expect(boundsProblem({ ...area, north: 86 })).toBe(
      'its bounds (west 9.17, south 48.76, east 9.2, north 86) are outside the world: west below ' +
        'east, south below north, latitudes within ±85.051129, and at most 360° of longitude',
    );
  });

  it('takes a rectangle on any copy of the world, across the antimeridian too', () => {
    const band = { south: -10, north: 10 };
    for (const [west, east] of [
      [170, 185],
      [175, 185],
      [-185, -175],
      [-190, -170],
      [-180, 180],
      [179, 180],
      [530, 545],
      [-200, -190],
      [-170, 190],
    ]) {
      expect(boundsProblem({ ...band, west, east }), `${west} to ${east}`).toBeNull();
    }
  });

  describe('a rectangle too small for MapLibre’s deepest tile', () => {
    /** 2⁻²⁶ of the world, the longest side MapLibre cannot place, in degrees of longitude. */
    const LIMIT = 360 / 2 ** 26;
    /** A square of `side` degrees of longitude in Web Mercator, its north-west corner at `lon`, `lat`. */
    const square = (lon: number, lat: number, side: number) => {
      const north = lat;
      // The latitude a Mercator y `side / 360` south of `lat`'s.
      const y = mercatorY(north) + side / 360;
      const south = (360 / Math.PI) * Math.atan(Math.exp(((180 - 360 * y) * Math.PI) / 180)) - 90;
      return { west: lon, south, east: lon + side, north };
    };

    it('is refused at 2⁻²⁶ of the world a side or less, 0.6 m at the equator, in words with the limit', () => {
      for (const lat of [0.001, 49, -60, 85]) {
        expect(boundsProblem(square(8, lat, LIMIT * 1.01)), `above at ${lat}`).toBeNull();
        expect(boundsProblem(square(8, lat, LIMIT * 0.99)), `below at ${lat}`).toMatch(
          /are too small for MapLibre/,
        );
      }
      // 0.597 m at the equator: a meter there is 1 / 40075016.69 of the world.
      expect((LIMIT / 360) * 40075016.68557849).toBeCloseTo(0.597, 3);
      expect(boundsProblem({ west: 8, south: 0, east: 8 + LIMIT / 2, north: LIMIT / 2 })).toBe(
        `its bounds (west 8, south 0, east ${8 + LIMIT / 2}, north ${LIMIT / 2}) are too small ` +
          'for MapLibre to place an image: its longer side in Web Mercator must be more than ' +
          '2⁻²⁶ of the world, 0.6 m at the equator',
      );
    });

    it('is measured by its longer side: a narrow strip that is long enough is taken', () => {
      expect(boundsProblem({ west: 8, south: 49, east: 8 + LIMIT / 10, north: 49.001 })).toBeNull();
      expect(boundsProblem({ west: 8, south: 49, east: 8.001, north: 49 + LIMIT / 10 })).toBeNull();
    });

    it('is refused exactly where MapLibre’s image source throws, and taken where it does not', () => {
      const spec = { type: 'image', coordinates: boundsCoordinates(square(8, 49, 1)) } as const;
      const source = new ImageSource('picture', spec, null as never, null as never);
      // The part of the map `setCoordinates` reads: the projection's world coordinates.
      Object.assign(source, {
        map: {
          style: {
            projection: {
              worldCoordinateHelper: {
                worldFromLngLat: (lng: number, lat: number) =>
                  MercatorCoordinate.fromLngLat([lng, lat]),
              },
            },
          },
        },
      });
      const places = (bounds: NeatMapBounds) => {
        try {
          source.setCoordinates(boundsCoordinates(bounds));
          return true;
        } catch {
          return false;
        }
      };
      const cases = [0.001, 49, -60, 85].flatMap((lat) =>
        [0.5, 0.99, 1.01, 2].map((share) => square(8, lat, LIMIT * share)),
      );
      cases.push(
        { west: 175, south: 0, east: 175 + LIMIT * 0.99, north: LIMIT * 0.5 },
        // Across the antimeridian and on another copy of the world, laid on the first.
        { west: 175, south: -10, east: 185, north: 10 },
        { west: 530, south: -10, east: 545, north: 10 },
        // Middles within 1e-9° of ±180 on some copy of the world, where a middle in degrees and
        // MapLibre's in Web Mercator round apart: these three are placed on the copy MapLibre's
        // middle picks, and the last lands off the world on every copy, so it is refused.
        {
          west: 179.9999999991901,
          south: 36.38335747337278,
          east: 180.00000000080985,
          north: 36.4,
        },
        { west: 539.9999999994476, south: 34.35282111611488, east: 540.0000000005523, north: 34.4 },
        { west: -540.0000000006588, south: -27.8, east: -539.9999999993413, north: -27.75 },
        { west: -180.0000000012417, south: 0, east: -179.99999999875837, north: 1 },
      );
      for (const bounds of cases) {
        expect(boundsProblem(bounds) === null, JSON.stringify(bounds)).toBe(places(bounds));
      }
      expect(cases.filter(places)).toHaveLength(13);
      expect(boundsProblem(cases[cases.length - 1])).toMatch(
        /cannot be laid on the world for MapLibre: moved by whole worlds, the middle of west and east still falls off it/,
      );
    });
  });

  it('lays a rectangle on the copy of the world MapLibre places an image on, the same place on the globe', () => {
    const band = { south: -10, north: 10 };
    const on = (west: number, east: number) => {
      const { west: w, east: e, south, north } = boundsOnWorld({ ...band, west, east });
      expect([south, north]).toEqual([band.south, band.north]);
      return [w, e];
    };
    // A middle at -180 or more and below 180 stays as it is, the same object.
    const given = { ...band, west: 170, east: 185 };
    expect(boundsOnWorld(given)).toBe(given);
    expect(on(-185, -175), 'its middle at -180').toEqual([-185, -175]);
    expect(on(-180, 180)).toEqual([-180, 180]);
    // A middle at 180 or more goes west, one below -180 east, by whole worlds.
    expect(on(175, 185), 'its middle at 180').toEqual([-185, -175]);
    expect(on(530, 545)).toEqual([170, 185]);
    expect(on(-190, -175)).toEqual([170, 185]);
    expect(on(-1000, -990)).toEqual([80, 90]);
    for (const [west, east] of [
      [175, 185],
      [530, 545],
      [-200, -190],
      [-170, 190],
      [-1000, -990],
    ]) {
      const [w, e] = on(west, east);
      const middle = (w + e) / 2;
      expect(middle >= -180 && middle < 180, `${west} to ${east}`).toBe(true);
      expect(e - w).toBeCloseTo(east - west, 9);
      expect(((w - west) / 360) % 1).toBeCloseTo(0, 9);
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
