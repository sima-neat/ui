import * as maplibre from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import type { ErrorEvent, MapEventType, StyleSpecification } from 'maplibre-gl';
import type { NeatMapBounds, NeatMapWheel } from './model';
import { isPmtiles, type NeatMapTiles } from './tiles';

/*
 * The one unit that holds MapLibre and the pmtiles reader. It knows no Angular and runs outside
 * change detection: `neat-map` creates it, gives it the style and binds the view to it. The
 * MapLibre module is a parameter so that specs stand in a fake (jsdom has no WebGL).
 */

/** The parts of the MapLibre module the engine uses. */
export type MapLibreModule = Pick<
  typeof maplibre,
  'Map' | 'addProtocol' | 'setWorkerUrl' | 'getVersion'
>;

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
  /** After a move the user made: once per animation frame, outside Angular. */
  readonly onView: (view: MapView) => void;
  /** MapLibre's error messages, each distinct one once. */
  readonly onError: (message: string) => void;
  /**
   * Whether the map is loading: true from its start and from each new load (a tile, the style, a
   * font) until MapLibre is idle, everything loaded and drawn; told only when it changes.
   */
  readonly onBusy: (busy: boolean) => void;
}

/** The highest pitch the camera takes, in degrees. */
const MAX_PITCH = 85;

/** MapLibre's lowest and highest zoom levels: it refuses a limit outside them. */
const MIN_ZOOM = -2;
const MAX_ZOOM = 24;

/** The latitude MapLibre's projection reaches, north and south; it refuses one beyond ±90. */
const MAX_LATITUDE = 85.051129;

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
      lat: clamp(finite(view.center.lat, shown.center.lat), -MAX_LATITUDE, MAX_LATITUDE),
      lon: finite(view.center.lon, shown.center.lon),
    },
    zoom: clamp(finite(view.zoom, shown.zoom), min, max),
    bearing: normalBearing(finite(view.bearing, shown.bearing)),
    pitch: clamp(finite(view.pitch, shown.pitch), 0, MAX_PITCH),
  };
}

/**
 * `bounds` as MapLibre takes them, so that no app value makes it throw: the latitudes held to what
 * the projection reaches; no bounds where a side is no finite number.
 */
export function constrainBounds(bounds: NeatMapBounds | null): NeatMapBounds | null {
  if (!bounds) return null;
  const { west, south, east, north } = bounds;
  if (![west, south, east, north].every(Number.isFinite)) return null;
  const lat = (value: number) => clamp(value, -MAX_LATITUDE, MAX_LATITUDE);
  return { west, south: lat(south), east, north: lat(north) };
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
  const url = new URL(tiles, baseURI).href;
  return { type: 'vector', url: isPmtiles(tiles) ? `pmtiles://${url}` : url };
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

/** MapLibre's map, created for one container. */
export class MapEngine {
  private readonly map: maplibre.Map;
  private readonly reported = new Set<string>();
  private frame: number | null = null;
  private destroyed = false;
  private interactive = false;
  private busy = false;
  private label: string;

  /** Throws, with nothing left set up, where the browser cannot create the map (no WebGL). */
  constructor(
    private readonly options: MapEngineOptions,
    module: MapLibreModule = maplibre,
  ) {
    registerPmtiles(module);
    const refused = setWorker(module, options.worker);
    if (refused) options.onError(refused);
    const { view } = options;
    this.label = options.label;
    const [minZoom, maxZoom] = zoomRange(options.zoomExtent);
    try {
      this.map = new module.Map({
        container: options.container,
        center: [view.center.lon, view.center.lat],
        zoom: view.zoom,
        bearing: view.bearing,
        pitch: view.pitch,
        minZoom,
        maxZoom,
        maxBounds: boundsOf(options.panBounds) ?? undefined,
        maxPitch: MAX_PITCH,
        attributionControl: false,
        fadeDuration: 0,
        cooperativeGestures: options.wheel === 'ctrl',
      });
    } catch (cause) {
      throw new Error(
        `The map could not be created: ${cause instanceof Error ? cause.message : String(cause)}`,
        { cause },
      );
    }
    this.setInteractive(options.interactive);
    this.map.on('move', this.onMove);
    this.map.on('error', this.onMapError);
    this.map.on('dataloading', this.onLoading);
    this.map.on('idle', this.onIdle);
    this.setBusy(true);
  }

  /** Replaces the style, as a diff, so a scheme change keeps the tiles it has. */
  setStyle(style: StyleSpecification): void {
    this.map.setStyle(style, { diff: true });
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
      if (on) this.map[name].enable();
      else this.map[name].disable();
    }
    this.interactive = on;
    this.describeCanvas();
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
    this.map.setMaxBounds(boundsOf(bounds));
  }

  /** Removes the map and its listeners, also before the style has loaded. Safe to call twice. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.map.off('move', this.onMove);
    this.map.off('error', this.onMapError);
    this.map.off('dataloading', this.onLoading);
    this.map.off('idle', this.onIdle);
    this.map.remove();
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

  /** A move with a browser event is the user's (a drag, a wheel, a key, inertia). */
  private readonly onMove = (event: MapEventType['move']): void => {
    if (this.destroyed || !event.originalEvent || this.frame !== null) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      if (this.destroyed) return;
      const center = this.map.getCenter();
      this.options.onView({
        center: { lat: center.lat, lon: center.lng },
        zoom: this.map.getZoom(),
        bearing: normalBearing(this.map.getBearing()),
        pitch: this.map.getPitch(),
      });
    });
  };

  private readonly onLoading = (): void => this.setBusy(true);
  private readonly onIdle = (): void => this.setBusy(false);

  private setBusy(busy: boolean): void {
    if (this.destroyed || busy === this.busy) return;
    this.busy = busy;
    this.options.onBusy(busy);
  }

  private readonly onMapError = (event: ErrorEvent): void => {
    if (this.destroyed) return;
    const message = event.error?.message ?? 'The map reported an error';
    if (this.reported.has(message)) return;
    this.reported.add(message);
    this.options.onError(message);
  };
}
