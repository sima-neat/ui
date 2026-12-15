/*
 * The style layers of the app's routes (`NeatMapRoute`), in the navigation look. A route's casing
 * and line are drawn by a custom layer (`route-lines-layer.ts`), which the engine puts just under
 * `ROUTE_MARKS`, the direction marks along every route's path, from the routes' paths' one source; here are
 * the widths it draws them at, by zoom (`ROUTE_WIDTH`, `routeWidthAt`), and the alternatives'
 * layers, quieter and narrower, under every route, from one source of their lines, with no marks.
 * `ROUTES_LAST` is an empty layer the base map's labels go over on a flat map, so a street's name
 * stays readable on a route. A function of its input alone, so the specs read what it makes.
 */
import type {
  BackgroundLayerSpecification,
  LayerSpecification,
  LineLayerSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import type { MapColors } from './map-style';
import { ROAD_WIDTHS, zoomWidth, zoomWidthAt } from './road-widths';
import { ROUTE_MARK, ROUTE_MARK_EXTENT } from './route-mark';

/** The map's colors the routes' style layers and their waypoints are drawn in. */
export type RouteColors = Pick<
  MapColors,
  | 'neat-map-route'
  | 'neat-map-route-casing'
  | 'neat-map-route-driven'
  | 'neat-map-route-alternative'
  | 'neat-map-waypoint'
  | 'neat-map-waypoint-text'
  | 'neat-map-label'
  | 'neat-map-label-halo'
>;

/** What the routes' sources' ids start with. */
const ROUTE_PREFIX = 'neat-route-';

/** The empty layer just over the routes' lines: the base map's labels go over it on a flat map. */
export const ROUTES_LAST = 'neat-routes-last';

/** The direction marks along the routes' paths, just over their lines, which the engine puts under it. */
export const ROUTE_MARKS = 'neat-route-marks';

/** The one source of every alternative route's line. */
export const ALTERNATIVES_SOURCE = `${ROUTE_PREFIX}alternatives`;

/**
 * The one source of the lines of every route that is not an alternative, each feature's `route`
 * its id, for what is drawn along them: the custom layer draws the lines themselves.
 */
export const PATHS_SOURCE = `${ROUTE_PREFIX}paths`;

/** The sources of the routes, which the style lists among the app's data sources. */
export const ROUTE_DATA_SOURCES: readonly string[] = [ALTERNATIVES_SOURCE, PATHS_SOURCE];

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

const ROUND: LineLayerSpecification['layout'] = { 'line-cap': 'round', 'line-join': 'round' };

/** How much of the route's line a direction mark's height takes. */
const MARK_SHARE = 0.6;

/** How far apart the direction marks are along a route, px. */
const MARK_SPACING = 72;

/** From this zoom on, where a route's line is wide enough to hold them, it shows its marks. */
const MARKS_FROM = 15;

/**
 * The direction marks along every route that is not an alternative, its whole length (MapLibre cannot
 * filter a symbol by `line-progress`, so the driven part has them too), in the casing's color,
 * which reads on the route and on the driven part. Each is turned along its line, so it points in
 * driving order, never turned upright, and always shown.
 */
function routeMarks(colors: RouteColors): SymbolLayerSpecification {
  const scale = MARK_SHARE / ROUTE_MARK_EXTENT;
  return {
    id: ROUTE_MARKS,
    type: 'symbol',
    source: PATHS_SOURCE,
    minzoom: MARKS_FROM,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': MARK_SPACING,
      'icon-image': ROUTE_MARK,
      'icon-size': zoomWidth(ROUTE_WIDTH.map((v, i) => (i % 2 ? v * scale : v))),
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-keep-upright': false,
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
    },
    paint: { 'icon-color': colors['neat-map-route-casing'] },
  };
}

/**
 * The routes' layers, bottom up: the alternatives' casing and line, quieter and narrower than a
 * route's, the direction marks along the routes (`ROUTE_MARKS`), which the routes' lines go under, then
 * `ROUTES_LAST`.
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
    routeMarks(colors),
    sentinel,
  ];
}
