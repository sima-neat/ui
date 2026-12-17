import type { ExpressionSpecification } from 'maplibre-gl';

/**
 * Road widths in pixels by zoom, after OpenStreetMap's standard style (OSM Carto), approximated:
 * each list is `[zoom, width, zoom, width, ...]`. Between stops the width grows exponentially, so
 * a road widens as the map zooms in and stays in proportion to the others. Each list starts about
 * where Carto starts drawing its roads, at or below the zoom the OpenMapTiles schema carries them
 * from (motorways from 4, trunk roads from 5, primary from 7, secondary from 9, tertiary from 11,
 * minor streets and slip roads from 12), as a thin line of a pixel or less.
 *
 * - `major`: motorways, trunk and primary roads.
 * - `medium`: secondary and tertiary roads.
 * - `minor`: minor streets.
 * - `link`: slip roads and ramps.
 * - `service`: service roads and tracks.
 * - `path`: footways, cycle paths and other paths.
 */
export const ROAD_WIDTHS = {
  major: [5, 0.5, 8, 1, 10, 1.5, 12, 2, 14, 7, 16, 10, 17, 18, 18, 21, 19, 27],
  medium: [9, 0.7, 10, 0.9, 12, 1.5, 14, 6, 16, 9, 17, 17, 18, 20, 19, 26],
  minor: [12, 0.6, 13, 1.5, 15, 5, 16, 6, 17, 15.5, 18, 17, 19, 23],
  link: [10, 0.7, 12, 1, 13, 1.5, 15, 4, 17, 11, 18, 13, 19, 17],
  service: [14, 1, 16, 3, 17, 7, 18, 8.5, 19, 12],
  path: [14, 0.7, 15, 1, 18, 1.6, 19, 2],
} as const;

/** A kind of road with its own width, a key of `ROAD_WIDTHS`. */
export type RoadWidth = keyof typeof ROAD_WIDTHS;

/** A kind of road drawn with a casing: every kind but paths. */
export type CasedRoad = Exclude<RoadWidth, 'path'>;

/** How much wider than the road its casing is, in pixels: 1.25 on each side. */
export const CASING_EXTRA = 2.5;

/**
 * The zoom each kind of road has its casing from. Below it the road is its fill alone, a thin
 * line, as Carto draws roads below zoom 12: a casing `CASING_EXTRA` wider would outweigh it.
 */
export const CASED_FROM: Record<CasedRoad, number> = {
  major: 12,
  medium: 12,
  minor: 13,
  link: 13,
  service: 14,
};

/** How fast a width grows between two stops: exponentially, by this base per zoom level. */
const WIDTH_BASE = 1.4;

/** A width that grows with the zoom through `stops` (`[zoom, px, ...]`), `extra` px added to each. */
export function zoomWidth(stops: readonly number[], extra = 0): ExpressionSpecification {
  const flat = stops.map((v, i) => (i % 2 ? v + extra : v));
  return ['interpolate', ['exponential', WIDTH_BASE], ['zoom'], ...flat] as ExpressionSpecification;
}

/**
 * `zoomWidth(stops)`'s value at `zoom`, as MapLibre evaluates it, for what draws a width itself:
 * held to the first and the last stop's width beyond them.
 */
export function zoomWidthAt(stops: readonly number[], zoom: number): number {
  if (zoom <= stops[0]) return stops[1];
  for (let i = 2; i < stops.length; i += 2) {
    if (zoom > stops[i]) continue;
    const [z0, w0, z1, w1] = [stops[i - 2], stops[i - 1], stops[i], stops[i + 1]];
    const t = (WIDTH_BASE ** (zoom - z0) - 1) / (WIDTH_BASE ** (z1 - z0) - 1);
    return w0 + t * (w1 - w0);
  }
  return stops[stops.length - 1];
}
