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
  LayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';

import { dataLayers, dataSources, OBJECT_OPACITY, type ObjectOpacity } from './data-layers';
import type { NeatMapBasemap } from './model';
import { CASED_FROM, CASING_EXTRA, CasedRoad, ROAD_WIDTHS, RoadWidth } from './road-widths';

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
  'neat-map-label': '--neat-map-label',
  'neat-map-label-muted': '--neat-map-label-muted',
  'neat-map-label-water': '--neat-map-label-water',
  'neat-map-label-halo': '--neat-map-label-halo',
} as const;

/** The name of one of the map's color tokens, without its `--`. */
export type MapColorToken = keyof typeof MAP_TOKENS;

/** The map's colors as the browser resolved them, by token: any CSS color MapLibre can read. */
export type MapColors = Record<MapColorToken, string>;

/** What `mapStyle` draws from. */
export interface MapStyleInput {
  /** The colors of the current scheme. */
  colors: MapColors;
  /** The look: how much of the base map shows. */
  basemap: NeatMapBasemap;
  /** The tile source: a TileJSON address (a `pmtiles://` one for a file). */
  source: { type: 'vector'; url: string };
  /** The glyph (font) address with its `{fontstack}` and `{range}`. */
  glyphs: string;
  /** The attribution, shown in every look that has a source. */
  attribution: string;
}

const SOURCE = 'openmaptiles';

/** How opaque the buildings are drawn in 3D, on a tilted map: see-through, so the data shows. */
export const BUILDING_3D_OPACITY = 0.8;
const REGULAR = ['Noto Sans Regular'];
const ITALIC = ['Noto Sans Italic'];
const BOLD = ['Noto Sans Bold'];

/**
 * The tokens of the fills and lines, which the `quiet` look draws mixed halfway toward the land
 * (`NeatMap` mixes them before it makes the style): all but the land and the labels. Mixed, not
 * half transparent: the round caps of a road's segments overlap where they meet, and a half
 * transparent road showed a darker bead at every join.
 */
export const QUIET_MIXED: ReadonlySet<MapColorToken> = new Set(
  (Object.keys(MAP_TOKENS) as MapColorToken[]).filter(
    (name) => name !== 'neat-map-land' && !name.startsWith('neat-map-label'),
  ),
);
/** How far the `quiet` look mixes a fill or line toward the land: halfway. */
export const QUIET_SHARE = 0.5;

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

/** A width that grows with the zoom through `stops` (`[zoom, px, ...]`), `extra` px added to each. */
function zoomWidth(stops: readonly number[], extra = 0): ExpressionSpecification {
  const flat = stops.map((v, i) => (i % 2 ? v + extra : v));
  return ['interpolate', ['exponential', 1.4], ['zoom'], ...flat] as ExpressionSpecification;
}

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

/** The land and the areas on it, bottom up. */
function areas(c: MapColors): LayerSpecification[] {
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
    fill('water', 'water', c['neat-map-water']),
    line(
      'waterway',
      'waterway',
      undefined,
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
 * ground (the base map, its labels and the frame), which nothing on the ground can stand in front
 * of, and under the frame's objects in 3D, which are hidden behind them by depth. A building's
 * outline that OpenMapTiles marks `hide_3d` is left out, as its own styles leave it: the tiles
 * hold its parts (`building:part`) too, and both standing, their walls in one another flicker.
 */
function buildings3d(c: MapColors): LayerSpecification {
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
      'fill-extrusion-height': ['get', 'render_height'],
      'fill-extrusion-base': ['get', 'render_min_height'],
      'fill-extrusion-opacity': BUILDING_3D_OPACITY,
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

/** From the lowest in the stack to the highest, so a bigger road crosses a smaller one over it. */
function roadKinds(): RoadKind[] {
  const notRamp: ExpressionSpecification = ['!', isRamp];
  return [
    {
      id: 'service',
      width: 'service',
      filter: ['all', isLine, notRamp, classIn(['service', 'track'])],
      color: 'neat-map-road',
    },
    { id: 'link', width: 'link', filter: ['all', isLine, isRamp], color: 'neat-map-road' },
    {
      id: 'minor',
      width: 'minor',
      filter: ['all', isLine, notRamp, classIn(['minor'])],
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

/** The roads: every casing, then every fill, then paths, then rail. */
function roads(c: MapColors): LayerSpecification[] {
  const kinds = roadKinds();
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const casings = kinds.map((k) =>
    line(
      `road-${k.id}-casing`,
      'transportation',
      k.filter,
      {
        'line-color': c['neat-map-road-casing'],
        'line-width': zoomWidth(ROAD_WIDTHS[k.width], CASING_EXTRA),
      },
      round,
      CASED_FROM[k.width],
    ),
  );
  const fills = kinds.map((k) =>
    line(
      `road-${k.id}-fill`,
      'transportation',
      k.filter,
      {
        'line-color': c[k.color],
        'line-width': zoomWidth(ROAD_WIDTHS[k.width]),
      },
      round,
      startZoom(k.width),
    ),
  );
  return [
    ...casings,
    ...fills,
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
    line(
      'rail',
      'transportation',
      ['all', isLine, classIn(['rail', 'transit'])],
      {
        'line-color': c['neat-map-rail'],
        'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 11, 0.5, 16, 1.5, 19, 3],
      },
      {},
      11,
    ),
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
      'text-halo-width': 1.5,
    },
  };
}

const sizeBy = (...stops: number[]) =>
  ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification;

/** The labels, text only: the kit's map draws no icons. `quiet` keeps the major ones. */
function labels(c: MapColors, quiet: boolean): LayerSpecification[] {
  const named: ExpressionSpecification = ['has', 'name'];
  const text = { color: c['neat-map-label'], font: REGULAR };
  const muted = { color: c['neat-map-label-muted'], font: REGULAR };
  const roadClasses = quiet ? MAJOR : [...MAJOR, ...MEDIUM, 'minor', 'service', 'track', 'path'];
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
  if (!quiet) {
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
 * - `quiet`: the same, with labels for major roads and places from a town up only and no points
 *   of interest; its paler colors are the ones it is given (`QUIET_MIXED`).
 * - `none`: the land's color alone, with no tile source, so no tile is fetched.
 *
 * Every look has the app's data (`data-layers.ts`), its sources empty until the engine fills them:
 * the `background` part over the base map's fills and roads and under its labels, so a lane the app
 * draws does not hide a street's name; the frame and the `foreground` over everything of the base
 * map. The buildings are drawn flat and, hidden until the map is tilted (`tiltedStyle`), in 3D: over
 * the frame, which lies on the ground, and under the `foreground` (`buildings3d`).
 */
export function mapStyle(input: MapStyleInput): StyleSpecification {
  const { colors: c, basemap, source, glyphs, attribution } = input;
  const background: LayerSpecification = {
    id: 'background',
    type: 'background',
    paint: { 'background-color': c['neat-map-land'] },
  };
  if (basemap === 'none') {
    return {
      version: 8,
      glyphs,
      sources: dataSources(),
      layers: [
        background,
        ...dataLayers('background'),
        ...dataLayers('frame'),
        ...dataLayers('foreground'),
      ],
    };
  }
  const quiet = basemap === 'quiet';
  const drawn = [...areas(c), ...roads(c)];
  return {
    version: 8,
    glyphs,
    sources: { [SOURCE]: { ...source, attribution }, ...dataSources() },
    layers: [
      background,
      ...drawn,
      ...dataLayers('background'),
      ...labels(c, quiet),
      ...dataLayers('frame'),
      buildings3d(c),
      ...dataLayers('foreground'),
    ],
  };
}

/**
 * The layers a tilt shows or hides: the flat buildings, shown on a flat map, and the buildings in
 * 3D, shown on a tilted one. The frame's objects' fill and outlines are switched by their opacity
 * instead (`tiltOpacity`).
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

/**
 * The opacity of each of the objects' fill and outlines for `tilt`: 0 while the objects are drawn
 * in 3D (their headings and the highlight stay on the ground), else their own. Why not hidden:
 * MapLibre builds nothing for a hidden layer, so on going flat the objects waited a frame or two
 * for their source to tile again, while a layer at a constant opacity of 0 keeps what it built and
 * MapLibre skips drawing it.
 */
export function tiltOpacity(
  tilt: MapTilt,
): readonly (readonly [id: string, property: ObjectOpacity, value: number])[] {
  return OBJECT_OPACITY.map(([id, property, shown]) => [
    id,
    property,
    tilt.objectsIn3d ? 0 : shown,
  ]);
}

/**
 * `style` with the layers a tilt switches shown or hidden, and the objects' opacity, for `tilt`,
 * the rest as it was: the engine gives every style through it, so a new scheme's style keeps the
 * tilt.
 */
export function tiltedStyle(style: StyleSpecification, tilt: MapTilt): StyleSpecification {
  const visibility = tiltVisibility(tilt);
  const opacity = new Map(
    tiltOpacity(tilt).map(([id, property, value]) => [id, { [property]: value }]),
  );
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const shown = visibility.get(layer.id);
      if (shown)
        return { ...layer, layout: { ...layer.layout, visibility: shown } } as LayerSpecification;
      const paint = opacity.get(layer.id);
      return paint
        ? ({ ...layer, paint: { ...layer.paint, ...paint } } as LayerSpecification)
        : layer;
    }),
  };
}
