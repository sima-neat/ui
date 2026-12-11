/*
 * The app's data as the GeoJSON the map's own layers draw (`data-layers.ts`): each feature carries
 * the look of its label as properties, its color as CSS, its line's width and its dash, which the
 * layers read with `['get', …]`. How opaque a fill is belongs to its layer, never to the color, so
 * the bird's-eye view's opacities hold. A position that is no finite number is left out, as the
 * markers, the extent and the summary leave it out, since MapLibre would take it as NaN. A function
 * of its input alone; the grids are images (`grid-image.ts`), not features.
 */
import { type ɵLabelLook as LabelLook, ɵrgbCss as rgbCss } from '@sima-palette/ui';
import type { NeatOverlayLineStyle } from '@sima-palette/ui/video';
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';

import { footprint } from './footprint';
import type {
  NeatMapFeatureCollection,
  NeatMapFrame,
  NeatMapGeometry,
  NeatMapLayer,
  NeatMapLine,
  NeatMapObjectId,
  NeatMapPoints,
} from './model';

/** A label's look: what `LabelColors.of` gives. */
export type LookOf = (label: string) => LabelLook;

/** What every feature carries for its layers. */
export interface DrawnProperties {
  /** Its label's color, as CSS that MapLibre parses. */
  readonly color: string;
  /** Its line's width, CSS px. */
  readonly width: number;
  /** Its line's dash, which picks the layer that draws it. */
  readonly dash: NeatOverlayLineStyle;
}

/** What an object's features carry besides: which object they are, for the highlight and a hit. */
export interface ObjectProperties extends DrawnProperties {
  /** The object's id, or its index without one. */
  readonly id: NeatMapObjectId;
  /** Its index in the frame's `objects`. */
  readonly index: number;
}

/** Features to set on one source. */
export type Drawn<P = DrawnProperties> = FeatureCollection<Geometry, P>;

/** What a layer (`background`, `foreground`) draws: its points, its lines and its areas. */
export interface LayerFeatures {
  readonly points: Drawn;
  readonly lines: Drawn;
  readonly areas: Drawn;
}

/**
 * What a frame draws as features: its lines and areas, and its objects with their headings. Its
 * points are no features: the points' layer draws them from their arrays (`points-layer.ts`).
 */
export interface FrameFeatures extends Omit<LayerFeatures, 'points'> {
  readonly objects: Drawn<ObjectProperties>;
  readonly headings: Drawn<ObjectProperties>;
}

/** The features of a layer's kinds as they are collected. */
type Collected = Record<keyof LayerFeatures, Feature<Geometry, DrawnProperties>[]>;

/** The label of a GeoJSON feature without a text `label` property. */
const DEFAULT_LABEL = 'default';

const collection = <P>(features: Feature<Geometry, P>[]): Drawn<P> => ({
  type: 'FeatureCollection',
  features,
});

const feature = <P>(geometry: Geometry, properties: P): Feature<Geometry, P> => ({
  type: 'Feature',
  geometry,
  properties,
});

/**
 * `look`'s color as MapLibre takes it: `rgb()` of the numbers the page resolved it to, since
 * MapLibre parses fewer notations than a browser (`oklch()`, `color-mix()`), else the CSS text as
 * it is.
 */
function mapColor(look: LabelLook): string {
  return look.rgb ? rgbCss(look.rgb) : look.color;
}

/** `look`'s line properties, with `dash` where the look has no line of its own. */
function drawn(look: LabelLook, dash: NeatOverlayLineStyle = 'solid'): DrawnProperties {
  return { color: mapColor(look), width: look.width, dash: look.style ?? dash };
}

/** Longitude, latitude pairs as positions, without those that are no finite numbers. */
function positions(lonLat: Float64Array): Position[] {
  const out: Position[] = [];
  for (let i = 0; i + 1 < lonLat.length; i += 2) {
    const lon = lonLat[i];
    const lat = lonLat[i + 1];
    if (Number.isFinite(lon) && Number.isFinite(lat)) out.push([lon, lat]);
  }
  return out;
}

/** Whether every position is finite numbers. */
const finite = (positions: readonly Position[]): boolean =>
  positions.every(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat));

/** `ring` ending where it starts, as GeoJSON closes a ring and a closed line. */
function closed(ring: Position[]): Position[] {
  const [first] = ring;
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
}

/**
 * Adds the lines and areas of `lines`: a filled line is an area of its label, one polygon each and
 * no outline (the bird's-eye view's rule), drawn from three finite points; any other line a line
 * string, from two, in its label's line, else its own dash.
 */
function addLines(lines: readonly NeatMapLine[] | undefined, look: LookOf, out: Collected): void {
  for (const line of lines ?? []) {
    const coordinates = positions(line.lonLat);
    const of = look(line.label);
    if (line.fill) {
      if (coordinates.length < 3) continue;
      const ring = closed(coordinates);
      out.areas.push(feature({ type: 'Polygon', coordinates: [ring] }, drawn(of)));
    } else {
      if (coordinates.length < 2) continue;
      out.lines.push(
        feature(
          { type: 'LineString', coordinates: line.closed ? closed(coordinates) : coordinates },
          drawn(of, line.style),
        ),
      );
    }
  }
}

/** Adds each set of points as one multi-point in its label's color, none for a set of none. */
function addPoints(sets: readonly NeatMapPoints[] | undefined, look: LookOf, out: Collected): void {
  for (const set of sets ?? []) {
    const coordinates = positions(set.lonLat);
    if (coordinates.length === 0) continue;
    out.points.push(feature({ type: 'MultiPoint', coordinates }, drawn(look(set.label))));
  }
}

/** Which collection a GeoJSON geometry goes to; null for one the map does not draw. */
function kindOf(type: string): keyof LayerFeatures | null {
  switch (type) {
    case 'Point':
    case 'MultiPoint':
      return 'points';
    case 'LineString':
    case 'MultiLineString':
      return 'lines';
    case 'Polygon':
    case 'MultiPolygon':
      return 'areas';
    default:
      return null;
  }
}

/**
 * Adds the app's GeoJSON, each feature in the look of its `label` property: points, lines and
 * polygons to their collections, each member of a geometry collection on its own, the app's
 * geometry passed on as it is. A geometry of another type, or none, is left out.
 */
function addGeojson(
  geojson: NeatMapFeatureCollection | undefined,
  look: LookOf,
  out: Collected,
): void {
  const add = (geometry: NeatMapGeometry | null, properties: DrawnProperties): void => {
    if (!geometry) return;
    if (geometry.type === 'GeometryCollection') {
      for (const member of geometry.geometries ?? []) add(member, properties);
      return;
    }
    const kind = kindOf(geometry.type);
    // The type names a GeoJSON geometry the map draws, so its coordinates are that geometry's.
    if (kind) out[kind].push(feature(geometry as Geometry, properties));
  };
  for (const item of geojson?.features ?? []) {
    const label = item.properties?.['label'];
    add(item.geometry, drawn(look(typeof label === 'string' ? label : DEFAULT_LABEL)));
  }
}

/** What a layer draws, in its labels' looks: its lines, its points and its GeoJSON. */
export function layerFeatures(layer: NeatMapLayer, look: LookOf): LayerFeatures {
  const out: Collected = { points: [], lines: [], areas: [] };
  addLines(layer.lines, look, out);
  addPoints(layer.points, look, out);
  addGeojson(layer.geojson, look, out);
  return {
    points: collection(out.points),
    lines: collection(out.lines),
    areas: collection(out.areas),
  };
}

/**
 * What a frame draws as features, in its labels' looks: its lines, and its objects as their
 * footprints, outlined in their label's line, with solid headings. An object is known by its id,
 * else its index; one whose footprint is not all finite (a position, a size or a bearing that is no
 * finite number) is left out, the others keeping their indices.
 */
export function frameFeatures(frame: NeatMapFrame, look: LookOf): FrameFeatures {
  const objects: Feature<Geometry, ObjectProperties>[] = [];
  const headings: Feature<Geometry, ObjectProperties>[] = [];
  (frame.objects ?? []).forEach((object, index) => {
    const { ring, heading } = footprint(object);
    if (!finite(ring)) return;
    const of = look(object.label);
    const id = object.id ?? index;
    objects.push(feature({ type: 'Polygon', coordinates: [ring] }, { ...drawn(of), id, index }));
    headings.push(
      feature(
        { type: 'LineString', coordinates: heading },
        { ...drawn(of), dash: 'solid', id, index },
      ),
    );
  });
  const { lines, areas } = layerFeatures({ lines: frame.lines }, look);
  return { lines, areas, objects: collection(objects), headings: collection(headings) };
}
