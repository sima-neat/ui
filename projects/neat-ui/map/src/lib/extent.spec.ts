import { dataExtent } from './extent';
import { footprint } from './footprint';
import type { NeatMapFeatureCollection } from './model';

describe('dataExtent', () => {
  it('covers a route’s path and its waypoints, an alternative’s too', () => {
    const route = {
      id: 'r',
      lonLat: new Float64Array([9, 48, 9.1, 48.1]),
      waypoints: [{ lat: 47.9, lon: 9.05 }],
    };
    const alternative = {
      id: 'alt',
      lonLat: new Float64Array([9.1, 48, 9.2, 48]),
      alternative: true,
    };
    expect(dataExtent({ routes: [route, alternative] })).toEqual({
      west: 9,
      south: 47.9,
      east: 9.2,
      north: 48.1,
    });
  });

  it('leaves out what the map does not draw: an alternative’s waypoints and a second route of an id', () => {
    const route = { id: 'r', lonLat: new Float64Array([9, 48, 9.1, 48.1]) };
    const alternative = {
      id: 'alt',
      lonLat: new Float64Array([9, 48, 9.05, 48.05]),
      alternative: true,
      waypoints: [{ lat: 40, lon: 9 }],
    };
    const again = { id: 'r', lonLat: new Float64Array([20, 60, 21, 61]) };
    expect(dataExtent({ routes: [route, alternative, again] })).toEqual({
      west: 9,
      south: 48,
      east: 9.1,
      north: 48.1,
    });
  });

  it('frames a route across the antimeridian as drawn, its waypoints on its side, not the world', () => {
    const route = {
      id: 'r',
      lonLat: new Float64Array([179.9, 0, -179.9, 0.1]),
      waypoints: [
        { lat: 0, lon: 179.9 },
        { lat: -0.1, lon: -179.95 },
      ],
    };
    const navigationChevron = { lat: 0.05, lon: -179.95, bearing: 90 };
    const extent = dataExtent({ routes: [route], navigationChevron })!;
    expect(extent.west).toBeCloseTo(179.9, 9);
    expect(extent.east).toBeCloseTo(180.1, 9);
    expect(extent.south).toBe(-0.1);
    expect(extent.north).toBe(0.1);
    expect(dataExtent({ navigationChevron })?.west).toBe(-179.95);
  });

  it('is null for nothing', () => {
    expect(dataExtent({})).toBeNull();
    expect(dataExtent({ frame: {}, background: {}, foreground: null, markers: [] })).toBeNull();
  });

  it('is a zero-size box for one point', () => {
    expect(dataExtent({ markers: [{ id: 1, lat: 49, lon: 8 }] })).toEqual({
      west: 8,
      south: 49,
      east: 8,
      north: 49,
    });
  });

  it('covers an object by its footprint', () => {
    const object = { lat: 49, lon: 8, length: 4, width: 2, bearing: 0, label: 'car' };
    const box = dataExtent({ frame: { objects: [object] } });
    const ring = footprint(object).ring;
    expect(box?.north).toBe(Math.max(...ring.map((p) => p[1])));
    expect(box?.west).toBe(Math.min(...ring.map((p) => p[0])));
    expect(box!.north).toBeGreaterThan(49);
  });

  it('covers points, lines, grids, layers and markers', () => {
    const box = dataExtent({
      frame: {
        points: [{ label: 'a', lonLat: new Float64Array([1, 2, 3, 4]) }],
        lines: [{ label: 'b', lonLat: new Float64Array([-5, 0, 0, 0]) }],
        grids: [
          {
            label: 'g',
            cells: new Uint8Array(1),
            columns: 1,
            rows: 1,
            bounds: { west: 0, south: -3, east: 2, north: 1 },
          },
        ],
      },
      background: { points: [{ label: 'c', lonLat: new Float64Array([9, 1]) }] },
      foreground: { lines: [{ label: 'd', lonLat: new Float64Array([0, 7]) }] },
      markers: [{ id: 'm', lat: 2, lon: -6 }],
    });
    expect(box).toEqual({ west: -6, south: -3, east: 9, north: 7 });
  });

  it('includes the coordinates of a GeoJSON layer, nested to any depth', () => {
    const geojson: NeatMapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: null, geometry: { type: 'Point', coordinates: [10, 20] } },
        {
          type: 'Feature',
          properties: { label: 'x' },
          geometry: {
            type: 'MultiPolygon',
            coordinates: [
              [
                [
                  [-1, -2],
                  [3, -2],
                  [3, 4],
                ],
              ],
            ],
          },
        },
        { type: 'Feature', properties: null, geometry: null },
      ],
    };
    expect(dataExtent({ background: { geojson } })).toEqual({
      west: -1,
      south: -2,
      east: 10,
      north: 20,
    });
  });

  it('skips non-finite coordinates', () => {
    const box = dataExtent({
      frame: { points: [{ label: 'a', lonLat: new Float64Array([NaN, 1, 2, 3]) }] },
    });
    expect(box).toEqual({ west: 2, south: 3, east: 2, north: 3 });
  });
});
