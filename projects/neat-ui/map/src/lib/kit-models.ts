/**
 * The scheme of an address in the map's assets folder: the map resolves an address of `models`
 * that starts with it there, wherever `assets` says the folder is, and any other against the
 * document.
 */
export const ASSETS_SCHEME = 'neat-map:';

/**
 * The kit's sedan, a 3D model of a car (Kenney's Car Kit, CC0) that the map's assets hold: give
 * it a label in `models`, `{ car: NEAT_MAP_SEDAN }`. The map finds it in its assets folder,
 * wherever `assets` says that is.
 */
export const NEAT_MAP_SEDAN = `${ASSETS_SCHEME}models/sedan.glb`;
