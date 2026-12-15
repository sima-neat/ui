import type { LineLayerSpecification } from 'maplibre-gl';

import { DATA_SOURCES, isDataSource } from './data-layers';
import type { MapColors } from './map-style';
import { ROAD_WIDTHS } from './road-widths';
import {
  ALTERNATIVES_SOURCE,
  PATHS_SOURCE,
  ROUTE_WIDTH,
  routeWidthAt,
  ROUTES_LAST,
  routeStyleLayers,
} from './route-layers';

const COLORS = {
  'neat-map-route': '#r0ute',
  'neat-map-route-casing': '#casing',
  'neat-map-route-driven': '#driven',
  'neat-map-route-alternative': '#altern',
  'neat-map-waypoint': '#waypnt',
  'neat-map-waypoint-text': '#wptext',
  'neat-map-label': '#label',
  'neat-map-label-halo': '#halo',
} as unknown as MapColors;

/** A zoom width expression's value at one of its stops. */
function widthAt(expression: unknown, zoom: number): number {
  const stops = (expression as unknown[]).slice(3) as number[];
  const at = stops.findIndex((v, i) => i % 2 === 0 && v === zoom);
  expect(at, `a stop at ${zoom}`).toBeGreaterThanOrEqual(0);
  return stops[at + 1];
}

describe('the routes’ sources', () => {
  it('count as the app’s data, the paths’ and the alternatives’', () => {
    expect(DATA_SOURCES).toContain(ALTERNATIVES_SOURCE);
    expect(DATA_SOURCES).toContain(PATHS_SOURCE);
    expect(isDataSource(PATHS_SOURCE)).toBe(true);
  });
});

describe('routeStyleLayers', () => {
  const layers = routeStyleLayers(COLORS);

  it('draws the alternatives quieter, under the sentinel that the routes go under', () => {
    expect(layers.map((l) => l.id)).toEqual([
      `${ALTERNATIVES_SOURCE}-casing`,
      `${ALTERNATIVES_SOURCE}-line`,
      ROUTES_LAST,
    ]);
    const [casing, line] = layers as LineLayerSpecification[];
    expect(casing.source).toBe(ALTERNATIVES_SOURCE);
    expect(line.paint?.['line-color']).toBe('#altern');
    expect(widthAt(line.paint?.['line-width'], 16)).toBeLessThan(routeWidthAt(16));
  });

  it('has a sentinel that draws nothing', () => {
    const sentinel = layers.at(-1)!;
    expect(sentinel).toEqual({
      id: ROUTES_LAST,
      type: 'background',
      paint: { 'background-opacity': 0 },
    });
  });
});

describe('routeWidthAt', () => {
  it('is wider than a major road at zoom 16', () => {
    const major = ROAD_WIDTHS.major;
    expect(routeWidthAt(16)).toBeGreaterThan(major[major.indexOf(16) + 1]);
  });

  it('is the route’s width at each of its stops', () => {
    for (let i = 0; i < ROUTE_WIDTH.length; i += 2) {
      expect(routeWidthAt(ROUTE_WIDTH[i])).toBeCloseTo(ROUTE_WIDTH[i + 1], 9);
    }
  });

  it('holds the first and the last stop’s width beyond them', () => {
    expect(routeWidthAt(2)).toBe(ROUTE_WIDTH[1]);
    expect(routeWidthAt(22)).toBe(ROUTE_WIDTH.at(-1));
  });

  it('grows between stops as MapLibre interpolates exponentially, base 1.4', () => {
    const at = (z: number) => ROUTE_WIDTH[ROUTE_WIDTH.indexOf(z) + 1];
    const t = (1.4 ** (15 - 14) - 1) / (1.4 ** (16 - 14) - 1);
    expect(routeWidthAt(15)).toBeCloseTo(at(14) + t * (at(16) - at(14)), 9);
  });
});
