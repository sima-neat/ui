/**
 * How much of the base map the map draws: `full` is the roads, water, buildings and every label,
 * `quiet` is paler, with major labels only and no points of interest, and `none` draws nothing
 * but the app's data on the map's background.
 */
export type NeatMapBasemap = 'full' | 'quiet' | 'none';

/** A rectangle on the earth, in degrees: its west and east longitudes, its south and north latitudes. */
export interface NeatMapBounds {
  /** The west edge's longitude. */
  readonly west: number;
  /** The south edge's latitude. */
  readonly south: number;
  /** The east edge's longitude. */
  readonly east: number;
  /** The north edge's latitude. */
  readonly north: number;
}

/**
 * What a plain mouse wheel does over an interactive map: `ctrl` scrolls the page and zooms the map
 * only with Ctrl or ⌘ held, so a map in a long page does not catch the wheel; `capture` zooms the
 * map on every wheel turn.
 */
export type NeatMapWheel = 'ctrl' | 'capture';
