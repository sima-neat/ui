/*
 * jsdom has no WebGL, so the engine's specs stand in a MapLibre module whose map records what is
 * done to it and lets a spec fire its events. It holds a style as MapLibre does: the first style,
 * and one given while another still loads, load when the spec says (`loadStyle`), with no source
 * and no layer until then; a style given over a loaded one is applied at once as a diff, which
 * keeps a source whose description is unchanged (a GeoJSON source's data set anew, as MapLibre's
 * diff does) and fires `style.load` when anything changed. It fires `dataloading` where MapLibre
 * does for what the engine reads: a style loaded from scratch (`dataType` `style`), a GeoJSON
 * source given data and an image source made with a `url` (`dataType` `source`, with its
 * `sourceId`). A source is loaded (`loaded`, which `isSourceLoaded` reads) until a spec says
 * otherwise, but for an image source with a `url`: it loads when the spec says (`finishImage`),
 * and a failed one is loaded too, with an `error` naming its source, as MapLibre counts it.
 *
 * Custom layers live as MapLibre keeps them: `addLayer` calls a custom layer's `onAdd` with the
 * map's WebGL context (a `FakeGL`), `removeLayer` its `onRemove`; a diff keeps them, each after the
 * layer it followed; a style built anew drops them without `onRemove`, as MapLibre's does; a lost
 * context (`loseContext`) removes them, and once restored (`restoreContext`) the style is built
 * anew from what it held. `drawFrame` renders them, as a frame of MapLibre's would.
 */
import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  LayerSpecification,
  Map as MapLibreMap,
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import type { MapLibreModule } from './map-engine';
import { FakeGL, asWebGL } from './webgl.testing';

/** One handler of the fake map (drag pan, scroll zoom, ...). */
export interface FakeHandler {
  enabled: boolean;
  /** The options it was last enabled with, as MapLibre's zoom handlers take `{ around }`. */
  options: unknown;
  enable(options?: unknown): void;
  disable(): void;
  isEnabled(): boolean;
}

function handler(enabled = true): FakeHandler {
  const self: FakeHandler = {
    enabled,
    options: undefined,
    enable: (options?: unknown) => {
      self.enabled = true;
      self.options = options;
    },
    disable: () => {
      self.enabled = false;
    },
    isEnabled: () => self.enabled,
  };
  return self;
}

/** The names of the handlers the engine switches together. */
export const HANDLER_NAMES = [
  'dragPan',
  'scrollZoom',
  'boxZoom',
  'dragRotate',
  'keyboard',
  'doubleClickZoom',
  'touchZoomRotate',
  'touchPitch',
] as const;

type Listener = (event: unknown) => void;

/** A custom layer as the fake map holds it, as MapLibre's `CustomStyleLayer` does. */
export interface FakeCustomLayer {
  readonly id: string;
  readonly type: 'custom';
  readonly implementation: CustomLayerInterface;
}

/** A layer of the fake map's style. */
export type FakeLayer = LayerSpecification | FakeCustomLayer;

const isCustom = (layer: FakeLayer): layer is FakeCustomLayer => layer.type === 'custom';

/** The column-major identity matrix, which `drawFrame` gives the custom layers. */
const IDENTITY = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/**
 * Throws for a position MapLibre's `LngLat` refuses: a coordinate that is no number, or a latitude
 * beyond ±90.
 */
function checkLngLat([lng, lat]: readonly number[]): void {
  if (Number.isNaN(lng) || Number.isNaN(lat))
    throw new Error(`Invalid LngLat object: (${lng}, ${lat})`);
  if (lat > 90 || lat < -90)
    throw new Error('Invalid LngLat latitude value: must be between -90 and 90');
}

/**
 * Throws as MapLibre's `setCoordinates` does for corners it cannot keep in a tile: it keeps an image
 * in the tile around the middle of its corners (`getCoordinatesCenterTileID`), at the deepest zoom
 * whose tiles are as large as the corners' longer side in Web Mercator, and a tile must lie on the
 * world (x and y 0 or more and below 1) at a zoom of 25 or less (`CanonicalTileID`).
 */
function checkCenterTile(coordinates: readonly number[][]): void {
  const xs = coordinates.map(([lng]) => (180 + lng) / 360);
  const ys = coordinates.map(
    ([, lat]) =>
      (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360,
  );
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const z = Math.max(0, Math.floor(-Math.log(Math.max(maxX - minX, maxY - minY)) / Math.LN2));
  const tiles = 2 ** z;
  const x = Math.floor(((minX + maxX) / 2) * tiles);
  const y = Math.floor(((minY + maxY) / 2) * tiles);
  if (z > 25 || x < 0 || x >= tiles || y < 0 || y >= tiles) {
    throw new Error(`x=${x}, y=${y}, z=${z} outside of bounds`);
  }
}

/** Throws for bounds MapLibre's `LngLat` refuses: a NaN corner, or a latitude beyond ±90. */
function checkBounds(bounds: unknown): void {
  if (bounds) (bounds as number[][]).forEach(checkLngLat);
}

/** What every source of the fake map has: whether it has loaded, as `isSourceLoaded` asks. */
abstract class FakeSourceBase {
  /** Whether nothing of it is loading; a spec sets it to stand in a source whose tiles load. */
  loaded = true;
}

/**
 * A GeoJSON source of the fake map: the data it holds, and each `setData`, which starts a load as
 * MapLibre's does (`onLoading`, which the map fires as `dataloading`).
 */
export class FakeGeoJSONSource extends FakeSourceBase {
  readonly type = 'geojson';
  readonly setDataCalls: unknown[] = [];
  constructor(
    readonly spec: SourceSpecification,
    public data: unknown,
    private readonly onLoading: () => void = () => undefined,
  ) {
    super();
  }
  setData(data: unknown): this {
    this.setDataCalls.push(data);
    this.data = data;
    this.onLoading();
    return this;
  }
}

/**
 * An image source of the fake map: the image and corners it holds, and each `updateImage` and
 * `setCoordinates`. One made with a `url` loads its image, as MapLibre's does: not loaded until the
 * map's `finishImage`.
 */
export class FakeImageSource extends FakeSourceBase {
  readonly type = 'image';
  readonly updates: Record<string, unknown>[] = [];
  /** The corners of each `setCoordinates`, which re-places the image without a new texture. */
  readonly moves: number[][][] = [];
  image: unknown = null;
  constructor(
    readonly spec: SourceSpecification,
    public coordinates: number[][],
  ) {
    super();
    coordinates.forEach(checkLngLat);
    this.loaded = !('url' in spec && spec.url !== undefined);
  }
  /**
   * As MapLibre's: four corners, each a valid position, which it can keep in a tile (whose middle
   * lies on the world, not too small); the image is not uploaded again.
   */
  setCoordinates(coordinates: number[][]): this {
    coordinates.forEach(checkLngLat);
    checkCenterTile(coordinates);
    this.moves.push(coordinates);
    this.coordinates = coordinates;
    return this;
  }
  /** As MapLibre's: an `image` shows at once, with the new corners when given. */
  updateImage(options: { image?: unknown; url?: string; coordinates?: number[][] }): this {
    this.updates.push(options);
    options.coordinates?.forEach(checkLngLat);
    if ('image' in options) {
      this.image = options.image;
      if (options.coordinates) this.coordinates = options.coordinates;
    }
    return this;
  }
}

/** Any other source (the tiles): its description alone. */
export class FakeSource extends FakeSourceBase {
  constructor(readonly spec: SourceSpecification) {
    super();
  }
}

export type FakeAnySource = FakeGeoJSONSource | FakeImageSource | FakeSource;

/** A source's description without a GeoJSON source's data, which MapLibre's diff sets anew. */
function describe(spec: SourceSpecification): string {
  return JSON.stringify(spec.type === 'geojson' ? { ...spec, data: null } : spec);
}

/**
 * A feature `queryRenderedFeatures` gives back: its layer, its properties and, optionally, the
 * rectangle it covers on the map (CSS px, top left and bottom right). One without a rectangle is
 * under every point.
 */
export interface FakeRenderedFeature {
  readonly layer: { readonly id: string };
  readonly properties: Record<string, unknown>;
  readonly covers?: readonly [readonly [number, number], readonly [number, number]];
}

/** A point, or a box (top left and bottom right), as `queryRenderedFeatures` takes them. */
type FakeQuery = [number, number] | [[number, number], [number, number]];

/** Whether `feature` lies at the point or overlaps the box, edges included. */
function meets(feature: FakeRenderedFeature, query: FakeQuery): boolean {
  if (!feature.covers) return true;
  const [[x0, y0], [x1, y1]] =
    typeof query[0] === 'number'
      ? [query as [number, number], query as [number, number]]
      : (query as [[number, number], [number, number]]);
  const [[left, top], [right, bottom]] = feature.covers;
  return x0 <= right && x1 >= left && y0 <= bottom && y1 >= top;
}

/**
 * The fake's projection, plain for the specs: the camera's center at `FAKE_SCREEN_CENTER` (CSS px
 * from the container's top left), north up, `FAKE_PIXELS_PER_DEGREE` px to a degree of longitude
 * and of latitude alike. The zoom, the bearing and the pitch change nothing.
 */
export const FAKE_SCREEN_CENTER = { x: 200, y: 150 } as const;
export const FAKE_PIXELS_PER_DEGREE = 10_000;

/** `lng` from -180 (exclusive) to 180 (inclusive), as MapLibre's `LngLat.wrap` makes it. */
function wrapLng(lng: number): number {
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** As MapLibre's `LngLat`: a position, which `wrap` brings within one world. */
export class FakeLngLat {
  constructor(
    readonly lng: number,
    readonly lat: number,
  ) {}
  wrap(): FakeLngLat {
    return new FakeLngLat(wrapLng(this.lng), this.lat);
  }
}

/**
 * As MapLibre's `Marker`, made with the app's element: `setLngLat` takes a position as `LngLat`
 * does (it throws for one it refuses), `addTo` puts the element in the map's canvas container and
 * reads the position at once (MapLibre's throws without one), `remove` takes the element out.
 */
export class FakeMarker {
  readonly element: HTMLElement;
  lngLat: [number, number] | null = null;
  map: FakeMap | null = null;
  /** Every position set, in order. */
  readonly positions: [number, number][] = [];

  constructor(readonly options: { element?: HTMLElement } = {}) {
    if (!options.element) throw new Error('The fake marker needs an element');
    this.element = options.element;
    this.element.classList.add('maplibregl-marker');
  }

  setLngLat(lngLat: [number, number]): this {
    checkLngLat(lngLat);
    this.lngLat = lngLat;
    this.positions.push(lngLat);
    return this;
  }

  addTo(map: FakeMap): this {
    this.remove();
    if (!this.lngLat) throw new Error("Cannot read properties of undefined (reading 'lng')");
    this.map = map;
    map.markers.add(this);
    map.getCanvasContainer().append(this.element);
    return this;
  }

  remove(): this {
    this.map?.markers.delete(this);
    this.map = null;
    this.element.remove();
    return this;
  }
}

/** A map that records every call and holds a camera. */
export class FakeMap {
  readonly calls: { name: string; args: unknown[] }[] = [];
  readonly listeners = new Map<string, Set<Listener>>();
  removed = false;
  minZoom: number;
  maxZoom: number;
  camera: { lng: number; lat: number; zoom: number; bearing: number; pitch: number };
  readonly dragPan = handler();
  readonly scrollZoom = handler();
  readonly boxZoom = handler();
  readonly dragRotate = handler();
  readonly keyboard = handler();
  readonly doubleClickZoom = handler();
  readonly touchZoomRotate = handler();
  readonly touchPitch = handler();
  readonly cooperativeGestures = handler(false);
  /** The worker address set on the module when this map was created, as MapLibre would use it. */
  readonly workerUrl: string | null;
  /** The style given last; the one shown is in `sources` and `layers`. */
  pendingStyle: StyleSpecification | null = null;
  /** Whether a style has loaded and no newer one waits: what MapLibre's `_checkLoaded` asks. */
  styleLoaded = false;
  /** The terrain MapLibre holds, as `getTerrain` tells: set by `setTerrain` or by a style's own. */
  private terrain: unknown = null;
  readonly sources = new Map<string, FakeAnySource>();
  layers: FakeLayer[] = [];
  /** The map's WebGL context, which its custom layers are given. */
  readonly gl = new FakeGL();
  /** The device pixel ratio the map draws at, as `getPixelRatio` gives it. */
  pixelRatio = 1;
  /** The style's images by name, as `addImage` gave them: a style built anew has none. */
  readonly images = new Map<string, unknown>();
  /** What a lost context left of the style, which its restore builds anew. */
  private snapshot: StyleSpecification | null = null;
  /**
   * What `queryRenderedFeatures` finds, topmost first, each where it `covers` (anywhere without):
   * a spec puts it here.
   */
  rendered: FakeRenderedFeature[] = [];
  /**
   * What `getBounds` gives, in degrees: a spec puts it here. Null is what a container of no size
   * shows, as jsdom's are: the camera's center alone.
   */
  shownBounds: { west: number; south: number; east: number; north: number } | null = null;
  /** The markers on the map. */
  readonly markers = new Set<FakeMarker>();
  /** MapLibre's canvas, in its canvas container in the map's container: a tab stop, as it makes it. */
  private readonly canvasContainer = document.createElement('div');
  private readonly canvas = document.createElement('canvas');

  constructor(
    readonly options: Record<string, unknown>,
    private readonly module: { maps: FakeMap[]; listenerCount: number; workerUrls: string[] },
  ) {
    this.workerUrl = module.workerUrls.at(-1) ?? null;
    this.minZoom = (options['minZoom'] as number | undefined) ?? -2;
    this.maxZoom = (options['maxZoom'] as number | undefined) ?? 22;
    // The camera starts where the options put it, as MapLibre's does.
    const [lng, lat] = (options['center'] as [number, number] | undefined) ?? [0, 0];
    const at = (name: string) => (options[name] as number | undefined) ?? 0;
    this.camera = { lng, lat, zoom: at('zoom'), bearing: at('bearing'), pitch: at('pitch') };
    checkBounds(options['maxBounds']);
    // As MapLibre makes them: its `interactive` option is on, so the container is marked interactive
    // and the canvas is a region named "Map" and a tab stop.
    this.canvasContainer.className = 'maplibregl-canvas-container maplibregl-interactive';
    this.canvas.className = 'maplibregl-canvas';
    this.canvas.setAttribute('tabindex', '0');
    this.canvas.setAttribute('role', 'region');
    this.canvas.setAttribute('aria-label', 'Map');
    // Sized as MapLibre sizes it for a container of no size, as jsdom's: 400 × 300 CSS px.
    this.canvas.width = 400 * this.pixelRatio;
    this.canvas.height = 300 * this.pixelRatio;
    this.canvas.style.width = '400px';
    this.canvas.style.height = '300px';
    this.gl.drawingBufferWidth = this.canvas.width;
    this.canvasContainer.append(this.canvas);
    (options['container'] as HTMLElement | undefined)?.append(this.canvasContainer);
    module.maps.push(this);
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  /** As MapLibre's: the element around the canvas, where its markers go. */
  getCanvasContainer(): HTMLElement {
    return this.canvasContainer;
  }

  private record(name: string, args: unknown[]): void {
    this.calls.push({ name, args });
  }

  /** The arguments of each call named `name`. */
  argsOf(name: string): unknown[][] {
    return this.calls.filter((call) => call.name === name).map((call) => call.args);
  }

  on(type: string, listener: Listener): this {
    this.module.listenerCount++;
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
    return this;
  }

  off(type: string, listener: Listener): this {
    this.listeners.get(type)?.delete(listener);
    return this;
  }

  /** This map where a custom layer takes MapLibre's. */
  private asMapLibre(): MapLibreMap {
    return this as unknown as MapLibreMap;
  }

  /** As MapLibre's: the ids of the style's layers in order, custom layers included. */
  getLayersOrder(): string[] {
    return this.layers.map((layer) => layer.id);
  }

  triggerRepaint(): void {
    this.record('triggerRepaint', []);
  }

  getPixelRatio(): number {
    return this.pixelRatio;
  }

  /**
   * As MapLibre's: adds an image to the style, each call recorded; a name the style has already is
   * an `error` event, as MapLibre fires it, and the image stays.
   */
  addImage(id: string, image: unknown, options?: unknown): this {
    this.record('addImage', [id, image, options]);
    if (this.images.has(id))
      this.fire('error', { error: new Error(`An image named "${id}" already exists.`) });
    else this.images.set(id, image);
    return this;
  }

  /** As MapLibre's: whether the style has an image of that name. */
  hasImage(id: string): boolean {
    return this.images.has(id);
  }

  /** Renders the custom layers, bottom up, as a frame of MapLibre's does. */
  drawFrame(mainMatrix: Float64Array = IDENTITY): void {
    const args = { defaultProjectionData: { mainMatrix } } as unknown as CustomRenderMethodInput;
    for (const layer of this.layers) {
      if (isCustom(layer)) layer.implementation.render(asWebGL(this.gl), args);
    }
  }

  /**
   * Loses the WebGL context, as MapLibre handles it: what the style holds is kept to build it anew,
   * the style is destroyed (its custom layers removed) and the map has none until the restore.
   */
  loseContext(): void {
    this.gl.lose();
    this.snapshot = {
      version: 8,
      sources: Object.fromEntries(
        [...this.sources].map(([id, source]) => [
          id,
          source instanceof FakeGeoJSONSource
            ? ({ ...source.spec, data: source.data } as SourceSpecification)
            : source.spec,
        ]),
      ),
      layers: this.layers.filter((layer): layer is LayerSpecification => !isCustom(layer)),
    };
    for (const layer of this.layers) {
      if (isCustom(layer)) layer.implementation.onRemove?.(this.asMapLibre(), asWebGL(this.gl));
    }
    this.styleLoaded = false;
    this.sources.clear();
    this.images.clear();
    this.layers = [];
    this.fire('webglcontextlost');
  }

  /** Restores it: the style is built anew from what was kept, and loads with `loadStyle`. */
  restoreContext(): void {
    this.gl.restore();
    const style = this.snapshot;
    this.snapshot = null;
    if (style) this.setStyle(style, { diff: false });
    this.fire('webglcontextrestored');
  }

  /** Fires `type` as MapLibre would, to whoever listens. */
  fire(type: string, event: unknown = {}): void {
    [...(this.listeners.get(type) ?? [])].forEach((listener) => listener(event));
  }

  /**
   * As MapLibre's: over a loaded style with `diff` on, the change is applied at once; otherwise the
   * shown style goes and the new one waits for `loadStyle`.
   */
  setStyle(style: StyleSpecification, options?: { diff?: boolean }): this {
    this.record('setStyle', [style, options]);
    if (options?.diff !== false && this.styleLoaded) {
      this.terrain = style.terrain ?? null;
      this.applyDiff(style);
      return this;
    }
    this.styleLoaded = false;
    this.sources.clear();
    this.images.clear();
    this.layers = [];
    this.pendingStyle = style;
    this.fire('dataloading', { dataType: 'style' });
    return this;
  }

  /** Finishes loading the style that waits, as MapLibre does a frame or more later. */
  loadStyle(): void {
    const style = this.pendingStyle;
    if (!style) throw new Error('No style waits to load');
    this.pendingStyle = null;
    for (const [id, spec] of Object.entries(style.sources)) this.putSource(id, spec);
    this.layers = style.layers.map((layer) => structuredClone(layer));
    this.terrain = style.terrain ?? null;
    this.styleLoaded = true;
    this.fire('style.load');
  }

  /** As MapLibre's: the terrain (its source and exaggeration), or none for null; each call is recorded. */
  setTerrain(terrain: { source: string; exaggeration?: number } | null): this {
    this.record('setTerrain', [terrain]);
    this.terrain = terrain;
    return this;
  }
  /** As MapLibre's: the terrain it holds, or null. */
  getTerrain(): unknown {
    return this.terrain;
  }

  /**
   * The terrain's elevation at a position, in meters with the exaggeration: what
   * `queryTerrainElevation` gives while the map holds terrain. A spec puts it here.
   */
  elevation: (lon: number, lat: number) => number | null = () => 0;

  /** As MapLibre's: the terrain's elevation at `lngLat` (`elevation`), or null without terrain. */
  queryTerrainElevation(lngLat: [number, number]): number | null {
    this.record('queryTerrainElevation', [lngLat]);
    return this.terrain ? this.elevation(lngLat[0], lngLat[1]) : null;
  }

  /**
   * Ends the load of the image source `id`, made with a `url`, as MapLibre's ends when the image
   * arrives or its request fails: the source is loaded either way, and a failed one fires `error`
   * with its `sourceId`, as MapLibre's map hears of it.
   */
  finishImage(id: string, { failed = false } = {}): void {
    const source = this.sources.get(id);
    if (!(source instanceof FakeImageSource) || source.loaded) {
      throw new Error(`No image source "${id}" is loading`);
    }
    source.loaded = true;
    if (failed) {
      const url = 'url' in source.spec ? source.spec.url : undefined;
      this.fire('error', { error: new Error(`Could not load image ${url}`), sourceId: id });
    }
  }

  /**
   * Puts a source of `spec` into the style as `id`, whose loads this map fires as MapLibre's map
   * does: an image source with a `url` starts loading once it is in the style.
   */
  private putSource(id: string, spec: SourceSpecification): void {
    const loading = () => this.fire('dataloading', { dataType: 'source', sourceId: id });
    if (spec.type === 'geojson') {
      this.sources.set(id, new FakeGeoJSONSource(spec, spec.data, loading));
    } else if (spec.type === 'image') {
      const source = new FakeImageSource(spec, spec.coordinates as number[][]);
      this.sources.set(id, source);
      if (!source.loaded) loading();
    } else {
      this.sources.set(id, new FakeSource(spec));
    }
  }

  private applyDiff(style: StyleSpecification): void {
    let changed = false;
    for (const id of [...this.sources.keys()]) {
      if (!(id in style.sources)) {
        this.sources.delete(id);
        changed = true;
      }
    }
    for (const [id, spec] of Object.entries(style.sources)) {
      const held = this.sources.get(id);
      if (held && describe(held.spec) === describe(spec)) {
        if (held instanceof FakeGeoJSONSource && spec.type === 'geojson') {
          if (JSON.stringify(held.data) !== JSON.stringify(spec.data)) {
            held.setData(spec.data);
            changed = true;
          }
        }
        continue;
      }
      this.putSource(id, spec);
      changed = true;
    }
    const own = this.layers.filter((layer) => !isCustom(layer));
    if (JSON.stringify(own) !== JSON.stringify(style.layers)) {
      this.layers = this.keepCustom(style.layers.map((layer) => structuredClone(layer)));
      changed = true;
    }
    if (changed) this.fire('style.load');
  }

  /**
   * `layers` with the custom layers held now, each after the layer it followed (the nearest one
   * still there), as MapLibre's diff leaves a custom layer where it is: a layer the diff adds
   * before the next one comes between them.
   */
  private keepCustom(layers: FakeLayer[]): FakeLayer[] {
    this.layers.forEach((layer, index) => {
      if (!isCustom(layer)) return;
      const before = this.layers
        .slice(0, index)
        .reverse()
        .find((other) => layers.some((kept) => kept.id === other.id));
      const at = before ? layers.findIndex((kept) => kept.id === before.id) + 1 : 0;
      layers.splice(at, 0, layer);
    });
    return layers;
  }

  /** As MapLibre's `_checkLoaded`. */
  private checkLoaded(): void {
    if (!this.styleLoaded) throw new Error('Style is not done loading.');
  }

  /** Fires an error event, as MapLibre reports what it refuses without throwing. */
  private refuse(message: string): void {
    this.fire('error', { error: new Error(message) });
  }

  getSource(id: string): FakeAnySource | undefined {
    return this.sources.get(id);
  }
  /** As MapLibre's: whether the source has loaded; for a source it lacks, an error and nothing. */
  isSourceLoaded(id: string): boolean | undefined {
    const source = this.sources.get(id);
    if (!source) {
      this.refuse(`There is no tile manager with ID '${id}'`);
      return undefined;
    }
    return source.loaded;
  }
  getLayer(id: string): FakeLayer | undefined {
    return this.layers.find((layer) => layer.id === id);
  }
  addSource(id: string, spec: SourceSpecification): this {
    this.checkLoaded();
    if (this.sources.has(id)) throw new Error(`Source "${id}" already exists.`);
    this.record('addSource', [id, spec]);
    this.putSource(id, spec);
    return this;
  }
  removeSource(id: string): this {
    this.checkLoaded();
    if (!this.sources.has(id)) throw new Error(`There is no source with this ID=${id}`);
    const user = this.layers.find((layer) => 'source' in layer && layer.source === id);
    if (user) {
      this.refuse(`Source "${id}" cannot be removed while layer "${user.id}" is using it.`);
      return this;
    }
    this.record('removeSource', [id]);
    this.sources.delete(id);
    return this;
  }
  /** As MapLibre's; a custom layer is held as it is, and its `onAdd` called once it is in. */
  addLayer(layer: LayerSpecification | CustomLayerInterface, before?: string): this {
    this.checkLoaded();
    if (this.getLayer(layer.id)) {
      this.refuse(`Layer "${layer.id}" already exists on this map.`);
      return this;
    }
    if (layer.type === 'custom') {
      if (typeof layer.render !== 'function') {
        this.refuse(`layers.${layer.id}: missing required method "render"`);
        return this;
      }
      const index = this.indexBefore(layer.id, before);
      if (index === null) return this;
      this.record('addLayer', [layer, before]);
      this.layers.splice(index, 0, { id: layer.id, type: 'custom', implementation: layer });
      layer.onAdd?.(this.asMapLibre(), asWebGL(this.gl));
      return this;
    }
    if ('source' in layer && typeof layer.source === 'string' && !this.sources.has(layer.source)) {
      this.refuse(`layers.${layer.id}: source "${layer.source}" not found`);
      return this;
    }
    const index = this.indexBefore(layer.id, before);
    if (index === null) return this;
    this.record('addLayer', [layer, before]);
    this.layers.splice(index, 0, structuredClone(layer));
    return this;
  }
  /** Where a layer added before `before` goes: at the end without one; null (refused) for none. */
  private indexBefore(id: string, before?: string): number | null {
    const index = before ? this.layers.findIndex((l) => l.id === before) : this.layers.length;
    if (index !== -1) return index;
    this.refuse(`Cannot add layer "${id}" before non-existing layer "${before}".`);
    return null;
  }
  removeLayer(id: string): this {
    this.checkLoaded();
    const index = this.layers.findIndex((layer) => layer.id === id);
    if (index === -1) {
      this.refuse(`Cannot remove non-existing layer "${id}".`);
      return this;
    }
    this.record('removeLayer', [id]);
    const [layer] = this.layers.splice(index, 1);
    if (isCustom(layer)) layer.implementation.onRemove?.(this.asMapLibre(), asWebGL(this.gl));
    return this;
  }
  moveLayer(id: string, before?: string): this {
    this.checkLoaded();
    const index = this.layers.findIndex((layer) => layer.id === id);
    if (index === -1) {
      this.refuse(`The layer '${id}' does not exist in the map's style and cannot be moved.`);
      return this;
    }
    if (id === before) return this;
    if (before && !this.getLayer(before)) {
      this.refuse(`Cannot move layer "${id}" before non-existing layer "${before}".`);
      return this;
    }
    this.record('moveLayer', [id, before]);
    const [layer] = this.layers.splice(index, 1);
    const to = before ? this.layers.findIndex((l) => l.id === before) : this.layers.length;
    this.layers.splice(to, 0, layer);
    return this;
  }
  setFilter(id: string, filter: unknown): this {
    this.checkLoaded();
    const layer = this.getLayer(id);
    if (!layer) {
      this.refuse(`Cannot filter non-existing layer "${id}".`);
      return this;
    }
    this.record('setFilter', [id, filter]);
    (layer as { filter?: unknown }).filter = filter;
    return this;
  }
  /** As MapLibre's: a layout property of a layer, undefined where it is the default. */
  getLayoutProperty(id: string, name: string): unknown {
    const layer = this.getLayer(id);
    if (!layer) {
      this.refuse(`Cannot get style of non-existing layer "${id}".`);
      return undefined;
    }
    return (layer as { layout?: Record<string, unknown> }).layout?.[name];
  }
  /**
   * As MapLibre's: sets a layout property of a layer of the loaded style (it refuses a custom layer
   * the same way, since its own `visibility` is not the engine's way to hide it).
   */
  setLayoutProperty(id: string, name: string, value: unknown): this {
    this.checkLoaded();
    const layer = this.getLayer(id);
    if (!layer || isCustom(layer)) {
      this.refuse(`Cannot style non-existing layer "${id}".`);
      return this;
    }
    this.record('setLayoutProperty', [id, name, value]);
    const spec = layer as { layout?: Record<string, unknown> };
    spec.layout = { ...spec.layout, [name]: value };
    return this;
  }
  /** As MapLibre's: a paint property of a layer, undefined where it is the default. */
  getPaintProperty(id: string, name: string): unknown {
    const layer = this.getLayer(id);
    if (!layer) {
      this.refuse(`Cannot get style of non-existing layer "${id}".`);
      return undefined;
    }
    return (layer as { paint?: Record<string, unknown> }).paint?.[name];
  }
  /** As MapLibre's: sets a paint property of a layer of the loaded style. */
  setPaintProperty(id: string, name: string, value: unknown): this {
    this.checkLoaded();
    const layer = this.getLayer(id);
    if (!layer || isCustom(layer)) {
      this.refuse(`Cannot style non-existing layer "${id}".`);
      return this;
    }
    this.record('setPaintProperty', [id, name, value]);
    const spec = layer as { paint?: Record<string, unknown> };
    spec.paint = { ...spec.paint, [name]: value };
    return this;
  }
  /** As MapLibre's: nothing without a style, and nothing (with an error) for a layer it lacks. */
  queryRenderedFeatures(
    query: FakeQuery,
    options: { layers?: string[] } = {},
  ): FakeRenderedFeature[] {
    const styled = this.argsOf('setStyle').length > 0;
    this.record('queryRenderedFeatures', [query, options]);
    if (!styled) return [];
    for (const id of options.layers ?? []) {
      if (!this.getLayer(id)) {
        this.refuse(
          `The layer '${id}' does not exist in the map's style and cannot be queried for features.`,
        );
        return [];
      }
    }
    return this.rendered.filter(
      (f) => (!options.layers || options.layers.includes(f.layer.id)) && meets(f, query),
    );
  }
  /** As MapLibre's: what it leaves out stays as it is, and its moves carry `eventData`. */
  jumpTo(
    options: {
      center?: [number, number];
      zoom?: number;
      bearing?: number;
      pitch?: number;
    },
    eventData: Record<string, unknown> = {},
  ): this {
    this.record('jumpTo', [options]);
    this.camera = {
      lng: options.center?.[0] ?? this.camera.lng,
      lat: options.center?.[1] ?? this.camera.lat,
      zoom: options.zoom ?? this.camera.zoom,
      bearing: options.bearing ?? this.camera.bearing,
      pitch: options.pitch ?? this.camera.pitch,
    };
    this.fire('move', { ...eventData });
    this.fire('moveend', { ...eventData });
    return this;
  }
  /**
   * As MapLibre's, at once whatever the duration: the camera centers on the bounds, a west east of
   * the east taken as crossing the antimeridian (its `adjustAntiMeridian`), turned to `bearing` (to
   * north without one), at the highest zoom up to `maxZoom` (the map's without one) at which a
   * 512 px square map holds the bounds, padding left out: a rough stand-in for its fit. Its moves
   * carry `eventData`.
   */
  fitBounds(
    bounds: [[number, number], [number, number]],
    options: { bearing?: number; maxZoom?: number } & Record<string, unknown> = {},
    eventData: Record<string, unknown> = {},
  ): this {
    this.record('fitBounds', [bounds, options, eventData]);
    bounds.forEach(checkLngLat);
    const [[west, south], [east0, north]] = bounds;
    const east = west > east0 ? east0 + 360 : east0;
    const span = Math.max(east - west, north - south);
    const fits = span > 0 ? Math.log2(360 / span) : Infinity;
    const zoom = Math.min(Math.max(fits, this.minZoom), options.maxZoom ?? this.maxZoom);
    this.camera = {
      ...this.camera,
      lng: (west + east) / 2,
      lat: (south + north) / 2,
      zoom,
      bearing: options.bearing ?? 0,
    };
    this.fire('move', { ...eventData });
    this.fire('moveend', { ...eventData });
    return this;
  }
  /**
   * As MapLibre's, at once whatever the duration: what it names changes, its moves carry
   * `eventData`.
   */
  easeTo(
    options: { center?: [number, number]; zoom?: number; bearing?: number } & Record<
      string,
      unknown
    >,
    eventData: Record<string, unknown> = {},
  ): this {
    this.record('easeTo', [options, eventData]);
    if (options.center) checkLngLat(options.center);
    const [lng, lat] = options.center ?? [this.camera.lng, this.camera.lat];
    this.camera = {
      ...this.camera,
      lng,
      lat,
      zoom: options.zoom ?? this.camera.zoom,
      bearing: options.bearing ?? this.camera.bearing,
    };
    this.fire('move', { ...eventData });
    this.fire('moveend', { ...eventData });
    return this;
  }
  /** As MapLibre's: throws for a minimum above the current maximum. */
  setMinZoom(zoom: number): this {
    if (zoom > this.maxZoom)
      throw new Error('minZoom must be between -2 and the current maxZoom, inclusive');
    this.record('setMinZoom', [zoom]);
    this.minZoom = zoom;
    return this;
  }
  /** As MapLibre's: throws for a maximum below the current minimum. */
  setMaxZoom(zoom: number): this {
    if (zoom < this.minZoom) throw new Error('maxZoom must be greater than the current minZoom');
    this.record('setMaxZoom', [zoom]);
    this.maxZoom = zoom;
    return this;
  }
  getMaxZoom(): number {
    return this.maxZoom;
  }
  /** As MapLibre's: throws for a latitude beyond ±90 or a corner that is no number. */
  setMaxBounds(bounds: unknown): this {
    checkBounds(bounds);
    this.record('setMaxBounds', [bounds]);
    return this;
  }
  /** As MapLibre's `LngLatBounds`, which `getBounds` gives. */
  getBounds(): { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number } {
    const { lng, lat } = this.camera;
    const { west, south, east, north } = this.shownBounds ?? {
      west: lng,
      south: lat,
      east: lng,
      north: lat,
    };
    return {
      getWest: () => west,
      getSouth: () => south,
      getEast: () => east,
      getNorth: () => north,
    };
  }
  /** As MapLibre's: the point of a position, which `LngLat` must take (it throws otherwise). */
  project(lngLat: [number, number]): { x: number; y: number } {
    checkLngLat(lngLat);
    const [lng, lat] = lngLat;
    return {
      x: FAKE_SCREEN_CENTER.x + (lng - this.camera.lng) * FAKE_PIXELS_PER_DEGREE,
      y: FAKE_SCREEN_CENTER.y - (lat - this.camera.lat) * FAKE_PIXELS_PER_DEGREE,
    };
  }
  /** As MapLibre's: the position of a point, its longitude not brought within one world. */
  unproject([x, y]: [number, number]): FakeLngLat {
    return new FakeLngLat(
      this.camera.lng + (x - FAKE_SCREEN_CENTER.x) / FAKE_PIXELS_PER_DEGREE,
      this.camera.lat - (y - FAKE_SCREEN_CENTER.y) / FAKE_PIXELS_PER_DEGREE,
    );
  }
  getCenter(): { lng: number; lat: number } {
    return { lng: this.camera.lng, lat: this.camera.lat };
  }
  getZoom(): number {
    return this.camera.zoom;
  }
  getBearing(): number {
    return this.camera.bearing;
  }
  getPitch(): number {
    return this.camera.pitch;
  }
  remove(): void {
    this.record('remove', []);
    this.removed = true;
    this.canvasContainer.remove();
  }

  /**
   * As MapLibre's `resize`, for a container that changed its size: a `move` unless the camera is
   * moving already (a gesture or an animation), then `resize`.
   */
  resize(moving = false): void {
    if (!moving) this.fire('move', {});
    this.fire('resize', {});
  }

  /** A move the user made: the camera changes and the event carries the browser's event. */
  /**
   * Says a source's tiles are loaded, as MapLibre's `sourcedata` for the last tile of a load does:
   * the frame's objects drawn, which a following camera waits for.
   */
  tilesLoaded(sourceId: string): void {
    this.fire('sourcedata', { sourceId, tile: {}, isSourceLoaded: true });
  }

  userMove(camera: Partial<FakeMap['camera']>): void {
    Object.assign(this.camera, camera);
    this.fire('move', { originalEvent: new Event('mousemove') });
  }
}

/** The version the fake module says it is, as MapLibre's `getVersion` does. */
export const FAKE_MAPLIBRE_VERSION = '9.8.7';

/** The module the engine takes, with what it was asked. */
export type FakeModule = MapLibreModule & {
  readonly maps: FakeMap[];
  /** Every marker made, in order. */
  readonly markers: FakeMarker[];
  /** How many `on` calls any of its maps received. */
  listenerCount: number;
  readonly protocols: { name: string; load: unknown }[];
  /** Every `setWorkerUrl` call's address, in order. */
  readonly workerUrls: string[];
};

/** A MapLibre module whose `Map` is a {@link FakeMap}; `failOnCreate` makes the constructor throw. */
export function fakeMaplibre(failOnCreate?: Error): FakeModule {
  const module = {
    maps: [] as FakeMap[],
    listenerCount: 0,
    protocols: [] as { name: string; load: unknown }[],
    addProtocol(name: string, load: unknown) {
      module.protocols.push({ name, load });
    },
    workerUrls: [] as string[],
    setWorkerUrl(url: string) {
      module.workerUrls.push(url);
    },
    getVersion: () => FAKE_MAPLIBRE_VERSION,
    markers: [] as FakeMarker[],
    Marker: class {
      constructor(options: { element?: HTMLElement }) {
        const marker = new FakeMarker(options);
        module.markers.push(marker);
        return marker;
      }
    },
    Map: class {
      constructor(options: Record<string, unknown>) {
        if (failOnCreate) throw failOnCreate;
        return new FakeMap(options, module);
      }
    },
  };
  return module as unknown as FakeModule;
}
