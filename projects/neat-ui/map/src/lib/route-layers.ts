/*
 * The style layers that draw the app's routes (`NeatMapRoute`), in the navigation look: a casing
 * under a line, round, wider than a major road; the line's color a `line-gradient` stepping at the
 * share of its length driven, so a new progress is one paint change and no new geometry. MapLibre's
 * `line-gradient` takes nothing from a feature, so each route that is not an alternative has a
 * source of its own (`routeKey`, `routeSource`) and layers of its own (`routeLineLayers`), which the
 * engine adds and removes as routes come and go, just under `ROUTES_LAST`. The alternatives share
 * one fixed source and layers, drawn under every route (`routeStyleLayers`), a plain color and
 * narrower. `ROUTES_LAST` is an empty layer the base map's labels go over on a flat map, so a
 * street's name stays readable on a route. A function of its input alone, so the specs read what
 * it makes.
 */
import type {
  BackgroundLayerSpecification,
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  LineLayerSpecification,
} from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';

import type { MapColors } from './map-style';
import { ROAD_WIDTHS, zoomWidth, zoomWidthAt } from './road-widths';

/** The map's colors a route and its waypoints are drawn in, by their tokens. */
const ROUTE_COLOR_TOKENS = [
  'neat-map-route',
  'neat-map-route-casing',
  'neat-map-route-driven',
  'neat-map-route-alternative',
  'neat-map-waypoint',
  'neat-map-waypoint-text',
  'neat-map-label',
  'neat-map-label-halo',
] as const satisfies readonly (keyof MapColors)[];

/** The map's colors a route and its waypoints are drawn in. */
export type RouteColors = Pick<MapColors, (typeof ROUTE_COLOR_TOKENS)[number]>;

/** The colors of `colors` a route and its waypoints are drawn in. */
export const routeColorsOf = (colors: MapColors): RouteColors =>
  Object.fromEntries(ROUTE_COLOR_TOKENS.map((name) => [name, colors[name]])) as RouteColors;

/** What every route's source and layer id starts with, and the fixed route sources' too. */
const ROUTE_PREFIX = 'neat-route-';

/** The empty layer just over the routes' lines: the base map's labels go over it on a flat map. */
export const ROUTES_LAST = 'neat-routes-last';

/** The one source of every alternative route's line. */
export const ALTERNATIVES_SOURCE = `${ROUTE_PREFIX}alternatives`;

/** The fixed sources of the routes, which the style lists among the app's data sources. */
export const ROUTE_DATA_SOURCES: readonly string[] = [ALTERNATIVES_SOURCE];

/**
 * A route's line width in px by zoom: 4 px when zoomed out, and from zoom 14, where a major road
 * is drawn wide, 2 px wider than a major road at each of its stops, so the route covers the road
 * it runs along.
 */
export const ROUTE_WIDTH: readonly number[] = [
  5,
  4,
  12,
  4,
  ...ROAD_WIDTHS.major.flatMap((v, i, all) => (i % 2 === 0 && v >= 14 ? [v, all[i + 1] + 2] : [])),
];

/** A route's line width in px at `zoom`, as MapLibre draws `ROUTE_WIDTH`. */
export const routeWidthAt = (zoom: number): number => zoomWidthAt(ROUTE_WIDTH, zoom);

/** How much narrower an alternative's line is than a route's, px. */
const ALTERNATIVE_NARROWER = 2;

/** How much wider a route's casing is than its line, px: 2 on each side. */
export const ROUTE_CASING_EXTRA = 4;

/**
 * Where the step goes for a route driven to its end: past `line-progress`'s last value, 1, so
 * the end is drawn driven too (a stop at 1 would leave its last texel ahead).
 */
const PAST_THE_END = 2;

/**
 * The source and layer id of the route `id`: a number and a string of the same digits are told
 * apart, as `NeatMapRoute.id` tells them.
 */
export const routeKey = (id: string | number): string =>
  `${ROUTE_PREFIX}${typeof id === 'number' ? 'n' : 's'}${id}`;

/** Whether `id` is a route's source, or a fixed source of the routes'. */
export const isRouteSource = (id: string): boolean => id.startsWith(ROUTE_PREFIX);

/** A route's source: its line, measured along its length, as `line-gradient` needs. */
export function routeSource(line: FeatureCollection): GeoJSONSourceSpecification {
  return { type: 'geojson', data: line, lineMetrics: true };
}

/**
 * A route line's color along it: driven up to `share` of its length (`line-progress`), ahead
 * after it; all ahead without a share.
 */
export function routeGradient(colors: RouteColors, share: number | null): ExpressionSpecification {
  const at = share === null ? 0 : share >= 1 ? PAST_THE_END : share;
  return ['step', ['line-progress'], colors['neat-map-route-driven'], at, colors['neat-map-route']];
}

const ROUND: LineLayerSpecification['layout'] = { 'line-cap': 'round', 'line-join': 'round' };

/** A route's casing and line, bottom up, from its source `key`, driven up to `share`. */
export function routeLineLayers(
  key: string,
  colors: RouteColors,
  share: number | null,
): LayerSpecification[] {
  return [
    {
      id: `${key}-casing`,
      type: 'line',
      source: key,
      layout: ROUND,
      paint: {
        'line-color': colors['neat-map-route-casing'],
        'line-width': zoomWidth(ROUTE_WIDTH, ROUTE_CASING_EXTRA),
      },
    },
    {
      id: `${key}-line`,
      type: 'line',
      source: key,
      layout: ROUND,
      paint: {
        'line-gradient': routeGradient(colors, share),
        'line-width': zoomWidth(ROUTE_WIDTH),
      },
    },
  ];
}

/**
 * The routes' fixed layers, bottom up: the alternatives' casing and line, quieter and narrower than
 * a route's, then `ROUTES_LAST`, which every route's layers go under.
 */
export function routeStyleLayers(colors: RouteColors): LayerSpecification[] {
  const sentinel: BackgroundLayerSpecification = {
    id: ROUTES_LAST,
    type: 'background',
    paint: { 'background-opacity': 0 },
  };
  return [
    {
      id: `${ALTERNATIVES_SOURCE}-casing`,
      type: 'line',
      source: ALTERNATIVES_SOURCE,
      layout: ROUND,
      paint: {
        'line-color': colors['neat-map-route-casing'],
        'line-width': zoomWidth(ROUTE_WIDTH, ROUTE_CASING_EXTRA - ALTERNATIVE_NARROWER),
      },
    },
    {
      id: `${ALTERNATIVES_SOURCE}-line`,
      type: 'line',
      source: ALTERNATIVES_SOURCE,
      layout: ROUND,
      paint: {
        'line-color': colors['neat-map-route-alternative'],
        'line-width': zoomWidth(ROUTE_WIDTH, -ALTERNATIVE_NARROWER),
      },
    },
    sentinel,
  ];
}
