/*
 * The map's own layers, which draw the app's data from GeoJSON sources the engine fills
 * (`features.ts` makes the features). They draw each kind as the bird's-eye view does: areas as a
 * light tint without an outline, lines in their label's color, width and dash, and points. The
 * frame's points and objects are no GeoJSON: custom layers of the engine's draw them from their
 * arrays (`points-layer.ts`, `objects-layer.ts`), over the frame's other layers (`FRAME_LAST`);
 * on a tilted map another draws the objects in 3D over the frame (`OBJECTS_3D_BEFORE`). A
 * feature's color, width and dash are its properties; how opaque a fill is belongs to the layer. A part (`background`, `frame`, `foreground`) is a stack of these
 * layers, which `mapStyle` places in the base map's. A function of nothing but the constants, so
 * the specs read what it makes.
 */
import {
  ɵdashOf as dashOf,
  ɵGRID_ALPHA as GRID_ALPHA,
  ɵLINE_WIDTH as LINE_WIDTH,
} from '@sima-palette/ui';
import type { NeatOverlayLineStyle } from '@sima-palette/ui/video';
import type {
  GeoJSONSourceSpecification,
  ImageSourceSpecification,
  LayerSpecification,
  LineLayerSpecification,
  RasterLayerSpecification,
} from 'maplibre-gl';

import { boundsOnWorld } from './mercator';
import type { NeatMapBounds } from './model';
import { ROUTE_DATA_SOURCES } from './route-layers';

/** Where a part draws: `background` under the base map's labels, the others over everything. */
export type DataPart = 'background' | 'frame' | 'foreground';

/**
 * The kinds of feature a part holds: the frame's points (and objects) are its custom layers', not a
 * source's.
 */
type DataKind = 'areas' | 'lines' | 'points';

const PARTS: readonly DataPart[] = ['background', 'frame', 'foreground'];
const DASHES: readonly NeatOverlayLineStyle[] = ['solid', 'dashed', 'dotted'];

/** The GeoJSON source that holds a part's features of one kind. */
export const sourceId = (part: DataPart, kind: DataKind): string => `neat-${part}-${kind}`;

/** The kinds each part holds, in the order their sources are listed. */
const kindsOf = (part: DataPart): readonly DataKind[] =>
  part === 'frame' ? ['areas', 'lines'] : ['areas', 'lines', 'points'];

/** Every data source, a part at a time, then the routes' fixed ones. */
export const DATA_SOURCES: readonly string[] = [
  ...PARTS.flatMap((part) => kindsOf(part).map((kind) => sourceId(part, kind))),
  ...ROUTE_DATA_SOURCES,
];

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
/** The background's last layer, its points: the routes' layers go just over it (`mapStyle`). */
export const BACKGROUND_LAST = sourceId('background', 'points');
/**
 * The frame's last layer of its own: the custom layers of its points and objects go over it, in
 * that order, under the buildings in 3D.
 */
export const FRAME_LAST = `${sourceId('frame', 'lines')}-dotted`;
/**
 * The layer the frame's objects in 3D (a custom layer, `objects-3d-layer.ts`) are drawn under: the
 * foreground's first, so the objects stand over the whole frame, the objects' headings and hover
 * outline on the ground included, and over the buildings in 3D and the base map's labels, which
 * the style puts between the two on a tilted map.
 */
export const OBJECTS_3D_BEFORE = areasLayer('foreground');
/** How much wider the highlight is than the object's outline, CSS px: the bird's-eye view's. */
/** A point's radius, CSS px: the circle layers' and the frame's points' layer's. */
export const POINT_RADIUS = 2.5;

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
function dashLayer(id: string, source: string, dash: NeatOverlayLineStyle): LineLayerSpecification {
  const solid = dash === 'solid';
  return {
    id,
    type: 'line',
    source,
    filter: ['==', ['get', 'dash'], dash],
    layout: { 'line-join': 'round', 'line-cap': solid ? 'round' : 'butt' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['get', 'width'],
      ...(!solid && { 'line-dasharray': dashArray(dash) }),
    },
  };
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
 * A part's layers, bottom up: its areas, its lines by dash, and its points, but for the frame's,
 * which are a custom layer's, as are its objects (both just over `FRAME_LAST`). The grids go between
 * the frame's areas and its lines (`GRID_BEFORE`).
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
    ...(part === 'frame' ? [] : [pointLayer(part)]),
  ];
}

/** The layer the grids are drawn under: the frame's first line layer, just over its areas. */
export const GRID_BEFORE = `${sourceId('frame', 'lines')}-solid`;

/** What every grid's source and layer id starts with. */
const GRID_PREFIX = 'neat-grid-';

/** A grid's image source and its layer. */
export const gridId = (id: string): string => `${GRID_PREFIX}${id}`;

const DATA_SOURCE_IDS: ReadonlySet<string> = new Set(DATA_SOURCES);

/** Whether `id` is a source of the app's data, a data source or a grid's, and not the base map's. */
export const isDataSource = (id: string): boolean =>
  DATA_SOURCE_IDS.has(id) || id.startsWith(GRID_PREFIX);

/**
 * The corners of `bounds` as an image source takes them: clockwise from the north-west, on the copy
 * of the world MapLibre places an image on (`boundsOnWorld`), so a grid's or a picture's bounds
 * across the antimeridian, or on another copy, are drawn where they are on the globe.
 */
export function boundsCoordinates(bounds: NeatMapBounds): ImageSourceSpecification['coordinates'] {
  const { west, south, east, north } = boundsOnWorld(bounds);
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
}

/** A grid's image source over `bounds`, empty until the engine gives it its image. */
export function gridSource(bounds: NeatMapBounds): ImageSourceSpecification {
  return { type: 'image', coordinates: boundsCoordinates(bounds) };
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
