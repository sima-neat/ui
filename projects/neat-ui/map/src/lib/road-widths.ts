/**
 * Road widths in pixels by zoom, after OpenStreetMap's standard style (OSM Carto), approximated:
 * each list is `[zoom, width, zoom, width, ...]`. Between stops the width grows exponentially, so
 * a road widens as the map zooms in and stays in proportion to the others.
 *
 * - `major`: motorways, trunk and primary roads.
 * - `medium`: secondary and tertiary roads.
 * - `minor`: minor streets.
 * - `link`: slip roads and ramps.
 * - `service`: service roads and tracks.
 * - `path`: footways, cycle paths and other paths.
 */
export const ROAD_WIDTHS = {
  major: [12, 2, 14, 7, 16, 10, 17, 18, 18, 21, 19, 27],
  medium: [12, 1.5, 14, 6, 16, 9, 17, 17, 18, 20, 19, 26],
  minor: [13, 1.5, 15, 5, 16, 6, 17, 15.5, 18, 17, 19, 23],
  link: [13, 1.5, 15, 4, 17, 11, 18, 13, 19, 17],
  service: [14, 1, 16, 3, 17, 7, 18, 8.5, 19, 12],
  path: [15, 1, 18, 1.6, 19, 2],
} as const;

/** A kind of road with its own width, a key of `ROAD_WIDTHS`. */
export type RoadWidth = keyof typeof ROAD_WIDTHS;

/** How much wider than the road its casing is, in pixels: 1.25 on each side. */
export const CASING_EXTRA = 2.5;
