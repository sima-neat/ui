/*
 * What the map's data becomes for the engine: `neat-map` hands it the app's `frame`, `background`,
 * `foreground` and `styles` each time it draws, and it sets the sources of the parts that changed,
 * once each, in the labels' looks; the frame's points go to the engine as their arrays with their
 * labels' colors, for the points' layer, and its objects with their labels' colors, lines and 3D
 * models, for the objects' layers on the ground and in 3D. A part is drawn again for a new object, for new style
 * rows, or when the color of one of its labels changed under it; a part that stays is only seen, so
 * its labels keep their colors as the bird's-eye view's do while it draws them. No Angular, no
 * MapLibre: the engine and the label colors are given to it.
 */
import type { ɵLabelColors as LabelColors } from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import type { FeatureCollection } from 'geojson';

import { type DataPart, sourceId } from './data-layers';
import { layerFeatures, type LookOf } from './features';
import { footprint } from './footprint';
import { gridImage, type GridPicture } from './grid-image';
import type { MapEngine, MapGrid, MapObject } from './map-engine';
import type {
  NeatMapFrame,
  NeatMapLayer,
  NeatMapRoute,
  NeatMapRouteId,
  NeatMapWaypoint,
} from './model';
import type { MapPointSet } from './points-layer';
import { ALTERNATIVES_SOURCE, PATHS_SOURCE, WAYPOINTS_SOURCE } from './route-layers';
import type { MapRouteLine } from './route-lines-layer';
import { measureRoute, type RouteMeasure, routeShare, waypointFeatures } from './routes';
import { sayOnce, unresolvedColor } from './say-once';
import { BOX_HEIGHT, isHeight } from './scene-geometry';

/** Where the data goes: the engine. */
export type DataSink = Pick<
  MapEngine,
  'setData' | 'setGrids' | 'setPoints' | 'setObjects' | 'setRoutes'
>;

/** The labels' looks: the page's class colors and the style rows. */
export type Looks = Pick<LabelColors<NeatOverlayClassStyle>, 'setStyles' | 'begin' | 'of'>;

/** What the app gives the map to draw. */
export interface MapDataInput {
  readonly frame: NeatMapFrame | null;
  readonly background: NeatMapLayer | null;
  readonly foreground: NeatMapLayer | null;
  readonly styles: readonly NeatOverlayClassStyle[];
  /** The 3D model of each label that has one: its absolute address, by the label. */
  readonly models: Readonly<Record<string, string>>;
  /** The routes, alternatives among them. */
  readonly routes: readonly NeatMapRoute[];
}

/** A path as drawn: its measure and its line with the route's id, made once per `lonLat` and id. */
interface DrawnPath {
  readonly lonLat: Float64Array;
  readonly measure: RouteMeasure;
  readonly line: FeatureCollection;
}

/** A route's line: one LineString feature carrying the route's id. */
const routeLine = (id: NeatMapRouteId, measure: RouteMeasure): FeatureCollection => ({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { route: id },
      geometry: { type: 'LineString', coordinates: measure.coordinates as [number, number][] },
    },
  ],
});

/** A part's state: the object it was last drawn from, and each label it drew in its color. */
interface Part {
  readonly name: DataPart;
  given: NeatMapFrame | NeatMapLayer | null;
  labels: Map<string, string>;
}

const LAYER_KINDS = ['areas', 'lines', 'points'] as const;
const FRAME_KINDS = ['areas', 'lines'] as const;

const part = (name: DataPart): Part => ({ name, given: null, labels: new Map() });

export class MapData {
  /** The problems of its data this map has said, so each is said once. */
  private readonly said = new Set<string>();
  /** The style rows the looks were last given; null before the first update. */
  private styles: readonly NeatOverlayClassStyle[] | null = null;
  /** The parts, bottom up. */
  private readonly parts: readonly Part[] = [part('background'), part('frame'), part('foreground')];
  /**
   * The sources last given features. Every other source is empty, as every style starts its data
   * sources, so an empty collection for it again is not set: a live frame of objects alone would
   * otherwise set its empty areas, lines and points anew each time.
   */
  private readonly filled = new Set<string>();
  /** How many grids the engine was last given. */
  private grids = 0;
  /** How many sets of points the engine was last given. */
  private pointSets = 0;
  /** The 3D models the objects were last given; null before the first update. */
  private models: Readonly<Record<string, string>> | null = null;
  /** How many objects the engine was last given. */
  private objects = 0;
  /** The image each grid was last drawn with, by its id, for the next frame to reuse. */
  private pictures = new Map<string, GridPicture>();
  /** The routes array last drawn; null before the first. */
  private routes: readonly NeatMapRoute[] | null = null;
  /** Each route's path as last drawn, by its id, for the next update to reuse while it stays. */
  private paths = new Map<NeatMapRouteId, DrawnPath>();
  /** The lines last set in each of the routes' sources, in order. */
  private readonly lines = new Map<string, readonly FeatureCollection[]>();
  /** The waypoints arrays last set, of each route that is not an alternative, in order; null before. */
  private waypoints: readonly RouteWaypoints[] | null = null;

  constructor(
    private readonly sink: DataSink,
    private readonly looks: Looks,
  ) {}

  /** Gives the engine what changed since the last update, in the labels' looks at `now`. */
  update(input: MapDataInput, now: number): void {
    const restyle = input.styles !== this.styles;
    if (restyle) this.looks.setStyles((this.styles = input.styles));
    this.looks.begin(now);
    const changed = this.parts.map((part) => {
      const given = input[part.name];
      return (restyle || given !== part.given) && (given !== null || part.given !== null);
    });
    // The parts that stay are seen first, so their labels keep their colors before the new
    // labels of a changed part take one.
    const drifted = this.parts.map((part, i) => !changed[i] && this.drifted(part));
    const remodel = input.models !== this.models;
    this.models = input.models;
    this.parts.forEach((part, i) => {
      if (changed[i] || drifted[i]) this.draw(part, input[part.name]);
      else if (part.name === 'frame' && remodel) {
        // The same frame in the same colors: only the objects' 3D models are new.
        this.setObjects((part.given as NeatMapFrame | null) ?? {}, (label) => this.looks.of(label));
      }
    });
    if (input.routes !== this.routes) this.setRoutes((this.routes = input.routes));
  }

  /**
   * Gives the engine the routes that are not alternatives, each with its path (the same measure
   * while its `lonLat` array stays, measured once) and the share its progress makes, and sets their
   * lines and the alternatives' each in their one source, again only when one of them changed, and
   * the waypoints of the routes that are not alternatives in theirs. A second route with an id
   * already given is left out, said once in dev mode; a path that draws nothing (fewer than two
   * positions) gives no route, while its waypoints still draw.
   */
  private setRoutes(routes: readonly NeatMapRoute[]): void {
    const drawn: MapRouteLine[] = [];
    const lines: FeatureCollection[] = [];
    const alternatives: FeatureCollection[] = [];
    const marked: NeatMapRoute[] = [];
    const ids = new Set<NeatMapRouteId>();
    const paths = new Map<NeatMapRouteId, DrawnPath>();
    for (const route of routes) {
      if (ids.has(route.id)) {
        sayOnce(
          this.said,
          `route id ${typeof route.id} ${route.id}`,
          `a second route with the id ${JSON.stringify(route.id)} is left out`,
        );
        continue;
      }
      ids.add(route.id);
      if (!route.alternative) marked.push(route);
      const path = this.pathOf(route);
      if (!path) continue;
      paths.set(route.id, path);
      if (route.alternative) {
        alternatives.push(path.line);
        continue;
      }
      lines.push(path.line);
      drawn.push({
        id: route.id,
        measure: path.measure,
        share: routeShare(path.measure, route.progress),
      });
    }
    this.paths = paths;
    this.sink.setRoutes(drawn);
    this.setLines(PATHS_SOURCE, lines);
    this.setLines(ALTERNATIVES_SOURCE, alternatives);
    this.setWaypoints(marked);
  }

  /**
   * Sets the waypoints of `routes` (none an alternative) in their one source, unless each route and
   * its `waypoints` array are those set last. A waypoint whose position is no finite number is left
   * out, said once in dev mode.
   */
  private setWaypoints(routes: readonly NeatMapRoute[]): void {
    const given = routes.map((route): RouteWaypoints => [route.id, route.waypoints]);
    const before = this.waypoints;
    if (before ? sameWaypoints(before, given) : given.every(([, w]) => !w?.length)) return;
    this.waypoints = given;
    const features = routes.flatMap((route) => {
      const drawn = waypointFeatures(route);
      if (drawn.length < (route.waypoints?.length ?? 0)) this.sayLeftOut(route, drawn);
      return drawn;
    });
    this.sink.setData(WAYPOINTS_SOURCE, { type: 'FeatureCollection', features });
  }

  /** Says once each waypoint of `route` that `drawn` lacks: its position is no finite number. */
  private sayLeftOut(route: NeatMapRoute, drawn: readonly { properties: { waypoint: number } }[]) {
    const kept = new Set(drawn.map((feature) => feature.properties.waypoint));
    route.waypoints?.forEach((_, i) => {
      if (kept.has(i)) return;
      sayOnce(
        this.said,
        `waypoint ${typeof route.id} ${route.id} ${i}`,
        `the route ${JSON.stringify(route.id)}’s waypoint ${i} is left out: its position is no finite number`,
      );
    });
  }

  /** `route`'s path as drawn: the one drawn before while its `lonLat` stays, else measured anew. */
  private pathOf(route: NeatMapRoute): DrawnPath | null {
    const before = this.paths.get(route.id);
    if (before?.lonLat === route.lonLat) return before;
    const measure = measureRoute(route.lonLat);
    return measure && { lonLat: route.lonLat, measure, line: routeLine(route.id, measure) };
  }

  /** Sets the routes' `source` to `lines`, unless they are the lines it holds. */
  private setLines(source: string, lines: readonly FeatureCollection[]): void {
    const before = this.lines.get(source);
    if (before ? sameItems(before, lines) : lines.length === 0) return;
    this.lines.set(source, lines);
    this.sink.setData(source, {
      type: 'FeatureCollection',
      features: lines.flatMap((line) => line.features),
    });
  }

  /** Sees each label `part` drew, now; whether any of them has another color than it drew in. */
  private drifted(part: Part): boolean {
    let drifted = false;
    for (const [label, color] of part.labels) {
      if (this.looks.of(label).color !== color) drifted = true;
    }
    return drifted;
  }

  /** Sets `part`'s sources (and the frame's grids) from `given`, empty for null. */
  private draw(part: Part, given: NeatMapFrame | NeatMapLayer | null): void {
    const labels = new Map<string, string>();
    const look: LookOf = (label) => {
      const of = this.looks.of(label);
      labels.set(label, of.color);
      return of;
    };
    part.given = given;
    part.labels = labels;
    if (part.name !== 'frame') {
      const features = layerFeatures(given ?? {}, look);
      for (const kind of LAYER_KINDS) this.setData(sourceId(part.name, kind), features[kind]);
      return;
    }
    const frame: NeatMapFrame = given ?? {};
    const features = layerFeatures({ lines: frame.lines }, look);
    for (const kind of FRAME_KINDS) this.setData(sourceId('frame', kind), features[kind]);
    this.setPoints(frame, look);
    this.setObjects(frame, look);
    this.setGrids(frame, look);
  }

  /** Sets `source`'s features, unless it was empty and stays so. */
  private setData(source: string, data: FeatureCollection): void {
    if (data.features.length === 0) {
      if (!this.filled.delete(source)) return;
    } else {
      this.filled.add(source);
    }
    this.sink.setData(source, data);
  }

  /**
   * Gives the engine the frame's sets of points, each with its label's color as numbers, which the
   * points' layer draws with; a set whose color does not resolve to numbers is left out, as a grid
   * of it is, and said once in dev mode. Nothing while frames hold none.
   */
  private setPoints(frame: NeatMapFrame, look: LookOf): void {
    const sets: MapPointSet[] = [];
    for (const { label, lonLat } of frame.points ?? []) {
      const { rgb, color } = look(label);
      if (rgb) {
        sets.push({ lonLat, rgb });
      } else {
        const words = unresolvedColor(color);
        sayOnce(
          this.said,
          `points color ${label}`,
          `a set of points of "${label}" is drawn as nothing: ${words}`,
        );
      }
    }
    if (sets.length === 0 && this.pointSets === 0) return;
    this.pointSets = sets.length;
    this.sink.setPoints(sets);
  }

  /**
   * Gives the engine the frame's objects, each with its label's color as numbers, its label's line
   * (width and dash), its label's 3D model (null for a box) and its index and id in the frame,
   * which a hit and the highlight name. An object whose footprint is not all finite (a position, a
   * size or a bearing that is no finite number) is left out, the others keeping their indices; one
   * whose label's color does not resolve to numbers is left out, as a set of points of it is, and
   * said once in dev mode; one whose height is no positive number is drawn in 3D as one without a
   * height (`objectSize`), said once a label in dev mode. Nothing while frames hold none.
   */
  private setObjects(frame: NeatMapFrame, look: LookOf): void {
    const models = this.models ?? {};
    const objects: MapObject[] = [];
    (frame.objects ?? []).forEach((object, index) => {
      const { label } = object;
      if (!footprint(object).ring.flat().every(Number.isFinite)) return;
      const { rgb, color, width: lineWidth, style } = look(label);
      if (!rgb) {
        sayOnce(
          this.said,
          `objects color ${label}`,
          `an object of "${label}" is drawn as nothing: ${unresolvedColor(color)}`,
        );
        return;
      }
      const { lon, lat, bearing, length, width, height } = object;
      const model = Object.hasOwn(models, label) ? models[label] : null;
      if (height !== undefined && !isHeight(height)) {
        const drawn = model === null ? `${BOX_HEIGHT} m tall` : 'at its 3D model’s proportions';
        sayOnce(
          this.said,
          `objects height ${label}`,
          `an object of "${label}" has a height that is no positive number (${height}); drawn ${drawn} in 3D`,
        );
      }
      const id = object.id ?? index;
      const dash = style ?? 'solid';
      objects.push({
        lon,
        lat,
        bearing,
        length,
        width,
        height,
        rgb,
        model,
        lineWidth,
        dash,
        index,
        id,
      });
    });
    if (objects.length === 0 && this.objects === 0) return;
    this.objects = objects.length;
    this.sink.setObjects(objects);
  }

  /**
   * Gives the engine the frame's grids it can draw, each known by its place in the frame, since
   * two grids may share a label; nothing while frames hold none. A grid keeps its image while its
   * cells, size and color stay (`gridImage`), so the engine uploads no texture for it.
   */
  private setGrids(frame: NeatMapFrame, look: LookOf): void {
    const grids: MapGrid[] = [];
    const pictures = new Map<string, GridPicture>();
    (frame.grids ?? []).forEach((grid, i) => {
      const id = `frame-${i}`;
      const its = look(grid.label);
      const image = gridImage(grid, its, this.said, this.pictures.get(id));
      if (!image || !its.rgb) return;
      pictures.set(id, { image, cells: grid.cells, rgb: its.rgb });
      grids.push({ id, image, bounds: grid.bounds });
    });
    this.pictures = pictures;
    if (grids.length === 0 && this.grids === 0) return;
    this.grids = grids.length;
    this.sink.setGrids(grids);
  }
}

/** Whether `a` and `b` hold the same items in the same order. */
/** A route's id and its `waypoints` array, as the waypoints were set. */
type RouteWaypoints = readonly [NeatMapRouteId, readonly NeatMapWaypoint[] | undefined];

/** Whether `a` and `b` name the same routes with the same `waypoints` arrays, in order. */
const sameWaypoints = (a: readonly RouteWaypoints[], b: readonly RouteWaypoints[]): boolean =>
  a.length === b.length && a.every(([id, w], i) => id === b[i][0] && w === b[i][1]);

const sameItems = <T>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && a.every((item, i) => item === b[i]);
