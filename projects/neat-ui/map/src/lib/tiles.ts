import type { NeatMapTerrain, NeatMapTiles } from './model';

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

/**
 * Mapterhorn's elevation tiles, the address to pass as `terrain.tiles` for terrain with no tile
 * server of your own. Like `NEAT_MAP_OPENFREEMAP` it is a free online service with no guarantees,
 * so an app that must work offline names its own `.pmtiles` file instead. The tiles' data is under
 * each of its sources' licenses, which the map credits in its corner while `terrain` is set.
 */
export const NEAT_MAP_MAPTERHORN = 'https://tiles.mapterhorn.com/tilejson.json';

/**
 * The credit the map shows in its corner while `terrain` is set, whatever its tiles, its space a
 * no-break space, and where it links: Mapterhorn's attribution page, which names each of its
 * sources. Elevation tiles from elsewhere are credited by the app in `attribution`.
 */
export const TERRAIN_CREDIT = 'Terrain:\u00a0Mapterhorn';
export const TERRAIN_CREDIT_SITE = 'https://mapterhorn.com/attribution';

/**
 * A source's address for tiles at `address`, absolute (`resolveAddress` resolved it against the
 * document, so a relative one follows the document's base, as under a sub-path deployment): a
 * `.pmtiles` file goes through the `pmtiles` protocol, a TileJSON address stays as it is.
 */
export function tilesUrl(address: string): string {
  return isPmtiles(address) ? `pmtiles://${address}` : address;
}

/**
 * The style's elevation source for terrain tiles at `address`, absolute (`tilesUrl`):
 * Terrarium-encoded 512 px tiles.
 */
export function terrainSource(address: string): {
  type: 'raster-dem';
  url: string;
  encoding: 'terrarium';
  tileSize: 512;
} {
  return { type: 'raster-dem', url: tilesUrl(address), encoding: 'terrarium', tileSize: 512 };
}

/** The terrain's exaggeration: 1 unless a finite number, held to 0 to 5. */
export function terrainExaggeration(terrain: NeatMapTerrain): number {
  const given = terrain.exaggeration;
  return typeof given === 'number' && Number.isFinite(given) ? Math.min(5, Math.max(0, given)) : 1;
}
