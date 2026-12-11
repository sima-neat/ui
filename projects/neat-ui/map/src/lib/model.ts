/**
 * How much of the base map the map draws: `full` is the roads, water, buildings and every label,
 * `quiet` is paler, with major labels only and no points of interest, and `none` draws nothing
 * but the app's data on the map's background.
 */
export type NeatMapBasemap = 'full' | 'quiet' | 'none';
