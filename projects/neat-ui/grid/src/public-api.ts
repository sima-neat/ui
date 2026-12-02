/*
 * Public API surface of @sima/neat-ui/grid: a layout part that places its cells in columns and
 * rows. A secondary entry point, so an app's main bundle carries it only if a page it loads imports
 * it. It imports the primary entry point (`@sima/neat-ui`) by package name; the primary never
 * imports it. Every export added here is a promise to consumers.
 *
 * Nothing is exported yet: the types `NeatGridArrangement`, `NeatGridGap`, `NeatGridLayout`,
 * `NeatGridTrack` and `NeatGridTracks` (`lib/grid-model.ts`) join `NeatGrid` here with its topic in
 * the showcase, since the docs require a topic and an example for every public export.
 */
export {};
