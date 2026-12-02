/*
 * Public API surface of @sima-palette/ui/grid: a layout part that places its cells in columns and
 * rows, arranged anew from widths of its own. A secondary entry point, so an app's main bundle
 * carries it only if a page it loads imports it. It imports nothing of the kit's other entry
 * points, and the primary never imports it. Every export added here is a promise to consumers.
 */
export type {
  NeatGridArrangement,
  NeatGridGap,
  NeatGridLayout,
  NeatGridTrack,
  NeatGridTracks,
} from './lib/grid-model';
export { NeatGrid, NeatGridCell } from './lib/grid';
