import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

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

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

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
