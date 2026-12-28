import type { FeatureCollection } from 'geojson';
import * as maplibre from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import type {
  CustomLayerInterface,
  ErrorEvent,
  GeoJSONSource,
  ImageSource,
  LayerSpecification,
  MapEventType,
  MapSourceDataEvent,
  MapStyleDataEvent,
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import { hitFootprint, hitPolyline } from './box-hit';
import {
  boundsCoordinates,
  FRAME_LAST,
  GRID_BEFORE,
  gridId,
  gridLayer,
  gridSource,
  isDataSource,
  OBJECTS_3D_BEFORE,
} from './data-layers';
import { footprint, objectPoint } from './footprint';
import {
  isLabel,
  labelsAfter,
  type MapTilt,
  TERRAIN,
  tiltedStyle,
  tiltVisibility,
} from './map-style';
import { heightPerMeter, holdLatitude, mercatorX, mercatorY, nearestLongitude } from './mercator';
import type {
  NeatMapBounds,
  NeatMapNavigationChevron,
  NeatMapObjectId,
  NeatMapPosition,
  NeatMapRouteId,
  NeatMapTiles,
  NeatMapWheel,
} from './model';
import { ModelStore } from './model-template';
import { hasNavigationPose, NavigationChevronLayer } from './navigation-chevron-layer';
import { type MapSceneItem, Objects3dLayer } from './objects-3d-layer';
import { type MapFlatObject, ObjectsLayer } from './objects-layer';
import { type MapPointSet, POINTS_LAYER, PointsLayer } from './points-layer';
import { ROUTE_MARK, routeMarkImage } from './route-mark';
import {
  ALTERNATIVES_LINE,
  ROUTE_CASING_EXTRA,
  ROUTE_MARKS,
  routeWidthAt,
  WAYPOINT_LAYERS,
} from './route-layers';
import { type MapRouteLine, type RouteLineColors, RouteLinesLayer } from './route-lines-layer';
import { loadThree, type ThreeModules } from './three-modules';
import { resolveTiles } from './tiles';

/*
 * The one unit that holds MapLibre and the pmtiles reader. It knows no Angular and runs outside
 * change detection: `neat-map` creates it, gives it the style and binds the view to it. The
 * MapLibre module is a parameter so that specs stand in a fake (jsdom has no WebGL).
 */

/** The parts of the MapLibre module the engine uses. */
export type MapLibreModule = Pick<
  typeof maplibre,
  'Map' | 'Marker' | 'addProtocol' | 'setWorkerUrl' | 'getVersion'
>;

/** A grid as the engine draws it: an image over its bounds, known by an id across frames. */
export interface MapGrid {
  readonly id: string;
  readonly image: ImageData;
  readonly bounds: NeatMapBounds;
}

/** The object `hit` found: its index in the frame's objects and its id (its index without one). */
export interface MapHit {
  readonly index: number;
  readonly id: NeatMapObjectId;
}

/**
 * One of the frame's objects as the 3D layer draws it, with what `hit` tells of it: its index in
 * the frame's objects and its id.
 */
export interface MapSceneObject extends MapSceneItem, MapHit {}

/** One of the frame's objects as both its layers draw it: on the ground and in 3D. */
export interface MapObject extends MapSceneObject, MapFlatObject {}

/** An element of the app's placed on the map, which follows its position as the view moves. */
export interface MapMarker {
  /** Moves it to `lon`, `lat`, finite degrees, the latitude held to what the projection reaches. */
  move(lon: number, lat: number): void;
  /** Takes it off the map, its element out of the page. */
  remove(): void;
}

/**
 * How `fitBounds` frames: the room left around the bounds (CSS px), how long it moves (ms) and its
 * easing, from 0 to 1 over the move.
 */
export interface MapFitOptions {
  readonly padding: number;
  readonly duration: number;
  readonly easing: (t: number) => number;
}

/**
 * Where a following camera goes: the followed object's position, and its bearing while the camera
 * turns with it (null keeps the bearing the map has, so a turn of the user's in the same frame is
 * not undone).
 */
export interface MapFollowTarget {
  readonly center: { readonly lat: number; readonly lon: number };
  readonly bearing: number | null;
}

/** A move of the user's that `onGesture` tells: a pan or a turn. */
export type MapGesture = 'pan' | 'turn';

/** Where the camera is: degrees, the bearing clockwise from north, the pitch from straight down. */
export interface MapView {
  readonly center: { readonly lat: number; readonly lon: number };
  readonly zoom: number;
  readonly bearing: number;
  readonly pitch: number;
}

/** What the engine needs to start. */
export interface MapEngineOptions {
  readonly container: HTMLElement;
  readonly view: MapView;
  readonly interactive: boolean;
  /** Request a multisampled map canvas for the navigation chevron. */
  readonly navigationAntialias?: boolean;
  /**
   * The absolute address of MapLibre's worker (`maplibre-gl-worker.mjs`), which the page's maps
   * share: the first map's is taken.
   */
  readonly worker: string;
  /** The map's name, which its canvas takes while it is the tab stop. */
  readonly label: string;
  /** What a plain wheel does while the map is interactive. */
  readonly wheel: NeatMapWheel;
  readonly zoomExtent: readonly [number, number];
  readonly panBounds: NeatMapBounds | null;
  /**
   * After a move the app did not make with `setView`: the user's (a drag, the wheel, a key,
   * inertia) or the kit's own (a fit, a turn to north). Once per animation frame, outside Angular.
   */
  readonly onView: (view: MapView) => void;
  /**
   * After any change of what the camera shows, the user's, the app's or a new size of the map:
   * once per animation frame, after `onView`, outside Angular.
   */
  readonly onCamera: () => void;
  /** MapLibre's error messages, and the custom layers', each distinct one once. */
  readonly onError: (message: string) => void;
  /**
   * Each error MapLibre reports for a source of the base map's (its tiles, a picture, the
   * terrain), not the app's data's: the source's id and the message, every time, outside Angular.
   * A picture whose image did not load is told so (`NeatMap`'s `pictureFailed`).
   */
  readonly onBaseSourceError: (sourceId: string, message: string) => void;
  /**
   * When the user starts a pan (a drag of a mouse or fingers, the arrow keys) or a turn (a
   * right-drag, two fingers, Shift with the arrows), outside Angular; zooms and tilts are not told.
   */
  readonly onGesture?: (gesture: MapGesture) => void;
  /**
   * Whether the base map is loading: true from the map's start, and from each new load of a style
   * built from scratch or of the base map's tiles (their labels' fonts with them), until they have
   * loaded and a frame has drawn them; told only when it changes. The app's data and grids, which
   * load with every frame, never make it busy.
   */
  readonly onBusy: (busy: boolean) => void;
  /**
   * Loads three.js for the objects in 3D, on the map's first tilt: the page's one load by default.
   * Specs give a stand-in.
   */
  readonly loadThree?: () => Promise<ThreeModules>;
}

/** How far around an object the pointer still hits it, CSS px: the bird's-eye view's room. */
const HIT_TOLERANCE = 4;

/** The waypoints' marks, which a click on a waypoint lands on. */
const [, WAYPOINT_MARKS] = WAYPOINT_LAYERS;

/** A route a point lies on, by its id, and the index of its waypoint there, or null on its line. */
export interface RouteHit {
  readonly id: NeatMapRouteId;
  readonly waypoint: number | null;
}

/**
 * What the kit's own moves carry (a fit, a turn to north, a following camera), as MapLibre adds a
 * move's event data to its events: the mark by which the engine tells them as it tells the user's.
 */
const KIT_EVENT = { neatKit: true } as const;

/** The highest pitch the camera takes, in degrees. */
const MAX_PITCH = 85;

/** MapLibre's lowest and highest zoom levels: it refuses a limit outside them. */
const MIN_ZOOM = -2;
const MAX_ZOOM = 24;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** `value`, or `fallback` where it is no finite number (NaN, ±Infinity). */
const finite = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;

/**
 * A bearing in degrees from 0 (inclusive) to 360, clockwise from north. One already in that range
 * comes back exactly as it is, so a bearing the engine reported compares equal when an app writes it
 * back: `(b % 360 + 360) % 360` would turn 326.3 into 326.29999999999995. -0 and a turn just short of
 * 0 that rounds up to 360 come back as 0.
 */
function normalBearing(bearing: number): number {
  const turn = bearing % 360;
  if (turn >= 0) return turn + 0;
  const up = turn + 360;
  return up < 360 ? up : 0;
}

/**
 * A zoom extent MapLibre takes: each limit held to its zoom levels (-2 to 24, a limit that is no
 * finite number at its end of them), the lower first.
 */
export function zoomRange(extent: readonly [number, number]): [number, number] {
  const min = clamp(finite(extent[0], MIN_ZOOM), MIN_ZOOM, MAX_ZOOM);
  const max = clamp(finite(extent[1], MAX_ZOOM), MIN_ZOOM, MAX_ZOOM);
  return [Math.min(min, max), Math.max(min, max)];
}

/**
 * `view` as the camera takes it, so that nothing an app writes makes MapLibre throw: the zoom held
 * to `zoomExtent`, the latitude to what the projection reaches, the pitch to 0 to 85 and the
 * bearing from 0 to 360, as MapLibre holds them. A part that is no finite number stays as `shown`
 * has it.
 */
export function constrainView(
  view: MapView,
  shown: MapView,
  zoomExtent: readonly [number, number],
): MapView {
  const [min, max] = zoomRange(zoomExtent);
  return {
    center: {
      lat: holdLatitude(finite(view.center.lat, shown.center.lat)),
      lon: finite(view.center.lon, shown.center.lon),
    },
    zoom: clamp(finite(view.zoom, shown.zoom), min, max),
    bearing: normalBearing(finite(view.bearing, shown.bearing)),
    pitch: clamp(finite(view.pitch, shown.pitch), 0, MAX_PITCH),
  };
}

/**
 * `bounds` as MapLibre takes them, so that no app value makes it throw: the latitudes held to what
 * the projection reaches; no bounds where a side is no finite number, where the south lies north of
 * the north, or where both lie beyond the projection's reach on one side, which would hold them to
 * one line. A single position (south and north equal as given) stays one.
 */
export function constrainBounds(bounds: NeatMapBounds | null): NeatMapBounds | null {
  if (!bounds) return null;
  const { west, south, east, north } = bounds;
  if (![west, south, east, north].every(Number.isFinite)) return null;
  const held = { west, south: holdLatitude(south), east, north: holdLatitude(north) };
  if (held.south > held.north || (held.south === held.north && south !== north)) return null;
  return held;
}

/** Whether two rectangles are the same: every side equal by value. */
export function sameBounds(a: NeatMapBounds, b: NeatMapBounds): boolean {
  return a.west === b.west && a.south === b.south && a.east === b.east && a.north === b.north;
}

/** Whether two views show the same: every part equal by value. */
export function sameView(a: MapView, b: MapView): boolean {
  return (
    a.center.lat === b.center.lat &&
    a.center.lon === b.center.lon &&
    a.zoom === b.zoom &&
    a.bearing === b.bearing &&
    a.pitch === b.pitch
  );
}

/** The gesture handlers `setInteractive` switches together. */
const HANDLERS = [
  'dragPan',
  'scrollZoom',
  'boxZoom',
  'dragRotate',
  'keyboard',
  'doubleClickZoom',
  'touchZoomRotate',
  'touchPitch',
] as const;

/** The modules whose pmtiles protocol is registered: once per module, not once per engine. */
const registered = new WeakSet<MapLibreModule>();

function registerPmtiles(module: MapLibreModule): void {
  if (registered.has(module)) return;
  module.addProtocol('pmtiles', new Protocol().tile);
  registered.add(module);
}

/**
 * Each module's worker address, and the other addresses later maps asked for. MapLibre starts its
 * workers, which every map of the page shares, from one address, so the first map's is set, before
 * that map is made, and kept.
 */
const workers = new WeakMap<MapLibreModule, { address: string; refused: Set<string> }>();

/**
 * The worker's address with MapLibre's version as `v`, as MapLibre's own default address has it,
 * so a browser that cached an older worker never pairs it with a newer main bundle.
 */
function versioned(module: MapLibreModule, address: string): string {
  const url = new URL(address);
  url.searchParams.set('v', module.getVersion());
  return url.href;
}

/** Sets the worker's address for the page's first map; the message for a later one that differs. */
function setWorker(module: MapLibreModule, address: string): string | null {
  const set = workers.get(module);
  if (!set) {
    module.setWorkerUrl(versioned(module, address));
    workers.set(module, { address, refused: new Set() });
    return null;
  }
  if (address === set.address || set.refused.has(address)) return null;
  set.refused.add(address);
  return `MapLibre's worker comes from ${set.address}, the page's first map's, not from ${address}`;
}

/**
 * The style's vector source for `tiles`: a `.pmtiles` file goes through the `pmtiles` protocol and
 * both kinds are resolved against `baseURI`, so a relative address follows the document's base, as
 * under a sub-path deployment (`/ui/`), not the origin.
 */
export function tileSource(tiles: NeatMapTiles, baseURI: string): { type: 'vector'; url: string } {
  return { type: 'vector', url: resolveTiles(tiles, baseURI) };
}

function boundsOf(given: NeatMapBounds | null): [[number, number], [number, number]] | null {
  const bounds = constrainBounds(given);
  return (
    bounds && [
      [bounds.west, bounds.south],
      [bounds.east, bounds.north],
    ]
  );
}

/**
 * The style's paint transition while the terrain's mesh shows: none. MapLibre draws the layers it
 * drapes into its terrain tiles once when the style changes, so colors that eased to a new scheme
 * would stay in those tiles as they were when the easing began, the ground in the old scheme.
 */
const DRAPED_TRANSITION = { duration: 0, delay: 0 };

/** MapLibre's map, created for one container. */
export class MapEngine {
  private readonly map: maplibre.Map;
  private readonly reported = new Set<string>();
  private frame: number | null = null;
  /** Whether a move of the user's waits for the frame coming, which tells it. */
  private userMoveToTell = false;
  /** Whether a move of the kit's own (a fit, a turn to north) waits for it. */
  private kitMoveToTell = false;
  /** Whether the wheel and a pinch zoom about the center (`setZoomAroundCenter`). */
  private zoomAroundCenter = false;
  /** The markers on the map, which a destroy takes off. */
  private readonly markers = new Set<maplibre.Marker>();
  private destroyed = false;
  private interactive = false;
  private busy = false;
  /**
   * Whether a style built from scratch is loading: from the map's start, which has none, and from a
   * style's `dataloading`, to its `style.load`.
   */
  private styleLoading = true;
  /** The style's sources that are the base map's (its tiles), not the app's data. */
  private baseSources: readonly string[] = [];
  private label: string;
  /** Each data source's last data, which every style the engine sets carries. */
  private readonly data = new Map<string, FeatureCollection>();
  /** The grids, in order: a later one over an earlier one. */
  private grids: readonly MapGrid[] = [];
  /** The routes that are not alternatives, bottom up, for the hit test of their lines. */
  private routes: readonly MapRouteLine[] = [];
  /** Each route's line projected to the screen, as `hitPolyline` takes them, kept for the next. */
  private readonly screenLines: Float64Array[] = [];
  /** The ids of the grids whose source and layer the map may hold. */
  private readonly gridIds = new Set<string>();
  /** The grids' ids in the order the map stacks their layers, bottom up. */
  private stacked: readonly string[] = [];
  /** The index of the outlined object, or null. */
  private highlight: number | null = null;
  /**
   * What each source of the map was last given (its data, or its grid), by the source itself: a
   * source MapLibre made anew (a style built from scratch) is not in it, and is given it again.
   */
  private readonly fed = new WeakMap<object, unknown>();
  /** The frame's points, drawn by a custom layer the engine adds to every style. */
  private readonly points = new PointsLayer((message) => this.report(message));
  /** The frame's objects on the ground, drawn by a custom layer the engine adds to every style. */
  private readonly flatObjects = new ObjectsLayer((message) => this.report(message));
  /** The routes' lines, drawn by a custom layer the engine adds to every style with routes. */
  private readonly routeLines = new RouteLinesLayer((message) => this.report(message));
  /** Whether the map is tilted, its pitch above 0: then the objects and buildings are in 3D. */
  private tilted: boolean;
  /** The terrain's exaggeration, or null while the app wants none: the map is then as without it. */
  private exaggeration: number | null = null;
  /** Whether the 3D objects stand tilted to the terrain's slope (`setObjectsOnSlope`). */
  private onSlope = false;
  /** Whether the style the engine was given has the terrain's elevation source. */
  private hasTerrainSource = false;
  /** The exaggeration the style or MapLibre holds as terrain now, or null for none. */
  private terrainApplied: number | null = null;
  /** Whether the camera moved since the 3D objects last stood on the terrain. */
  private movedSinceStand = false;
  /** Whether three.js was asked for: on the first tilt, and once, whether it loads or fails. */
  private threeAsked = false;
  private threeLoading: Promise<ThreeModules> | null = null;
  private navigation: NavigationChevronLayer | null = null;
  private navigationPending = false;
  private navigationPose: NeatMapNavigationChevron | null = null;
  private navigationAsset = '';
  /** The frame's objects in 3D, a custom layer made once three.js is there. */
  private objects3d: Objects3dLayer | null = null;
  /** The 3D models' templates, made with the 3D layer and kept for the map's life. */
  private models: ModelStore | null = null;
  /** The frame's objects, as both their layers draw them. */
  private objects: readonly MapObject[] = [];
  /** The objects' footprints on the screen, 4 corners each, kept for the next hit test. */
  private screenFootprints: Float64Array[] = [];

  /** Throws, with nothing left set up, where the browser cannot create the map (no WebGL). */
  constructor(
    private readonly options: MapEngineOptions,
    private readonly module: MapLibreModule = maplibre,
  ) {
    registerPmtiles(module);
    const refused = setWorker(module, options.worker);
    if (refused) options.onError(refused);
    const { view } = options;
    this.label = options.label;
    const [minZoom, maxZoom] = zoomRange(options.zoomExtent);
    try {
      this.map = this.createMap({
        container: options.container,
        center: [view.center.lon, view.center.lat],
        zoom: view.zoom,
        bearing: view.bearing,
        pitch: view.pitch,
        minZoom,
        maxZoom,
        maxBounds: this.panBoundsOf(options.panBounds) ?? undefined,
        maxPitch: MAX_PITCH,
        attributionControl: false,
        fadeDuration: 0,
        cooperativeGestures: options.wheel === 'ctrl',
        canvasContextAttributes: { antialias: options.navigationAntialias ?? false },
      });
    } catch (cause) {
      throw new Error(
        `The map could not be created: ${cause instanceof Error ? cause.message : String(cause)}`,
        { cause },
      );
    }
    this.tilted = this.map.getPitch() > 0;
    if (this.tilted) this.startThree();
    this.setInteractive(options.interactive);
    this.map.on('move', this.onMove);
    this.map.on('dragstart', this.onDragStart);
    this.map.on('rotatestart', this.onRotateStart);
    this.map.on('movestart', this.onMoveStart);
    this.map.on('resize', this.onResize);
    this.map.on('error', this.onMapError);
    this.map.on('dataloading', this.onLoading);
    this.map.on('render', this.onDrawn);
    this.map.on('idle', this.onDrawn);
    this.map.on('style.load', this.onStyleLoad);
    this.map.on('sourcedata', this.onSourceData);
    this.map.on('idle', this.onIdle);
    this.setBusy(true);
  }

  private createMap(options: maplibre.MapOptions): maplibre.Map {
    try {
      return new this.module.Map(options);
    } catch (error) {
      // MapLibre cleans up the canvas when it cannot acquire the requested WebGL context.
      if (
        !options.canvasContextAttributes?.antialias ||
        !(error instanceof maplibre.GPUInitializationError)
      ) {
        throw error;
      }
      return new this.module.Map({ ...options, canvasContextAttributes: { antialias: false } });
    }
  }

  /**
   * Replaces the style, as a diff, so a scheme change keeps the tiles it has. The style is given
   * with the app's data in it (the data sources' last data, the grids, the highlight), so the diff
   * leaves them as they are and nothing blinks out; where MapLibre builds the style anew instead
   * (before the first style has loaded, after a lost WebGL context), `style.load` gives each new
   * source its data again.
   */
  setStyle(style: StyleSpecification): void {
    this.baseSources = Object.keys(style.sources).filter((id) => !isDataSource(id));
    this.hasTerrainSource = TERRAIN in style.sources;
    this.map.setStyle(this.withData(style), { diff: true });
  }

  /**
   * Sets the terrain's exaggeration, or none (null, which the map starts with). The relief shows as
   * a mesh while the map is tilted and its style has the elevation source; MapLibre is told only
   * on a change, never while no terrain was set.
   */
  setTerrain(exaggeration: number | null): void {
    this.exaggeration = exaggeration;
    this.syncTerrain();
  }

  /**
   * Whether the 3D objects stand tilted to the terrain's slope under them, or level at the ground
   * under their middle (`standObjects`): stands them anew when it changes.
   */
  setObjectsOnSlope(onSlope: boolean): void {
    if (onSlope === this.onSlope) return;
    this.onSlope = onSlope;
    this.standObjects();
  }

  /**
   * Sets a data source's features (`DATA_SOURCES`), at once where the style has loaded and with
   * every style after. The same data again sets nothing.
   */
  setData(source: string, data: FeatureCollection): void {
    this.data.set(source, data);
    if (this.ready()) this.feedData(source, data);
  }

  /**
   * Sets the grids, each an image source and a raster layer over the frame's areas: added when new,
   * their image and corners updated when either changes, removed when gone.
   */
  setGrids(grids: readonly MapGrid[]): void {
    this.grids = grids;
    if (this.ready()) this.syncGrids();
  }

  /**
   * Sets the routes that are not alternatives, bottom up, drawn by the routes' layer with the next
   * frame: a new share moves its split and nothing else.
   */
  setRoutes(routes: readonly MapRouteLine[]): void {
    this.routes = routes;
    this.routeLines.setRoutes(routes);
  }

  /** Sets the independent navigation indicator, drawn at every pitch and zoom. */
  setNavigationChevron(pose: NeatMapNavigationChevron | null | undefined, asset: string): void {
    this.navigationPose = hasNavigationPose(pose) ? pose : null;
    this.navigationAsset = asset;
    if (this.navigation) {
      this.navigation.setPose(this.navigationPose, asset);
      return;
    }
    if (this.destroyed || !this.navigationPose || this.navigationPending) return;
    this.navigationPending = true;
    this.loadThreeModules().then(
      (modules) => {
        this.navigationPending = false;
        if (this.destroyed || !this.navigationPose) return;
        this.navigation = new NavigationChevronLayer(modules, (message) => this.report(message));
        this.navigation.setPose(this.navigationPose, this.navigationAsset);
        this.placeNavigation();
      },
      (error: unknown) => this.report(`The navigation chevron could not be drawn: ${error}`),
    );
  }

  /** Sets the colors the routes' lines are drawn in. */
  setRouteColors(colors: RouteLineColors): void {
    this.routeLines.setColors(colors);
  }

  /**
   * Sets the frame's points, drawn from their arrays by the points' layer with the next frame,
   * where the style has loaded and with every style after.
   */
  setPoints(sets: readonly MapPointSet[]): void {
    this.points.setPoints(sets);
  }

  /**
   * Sets the frame's objects, drawn with the next frame: on the ground by the objects' layer, and
   * on a tilted map by the 3D layer once three.js is there, standing on the terrain where it shows.
   */
  setObjects(objects: readonly MapObject[]): void {
    this.objects = objects;
    this.flatObjects.setObjects(objects);
    this.standObjects();
    this.showHighlight();
  }

  /**
   * Gives the 3D layer the frame's objects: as they are without terrain, and while MapLibre holds
   * terrain each standing on its elevation there (`queryTerrainElevation`, the exaggeration in it),
   * 0 where MapLibre has none and for a position that is no finite number. Again whenever the
   * terrain changes, a tile of it loads or the map settles after a move (`onIdle`), so an object
   * rises with the ground under it. On a slope (`setObjectsOnSlope`) each is tilted to it
   * (`onSlope`).
   */
  private standObjects(): void {
    if (!this.objects3d) return;
    if (this.terrainApplied === null) {
      this.objects3d.setObjects(this.objects);
      return;
    }
    this.movedSinceStand = false;
    this.objects3d.setObjects(
      this.objects.map((object) =>
        this.onSlope
          ? { ...object, ...this.slopeUnder(object) }
          : { ...object, elevation: this.elevationAt(object.lon, object.lat) ?? 0 },
      ),
    );
  }

  /**
   * How an object stands tilted to the ground: the terrain's elevation half its length ahead of
   * and behind its middle and half its width to its left and right, its pitch and roll from their
   * differences over its length and width, and its elevation their mean, so it rests on the
   * ground rather than over a hollow or in a crest. A point with no elevation takes its middle's
   * (0 where that has none too), so a missing tile does not tip it.
   */
  private slopeUnder(object: MapObject): { elevation: number; pitch: number; roll: number } {
    let middle: number | undefined;
    const atMiddle = () => (middle ??= this.elevationAt(object.lon, object.lat) ?? 0);
    const at = objectPoint(object);
    const [ahead, behind, left, right] = [
      at(object.length / 2, 0),
      at(-object.length / 2, 0),
      at(0, -object.width / 2),
      at(0, object.width / 2),
    ].map(([lon, lat]) => this.elevationAt(lon, lat) ?? atMiddle());
    return {
      elevation: (ahead + behind + left + right) / 4,
      pitch: Math.atan2(ahead - behind, object.length),
      roll: Math.atan2(left - right, object.width),
    };
  }

  /** The terrain's elevation at a position, in meters; null where there is none. */
  private elevationAt(lon: number, lat: number): number | null {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    return this.map.queryTerrainElevation([lon, holdLatitude(lat)]);
  }

  /**
   * Moves a following camera to `target` at once, its zoom and tilt kept, so a zoom or a tilt of
   * the user's in the same frame stays: the objects' layers draw the frame's objects with the next
   * frame, so the camera and the object it follows move together. Told through `onView`, as a move
   * of the kit's.
   */
  follow(target: MapFollowTarget): void {
    this.map.jumpTo(
      {
        center: [target.center.lon, target.center.lat],
        ...(target.bearing === null ? {} : { bearing: target.bearing }),
      },
      KIT_EVENT,
    );
  }

  /**
   * Outlines the object at `index` in the frame's objects, on the ground and in 3D; null outlines
   * none.
   */
  setHighlight(index: number | null): void {
    if (index === this.highlight) return;
    this.highlight = index;
    this.showHighlight();
  }

  /** Outlines the highlighted object among those the layers draw. */
  private showHighlight(): void {
    const at = this.drawnIndex(this.highlight);
    this.flatObjects.setHighlight(at);
    this.objects3d?.setHighlight(at);
  }

  /**
   * The object drawn at `x`, `y` (CSS px from the map's top left), on its fill or its outline, or
   * in 3D while the map draws it so: the topmost right under the point, else the topmost within
   * `HIT_TOLERANCE` px of it, so a small one can still be pointed at. Null for none, and before the
   * style has loaded.
   */
  hit(x: number, y: number): MapHit | null {
    if (!this.ready()) return null;
    const at = this.tilt().objectsIn3d
      ? this.objects3d!.hit(x, y, HIT_TOLERANCE)
      : hitFootprint(this.projectFootprints(), this.objects.length, x, y, HIT_TOLERANCE);
    if (at === null) return null;
    const { index, id } = this.objects[at];
    return { index, id };
  }

  /**
   * The route drawn at `x`, `y` (CSS px from the map's top left), topmost first: a waypoint's mark
   * within `HIT_TOLERANCE` px, else a route's line (`hitRouteLine`), else an alternative's line
   * within `HIT_TOLERANCE` px, as MapLibre finds them drawn. Null for none, before the style has
   * loaded, and in a style without the routes' layers.
   */
  hitRoute(x: number, y: number): RouteHit | null {
    if (!this.ready()) return null;
    const waypoint = this.renderedAt(x, y, WAYPOINT_MARKS);
    if (waypoint) {
      return { id: waypoint['route'] as NeatMapRouteId, waypoint: waypoint['waypoint'] as number };
    }
    const line = this.hitRouteLine(x, y);
    if (line !== null) return { id: line, waypoint: null };
    const alternative = this.renderedAt(x, y, ALTERNATIVES_LINE);
    return alternative ? { id: alternative['route'] as NeatMapRouteId, waypoint: null } : null;
  }

  /**
   * The properties of the topmost feature of `layer` MapLibre draws within `HIT_TOLERANCE` px of
   * `x`, `y`; null for none, or where the style lacks the layer.
   */
  private renderedAt(x: number, y: number, layer: string): Record<string, unknown> | null {
    if (!this.map.getLayer(layer)) return null;
    const t = HIT_TOLERANCE;
    const box: [[number, number], [number, number]] = [
      [x - t, y - t],
      [x + t, y + t],
    ];
    const [feature] = this.map.queryRenderedFeatures(box, { layers: [layer] });
    return feature?.properties ?? null;
  }

  /**
   * The route whose line is drawn at `x`, `y` (CSS px from the map's top left): the topmost within
   * half its drawn width, its casing's included, and `HIT_TOLERANCE` px. Null for none, and before
   * the style has loaded.
   */
  hitRouteLine(x: number, y: number): NeatMapRouteId | null {
    if (!this.ready()) return null;
    const reach = (routeWidthAt(this.map.getZoom()) + ROUTE_CASING_EXTRA) / 2 + HIT_TOLERANCE;
    const at = hitPolyline(this.projectRoutes(), x, y, reach);
    return at === null ? null : this.routes[at].id;
  }

  /**
   * The routes' lines projected to the screen, as `hitPolyline` takes them: each route on the copy
   * of the world nearest the center, as `project` places a position.
   */
  private projectRoutes(): readonly Float64Array[] {
    const out = this.screenLines;
    out.length = this.routes.length;
    const center = this.map.getCenter().lng;
    this.routes.forEach(({ measure: { coordinates } }, i) => {
      const n = coordinates.length * 2;
      const line = out[i]?.length === n ? out[i] : (out[i] = new Float64Array(n));
      const shift = nearestLongitude(coordinates[0][0], center) - coordinates[0][0];
      coordinates.forEach(([lon, lat], k) => {
        const { x, y } = this.map.project([lon + shift, holdLatitude(lat)]);
        line[2 * k] = x;
        line[2 * k + 1] = y;
      });
    });
    return out;
  }

  /** The objects' footprints projected to the screen, as `hitFootprint` takes them. */
  private projectFootprints(): readonly Float64Array[] {
    const out = this.screenFootprints;
    this.objects.forEach((object, i) => {
      const corners = (out[i] ??= new Float64Array(8));
      const { ring } = footprint(object);
      for (let k = 0; k < 4; k++) {
        const { x, y } = this.map.project(ring[k]);
        corners[2 * k] = x;
        corners[2 * k + 1] = y;
      }
    });
    return out;
  }

  /**
   * The rectangle the map shows, in degrees: on a turned or tilted map, the smallest one around
   * what shows. Across the antimeridian a side runs past ±180, as MapLibre gives it, so west stays
   * below east.
   */
  bounds(): NeatMapBounds {
    const shown = this.map.getBounds();
    return {
      west: shown.getWest(),
      south: shown.getSouth(),
      east: shown.getEast(),
      north: shown.getNorth(),
    };
  }

  /**
   * Where the position `lon`, `lat` is on the map, CSS px from its top left, or null for a position
   * that is no finite number. Of the world's copies side by side, the one nearest the center, so a
   * position across the antimeridian is placed where it shows. The latitude is held to what the
   * projection reaches.
   */
  project(lon: number, lat: number): { x: number; y: number } | null {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    const near = nearestLongitude(lon, this.map.getCenter().lng);
    const { x, y } = this.map.project([near, holdLatitude(lat)]);
    return { x, y };
  }

  /** Orders pins by their projected height in 2D and by camera depth in 3D. */
  readonly pinFrontness = (): ((lon: number, lat: number) => number) => {
    const pitch = (this.map.getPitch() * Math.PI) / 180;
    if (pitch === 0) return (lon, lat) => this.project(lon, lat)?.y ?? 0;
    const center = this.map.getCenter();
    const x = mercatorX(center.lng);
    const y = mercatorY(center.lat);
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const east = -Math.sin(bearing) * Math.sin(pitch);
    const south = Math.cos(bearing) * Math.sin(pitch);
    const up = Math.cos(pitch) * heightPerMeter(center.lat);
    const terrain = this.map.getTerrain() !== null;
    return (lon, lat) => {
      const near = nearestLongitude(lon, center.lng);
      const elevation = terrain ? (this.elevationAt(near, lat) ?? 0) : 0;
      return (mercatorX(near) - x) * east + (mercatorY(lat) - y) * south + elevation * up;
    };
  };

  /** The position at `x`, `y` (CSS px from the map's top left), its longitude from -180 to 180. */
  unproject(x: number, y: number): NeatMapPosition {
    const { lng, lat } = this.map.unproject([x, y]).wrap();
    return { lat, lon: lng };
  }

  /**
   * Puts `element` on the map with its center at `lon`, `lat` (finite degrees, the latitude held to
   * what the projection reaches), where it follows the position as the view moves. MapLibre places
   * it inside the map's own element, over the canvas.
   */
  addMarker(element: HTMLElement, lon: number, lat: number): MapMarker {
    const marker = new this.module.Marker({ element });
    marker.setLngLat([lon, holdLatitude(lat)]).addTo(this.map);
    this.markers.add(marker);
    return {
      move: (to, at) => {
        marker.setLngLat([to, holdLatitude(at)]);
      },
      remove: () => {
        marker.remove();
        this.markers.delete(marker);
      },
    };
  }

  /**
   * Frames `bounds` (degrees; across the antimeridian a side past ±180, as `bounds()` gives them),
   * at the highest zoom the zoom extent allows, with `padding` px left around them, the map's turn
   * and tilt kept, moving by `easing` over `duration` ms (at once for 0). A rectangle of no
   * size, a single position, is centered at the current zoom: fitting it would zoom to the
   * extent's maximum. The latitudes are held to what the projection reaches; bounds with a side
   * that is no finite number frame nothing. Its moves are told through `onView`.
   */
  fitBounds(bounds: NeatMapBounds, { padding, duration, easing }: MapFitOptions): void {
    const held = constrainBounds(bounds);
    if (!held) return;
    const { west, south, east, north } = held;
    if (west === east && south === north) {
      this.map.easeTo({ center: [west, south], duration, easing }, KIT_EVENT);
      return;
    }
    this.map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding, duration, easing, linear: true, bearing: this.map.getBearing() },
      KIT_EVENT,
    );
  }

  /**
   * Turns the camera to north (bearing 0), its center, zoom and tilt kept, moving by `easing` over
   * `duration` ms (at once for 0). Its moves are told through `onView`.
   */
  turnNorth({ duration, easing }: Omit<MapFitOptions, 'padding'>): void {
    this.map.easeTo({ bearing: 0, duration, easing }, KIT_EVENT);
  }

  /** Moves the camera at once; the app is not told, since it wrote this view. */
  setView(view: MapView): void {
    this.map.jumpTo({
      center: [view.center.lon, view.center.lat],
      zoom: view.zoom,
      bearing: view.bearing,
      pitch: view.pitch,
    });
  }

  /** Turns every way the user moves the camera on or off, the keys with them. */
  setInteractive(on: boolean): void {
    for (const name of HANDLERS) {
      if (on) this.enableHandler(name);
      else this.map[name].disable();
    }
    this.interactive = on;
    this.describeCanvas();
  }

  /**
   * Whether the wheel and a pinch zoom about the map's center, not the pointer: while the camera
   * keeps an object in the middle, so a zoom does not move it away to be pulled back.
   */
  setZoomAroundCenter(on: boolean): void {
    if (on === this.zoomAroundCenter) return;
    this.zoomAroundCenter = on;
    if (!this.interactive) return;
    for (const name of ['scrollZoom', 'touchZoomRotate'] as const) {
      // MapLibre reads the option only as a handler is enabled.
      this.map[name].disable();
      this.enableHandler(name);
    }
  }

  private enableHandler(name: (typeof HANDLERS)[number]): void {
    if (name === 'scrollZoom' || name === 'touchZoomRotate') {
      this.map[name].enable(this.zoomAroundCenter ? { around: 'center' } : undefined);
    } else {
      this.map[name].enable();
    }
  }

  /** Names the canvas anew, while it is the map's tab stop. */
  setLabel(label: string): void {
    this.label = label;
    this.describeCanvas();
  }

  /** `ctrl` is MapLibre's cooperative gestures: the page scrolls on a plain wheel. */
  setWheel(wheel: NeatMapWheel): void {
    if (wheel === 'ctrl') this.map.cooperativeGestures.enable();
    else this.map.cooperativeGestures.disable();
  }

  /**
   * MapLibre refuses a minimum above its current maximum and a maximum below its current minimum,
   * so the limit that moves away from the other goes first, once `zoomRange` has ordered them.
   */
  setZoomExtent(extent: readonly [number, number]): void {
    const [min, max] = zoomRange(extent);
    if (min > this.map.getMaxZoom()) {
      this.map.setMaxZoom(max);
      this.map.setMinZoom(min);
    } else {
      this.map.setMinZoom(min);
      this.map.setMaxZoom(max);
    }
  }

  setPanBounds(bounds: NeatMapBounds | null): void {
    this.map.setMaxBounds(this.panBoundsOf(bounds));
  }

  /** `bounds` as MapLibre's `maxBounds`; one that is no rectangle is said, and gives none. */
  private panBoundsOf(bounds: NeatMapBounds | null): [[number, number], [number, number]] | null {
    const held = boundsOf(bounds);
    if (bounds && !held) {
      const { west, south, east, north } = bounds;
      this.report(
        `panBounds (west ${west}, south ${south}, east ${east}, north ${north}) are no rectangle on the map, so the camera pans without bounds`,
      );
    }
    return held;
  }

  /** Removes the map and its listeners, also before the style has loaded. Safe to call twice. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.map.off('move', this.onMove);
    this.map.off('dragstart', this.onDragStart);
    this.map.off('rotatestart', this.onRotateStart);
    this.map.off('movestart', this.onMoveStart);
    this.map.off('resize', this.onResize);
    this.map.off('error', this.onMapError);
    this.map.off('dataloading', this.onLoading);
    this.map.off('render', this.onDrawn);
    this.map.off('idle', this.onDrawn);
    this.map.off('style.load', this.onStyleLoad);
    this.map.off('sourcedata', this.onSourceData);
    this.map.off('idle', this.onIdle);
    for (const marker of this.markers) marker.remove();
    this.markers.clear();
    // MapLibre removes the custom layers with the map, the 3D layer's renderer with it.
    this.map.remove();
    this.models?.dispose();
    this.navigation?.destroy();
  }

  /**
   * Whether the map shows a loaded style with the data's layers, so its sources and layers can be
   * changed. While MapLibre builds a style it has none of them (MapLibre refuses a change then).
   */
  private ready(): boolean {
    return this.map.getLayer(FRAME_LAST) !== undefined;
  }

  /**
   * `style` with the app's data in it: each data source it has with that source's last data, the
   * grids' sources and layers just over the frame's areas (noted as the map's, for `syncGrids` to
   * remove once gone), and the layers a tilt switches as the tilt shows them. A style without the
   * data's layers is given as it is, but for the tilt.
   */
  private withData(given: StyleSpecification): StyleSpecification {
    const tilted = tiltedStyle(given, this.tilt());
    // The terrain goes in the style, so a diff of it (a scheme's) keeps it and sets nothing again.
    const exaggeration = this.terrainWanted();
    this.applyTerrain(exaggeration);
    const style =
      exaggeration === null
        ? tilted
        : { ...tilted, terrain: { source: TERRAIN, exaggeration }, transition: DRAPED_TRANSITION };
    const sources: Record<string, SourceSpecification> = { ...style.sources };
    for (const [id, data] of this.data) {
      const source = sources[id];
      if (source?.type === 'geojson') sources[id] = { ...source, data };
    }
    const layers: LayerSpecification[] = [...style.layers];
    const at = layers.findIndex((layer) => layer.id === GRID_BEFORE);
    if (at >= 0) {
      for (const grid of this.grids) {
        sources[gridId(grid.id)] = gridSource(grid.bounds);
        this.gridIds.add(grid.id);
      }
      layers.splice(at, 0, ...this.grids.map((grid) => gridLayer(grid.id)));
      this.stacked = this.grids.map((grid) => grid.id);
    }
    return { ...style, sources, layers };
  }

  /**
   * A style has loaded, or a diff applied: the routes' direction mark's image is added where the style has their
   * marks (`ROUTE_MARKS`, in every style of `mapStyle`) and not the image (a style built anew has
   * none), every source not yet given its data gets it, the points' and the objects' layers are
   * put in their place, over the frame's other layers, the routes' lines just under their marks,
   * and the tilt's layers are shown as the tilt has them.
   */
  private readonly onStyleLoad = (): void => {
    this.styleLoading = false;
    if (this.destroyed || !this.ready()) return;
    const routes = this.map.getLayer(ROUTE_MARKS) !== undefined;
    if (routes && !this.map.hasImage(ROUTE_MARK)) {
      const pixelRatio = this.map.getPixelRatio();
      this.map.addImage(ROUTE_MARK, routeMarkImage(pixelRatio), { sdf: true, pixelRatio });
    }
    for (const [source, data] of this.data) this.feedData(source, data);
    this.syncGrids();
    if (routes) this.place(this.routeLines, ROUTE_MARKS);
    this.placeAfter(this.points, FRAME_LAST);
    this.placeAfter(this.flatObjects, POINTS_LAYER);
    this.syncTilt();
    this.placeNavigation();
  };

  private placeNavigation(): void {
    if (!this.navigation || !this.ready()) return;
    const waypoint = WAYPOINT_LAYERS[0];
    if (this.map.getLayer(waypoint)) this.place(this.navigation, waypoint);
    else this.placeAfter(this.navigation, this.flatObjects.id);
  }

  /**
   * Puts a custom layer just under `before`: added to a style MapLibre built anew (no style it
   * builds holds a custom layer), moved back where a diff put a layer between, and left as it is
   * otherwise, so a scheme's diff neither moves it nor makes it upload what it draws again.
   */
  private place(layer: CustomLayerInterface, before: string): void {
    const order = this.map.getLayersOrder();
    const at = order.indexOf(layer.id);
    if (at < 0) this.map.addLayer(layer, before);
    else if (order[at + 1] !== before) this.map.moveLayer(layer.id, before);
  }

  /** Puts a custom layer just over `after`, as `place` puts one under a layer. */
  private placeAfter(layer: CustomLayerInterface, after: string): void {
    if (this.map.getLayer(layer.id)) this.moveAfter(layer.id, after);
    else this.map.addLayer(layer, this.layerAfter(layer.id, after));
  }

  /** Moves the layer `id` just over `after`, where it is not there already. */
  private moveAfter(id: string, after: string): void {
    const order = this.map.getLayersOrder();
    if (order[order.indexOf(id) - 1] === after) return;
    this.map.moveLayer(id, this.layerAfter(id, after));
  }

  /** The layer just over `after` but `id`, which `id` goes under to be over `after`; none on top. */
  private layerAfter(id: string, after: string): string | undefined {
    const others = this.map.getLayersOrder().filter((other) => other !== id);
    return others[others.indexOf(after) + 1];
  }

  /**
   * Moves the base map's labels, in their order, just over the layer the tilt puts them over
   * (`labelsAfter`), where they are not: a style given since is in that order already
   * (`tiltedStyle`), so only a flip of the tilt moves them.
   */
  private placeLabels(): void {
    let after = labelsAfter(this.tilted);
    if (!this.map.getLayer(after)) return;
    const labels = this.map.getLayersOrder().filter((id) => isLabel(this.map.getLayer(id)!));
    for (const id of labels) {
      this.moveAfter(id, after);
      after = id;
    }
  }

  /**
   * What the map shows of 3D: the buildings in 3D while it is tilted, and the objects too once the
   * 3D layer can draw them (three.js loaded, and its renderer made on the map's context); until
   * then, or where either failed, they stay flat, drawn and hit by the objects' layer.
   */
  private tilt(): MapTilt {
    return { tilted: this.tilted, objectsIn3d: this.tilted && !!this.objects3d?.drawable };
  }

  /** The pitch went above 0 or back to it: the first tilt loads three.js, every flip shows it. */
  private followTilt(): void {
    const tilted = this.map.getPitch() > 0;
    if (tilted === this.tilted) return;
    this.tilted = tilted;
    if (tilted) this.startThree();
    this.syncTilt();
  }

  /**
   * Shows the loaded style as the tilt has it: the 3D layer, once made, under the foreground for
   * good, drawing while the map is tilted and nothing while it is flat (so a tilt again makes and
   * uploads nothing, and no renderer is made in the middle of MapLibre's frame); the objects'
   * footprints on the ground but while the 3D layer draws them (their headings and the hover
   * outline stay); then each layer a tilt switches shown or hidden, as the layer can draw once
   * added, and the base map's labels over the buildings in 3D while tilted, under the frame flat.
   */
  private syncTilt(): void {
    if (!this.ready()) return;
    if (this.objects3d) {
      this.place(this.objects3d, OBJECTS_3D_BEFORE);
      this.objects3d.setShown(this.tilted);
    }
    this.flatObjects.setFootprintsShown(!this.tilt().objectsIn3d);
    for (const [id, visibility] of tiltVisibility(this.tilt())) {
      if (!this.map.getLayer(id)) continue;
      if ((this.map.getLayoutProperty(id, 'visibility') ?? 'visible') === visibility) continue;
      this.map.setLayoutProperty(id, 'visibility', visibility);
    }
    this.placeLabels();
    this.syncTerrain();
  }

  /** The exaggeration the map should hold as terrain now: the mesh only while tilted, with its source. */
  private terrainWanted(): number | null {
    return this.tilted && this.hasTerrainSource ? this.exaggeration : null;
  }

  /** Tells MapLibre the terrain as it should be now, if that is not what it holds. */
  private syncTerrain(): void {
    if (!this.ready()) return;
    const wanted = this.terrainWanted();
    if (wanted === this.terrainApplied) return;
    this.map.setTerrain(wanted === null ? null : { source: TERRAIN, exaggeration: wanted });
    this.applyTerrain(wanted);
  }

  /** Notes the terrain MapLibre holds now, and stands the 3D objects on it anew when it changed. */
  private applyTerrain(exaggeration: number | null): void {
    if (exaggeration === this.terrainApplied) return;
    this.terrainApplied = exaggeration;
    this.standObjects();
    this.request();
  }

  /** A terrain tile loaded: the ground under the 3D objects and pins may have moved. */
  private readonly onSourceData = (event: MapSourceDataEvent): void => {
    if (this.destroyed || this.terrainApplied === null) return;
    if (event.sourceId === TERRAIN && event.tile) {
      this.standObjects();
      this.request();
    }
  };

  /**
   * The map settled after a move: the terrain's elevation at a point depends on which of its tiles
   * MapLibre draws there, which a zoom changes with no tile loading (they may be loaded already), so
   * the 3D objects of a frame that does not change stand anew, as a new frame would stand them.
   */
  private readonly onIdle = (): void => {
    if (this.destroyed || this.terrainApplied === null || !this.movedSinceStand) return;
    this.standObjects();
    this.request();
  };

  /** Loads three.js, once for the map's life; a failure is said and the objects stay flat. */
  private startThree(): void {
    if (this.threeAsked) return;
    this.threeAsked = true;
    this.loadThreeModules().then(
      (modules) => {
        if (this.destroyed) return;
        this.make3d(modules);
        this.syncTilt();
      },
      (error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        this.report(`three.js could not be loaded: ${reason}; the map’s objects are drawn flat.`);
      },
    );
  }

  private loadThreeModules(): Promise<ThreeModules> {
    return (this.threeLoading ??= (this.options.loadThree ?? loadThree)());
  }

  /**
   * Makes the 3D layer and the store of its 3D models: each model loaded once with three.js's glTF
   * loader, the map drawn again as one arrives, and a failure said.
   */
  private make3d({ three, GLTFLoader, mergeGeometries }: ThreeModules): void {
    const loader = new GLTFLoader();
    const report = (message: string) => this.report(message);
    this.models = new ModelStore(
      three,
      mergeGeometries,
      async (address) => (await loader.loadAsync(address)).scene,
      () => this.map.triggerRepaint(),
      report,
    );
    this.objects3d = new Objects3dLayer(
      three,
      this.models,
      (gl, canvas) => new three.WebGLRenderer({ canvas, context: gl }),
      report,
    );
    this.standObjects();
    this.objects3d.setHighlight(this.drawnIndex(this.highlight));
  }

  /** The index among the objects drawn of the frame's object at `index`; null for none. */
  private drawnIndex(index: number | null): number | null {
    if (index === null) return null;
    const at = this.objects.findIndex((object) => object.index === index);
    return at < 0 ? null : at;
  }

  private feedData(id: string, data: FeatureCollection): void {
    const source = this.map.getSource<GeoJSONSource>(id);
    if (!source || this.fed.get(source) === data) return;
    source.setData(data);
    this.fed.set(source, data);
  }

  /**
   * Makes the map's grids the held ones: removes those gone, adds the new ones under
   * `GRID_BEFORE`, stacks them all anew in their order (a later one over an earlier one) when one
   * was added or the order changed, and updates an image that is new or moves one whose corners
   * changed alone (no new texture).
   */
  private syncGrids(): void {
    const held = new Set(this.grids.map((grid) => grid.id));
    for (const id of this.gridIds) {
      if (held.has(id)) continue;
      if (this.map.getLayer(gridId(id))) this.map.removeLayer(gridId(id));
      if (this.map.getSource(gridId(id))) this.map.removeSource(gridId(id));
      this.gridIds.delete(id);
    }
    let added = false;
    for (const grid of this.grids) {
      const id = gridId(grid.id);
      if (!this.map.getSource(id)) {
        this.map.addSource(id, gridSource(grid.bounds));
        this.map.addLayer(gridLayer(grid.id), GRID_BEFORE);
        this.gridIds.add(grid.id);
        added = true;
      }
      const source = this.map.getSource<ImageSource>(id);
      const fed = source && (this.fed.get(source) as MapGrid | undefined);
      if (!source || (fed && fed.image === grid.image && sameBounds(fed.bounds, grid.bounds))) {
        continue;
      }
      if (fed && fed.image === grid.image) {
        // Only the corners moved (an occupancy grid following a vehicle): no new texture.
        source.setCoordinates(boundsCoordinates(grid.bounds));
      } else {
        source.updateImage({ image: grid.image, coordinates: boundsCoordinates(grid.bounds) });
      }
      this.fed.set(source, grid);
    }
    const order = this.grids.map((grid) => grid.id);
    if (added || order.some((id, i) => id !== this.stacked[i])) {
      for (const id of order) this.map.moveLayer(gridId(id), GRID_BEFORE);
    }
    this.stacked = order;
  }

  /**
   * MapLibre reads its keys on its canvas, so the canvas is the map's tab stop, and only while the
   * keys move the map. Then it keeps MapLibre's role, a region, named by the map's label (MapLibre
   * names it "Map"), so the focus lands on a place with the map's name. While the map is still it is
   * no tab stop and no region, and hidden from assistive technology: the figure around it says what
   * it shows.
   */
  private describeCanvas(): void {
    const canvas = this.map.getCanvas();
    canvas.setAttribute('tabindex', this.interactive ? '0' : '-1');
    if (this.interactive) {
      canvas.setAttribute('role', 'region');
      canvas.setAttribute('aria-label', this.label);
      canvas.removeAttribute('aria-hidden');
    } else {
      canvas.removeAttribute('role');
      canvas.removeAttribute('aria-label');
      canvas.setAttribute('aria-hidden', 'true');
    }
  }

  /**
   * A move of the camera, told at the next frame; one with a browser event is the user's (a drag,
   * a wheel, a key, inertia), and one marked as a fit's is a fit's.
   */
  private readonly onMove = (event: MapEventType['move']): void => {
    if (this.destroyed) return;
    this.movedSinceStand = true;
    this.followTilt();
    if (event.originalEvent) this.userMoveToTell = true;
    else if ('neatKit' in event) this.kitMoveToTell = true;
    this.request();
  };

  /** A pan the user starts with a mouse or fingers: MapLibre's drag handlers. */
  private readonly onDragStart = (event: MapEventType['dragstart']): void => {
    if (!this.destroyed && event.originalEvent) this.options.onGesture?.('pan');
  };

  /** A turn the user starts: a right-drag, two fingers or Shift with the arrows. */
  private readonly onRotateStart = (event: MapEventType['rotatestart']): void => {
    if (!this.destroyed && event.originalEvent) this.options.onGesture?.('turn');
  };

  /** A pan by the arrow keys, which MapLibre eases with no drag events: the arrows without Shift. */
  private readonly onMoveStart = (event: MapEventType['movestart']): void => {
    const key = event.originalEvent;
    if (this.destroyed || !(key instanceof KeyboardEvent) || key.shiftKey) return;
    if (key.key.startsWith('Arrow')) this.options.onGesture?.('pan');
  };

  /** A new size of the map; MapLibre fires no `move` for it while the camera is moving. */
  private readonly onResize = (): void => {
    if (!this.destroyed) this.request();
  };

  private request(): void {
    if (this.frame === null) this.frame = requestAnimationFrame(this.onFrame);
  }

  /** Tells the move of the user's or a fit's, if one came, then that the camera changed. */
  private readonly onFrame = (): void => {
    this.frame = null;
    if (this.destroyed) return;
    if (this.userMoveToTell || this.kitMoveToTell) {
      this.userMoveToTell = false;
      this.kitMoveToTell = false;
      const center = this.map.getCenter();
      this.options.onView({
        center: { lat: center.lat, lon: center.lng },
        zoom: this.map.getZoom(),
        bearing: normalBearing(this.map.getBearing()),
        pitch: this.map.getPitch(),
      });
    }
    this.options.onCamera();
  };

  /**
   * A load begins: of a style built from scratch, or of a source. Only the style's and the base
   * map's make the map busy; the app's data sources and grids load with every frame (each
   * `setData` is a load), and counting them would turn `aria-busy` on and off many times a second,
   * or keep it on under a steady stream of frames.
   */
  private readonly onLoading = (event: MapSourceDataEvent | MapStyleDataEvent): void => {
    if (event.dataType === 'style') this.styleLoading = true;
    else if (isDataSource(event.sourceId)) return;
    this.setBusy(true);
  };

  /**
   * A frame was drawn, or MapLibre is idle: no longer busy once the style and the base map's tiles
   * have loaded, since what loaded before this frame is in it. Not on MapLibre's `data`, which
   * comes before the frame that draws the tile, and not on `idle` alone, which a stream of frames
   * can keep from ever coming (each frame's data is loading).
   */
  private readonly onDrawn = (): void => {
    if (this.busy && this.baseLoaded()) this.setBusy(false);
  };

  /** Whether the style has loaded and every source of the base map's has its tiles. */
  private baseLoaded(): boolean {
    return (
      !this.styleLoading &&
      this.baseSources.every((id) => !this.map.getSource(id) || this.map.isSourceLoaded(id))
    );
  }

  private setBusy(busy: boolean): void {
    if (this.destroyed || busy === this.busy) return;
    this.busy = busy;
    this.options.onBusy(busy);
  }

  /**
   * MapLibre reports an error: said to the app once. One of a base source's (a picture that could
   * not be fetched or decoded, a tile that failed) is also told with its source every time
   * (`onBaseSourceError`), and asks for a frame while the map is busy: MapLibre then counts the
   * source as loaded but draws nothing anew, as an error is no change, so on a still map no
   * `render` would come to end `aria-busy`.
   */
  private readonly onMapError = (event: ErrorEvent & { sourceId?: string }): void => {
    const { sourceId } = event;
    const message = event.error?.message ?? 'The map reported an error';
    if (sourceId !== undefined && !isDataSource(sourceId)) {
      if (this.busy) this.map.triggerRepaint();
      if (!this.destroyed) this.options.onBaseSourceError(sourceId, message);
    }
    this.report(message);
  };

  /** Tells the app of an error, each distinct message once. */
  private report(message: string): void {
    if (this.destroyed || this.reported.has(message)) return;
    this.reported.add(message);
    this.options.onError(message);
  }
}
