import type {
  CircleLayerSpecification,
  LineLayerSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { DATA_SOURCES, isDataSource } from './data-layers';
import type { MapColors } from './map-style';
import { ROAD_WIDTHS } from './road-widths';
import { ROUTE_MARK } from './route-mark';
import {
  ALTERNATIVES_SOURCE,
  PATHS_SOURCE,
  ROUTE_MARKS,
  ROUTE_WIDTH,
  routeWidthAt,
  ROUTES_LAST,
  routeStyleLayers,
  WAYPOINT_LAYERS,
  waypointLayers,
  WAYPOINTS_SOURCE,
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
    expect(DATA_SOURCES).toContain(WAYPOINTS_SOURCE);
    expect(isDataSource(PATHS_SOURCE)).toBe(true);
    expect(isDataSource(WAYPOINTS_SOURCE)).toBe(true);
  });
});

describe('routeStyleLayers', () => {
  const layers = routeStyleLayers(COLORS);

  it('draws the alternatives quieter, under the routes’ marks and the sentinel', () => {
    expect(layers.map((l) => l.id)).toEqual([
      `${ALTERNATIVES_SOURCE}-casing`,
      `${ALTERNATIVES_SOURCE}-line`,
      ROUTE_MARKS,
      ROUTES_LAST,
    ]);
    const [casing, line] = layers as LineLayerSpecification[];
    expect(casing.source).toBe(ALTERNATIVES_SOURCE);
    expect(line.paint?.['line-color']).toBe('#altern');
    expect(widthAt(line.paint?.['line-width'], 16)).toBeLessThan(routeWidthAt(16));
  });

  it('puts direction marks along the routes’ paths, in the casing’s color, always shown', () => {
    const marks = layers.find((l) => l.id === ROUTE_MARKS) as SymbolLayerSpecification;
    expect(marks.type).toBe('symbol');
    expect(marks.source).toBe(PATHS_SOURCE);
    expect(marks.layout).toMatchObject({
      'symbol-placement': 'line',
      'icon-image': ROUTE_MARK,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-keep-upright': false,
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
    });
    expect(marks.layout?.['symbol-spacing']).toBeGreaterThan(0);
    expect(marks.paint?.['icon-color']).toBe('#casing');
  });

  it('sizes the direction marks with the route’s width, so they stay inside its line', () => {
    const marks = layers.find((l) => l.id === ROUTE_MARKS) as SymbolLayerSpecification;
    const size = marks.layout?.['icon-size'];
    expect(widthAt(size, 18) / widthAt(size, 14)).toBeCloseTo(routeWidthAt(18) / routeWidthAt(14));
  });

  it('marks no alternative', () => {
    const symbols = layers.filter((l) => l.type === 'symbol') as SymbolLayerSpecification[];
    expect(symbols.map((l) => l.source)).toEqual([PATHS_SOURCE]);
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

describe('waypointLayers', () => {
  const layers = waypointLayers(COLORS);
  const byId = (id: string) => layers.find((l) => l.id === id)!;
  const [names, marks, centers, numbers] = WAYPOINT_LAYERS;

  it('draws the names under the marks, so no name hides a mark, then the centers and numbers', () => {
    expect(layers.map((l) => l.id)).toEqual([...WAYPOINT_LAYERS]);
    for (const l of layers) expect((l as CircleLayerSpecification).source).toBe(WAYPOINTS_SOURCE);
    expect(byId(marks).type).toBe('circle');
    expect(byId(centers).type).toBe('circle');
  });

  it('always shows the numbers, in the kit’s bold, and lets a name give way', () => {
    const number = byId(numbers) as SymbolLayerSpecification;
    expect(number.layout).toMatchObject({
      'text-field': ['get', 'number'],
      'text-font': ['Noto Sans Bold'],
      'text-allow-overlap': true,
    });
    expect(number.paint?.['text-color']).toEqual(['case', ['get', 'passed'], '#label', '#wptext']);
    const name = byId(names) as SymbolLayerSpecification;
    expect(name.layout?.['text-field']).toEqual(['get', 'name']);
    expect(name.layout?.['text-allow-overlap']).not.toBe(true);
    expect(name.paint).toMatchObject({ 'text-color': '#label', 'text-halo-color': '#halo' });
  });

  it('fills a passed mark in the driven color, and rings every mark in the casing’s', () => {
    const mark = byId(marks) as CircleLayerSpecification;
    expect(mark.paint?.['circle-stroke-color']).toBe('#casing');
    expect(JSON.stringify(mark.paint?.['circle-color'])).toContain('["get","passed"]');
    expect(JSON.stringify(mark.paint?.['circle-color'])).toContain('"#driven"');
  });

  it('draws the end larger than a stop', () => {
    const radius = (byId(marks) as CircleLayerSpecification).paint?.['circle-radius'] as unknown[];
    expect(radius[0]).toBe('match');
    // A stop's is the match's last value, for every kind but the start and the end.
    expect(radius[radius.indexOf('end') + 1]).toBeGreaterThan(radius.at(-1) as number);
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
