/*
 * The map's style: MapLibre's description of what to draw, made from the theme's map colors. Spartan
 * has no map, so the style is the kit's own. It is written against the OpenMapTiles vector tile
 * schema (https://openmaptiles.org/schema/), which every tile source the map accepts follows, and
 * not copied from a published style: the kit draws no icons and no road shields, gives roads the
 * widths of OSM Carto (`road-widths.ts`) with round caps, and takes every color from a `--neat-map-*`
 * token, so a scheme switch or a rebrand is the theme's change alone.
 *
 * A function of its input and nothing else, so the specs read the style it makes.
 */
import type {
  ExpressionSpecification,
  FilterSpecification,
  ImageSourceSpecification,
  LayerSpecification,
  RasterLayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';

import { boundsCoordinates, dataLayers, dataSources } from './data-layers';
import type {
  NeatMapBasemap,
  NeatMapBasemapLabels,
  NeatMapBuildings,
  NeatMapPicture,
} from './model';
import {
  CASED_FROM,
  CASING_EXTRA,
  CasedRoad,
  ROAD_WIDTHS,
  RoadWidth,
  zoomWidth,
} from './road-widths';
import { BOLD, ITALIC, LABEL_HALO_WIDTH, REGULAR } from './map-fonts';
import { ROUTES_LAST, routeStyleLayers, waypointLayers } from './route-layers';
import { TERRAIN_CREDIT, type terrainSource } from './tiles';

/**
 * The map's color tokens, for `neatThemeColors`: each token's custom property by its name without
 * `--`.
 */
export const MAP_TOKENS = {
  'neat-map-land': '--neat-map-land',
  'neat-map-land-alt': '--neat-map-land-alt',
  'neat-map-green': '--neat-map-green',
  'neat-map-water': '--neat-map-water',
  'neat-map-building': '--neat-map-building',
  'neat-map-building-line': '--neat-map-building-line',
  'neat-map-road': '--neat-map-road',
  'neat-map-road-casing': '--neat-map-road-casing',
  'neat-map-road-major': '--neat-map-road-major',
  'neat-map-road-medium': '--neat-map-road-medium',
  'neat-map-path': '--neat-map-path',
  'neat-map-rail': '--neat-map-rail',
  'neat-map-boundary': '--neat-map-boundary',
  'neat-map-tree': '--neat-map-tree',
  'neat-map-barrier': '--neat-map-barrier',
  'neat-map-hillshade-shadow': '--neat-map-hillshade-shadow',
  'neat-map-hillshade-highlight': '--neat-map-hillshade-highlight',
  'neat-map-hillshade-accent': '--neat-map-hillshade-accent',
  'neat-map-label': '--neat-map-label',
  'neat-map-label-muted': '--neat-map-label-muted',
  'neat-map-label-water': '--neat-map-label-water',
  'neat-map-label-halo': '--neat-map-label-halo',
  'neat-map-route': '--neat-map-route',
  'neat-map-route-casing': '--neat-map-route-casing',
  'neat-map-route-driven': '--neat-map-route-driven',
  'neat-map-route-alternative': '--neat-map-route-alternative',
  'neat-map-waypoint': '--neat-map-waypoint',
  'neat-map-waypoint-text': '--neat-map-waypoint-text',
} as const;

/** The name of one of the map's color tokens, without its `--`. */
export type MapColorToken = keyof typeof MAP_TOKENS;

/**
 * The colors of the app's routes and their waypoints: the app's data, as the frame is, so the
 * `quiet` look does not pale them.
 */
export const ROUTE_TOKENS = [
  'neat-map-route',
  'neat-map-route-casing',
  'neat-map-route-driven',
  'neat-map-route-alternative',
  'neat-map-waypoint',
  'neat-map-waypoint-text',
] as const satisfies readonly MapColorToken[];

const isRouteToken = (name: MapColorToken): boolean =>
  (ROUTE_TOKENS as readonly MapColorToken[]).includes(name);

/** The map's colors as the browser resolved them, by token: any CSS color MapLibre can read. */
export type MapColors = Record<MapColorToken, string>;

/** What `mapStyle` draws from. */
export interface MapStyleInput {
  /** The colors of the current scheme. */
  colors: MapColors;
  /** The look: how much of the base map shows. */
  basemap: NeatMapBasemap;
  /** The base map's labels drawn, `auto` resolved (`basemapLabelSet`); ignored without a base map. */
  labels: BasemapLabelSet;
  /**
   * The tile source: a TileJSON address (a `pmtiles://` one for a file), or null for none, with
   * which every look draws as `none` does.
   */
  source: { type: 'vector'; url: string } | null;
  /** The glyph (font) address with its `{fontstack}` and `{range}`. */
  glyphs: string;
  /** The attribution, shown in every look that has a source. */
  attribution: string;
  /**
   * The extras' tile source (`NeatMap`'s `extras`, cut with the kit's Planetiler profile), or null
   * for none: drawn in `full` and `quiet`.
   */
  extras: { type: 'vector'; url: string } | null;
  /**
   * The elevation source (`terrainSource`'s answer), or null for none: the style then has no
   * `terrain` source and no hillshade, as before. With it, every look carries the `terrain` source
   * for the engine's mesh, and `full` and `quiet` shade the relief from a second source of the same
   * tiles (`HILLSHADE_SOURCE`), the shading drawn just under the water.
   */
  terrain: ReturnType<typeof terrainSource> | null;
  /**
   * The app's pictures (`NeatMap`'s `pictures`), each address resolved against the document, in the
   * list's order, the first lowest: drawn in every look, in `full` and `quiet` over the areas and
   * under the extras and the roads, in `none` just over the background. A null is a picture drawn
   * as nothing; it keeps its place, so the others keep their ids (`pictureId`).
   */
  pictures: readonly (NeatMapPicture | null)[];
  /** How the buildings stand on a tilted map. */
  buildings: NeatMapBuildings;
}

/** A set of the base map's labels, as `mapStyle` draws it: `NeatMapBasemapLabels` less `auto`. */
export type BasemapLabelSet = Exclude<NeatMapBasemapLabels, 'auto'>;

/** The labels a map draws for its look and its `basemapLabels`: `auto` is the look's own set. */
export function basemapLabelSet(
  basemap: NeatMapBasemap,
  labels: NeatMapBasemapLabels,
): BasemapLabelSet {
  if (labels !== 'auto') return labels;
  return basemap === 'quiet' ? 'major' : 'all';
}

const SOURCE = 'openmaptiles';
/** The elevation source's id: the engine's `setTerrain` names it for the mesh. */
export const TERRAIN = 'terrain';
/**
 * The hillshade's elevation source: the same tiles as `TERRAIN`, in a source of its own, since
 * MapLibre warns of a hillshade that shares the mesh's source, reloads that source each time the
 * mesh comes on and shades from the mesh's coarser tiles.
 */
export const HILLSHADE_SOURCE = 'hillshade';
/**
 * How strongly the hillshade shades: 0.4, enough to show the relief on the land while it stays calm
 * under the app's data. The terrain's own `exaggeration` stretches the mesh alone, not this.
 */
export const HILLSHADE_EXAGGERATION = 0.4;
/** What the pictures' image sources and raster layers are named after (`pictureId`). */
export const PICTURE = 'picture';

/**
 * The id of the picture at `index` in `pictures`, both its image source's and its raster layer's.
 * A picture with an id of its own is named after it, `picture:` and the id (`picture:site west`),
 * so it keeps its source, and its image, wherever it moves in the list. One without is named after
 * its place in the list, `picture-0`, `picture-1` and so on, so it keeps its id while one before it
 * is drawn as nothing. Whatever an app's id holds, its name is no other source's or layer's: an
 * index follows `picture-`, an id `picture:`, and no source or layer of the style or of the app's
 * data starts with either.
 */
export const pictureId = (picture: Pick<NeatMapPicture, 'id'>, index: number): string =>
  picture.id === undefined ? `${PICTURE}-${index}` : `${PICTURE}:${picture.id}`;

/** A picture's image source: its address, over its bounds. */
function pictureSource(picture: NeatMapPicture): ImageSourceSpecification {
  return { type: 'image', url: picture.src, coordinates: boundsCoordinates(picture.bounds) };
}

/**
 * A picture's layer, with no fade: the frame that ends `aria-busy` then shows the picture whole,
 * not on its way in, so `docs:capture`, which waits for that, takes it whole.
 */
function pictureLayer(id: string): RasterLayerSpecification {
  return { id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0 } };
}
/** The extras' source, and the one layer of `planetiler/neat-map-extras.yml`. */
const EXTRAS = 'extras';
/**
 * The kinds of the extras' features (the `kind` the profile gives each), each drawn by a layer of
 * its own (`extras-<kind>`, with `-` for `_`).
 */
export const EXTRAS_KINDS = ['tree', 'tree_row', 'hedge', 'hedge_area', 'fence', 'wall'] as const;
/** The zoom the profile's features start at, from which their layers draw. */
const EXTRAS_FROM = 15;

/** How opaque the buildings are drawn in 3D, on a tilted map, for each `NeatMapBuildings`. */
export const BUILDING_OPACITY: Readonly<Record<NeatMapBuildings, number>> = {
  solid: 1,
  'see-through': 0.8,
};

/**
 * The tokens of the fills and lines, which the `quiet` look draws mixed toward the land (`NeatMap`
 * mixes them before it makes the style, by `QUIET_SHARE`): all but the land, the labels and the
 * routes (`ROUTE_TOKENS`). Mixed,
 * not see-through: the round caps of a road's segments overlap where they meet, and a see-through
 * road showed a darker bead at every join.
 */
export const QUIET_MIXED: ReadonlySet<MapColorToken> = new Set(
  (Object.keys(MAP_TOKENS) as MapColorToken[]).filter(
    (name) => name !== 'neat-map-land' && !name.startsWith('neat-map-label') && !isRouteToken(name),
  ),
);
/**
 * How far the `quiet` look mixes a fill or line toward the land: 0.58, so it keeps about 0.42 of
 * `full`'s distance from the land, between `full` and `quiet` as they were before the map's
 * palette was made 1.8 times stronger (2026-12-12): calmer than `full`, so data stands out on it,
 * but not pale.
 */
export const QUIET_SHARE = 0.58;

const MAJOR = ['motorway', 'trunk', 'primary'];
const MEDIUM = ['secondary', 'tertiary'];
const LINKS = [...MAJOR, ...MEDIUM].map((c) => `${c}_link`);

const cls: ExpressionSpecification = ['get', 'class'];
const classIn = (names: string[]): ExpressionSpecification => ['in', cls, ['literal', names]];
const isRamp: ExpressionSpecification = [
  'any',
  ['==', ['coalesce', ['get', 'ramp'], 0], 1],
  classIn(LINKS),
];
const isLine: ExpressionSpecification = ['==', ['geometry-type'], 'LineString'];

/**
 * How a road or a railway crosses what lies around it, OpenMapTiles' `brunnel`: under the ground
 * (`tunnel`), over it (`bridge`) or on it (`surface`, which also takes a ford).
 */
type Crossing = 'tunnel' | 'surface' | 'bridge';
const brunnel: ExpressionSpecification = ['coalesce', ['get', 'brunnel'], ''];
const CROSSING: Record<Crossing, ExpressionSpecification> = {
  tunnel: ['==', brunnel, 'tunnel'],
  bridge: ['==', brunnel, 'bridge'],
  surface: ['!', ['in', brunnel, ['literal', ['tunnel', 'bridge']]]],
};
/**
 * A tunnel's casing as dashes, in the casing's widths (MapLibre's dash unit): about 7 px of dash and
 * 5 of gap on a main road at zoom 18, as OSM Carto draws a tunnel's edge dashed.
 */
const TUNNEL_CASING_DASH = [0.3, 0.2];
/** A railway in a tunnel as dashes, in its widths: 3 px of dash and gap at zoom 16. */
const TUNNEL_RAIL_DASH = [2, 2];

/** The zoom a width list starts at, from which the road's fill is drawn. */
const startZoom = (width: RoadWidth) => ROAD_WIDTHS[width][0];

function fill(
  id: string,
  sourceLayer: string,
  color: string,
  filter?: FilterSpecification,
  minzoom?: number,
): LayerSpecification {
  return {
    id,
    type: 'fill',
    source: SOURCE,
    'source-layer': sourceLayer,
    ...(filter && { filter }),
    ...(minzoom !== undefined && { minzoom }),
    paint: { 'fill-color': color },
  };
}

function line(
  id: string,
  sourceLayer: string,
  filter: FilterSpecification | undefined,
  paint: Extract<LayerSpecification, { type: 'line' }>['paint'],
  layout: Extract<LayerSpecification, { type: 'line' }>['layout'] = {},
  minzoom?: number,
): LayerSpecification {
  return {
    id,
    type: 'line',
    source: SOURCE,
    'source-layer': sourceLayer,
    ...(filter && { filter }),
    ...(minzoom !== undefined && { minzoom }),
    layout,
    paint,
  };
}

/** The relief's shading, from its own elevation source, under the water and the layers after it. */
function hillshade(c: MapColors): LayerSpecification {
  return {
    id: 'hillshade',
    type: 'hillshade',
    source: HILLSHADE_SOURCE,
    paint: {
      'hillshade-exaggeration': HILLSHADE_EXAGGERATION,
      'hillshade-shadow-color': c['neat-map-hillshade-shadow'],
      'hillshade-highlight-color': c['neat-map-hillshade-highlight'],
      'hillshade-accent-color': c['neat-map-hillshade-accent'],
    },
  };
}

/**
 * The land and the areas on it, bottom up: what fills the ground, with the hillshade under the water,
 * the waterways and the flat buildings. The base pictures lie over all of it (`mapStyle`).
 */
function areas(c: MapColors, shade: boolean): LayerSpecification[] {
  return [
    fill(
      'landuse-alt',
      'landuse',
      c['neat-map-land-alt'],
      classIn([
        'residential',
        'suburb',
        'neighbourhood',
        'school',
        'university',
        'college',
        'hospital',
      ]),
    ),
    fill('landcover-sand', 'landcover', c['neat-map-land-alt'], classIn(['sand'])),
    fill(
      'landcover-green',
      'landcover',
      c['neat-map-green'],
      classIn(['wood', 'grass', 'wetland']),
    ),
    fill(
      'landuse-green',
      'landuse',
      c['neat-map-green'],
      classIn(['cemetery', 'pitch', 'playground']),
    ),
    fill('park', 'park', c['neat-map-green']),
    ...(shade ? [hillshade(c)] : []),
    fill('water', 'water', c['neat-map-water']),
    // A stream or canal in a tunnel (a culvert, a sewer) runs under the ground: not drawn, as
    // OpenStreetMap's own map leaves it out, or it would cross parks and roads as open water.
    line(
      'waterway',
      'waterway',
      ['!=', ['get', 'brunnel'], 'tunnel'],
      {
        'line-color': c['neat-map-water'],
        'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 8, 0.5, 14, 1.5, 18, 5],
      },
      { 'line-cap': 'round' },
      8,
    ),
    fill('building', 'building', c['neat-map-building'], undefined, 13),
    line(
      'building-line',
      'building',
      undefined,
      {
        'line-color': c['neat-map-building-line'],
        'line-width': 0.5,
      },
      {},
      13,
    ),
  ];
}

/**
 * The buildings in 3D, shown in place of the flat ones while the map is tilted (`tiltedStyle`).
 * MapLibre draws the layers in order and a flat layer tests no depth, so a flat layer after them
 * would paint over a building standing in front of it: they go over everything that lies on the
 * ground (the base map and the frame), which nothing on the ground can stand in front of, and
 * under the base map's labels, which the tilt moves over them (`labelsAfter`), and the frame's
 * objects in 3D, which are hidden behind them by depth. A building's
 * outline that OpenMapTiles marks `hide_3d` is left out, as its own styles leave it: the tiles
 * hold its parts (`building:part`) too, and both standing, their walls in one another flicker. A
 * building the tiles give no height (`render_height` null) stands at 0, as MapLibre would draw it,
 * stated in the style so MapLibre does not warn of it on every such building.
 */
function buildings3d(c: MapColors, buildings: NeatMapBuildings): LayerSpecification {
  return {
    id: 'building-3d',
    type: 'fill-extrusion',
    source: SOURCE,
    'source-layer': 'building',
    minzoom: 13,
    filter: ['!', ['has', 'hide_3d']],
    layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-color': c['neat-map-building'],
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': BUILDING_OPACITY[buildings],
    },
  };
}

/** The roads of one kind: the class filter, its width, its fill's color. */
interface RoadKind {
  id: string;
  width: CasedRoad;
  filter: ExpressionSpecification;
  color: keyof MapColors;
}

/**
 * From the lowest in the stack to the highest, so a bigger road crosses a smaller one over it. A
 * busway is drawn as a minor street, a guided busway and a race track as a service road, as OSM
 * Carto draws them about as wide.
 */
function roadKinds(): RoadKind[] {
  const notRamp: ExpressionSpecification = ['!', isRamp];
  return [
    {
      id: 'service',
      width: 'service',
      filter: ['all', isLine, notRamp, classIn(['service', 'track', 'bus_guideway', 'raceway'])],
      color: 'neat-map-road',
    },
    { id: 'link', width: 'link', filter: ['all', isLine, isRamp], color: 'neat-map-road' },
    {
      id: 'minor',
      width: 'minor',
      filter: ['all', isLine, notRamp, classIn(['minor', 'busway'])],
      color: 'neat-map-road',
    },
    {
      id: 'medium',
      width: 'medium',
      filter: ['all', isLine, notRamp, classIn(MEDIUM)],
      color: 'neat-map-road-medium',
    },
    {
      id: 'major',
      width: 'major',
      filter: ['all', isLine, notRamp, classIn(MAJOR)],
      color: 'neat-map-road-major',
    },
  ];
}

/**
 * A size in px that grows as the ground does, doubling with each zoom from `atStart` px at the
 * extras' first zoom: a tree's crown and a hedge keep their size in meters.
 */
function groundSize(atStart: number): ExpressionSpecification {
  const end = 22;
  return [
    'interpolate',
    ['exponential', 2],
    ['zoom'],
    EXTRAS_FROM,
    atStart,
    end,
    atStart * 2 ** (end - EXTRAS_FROM),
  ];
}

/** One kind of the extras, drawn as a line. */
function extrasLine(
  kind: (typeof EXTRAS_KINDS)[number],
  color: string,
  width: ExpressionSpecification,
): LayerSpecification {
  return {
    id: `extras-${kind.replace('_', '-')}`,
    type: 'line',
    source: EXTRAS,
    'source-layer': EXTRAS,
    filter: ['==', ['get', 'kind'], kind],
    minzoom: EXTRAS_FROM,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': width },
  };
}

/** A line's width in px through `stops` (`[zoom, px, ...]`), linear between them. */
const linearWidth = (...stops: number[]): ExpressionSpecification =>
  ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification;

/**
 * The extras, all under the roads, so a road and the vehicles on it stay clear where crowns reach
 * over it: a hedge mapped as an area filled, hedges (about a meter wide, growing with the ground),
 * fences (a hairline) and walls (a
 * little more); then a tree row as a band about 3 m wide and a single tree as a circle about 2 m in
 * radius, growing with the ground and lying flat on a tilted map. The sizes are px at each zoom, so
 * the meters hold at 49° latitude (1.25 px for a crown's radius at zoom 15) and grow toward the
 * equator.
 */
function extrasOf(c: MapColors): LayerSpecification[] {
  return [
    {
      id: 'extras-hedge-area',
      type: 'fill',
      source: EXTRAS,
      'source-layer': EXTRAS,
      filter: ['==', ['get', 'kind'], 'hedge_area'],
      minzoom: EXTRAS_FROM,
      paint: { 'fill-color': c['neat-map-tree'] },
    },
    extrasLine('hedge', c['neat-map-tree'], groundSize(0.6)),
    extrasLine('fence', c['neat-map-barrier'], linearWidth(EXTRAS_FROM, 0.5, 18, 1, 20, 1.5)),
    extrasLine('wall', c['neat-map-barrier'], linearWidth(EXTRAS_FROM, 0.75, 18, 1.5, 20, 3)),
    extrasLine('tree_row', c['neat-map-tree'], groundSize(2)),
    {
      id: 'extras-tree',
      type: 'circle',
      source: EXTRAS,
      'source-layer': EXTRAS,
      filter: ['==', ['get', 'kind'], 'tree'],
      minzoom: EXTRAS_FROM,
      paint: {
        'circle-color': c['neat-map-tree'],
        'circle-radius': groundSize(1.25),
        'circle-pitch-alignment': 'map',
        'circle-pitch-scale': 'map',
      },
    },
  ];
}

/**
 * One crossing's roads, every casing and then every fill: on the surface `road-<kind>-casing` and
 * `-fill`, else `road-<crossing>-<kind>-…`. A tunnel's casing is dashed, with butt caps, since a
 * round cap would close the gaps.
 */
function crossingRoads(c: MapColors, crossing: Crossing): LayerSpecification[] {
  const kinds = roadKinds();
  const id = (k: RoadKind, part: string) =>
    crossing === 'surface' ? `road-${k.id}-${part}` : `road-${crossing}-${k.id}-${part}`;
  const filter = (k: RoadKind): ExpressionSpecification => ['all', k.filter, CROSSING[crossing]];
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const tunnel = crossing === 'tunnel';
  const casings = kinds.map((k) =>
    line(
      id(k, 'casing'),
      'transportation',
      filter(k),
      {
        'line-color': c['neat-map-road-casing'],
        'line-width': zoomWidth(ROAD_WIDTHS[k.width], CASING_EXTRA),
        ...(tunnel && { 'line-dasharray': TUNNEL_CASING_DASH }),
      },
      tunnel ? { 'line-cap': 'butt', 'line-join': 'round' } : round,
      CASED_FROM[k.width],
    ),
  );
  const fills = kinds.map((k) =>
    line(
      id(k, 'fill'),
      'transportation',
      filter(k),
      {
        'line-color': c[k.color],
        'line-width': zoomWidth(ROAD_WIDTHS[k.width]),
      },
      round,
      startZoom(k.width),
    ),
  );
  return [...casings, ...fills];
}

/** The railways of one crossing: in a tunnel dashed, else whole. */
function rail(c: MapColors, crossing: Crossing): LayerSpecification {
  return line(
    crossing === 'surface' ? 'rail' : `rail-${crossing}`,
    'transportation',
    ['all', isLine, classIn(['rail', 'transit']), CROSSING[crossing]],
    {
      'line-color': c['neat-map-rail'],
      'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 11, 0.5, 16, 1.5, 19, 3],
      ...(crossing === 'tunnel' && { 'line-dasharray': TUNNEL_RAIL_DASH }),
    },
    {},
    11,
  );
}

/**
 * The roads, the paths, the railways and the boundaries, by how they cross: tunnels first, under
 * everything on the ground, then the surface's roads (every casing, then every fill), paths and
 * railways, then bridges over all of it, so a bridge crosses the street or the track beneath it
 * and a street crosses the tunnel beneath it.
 */
function roads(c: MapColors): LayerSpecification[] {
  return [
    ...crossingRoads(c, 'tunnel'),
    rail(c, 'tunnel'),
    ...crossingRoads(c, 'surface'),
    line(
      'path',
      'transportation',
      ['all', isLine, classIn(['path'])],
      {
        'line-color': c['neat-map-path'],
        'line-width': zoomWidth(ROAD_WIDTHS.path),
        'line-dasharray': [2.5, 1.5],
      },
      { 'line-cap': 'square' },
      startZoom('path'),
    ),
    rail(c, 'surface'),
    ...crossingRoads(c, 'bridge'),
    rail(c, 'bridge'),
    line(
      'boundary',
      'boundary',
      ['<=', ['get', 'admin_level'], 4],
      {
        'line-color': c['neat-map-boundary'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 8, 1.5],
        'line-dasharray': [3, 2],
      },
      {},
      2,
    ),
  ];
}

interface LabelStyle {
  color: string;
  font: string[];
  size: ExpressionSpecification | number;
}

function label(
  id: string,
  sourceLayer: string,
  filter: FilterSpecification | undefined,
  style: LabelStyle,
  c: MapColors,
  layout: Extract<LayerSpecification, { type: 'symbol' }>['layout'] = {},
  minzoom?: number,
): LayerSpecification {
  return {
    id,
    type: 'symbol',
    source: SOURCE,
    'source-layer': sourceLayer,
    ...(filter && { filter }),
    ...(minzoom !== undefined && { minzoom }),
    layout: {
      'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
      'text-font': style.font,
      'text-size': style.size,
      ...layout,
    },
    paint: {
      'text-color': style.color,
      'text-halo-color': c['neat-map-label-halo'],
      'text-halo-width': LABEL_HALO_WIDTH,
    },
  };
}

const sizeBy = (...stops: number[]) =>
  ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification;

/**
 * The labels of a set, text only: the kit's map draws no icons. `major` keeps the major roads'
 * names and the places from a town up, `none` is no layer.
 */
function labels(c: MapColors, set: BasemapLabelSet): LayerSpecification[] {
  if (set === 'none') return [];
  const major = set === 'major';
  const named: ExpressionSpecification = ['has', 'name'];
  const text = { color: c['neat-map-label'], font: REGULAR };
  const muted = { color: c['neat-map-label-muted'], font: REGULAR };
  const roadClasses = major
    ? MAJOR
    : [...MAJOR, ...MEDIUM, 'minor', 'busway', 'service', 'track', 'path'];
  const layers: LayerSpecification[] = [
    label(
      'road-name',
      'transportation_name',
      ['all', named, classIn(roadClasses)],
      { ...muted, size: sizeBy(13, 10, 18, 13) },
      c,
      { 'symbol-placement': 'line' },
      13,
    ),
    label(
      'water-name',
      'water_name',
      named,
      { color: c['neat-map-label-water'], font: ITALIC, size: sizeBy(2, 10, 14, 13) },
      c,
      {
        'text-max-width': 6,
      },
      2,
    ),
    label(
      'place-region',
      'place',
      classIn(['country', 'state']),
      { ...muted, size: sizeBy(2, 10, 8, 14) },
      c,
      { 'text-transform': 'uppercase', 'text-max-width': 8 },
      2,
    ),
    label(
      'place-city',
      'place',
      classIn(['city']),
      { color: c['neat-map-label'], font: BOLD, size: sizeBy(4, 12, 12, 20) },
      c,
      { 'text-max-width': 8 },
      4,
    ),
    label(
      'place-town',
      'place',
      classIn(['town']),
      { ...text, size: sizeBy(7, 11, 14, 16) },
      c,
      { 'text-max-width': 8 },
      7,
    ),
  ];
  if (!major) {
    layers.push(
      label(
        'place-small',
        'place',
        classIn(['village', 'suburb', 'hamlet', 'neighbourhood', 'quarter', 'isolated_dwelling']),
        { ...muted, size: sizeBy(10, 10, 16, 14) },
        c,
        { 'text-max-width': 8 },
        10,
      ),
      label(
        'poi-name',
        'poi',
        named,
        { color: c['neat-map-label-muted'], font: ITALIC, size: 11 },
        c,
        { 'text-max-width': 8 },
        15,
      ),
    );
  }
  return layers;
}

/**
 * The style of a map in a look, from the colors of the current scheme.
 *
 * - `full`: land, areas, water, buildings, roads, paths, rail, boundaries and labels.
 * - `quiet`: the same; its paler colors are the ones it is given (`QUIET_MIXED`).
 * - `none`: the land's color alone, with no tile source, so no tile is fetched, and no labels.
 *   Without a tile source (`source` null) every look draws so.
 *
 * With the app's pictures, every look lays them in the list's order, the first lowest. In `full`
 * and `quiet` they lie over the base map's areas (`areas`: land use, parks, water and waterways, the
 * flat buildings and the hillshade) and under the extras, the roads, paths, rails and boundaries,
 * the labels and the buildings in 3D, so a photo shows with the streets and names over it. In
 * `none` they lie just over the background and are the whole base. Why the hillshade under them: a
 * photo shows the ground's own light and shade, and a hillshade over it would shade it twice; under
 * them it still shades the land around them.
 *
 * The labels are the set `labels` names: `all`, `major` (major roads and places from a town up,
 * no points of interest) or `none`.
 *
 * Every look has the app's data (`data-layers.ts`), its sources empty until the engine fills them:
 * the `background` part over the base map's fills and roads and under its labels, so a lane the app
 * draws does not hide a street's name; the frame and the `foreground` over everything of the base
 * map. The buildings are drawn flat and, hidden until the map is tilted (`tiltedStyle`), in 3D: over
 * the frame, which lies on the ground, and under the `foreground` (`buildings3d`); the tilt moves
 * the labels over them (`labelsAfter`). With the extras'
 * tiles, `full` and `quiet` draw them too, over the areas and under the roads.
 */
export function mapStyle(input: MapStyleInput): StyleSpecification {
  const { colors: c, basemap, source, glyphs, attribution, extras, terrain, pictures } = input;
  const elevation = terrain && { ...terrain, attribution: TERRAIN_CREDIT };
  const terrainSources: StyleSpecification['sources'] = elevation ? { [TERRAIN]: elevation } : {};
  const drawnPictures = pictures.flatMap((picture, index) =>
    picture ? [{ id: pictureId(picture, index), picture }] : [],
  );
  const pictureSources: StyleSpecification['sources'] = Object.fromEntries(
    drawnPictures.map(({ id, picture }) => [id, pictureSource(picture)]),
  );
  const background: LayerSpecification = {
    id: 'background',
    type: 'background',
    paint: { 'background-color': c['neat-map-land'] },
  };
  const pictureLayers = drawnPictures.map(({ id }) => pictureLayer(id));
  if (basemap === 'none' || source === null) {
    return {
      version: 8,
      glyphs,
      sources: { ...pictureSources, ...terrainSources, ...dataSources() },
      layers: [
        background,
        ...pictureLayers,
        ...dataLayers('background'),
        ...routeStyleLayers(c),
        ...dataLayers('frame'),
        ...dataLayers('foreground'),
        ...waypointLayers(c),
      ],
    };
  }
  const drawn = [
    ...areas(c, terrain !== null),
    ...pictureLayers,
    ...(extras ? extrasOf(c) : []),
    ...roads(c),
  ];
  return {
    version: 8,
    glyphs,
    sources: {
      [SOURCE]: { ...source, attribution },
      ...(extras && { [EXTRAS]: { ...extras, attribution } }),
      ...pictureSources,
      ...terrainSources,
      ...(elevation && { [HILLSHADE_SOURCE]: elevation }),
      ...dataSources(),
    },
    layers: [
      background,
      ...drawn,
      ...dataLayers('background'),
      ...routeStyleLayers(c),
      ...labels(c, input.labels),
      ...dataLayers('frame'),
      buildings3d(c, input.buildings),
      ...dataLayers('foreground'),
      ...waypointLayers(c),
    ],
  };
}

/**
 * The layers a tilt switches: the flat buildings, shown on a flat map, and the buildings in 3D,
 * shown on a tilted one. The objects' footprints are a custom layer's, which the engine tells.
 */
export const TILT_LAYERS = {
  flat: ['building', 'building-line'],
  tilted: ['building-3d'],
} as const;

/**
 * What a tilt shows: whether the map is tilted (its pitch above 0), and whether the objects are
 * drawn in 3D, which they are only on a tilted map once the 3D layer is on it.
 */
export interface MapTilt {
  readonly tilted: boolean;
  readonly objectsIn3d: boolean;
}

/** The visibility of each layer `TILT_LAYERS` names, for `tilt`. */
export function tiltVisibility(tilt: MapTilt): ReadonlyMap<string, 'visible' | 'none'> {
  const shown = (on: boolean) => (on ? 'visible' : 'none');
  return new Map([
    ...TILT_LAYERS.flat.map((id) => [id, shown(!tilt.tilted)] as const),
    ...TILT_LAYERS.tilted.map((id) => [id, shown(tilt.tilted)] as const),
  ]);
}

/** Whether `layer` is one of the base map's labels: its text, the one kind of symbol it draws. */
export function isLabel(layer: { readonly type: string; readonly source?: unknown }): boolean {
  return layer.type === 'symbol' && layer.source === SOURCE;
}

/**
 * The layer the base map's labels go just over, in their order. Flat, the routes' last
 * (`ROUTES_LAST`, just over the background's layers), as `mapStyle` places them: over the
 * background's lanes and the routes, so a street's name reads on them, and under the frame, so the
 * app's data covers a street's name. Tilted, the
 * buildings in 3D: MapLibre hides no label behind a building, so under them a label was cut by
 * every building standing in front of it. Over them, the labels are also over the frame's flat
 * layers, which must stay under the buildings, and under the objects in 3D and the foreground.
 */
export function labelsAfter(tilted: boolean): string {
  return tilted ? 'building-3d' : ROUTES_LAST;
}

/**
 * `style` with the layers a tilt switches shown or hidden for `tilt`, the labels just over the
 * layer `labelsAfter` names, the others as they were: the engine gives every style through it, so
 * a new scheme's style keeps the tilt.
 */
export function tiltedStyle(style: StyleSpecification, tilt: MapTilt): StyleSpecification {
  const visibility = tiltVisibility(tilt);
  const layers = style.layers.map((layer) => {
    const shown = visibility.get(layer.id);
    return shown
      ? ({ ...layer, layout: { ...layer.layout, visibility: shown } } as LayerSpecification)
      : layer;
  });
  return { ...style, layers: withLabelsAfter(layers, labelsAfter(tilt.tilted)) };
}

/** `layers` with the labels, in their order, just over `after`; as they were without it. */
function withLabelsAfter(layers: LayerSpecification[], after: string): LayerSpecification[] {
  const rest = layers.filter((layer) => !isLabel(layer));
  const at = rest.findIndex((layer) => layer.id === after);
  if (at < 0) return layers;
  return [...rest.slice(0, at + 1), ...layers.filter(isLabel), ...rest.slice(at + 1)];
}
