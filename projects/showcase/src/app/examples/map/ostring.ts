import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
