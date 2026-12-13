import type { NeatMapBounds, NeatMapTerrain, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
