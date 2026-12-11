/**
 * Where a map's tiles come from: a TileJSON address, or the address of a `.pmtiles` file, absolute
 * or relative to the document.
 */
export type NeatMapTiles = string;

/**
 * OpenFreeMap's planet tiles, the address to pass as `tiles` for a map of the world with no tile
 * server of your own. There is no default tile source: an app names its own, and says so by
 * passing this or another address.
 */
export const NEAT_MAP_OPENFREEMAP = 'https://tiles.openfreemap.org/planet';

/** Whether `tiles` names a `.pmtiles` file: its path, before any `?` or `#`, ends in `.pmtiles`. */
export function isPmtiles(tiles: NeatMapTiles): boolean {
  return /\.pmtiles$/i.test(tiles.split(/[?#]/, 1)[0]);
}
