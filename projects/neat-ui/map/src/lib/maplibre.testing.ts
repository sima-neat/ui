/*
 * jsdom has no WebGL, so the engine's specs stand in a MapLibre module whose map records what is
 * done to it and lets a spec fire its events.
 */
import type { MapLibreModule } from './map-engine';

/** One handler of the fake map (drag pan, scroll zoom, ...). */
export interface FakeHandler {
  enabled: boolean;
  enable(): void;
  disable(): void;
  isEnabled(): boolean;
}

function handler(enabled = true): FakeHandler {
  const self: FakeHandler = {
    enabled,
    enable: () => {
      self.enabled = true;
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

/** A map that records every call and holds a camera. */
export class FakeMap {
  readonly calls: { name: string; args: unknown[] }[] = [];
  readonly listeners = new Map<string, Set<Listener>>();
  removed = false;
  minZoom: number;
  maxZoom: number;
  camera = { lng: 0, lat: 0, zoom: 0, bearing: 0, pitch: 0 };
  readonly dragPan = handler();
  readonly scrollZoom = handler();
  readonly boxZoom = handler();
  readonly dragRotate = handler();
  readonly keyboard = handler();
  readonly doubleClickZoom = handler();
  readonly touchZoomRotate = handler();
  readonly touchPitch = handler();
  readonly cooperativeGestures = handler(false);
  /** MapLibre's canvas, in its canvas container in the map's container: a tab stop, as it makes it. */
  private readonly canvasContainer = document.createElement('div');
  private readonly canvas = document.createElement('canvas');

  constructor(
    readonly options: Record<string, unknown>,
    private readonly module: { maps: FakeMap[]; listenerCount: number },
  ) {
    this.minZoom = (options['minZoom'] as number | undefined) ?? -2;
    this.maxZoom = (options['maxZoom'] as number | undefined) ?? 22;
    this.canvasContainer.className = 'maplibregl-canvas-container';
    this.canvas.className = 'maplibregl-canvas';
    this.canvas.setAttribute('tabindex', '0');
    this.canvasContainer.append(this.canvas);
    (options['container'] as HTMLElement | undefined)?.append(this.canvasContainer);
    module.maps.push(this);
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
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

  /** Fires `type` as MapLibre would, to whoever listens. */
  fire(type: string, event: unknown = {}): void {
    [...(this.listeners.get(type) ?? [])].forEach((listener) => listener(event));
  }

  setStyle(...args: unknown[]): this {
    this.record('setStyle', args);
    return this;
  }
  jumpTo(options: {
    center: [number, number];
    zoom: number;
    bearing: number;
    pitch: number;
  }): this {
    this.record('jumpTo', [options]);
    this.camera = {
      lng: options.center[0],
      lat: options.center[1],
      zoom: options.zoom,
      bearing: options.bearing,
      pitch: options.pitch,
    };
    this.fire('move', {});
    this.fire('moveend', {});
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
  setMaxBounds(bounds: unknown): this {
    this.record('setMaxBounds', [bounds]);
    return this;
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

  /** A move the user made: the camera changes and the event carries the browser's event. */
  userMove(camera: Partial<FakeMap['camera']>): void {
    Object.assign(this.camera, camera);
    this.fire('move', { originalEvent: new Event('mousemove') });
  }
}

/** The module the engine takes, with what it was asked. */
export type FakeModule = MapLibreModule & {
  readonly maps: FakeMap[];
  /** How many `on` calls any of its maps received. */
  listenerCount: number;
  readonly protocols: { name: string; load: unknown }[];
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
    Map: class {
      constructor(options: Record<string, unknown>) {
        if (failOnCreate) throw failOnCreate;
        return new FakeMap(options, module);
      }
    },
  };
  return module as unknown as FakeModule;
}
