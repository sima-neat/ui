import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { NEAT_MAP_OPENFREEMAP } from './tiles';
import {
  constrainBounds,
  constrainView,
  MapEngine,
  sameView,
  tileSource,
  zoomRange,
  type MapEngineOptions,
  type MapView,
} from './map-engine';
import {
  FAKE_MAPLIBRE_VERSION,
  FakeMap,
  HANDLER_NAMES,
  fakeMaplibre,
  type FakeModule,
} from './maplibre.testing';

const VIEW = { center: { lat: 48.78, lon: 9.18 }, zoom: 10, bearing: 0, pitch: 0 };
const WORKER = 'https://h/ui/neat-map/maplibre-gl-worker.mjs';

describe('tileSource', () => {
  it('resolves a relative pmtiles address against the document base, sub-path included', () => {
    expect(tileSource('map/a.pmtiles', 'https://h/ui/')).toEqual({
      type: 'vector',
      url: 'pmtiles://https://h/ui/map/a.pmtiles',
    });
  });

  it('keeps an absolute pmtiles address and a TileJSON address', () => {
    expect(tileSource('https://x.org/a.pmtiles?v=2', 'https://h/ui/').url).toBe(
      'pmtiles://https://x.org/a.pmtiles?v=2',
    );
    expect(tileSource(NEAT_MAP_OPENFREEMAP, 'https://h/ui/').url).toBe(NEAT_MAP_OPENFREEMAP);
  });
});

describe('MapEngine', () => {
  let module: FakeModule;
  let frames: FrameRequestCallback[];
  let views: Mock<(view: MapView) => void>;
  let errors: Mock<(message: string) => void>;
  let busy: Mock<(busy: boolean) => void>;
  let engines: MapEngine[];

  const make = (over: Partial<MapEngineOptions> = {}, using = module): MapEngine => {
    const engine = new MapEngine(
      {
        container: document.createElement('div'),
        view: VIEW,
        interactive: true,
        label: 'The depot',
        worker: WORKER,
        wheel: 'ctrl',
        zoomExtent: [2, 18],
        panBounds: null,
        onView: views,
        onError: errors,
        onBusy: busy,
        ...over,
      },
      using,
    );
    engines.push(engine);
    return engine;
  };
  const map = (index = 0): FakeMap => module.maps[index];
  const runFrames = () => frames.splice(0).forEach((frame) => frame(0));

  beforeEach(() => {
    module = fakeMaplibre();
    frames = [];
    engines = [];
    views = vi.fn<(view: MapView) => void>();
    errors = vi.fn<(message: string) => void>();
    busy = vi.fn<(busy: boolean) => void>();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });
  afterEach(() => {
    engines.forEach((engine) => engine.destroy());
    vi.unstubAllGlobals();
  });

  it('creates the map with the view, the limits and no attribution control of MapLibre', () => {
    make({ panBounds: { west: 8, south: 47, east: 10, north: 49 } });
    expect(map().options).toMatchObject({
      attributionControl: false,
      fadeDuration: 0,
      maxPitch: 85,
      cooperativeGestures: true,
      center: [9.18, 48.78],
      zoom: 10,
      bearing: 0,
      pitch: 0,
      minZoom: 2,
      maxZoom: 18,
      maxBounds: [
        [8, 47],
        [10, 49],
      ],
    });
  });

  it('registers the pmtiles protocol once per module, however many engines', () => {
    make();
    make();
    expect(module.protocols.map((p) => p.name)).toEqual(['pmtiles']);
    const other = fakeMaplibre();
    make({}, other);
    expect(other.protocols).toHaveLength(1);
  });

  it('sets the worker address once per module, before its first map, with its version', () => {
    make();
    make();
    const versioned = `${WORKER}?v=${FAKE_MAPLIBRE_VERSION}`;
    expect(module.workerUrls).toEqual([versioned]);
    expect(map(0).workerUrl).toBe(versioned);
    const other = fakeMaplibre();
    make({}, other);
    expect(other.workerUrls).toEqual([versioned]);
  });

  it('adds the version to a worker address that has a query already', () => {
    make({ worker: `${WORKER}?build=7` });
    expect(module.workerUrls).toEqual([`${WORKER}?build=7&v=${FAKE_MAPLIBRE_VERSION}`]);
  });

  it('keeps the first worker address, and says once that a later map asks for another', () => {
    make();
    const elsewhere = 'https://h/other/maplibre-gl-worker.mjs';
    make({ worker: elsewhere });
    make({ worker: elsewhere });
    expect(module.workerUrls).toEqual([`${WORKER}?v=${FAKE_MAPLIBRE_VERSION}`]);
    expect(errors).toHaveBeenCalledOnce();
    expect(errors.mock.calls[0][0]).toContain(elsewhere);
    expect(errors.mock.calls[0][0]).toContain(WORKER);
  });

  it('passes a style on with diff on', () => {
    const style = { version: 8, sources: {}, layers: [] };
    make().setStyle(style as never);
    expect(map().argsOf('setStyle')).toEqual([[style, { diff: true }]]);
  });

  it('is busy from its start and each new load until MapLibre is idle, told only on a change', () => {
    make();
    expect(busy.mock.calls).toEqual([[true]]);
    map().fire('dataloading');
    map().fire('idle');
    map().fire('idle');
    expect(busy.mock.calls).toEqual([[true], [false]]);
    map().fire('dataloading');
    map().fire('dataloading');
    map().fire('idle');
    expect(busy.mock.calls).toEqual([[true], [false], [true], [false]]);
  });

  it('tells nothing of loading after it is destroyed', () => {
    const engine = make();
    engine.destroy();
    expect(map().listeners.get('dataloading')?.size).toBe(0);
    expect(map().listeners.get('idle')?.size).toBe(0);
  });

  it('removes its map on destroy, even before load, and nothing reaches it after', () => {
    const engine = make();
    engine.destroy();
    expect(map().removed).toBe(true);
    expect(map().listeners.get('move')?.size).toBe(0);
    expect(map().listeners.get('error')?.size).toBe(0);
    map().userMove({ zoom: 5 });
    map().fire('error', { error: new Error('late') });
    expect(views).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(frames).toHaveLength(0);
    engine.destroy();
    expect(map().argsOf('remove')).toHaveLength(1);
  });

  it('cancels a pending frame on destroy', () => {
    const engine = make();
    map().userMove({ zoom: 5 });
    engine.destroy();
    expect(cancelAnimationFrame).toHaveBeenCalled();
    runFrames();
    expect(views).not.toHaveBeenCalled();
  });

  it('tells the app of a user move once per frame, with the camera and a 0 to 360 bearing', () => {
    make();
    map().userMove({ lng: 10, lat: 49, zoom: 11 });
    map().userMove({ lng: 11, lat: 50, zoom: 12, bearing: -90, pitch: 30 });
    expect(views).not.toHaveBeenCalled();
    runFrames();
    expect(views).toHaveBeenCalledTimes(1);
    expect(views).toHaveBeenCalledWith({
      center: { lat: 50, lon: 11 },
      zoom: 12,
      bearing: 270,
      pitch: 30,
    });
    map().userMove({ bearing: 360 });
    runFrames();
    expect(views).toHaveBeenLastCalledWith(expect.objectContaining({ bearing: 0 }));
  });

  it('does not tell the app of setView or any move without a browser event', () => {
    const engine = make();
    engine.setView({ center: { lat: 1, lon: 2 }, zoom: 4, bearing: 10, pitch: 5 });
    expect(map().argsOf('jumpTo')).toEqual([[{ center: [2, 1], zoom: 4, bearing: 10, pitch: 5 }]]);
    runFrames();
    expect(views).not.toHaveBeenCalled();
  });

  it('switches every gesture handler with setInteractive', () => {
    const engine = make({ interactive: false });
    for (const name of HANDLER_NAMES) expect(map()[name].enabled, name).toBe(false);
    engine.setInteractive(true);
    for (const name of HANDLER_NAMES) expect(map()[name].enabled, name).toBe(true);
    engine.setInteractive(false);
    for (const name of HANDLER_NAMES) expect(map()[name].enabled, name).toBe(false);
  });

  it('makes the canvas a tab stop named by the label only while interactive, its keys being MapLibre’s', () => {
    const engine = make({ interactive: false });
    const canvas = map().getCanvas();
    const still = () => {
      expect(canvas.getAttribute('tabindex')).toBe('-1');
      expect(canvas.hasAttribute('role')).toBe(false);
      expect(canvas.hasAttribute('aria-label')).toBe(false);
      expect(canvas.getAttribute('aria-hidden')).toBe('true');
    };
    still();
    engine.setInteractive(true);
    expect(canvas.getAttribute('tabindex')).toBe('0');
    expect(canvas.getAttribute('role')).toBe('region');
    expect(canvas.getAttribute('aria-label')).toBe('The depot');
    expect(canvas.hasAttribute('aria-hidden')).toBe(false);
    engine.setLabel('The yard');
    expect(canvas.getAttribute('aria-label')).toBe('The yard');
    engine.setInteractive(false);
    still();
  });

  it('turns cooperative gestures on for ctrl and off for capture', () => {
    const engine = make();
    engine.setWheel('capture');
    expect(map().cooperativeGestures.enabled).toBe(false);
    engine.setWheel('ctrl');
    expect(map().cooperativeGestures.enabled).toBe(true);
  });

  it('creates the map with the wheel the options name', () => {
    make({ wheel: 'capture' });
    expect(map().options['cooperativeGestures']).toBe(false);
  });

  it('reports the moves of inertia after a gesture, each frame it is fired', () => {
    make();
    map().userMove({ zoom: 5 });
    runFrames();
    map().userMove({ zoom: 6 });
    runFrames();
    expect(views).toHaveBeenCalledTimes(2);
  });

  it('moves the zoom extent up and down without MapLibre refusing an order', () => {
    const engine = make({ zoomExtent: [2, 5] });
    engine.setZoomExtent([8, 12]);
    expect([map().minZoom, map().maxZoom]).toEqual([8, 12]);
    engine.setZoomExtent([1, 3]);
    expect([map().minZoom, map().maxZoom]).toEqual([1, 3]);
    engine.setZoomExtent([2, 6]);
    expect([map().minZoom, map().maxZoom]).toEqual([2, 6]);
  });

  it('takes a zoom extent upside down or past MapLibre’s limits without a throw', () => {
    const engine = make({ zoomExtent: [30, -5] });
    expect(map().options).toMatchObject({ minZoom: -2, maxZoom: 24 });
    engine.setZoomExtent([12, 4]);
    expect([map().minZoom, map().maxZoom]).toEqual([4, 12]);
    engine.setZoomExtent([Number.NaN, Number.POSITIVE_INFINITY]);
    expect([map().minZoom, map().maxZoom]).toEqual([-2, 24]);
  });

  it('takes pan bounds outside the world without a throw', () => {
    const engine = make({ panBounds: { west: 8, south: -95, east: 10, north: 49 } });
    expect(map().options['maxBounds']).toEqual([
      [8, -85.051129],
      [10, 49],
    ]);
    engine.setPanBounds({ west: 8, south: Number.NaN, east: 10, north: 49 });
    expect(map().argsOf('setMaxBounds').at(-1)).toEqual([null]);
  });

  it('sets the zoom extent and the pan bounds, and clears the bounds with null', () => {
    const engine = make();
    engine.setZoomExtent([3, 12]);
    engine.setPanBounds({ west: 1, south: 2, east: 3, north: 4 });
    engine.setPanBounds(null);
    expect(map().argsOf('setMinZoom')).toEqual([[3]]);
    expect(map().argsOf('setMaxZoom')).toEqual([[12]]);
    expect(map().argsOf('setMaxBounds')).toEqual([
      [
        [
          [1, 2],
          [3, 4],
        ],
      ],
      [null],
    ]);
  });

  it('reports each distinct error message once', () => {
    make();
    map().fire('error', { error: new Error('glyph 404') });
    map().fire('error', { error: new Error('glyph 404') });
    map().fire('error', { error: new Error('tiles 500') });
    expect(errors.mock.calls).toEqual([['glyph 404'], ['tiles 500']]);
  });

  it('lets a failing map constructor fail the engine, with nothing left behind', () => {
    const failing = fakeMaplibre(new Error('WebGL is not supported'));
    expect(() => make({}, failing)).toThrow(/WebGL is not supported/);
    expect(failing.listenerCount).toBe(0);
    expect(frames).toHaveLength(0);
  });
});

describe('zoomRange', () => {
  it('orders the extent and holds it to MapLibre’s zoom levels, -2 to 24', () => {
    expect(zoomRange([0, 19])).toEqual([0, 19]);
    expect(zoomRange([19, 3])).toEqual([3, 19]);
    expect(zoomRange([-9, 40])).toEqual([-2, 24]);
    expect(zoomRange([Number.NaN, 12])).toEqual([-2, 12]);
  });
});

describe('constrainView', () => {
  const SHOWN: MapView = { center: { lat: 48.78, lon: 9.18 }, zoom: 10, bearing: 20, pitch: 30 };

  it('keeps a view the camera can take, its bearing from 0 to 360', () => {
    const view = { center: { lat: -33.9, lon: 151.2 }, zoom: 3, bearing: -90, pitch: 0 };
    expect(constrainView(view, SHOWN, [0, 19])).toEqual({ ...view, bearing: 270 });
  });

  it('holds the zoom to the extent, the latitude to ±85.051129 and the pitch to 0 to 85', () => {
    const view = { center: { lat: 89, lon: 9 }, zoom: 30, bearing: 720, pitch: 90 };
    expect(constrainView(view, SHOWN, [0, 19])).toEqual({
      center: { lat: 85.051129, lon: 9 },
      zoom: 19,
      bearing: 0,
      pitch: 85,
    });
    const low = { center: { lat: -95, lon: 9 }, zoom: -1, bearing: 0, pitch: -5 };
    expect(constrainView(low, SHOWN, [2, 19])).toMatchObject({
      center: { lat: -85.051129 },
      zoom: 2,
      pitch: 0,
    });
  });

  it('keeps a bearing from 0 to 360 exactly as it is, so a reported view compares equal', () => {
    const turned = constrainView({ ...SHOWN, bearing: -33.7 }, SHOWN, [0, 19]);
    expect(turned.bearing).toBeCloseTo(326.3, 10);
    expect(constrainView(turned, SHOWN, [0, 19]).bearing).toBe(turned.bearing);
    for (const bearing of [-0, -1e-15, 360, -360]) {
      expect(Object.is(constrainView({ ...SHOWN, bearing }, SHOWN, [0, 19]).bearing, 0)).toBe(true);
    }
  });

  it('keeps the shown value of a part that is no finite number', () => {
    const view = {
      center: { lat: Number.NaN, lon: Number.POSITIVE_INFINITY },
      zoom: Number.NaN,
      bearing: Number.NaN,
      pitch: Number.NaN,
    };
    expect(constrainView(view, SHOWN, [0, 19])).toEqual(SHOWN);
  });
});

describe('sameView', () => {
  const VIEW: MapView = { center: { lat: 1, lon: 2 }, zoom: 3, bearing: 4, pitch: 5 };

  it('compares every part by value', () => {
    expect(sameView(VIEW, { ...VIEW, center: { lat: 1, lon: 2 } })).toBe(true);
    expect(sameView(VIEW, { ...VIEW, center: { lat: 1, lon: 2.5 } })).toBe(false);
    expect(sameView(VIEW, { ...VIEW, zoom: 3.5 })).toBe(false);
    expect(sameView(VIEW, { ...VIEW, bearing: 0 })).toBe(false);
    expect(sameView(VIEW, { ...VIEW, pitch: 0 })).toBe(false);
  });
});

describe('constrainBounds', () => {
  it('holds the latitudes to ±85.051129 and keeps the longitudes', () => {
    expect(constrainBounds({ west: -200, south: -95, east: 200, north: 91 })).toEqual({
      west: -200,
      south: -85.051129,
      east: 200,
      north: 85.051129,
    });
  });

  it('is no bounds for none, or for a side that is no finite number', () => {
    expect(constrainBounds(null)).toBeNull();
    expect(constrainBounds({ west: 8, south: 48, east: Number.NaN, north: 49 })).toBeNull();
    expect(constrainBounds({ west: 8, south: 48, east: 10, north: Infinity })).toBeNull();
  });
});
