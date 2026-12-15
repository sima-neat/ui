import type { ExpressionSpecification, LineLayerSpecification } from 'maplibre-gl';

import { DATA_SOURCES, isDataSource } from './data-layers';
import type { MapColors } from './map-style';
import { ROAD_WIDTHS } from './road-widths';
import {
  ALTERNATIVES_SOURCE,
  ROUTE_WIDTH,
  routeWidthAt,
  routeGradient,
  routeKey,
  routeLineLayers,
  ROUTES_LAST,
  routeSource,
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

/** The color a `step` on `line-progress` gives at `progress`. */
function colorAt(expression: ExpressionSpecification, progress: number): unknown {
  const [step, input, first, ...stops] = expression as unknown[];
  expect(step).toBe('step');
  expect(input).toEqual(['line-progress']);
  let color = first;
  for (let i = 0; i + 1 < stops.length; i += 2) {
    if (progress >= (stops[i] as number)) color = stops[i + 1];
  }
  return color;
}

/** A zoom width expression's value at one of its stops. */
function widthAt(expression: unknown, zoom: number): number {
  const stops = (expression as unknown[]).slice(3) as number[];
  const at = stops.findIndex((v, i) => i % 2 === 0 && v === zoom);
  expect(at, `a stop at ${zoom}`).toBeGreaterThanOrEqual(0);
  return stops[at + 1];
}

describe('routeGradient', () => {
  it('draws the driven part before the share and the route after it', () => {
    const gradient = routeGradient(COLORS, 0.25);
    expect(gradient).toEqual(['step', ['line-progress'], '#driven', 0.25, '#r0ute']);
    expect(colorAt(gradient, 0.2)).toBe('#driven');
    expect(colorAt(gradient, 0.3)).toBe('#r0ute');
  });

  it('draws the whole route ahead without a share or at 0', () => {
    for (const share of [null, 0]) {
      const gradient = routeGradient(COLORS, share);
      expect(colorAt(gradient, 0)).toBe('#r0ute');
      expect(colorAt(gradient, 1)).toBe('#r0ute');
    }
  });

  it('draws the whole route driven at 1, its end included', () => {
    const gradient = routeGradient(COLORS, 1);
    expect(colorAt(gradient, 0)).toBe('#driven');
    expect(colorAt(gradient, 1)).toBe('#driven');
  });
});

describe('routeLineLayers', () => {
  const [casing, line] = routeLineLayers('neat-route-s1', COLORS, 0.5) as LineLayerSpecification[];

  it('draws a casing under the line, both from the route’s source, round', () => {
    expect(casing.id).toBe('neat-route-s1-casing');
    expect(line.id).toBe('neat-route-s1-line');
    for (const layer of [casing, line]) {
      expect(layer.type).toBe('line');
      expect(layer.source).toBe('neat-route-s1');
      expect(layer.layout).toMatchObject({ 'line-cap': 'round', 'line-join': 'round' });
    }
    expect(casing.paint?.['line-color']).toBe('#casing');
  });

  it('colors the line by its gradient, not by a color', () => {
    expect(line.paint?.['line-gradient']).toEqual(routeGradient(COLORS, 0.5));
    expect(line.paint).not.toHaveProperty('line-color');
  });

  it('is wider than a major road at zoom 16, its casing wider than it at every zoom', () => {
    const major = ROAD_WIDTHS.major;
    expect(widthAt(line.paint?.['line-width'], 16)).toBeGreaterThan(major[major.indexOf(16) + 1]);
    for (let i = 0; i < ROUTE_WIDTH.length; i += 2) {
      const zoom = ROUTE_WIDTH[i];
      expect(widthAt(casing.paint?.['line-width'], zoom)).toBeGreaterThan(
        widthAt(line.paint?.['line-width'], zoom),
      );
    }
  });
});

describe('routeSource and routeKey', () => {
  it('measures its line for the gradient', () => {
    const data = { type: 'FeatureCollection' as const, features: [] };
    expect(routeSource(data)).toEqual({ type: 'geojson', data, lineMetrics: true });
  });

  it('keeps a number and a string of the same digits apart', () => {
    expect(routeKey(1)).not.toBe(routeKey('1'));
    expect(routeKey('a b')).toBe(routeKey('a b'));
  });

  it('counts as the app’s data, as the alternatives’ source does', () => {
    expect(isDataSource(routeKey(7))).toBe(true);
    expect(DATA_SOURCES).toContain(ALTERNATIVES_SOURCE);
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
    expect(widthAt(line.paint?.['line-width'], 16)).toBeLessThan(widthAt(ROUTE_WIDTH_AT, 16));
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

/** The route line's width expression, for comparisons. */
const ROUTE_WIDTH_AT = (routeLineLayers('k', COLORS, null)[1] as LineLayerSpecification).paint?.[
  'line-width'
];

describe('routeWidthAt', () => {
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
