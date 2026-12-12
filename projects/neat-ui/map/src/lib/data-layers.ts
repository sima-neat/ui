/*
 * The map's own layers, which draw the app's data from GeoJSON sources the engine fills
 * (`features.ts` makes the features). They draw each kind as the bird's-eye view does: areas as a
 * light tint without an outline, lines in their label's color, width and dash, points, and the
 * frame's objects filled lightly and outlined with a heading. The frame's points are no GeoJSON:
 * a custom layer of the engine's draws them from their arrays (`points-layer.ts`), under the
 * objects (`POINTS_BEFORE`); on a tilted map another draws the objects in 3D over the frame
 * (`OBJECTS_3D_BEFORE`). A feature's color, width and dash are its properties; how opaque a
 * fill is belongs to the layer. A part (`background`, `frame`, `foreground`) is a stack of these
 * layers, which `mapStyle` places in the base map's. A function of nothing but the constants, so
 * the specs read what it makes.
 */
import {
  ɵdashOf as dashOf,
  ɵGRID_ALPHA as GRID_ALPHA,
  ɵLINE_WIDTH as LINE_WIDTH,
  ɵOBJECT_FILL_ALPHA as OBJECT_FILL_ALPHA,
} from '@sima-palette/ui';
import type { NeatOverlayLineStyle } from '@sima-palette/ui/video';
import type {
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSourceSpecification,
  ImageSourceSpecification,
  LayerSpecification,
  LineLayerSpecification,
  RasterLayerSpecification,
} from 'maplibre-gl';

import type { NeatMapBounds } from './model';

/** Where a part draws: `background` under the base map's labels, the others over everything. */
export type DataPart = 'background' | 'frame' | 'foreground';

/**
 * The kinds of feature a part holds: only the frame has objects (their footprints and their
 * headings in one source), and its points are the points' layer's, not a source's.
 */
type DataKind = 'areas' | 'lines' | 'points' | 'objects';

const PARTS: readonly DataPart[] = ['background', 'frame', 'foreground'];
const DASHES: readonly NeatOverlayLineStyle[] = ['solid', 'dashed', 'dotted'];

/** The GeoJSON source that holds a part's features of one kind. */
export const sourceId = (part: DataPart, kind: DataKind): string => `neat-${part}-${kind}`;

/** The kinds each part holds, in the order their sources are listed. */
const kindsOf = (part: DataPart): readonly DataKind[] =>
  part === 'frame' ? ['areas', 'lines', 'objects'] : ['areas', 'lines', 'points'];

/** Every data source, a part at a time. */
export const DATA_SOURCES: readonly string[] = PARTS.flatMap((part) =>
  kindsOf(part).map((kind) => sourceId(part, kind)),
);

/** The data sources as a style lists them, each empty until the engine sets its data. */
export function dataSources(): Record<string, GeoJSONSourceSpecification> {
  return Object.fromEntries(
    DATA_SOURCES.map((id) => [
      id,
      { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    ]),
  );
}

/** A part's areas' layer, the part's first: it takes its source's id. */
const areasLayer = (part: DataPart): string => sourceId(part, 'areas');
/** The frame's objects, filled. */
const OBJECTS = 'neat-frame-objects';
/**
 * The layer the frame's points (a custom layer, `points-layer.ts`) are drawn under: the objects'
 * first, so the points are over the frame's areas and lines.
 */
export const POINTS_BEFORE = OBJECTS;
/** The layer that outlines the hovered object; the engine sets its filter. */
export const HIGHLIGHT_LAYER = 'neat-frame-highlight';
/**
 * The layer the frame's objects in 3D (a custom layer, `objects-3d-layer.ts`) are drawn under: the
 * foreground's first, so the objects stand over the whole frame, its highlight on the ground
 * included, and over the buildings in 3D, which the style puts between the two.
 */
export const OBJECTS_3D_BEFORE = areasLayer('foreground');
/** How much wider the highlight is than the object's outline, CSS px: the bird's-eye view's. */
const HIGHLIGHT_EXTRA = 2;
/** A point's radius, CSS px: the circle layers' and the frame's points' layer's. */
export const POINT_RADIUS = 2.5;

/** The objects' outline layer of one dash. */
const outlineId = (dash: NeatOverlayLineStyle) => `${OBJECTS}-outline-${dash}`;

/** The paint property that is an object layer's opacity. */
export type ObjectOpacity = 'fill-opacity' | 'line-opacity';

/**
 * The objects' fill and outlines, each with its opacity's paint property and the value it is drawn
 * at (the fill's, the outlines' default). A tilt that draws the objects in 3D sets these to 0
 * rather than hiding the layers (`tiltOpacity`).
 */
export const OBJECT_OPACITY: readonly (readonly [
  id: string,
  property: ObjectOpacity,
  shown: number,
])[] = [
  [OBJECTS, 'fill-opacity', OBJECT_FILL_ALPHA],
  ...DASHES.map((dash) => [outlineId(dash), 'line-opacity', 1] as const),
];

/** The layers `hit` asks for an object under a point: the objects' fill and outlines. */
export const OBJECT_LAYERS: readonly string[] = OBJECT_OPACITY.map(([id]) => id);

/**
 * The dash of `dash` in MapLibre's unit, the line's width: `dashOf`'s pattern is in CSS px for a
 * line of `LINE_WIDTH`, so it is divided by that (dashed `[6, 4]` px is `[3, 2]` widths). A style
 * row with another width scales its dash with it, since one layer draws every width of a dash.
 */
const dashArray = (dash: NeatOverlayLineStyle): number[] =>
  dashOf(dash).map((px) => px / LINE_WIDTH);

/**
 * A line layer for the features of one dash. A solid line has round caps, as the bird's-eye view
 * draws it; a dashed one has butt caps, as the video overlays dash theirs, since a round cap
 * reaches half the width into each gap and would close a dotted line's.
 */
function dashLayer(
  id: string,
  source: string,
  dash: NeatOverlayLineStyle,
  only?: ExpressionSpecification,
): LineLayerSpecification {
  const solid = dash === 'solid';
  return {
    id,
    type: 'line',
    source,
    filter: only ? ['all', only, ['==', ['get', 'dash'], dash]] : ['==', ['get', 'dash'], dash],
    layout: { 'line-join': 'round', 'line-cap': solid ? 'round' : 'butt' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['get', 'width'],
      ...(!solid && { 'line-dasharray': dashArray(dash) }),
    },
  };
}

/** The footprints in the objects' source, which holds their headings too. */
const POLYGONS: ExpressionSpecification = ['==', ['geometry-type'], 'Polygon'];

/** The headings in the objects' source. */
const LINES: ExpressionSpecification = ['==', ['geometry-type'], 'LineString'];

/**
 * Matches the footprint of the object at `index` in the frame's objects, or nothing for null: by
 * index, not id, so that of objects sharing an id only the one the map chose is outlined. Its
 * heading, which has the index too, is no match.
 */
export function highlightFilter(index: number | null): FilterSpecification {
  return index === null ? false : ['all', POLYGONS, ['==', ['get', 'index'], index]];
}

/**
 * The frame's objects over its other kinds: fills, outlines, headings, then the highlight, all
 * from the one source, each taking its geometry (the headings are its lines, the rest its
 * polygons).
 */
function objectLayers(): LayerSpecification[] {
  return [
    {
      id: OBJECTS,
      type: 'fill',
      source: OBJECTS,
      filter: POLYGONS,
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': OBJECT_FILL_ALPHA },
    },
    ...DASHES.map((dash) => dashLayer(outlineId(dash), OBJECTS, dash, POLYGONS)),
    {
      id: 'neat-frame-headings',
      type: 'line',
      source: OBJECTS,
      filter: LINES,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'] },
    },
    {
      id: HIGHLIGHT_LAYER,
      type: 'line',
      source: OBJECTS,
      filter: highlightFilter(null),
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['+', ['get', 'width'], HIGHLIGHT_EXTRA],
      },
    },
  ];
}

/** A layer's points, as small circles. */
function pointLayer(part: DataPart): LayerSpecification {
  const points = sourceId(part, 'points');
  return {
    id: points,
    type: 'circle',
    source: points,
    paint: { 'circle-color': ['get', 'color'], 'circle-radius': POINT_RADIUS },
  };
}

/**
 * A part's layers, bottom up: its areas, its lines by dash, and its points, or for the frame its
 * objects (its points go between, `POINTS_BEFORE`). The grids go between the frame's areas and its
 * lines (`GRID_BEFORE`).
 */
export function dataLayers(part: DataPart): LayerSpecification[] {
  const areas = sourceId(part, 'areas');
  const lines = sourceId(part, 'lines');
  return [
    {
      id: areasLayer(part),
      type: 'fill',
      source: areas,
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': GRID_ALPHA },
    },
    ...DASHES.map((dash) => dashLayer(`${lines}-${dash}`, lines, dash)),
    ...(part === 'frame' ? objectLayers() : [pointLayer(part)]),
  ];
}

/** The layer the grids are drawn under: the frame's first line layer, just over its areas. */
export const GRID_BEFORE = `${sourceId('frame', 'lines')}-solid`;

/** What every grid's source and layer id starts with. */
const GRID_PREFIX = 'neat-grid-';

/** A grid's image source and its layer. */
export const gridId = (id: string): string => `${GRID_PREFIX}${id}`;

const DATA_SOURCE_IDS: ReadonlySet<string> = new Set(DATA_SOURCES);

/**
 * Whether `id` is a source of the app's data, a data source or a grid's, and not the base map's.
 */
export const isDataSource = (id: string): boolean =>
  DATA_SOURCE_IDS.has(id) || id.startsWith(GRID_PREFIX);

/** The corners of `bounds` as an image source takes them: clockwise from the north-west. */
export function gridCoordinates(bounds: NeatMapBounds): ImageSourceSpecification['coordinates'] {
  const { west, south, east, north } = bounds;
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
}

/** A grid's image source over `bounds`, empty until the engine gives it its image. */
export function gridSource(bounds: NeatMapBounds): ImageSourceSpecification {
  return { type: 'image', coordinates: gridCoordinates(bounds) };
}

/**
 * A grid's layer: its cells drawn sharp, as the bird's-eye view draws them, with no fade when the
 * image changes, which MapLibre would otherwise show as a blink.
 */
export function gridLayer(id: string): RasterLayerSpecification {
  return {
    id: gridId(id),
    type: 'raster',
    source: gridId(id),
    paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0 },
  };
}
