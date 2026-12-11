import type { FeatureCollection } from 'geojson';
import type { StyleSpecification } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  dataLayers,
  dataSources,
  gridCoordinates,
  HIGHLIGHT_LAYER,
  highlightFilter,
  OBJECT_LAYERS,
} from './data-layers';
import { NEAT_MAP_OPENFREEMAP } from './tiles';
import {
  constrainBounds,
  constrainView,
  MapEngine,
  sameView,
  tileSource,
  zoomRange,
  type MapEngineOptions,
  type MapMover,
  type MapView,
} from './map-engine';
import {
  FAKE_MAPLIBRE_VERSION,
  FakeGeoJSONSource,
  FakeImageSource,
  FakeMap,
  FAKE_PIXELS_PER_DEGREE,
  FAKE_SCREEN_CENTER,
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
  let views: Mock<(view: MapView, by: MapMover) => void>;
  let errors: Mock<(message: string) => void>;
  let busy: Mock<(busy: boolean) => void>;
  let cameras: Mock<() => void>;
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
        onCamera: cameras,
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
    views = vi.fn<(view: MapView, by: MapMover) => void>();
    errors = vi.fn<(message: string) => void>();
    busy = vi.fn<(busy: boolean) => void>();
    cameras = vi.fn<() => void>();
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

  describe('busy', () => {
    const BASE = 'openmaptiles';
    /** A base map's style: its tile source, the data's sources, the data's layers. */
    const baseStyle = (): StyleSpecification => ({
      version: 8,
      sources: { [BASE]: { type: 'vector', url: 'pmtiles://h/a.pmtiles' }, ...dataSources() },
      layers: [...dataLayers('background'), ...dataLayers('frame'), ...dataLayers('foreground')],
    });
    const base = () => map().getSource(BASE)!;
    /** The style given and loaded, its base drawn: the map is no longer busy. */
    const drawn = (): MapEngine => {
      const engine = make();
      engine.setStyle(baseStyle());
      map().loadStyle();
      map().fire('render');
      return engine;
    };

    it('is busy from its start until the style and the base map’s tiles have loaded and drawn', () => {
      const engine = make();
      expect(busy.mock.calls).toEqual([[true]]);
      engine.setStyle(baseStyle());
      map().fire('render');
      expect(busy.mock.calls, 'the style still loads').toEqual([[true]]);
      map().loadStyle();
      base().loaded = false;
      map().fire('dataloading', { dataType: 'source', sourceId: BASE });
      map().fire('render');
      expect(busy.mock.calls, 'the base map’s tiles still load').toEqual([[true]]);
      base().loaded = true;
      map().fire('render');
      map().fire('render');
      expect(busy.mock.calls).toEqual([[true], [false]]);
    });

    it('is busy again for each new load of the base map’s tiles, and of a style', () => {
      drawn();
      base().loaded = false;
      map().fire('dataloading', { dataType: 'source', sourceId: BASE });
      map().fire('dataloading', { dataType: 'source', sourceId: BASE });
      base().loaded = true;
      map().fire('idle');
      expect(busy.mock.calls).toEqual([[true], [false], [true], [false]]);
      // MapLibre builds the style anew, as after a lost WebGL context.
      map().fire('dataloading', { dataType: 'style' });
      map().fire('render');
      expect(busy.mock.calls.at(-1)).toEqual([true]);
      map().fire('style.load');
      map().fire('render');
      expect(busy.mock.calls.at(-1)).toEqual([false]);
      expect(errors).not.toHaveBeenCalled();
    });

    it('is not busy for the app’s data or its grids, which load with every frame', () => {
      const engine = drawn();
      map().fire('idle');
      expect(busy.mock.calls.at(-1)).toEqual([false]);
      busy.mockClear();
      for (let i = 0; i < 5; i++) {
        engine.setData('neat-frame-objects', {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [8, 49 + i / 100] },
              properties: {},
            },
          ],
        });
        map().fire('dataloading', { dataType: 'source', sourceId: 'neat-grid-frame-0' });
        map().fire('render');
      }
      expect(map().argsOf('setStyle')).toHaveLength(1);
      expect(
        (map().getSource('neat-frame-objects') as FakeGeoJSONSource).setDataCalls,
      ).toHaveLength(5);
      expect(busy).not.toHaveBeenCalled();
    });

    it('is not busy for a scheme’s style, a diff over the loaded one that keeps the tiles', () => {
      const engine = drawn();
      busy.mockClear();
      engine.setStyle({ ...baseStyle(), layers: [...baseStyle().layers].reverse() });
      map().fire('render');
      expect(busy).not.toHaveBeenCalled();
    });

    it('is drawn without a base map, in the look that has no tiles', () => {
      const engine = make();
      engine.setStyle({ ...baseStyle(), sources: dataSources() });
      map().loadStyle();
      map().fire('render');
      expect(busy.mock.calls).toEqual([[true], [false]]);
      expect(errors).not.toHaveBeenCalled();
    });
  });

  it('tells nothing of loading after it is destroyed', () => {
    const engine = make();
    engine.destroy();
    expect(map().listeners.get('dataloading')?.size).toBe(0);
    expect(map().listeners.get('render')?.size).toBe(0);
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
    expect(views).toHaveBeenCalledWith(
      {
        center: { lat: 50, lon: 11 },
        zoom: 12,
        bearing: 270,
        pitch: 30,
      },
      'user',
    );
    map().userMove({ bearing: 360 });
    runFrames();
    expect(views).toHaveBeenLastCalledWith(expect.objectContaining({ bearing: 0 }), 'user');
  });

  it('says a move of the user’s is pending from its event until its frame tells it', () => {
    const engine = make();
    expect(engine.userMovePending()).toBe(false);
    map().userMove({ zoom: 11 });
    expect(engine.userMovePending()).toBe(true);
    runFrames();
    expect(engine.userMovePending()).toBe(false);
    // The app's moves and a fit's are no user's.
    engine.setView({ ...VIEW, zoom: 12 });
    engine.fitBounds(
      { west: 9.17, south: 48.77, east: 9.19, north: 48.79 },
      { padding: 0, duration: 0, easing: (t) => t },
    );
    expect(engine.userMovePending()).toBe(false);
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

  it('tells of every camera change once a frame: the user’s, the app’s and a resize', () => {
    const engine = make();
    map().userMove({ zoom: 5 });
    engine.setView({ ...VIEW, zoom: 6 });
    expect(cameras).not.toHaveBeenCalled();
    runFrames();
    expect(cameras).toHaveBeenCalledTimes(1);
    // The user's move is told as before, with the camera as it is now.
    expect(views).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ zoom: 6 }), 'user');
    engine.setView({ ...VIEW, zoom: 7 });
    runFrames();
    expect(cameras).toHaveBeenCalledTimes(2);
    expect(views).toHaveBeenCalledTimes(1);
    // A resize while the camera moves fires no move of its own.
    map().resize(true);
    runFrames();
    expect(cameras).toHaveBeenCalledTimes(3);
    map().resize();
    runFrames();
    expect(cameras).toHaveBeenCalledTimes(4);
    expect(views).toHaveBeenCalledTimes(1);
  });

  it('tells nothing of the camera once destroyed, from a frame that was coming or a late event', () => {
    const engine = make();
    engine.setView({ ...VIEW, zoom: 6 });
    engine.destroy();
    runFrames();
    expect(map().listeners.get('resize')?.size ?? 0).toBe(0);
    map().fire('resize');
    runFrames();
    expect(cameras).not.toHaveBeenCalled();
  });

  it('projects a position to the map’s own pixels, from the copy of the world nearest the center', () => {
    const engine = make();
    expect(engine.project(9.181, 48.779)).toEqual({
      x: expect.closeTo(FAKE_SCREEN_CENTER.x + 0.001 * FAKE_PIXELS_PER_DEGREE),
      y: expect.closeTo(FAKE_SCREEN_CENTER.y + 0.001 * FAKE_PIXELS_PER_DEGREE),
    });
    // Across the antimeridian: 0.2° east of the center, not 359.8° west of it.
    engine.setView({ ...VIEW, center: { lat: 0, lon: 179.9 } });
    expect(engine.project(-179.9, 0)!.x).toBeCloseTo(
      FAKE_SCREEN_CENTER.x + 0.2 * FAKE_PIXELS_PER_DEGREE,
    );
  });

  it('projects no position that is no finite number, and holds a latitude to the projection’s', () => {
    const engine = make();
    expect(engine.project(Number.NaN, 48)).toBeNull();
    expect(engine.project(9, Number.POSITIVE_INFINITY)).toBeNull();
    // MapLibre's LngLat refuses a latitude beyond ±90: it is held to ±85.051129 first.
    expect(engine.project(9.18, 95)!.y).toBeCloseTo(
      FAKE_SCREEN_CENTER.y - (85.051129 - 48.78) * FAKE_PIXELS_PER_DEGREE,
    );
  });

  it('unprojects a point to a position, its longitude within -180 to 180', () => {
    const engine = make();
    expect(engine.unproject(FAKE_SCREEN_CENTER.x, FAKE_SCREEN_CENTER.y)).toEqual({
      lat: expect.closeTo(48.78),
      lon: expect.closeTo(9.18),
    });
    engine.setView({ ...VIEW, center: { lat: 0, lon: 179.9 } });
    const east = engine.unproject(FAKE_SCREEN_CENTER.x + 0.2 * FAKE_PIXELS_PER_DEGREE, 0);
    expect(east.lon).toBeCloseTo(-179.9);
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

  it('tells the rectangle the map shows, in degrees', () => {
    const engine = make();
    map().shownBounds = { west: 9.1, south: 48.7, east: 9.3, north: 48.85 };
    expect(engine.bounds()).toEqual({ west: 9.1, south: 48.7, east: 9.3, north: 48.85 });
    // Across the antimeridian MapLibre gives the east side past 180, which stays as it is.
    map().shownBounds = { west: 179.5, south: -17, east: 180.5, north: -16 };
    expect(engine.bounds()).toEqual({ west: 179.5, south: -17, east: 180.5, north: -16 });
  });

  describe('markers', () => {
    it('puts an element on the map at a position, moves it and removes it', () => {
      const engine = make();
      const element = document.createElement('div');
      const marker = engine.addMarker(element, 9.18, 48.78);
      const [made] = module.markers;
      expect(made.element).toBe(element);
      expect(made.lngLat).toEqual([9.18, 48.78]);
      expect(map().getCanvasContainer().contains(element)).toBe(true);
      marker.move(9.19, 48.79);
      expect(made.lngLat).toEqual([9.19, 48.79]);
      marker.remove();
      expect(element.isConnected).toBe(false);
      expect(map().markers.size).toBe(0);
    });

    it('holds a marker’s latitude to what the projection reaches', () => {
      const engine = make();
      const marker = engine.addMarker(document.createElement('div'), 9, 95);
      expect(module.markers[0].lngLat![1]).toBeCloseTo(85.051129, 6);
      marker.move(9, -91);
      expect(module.markers[0].lngLat![1]).toBeCloseTo(-85.051129, 6);
    });

    it('removes the markers left when it is destroyed', () => {
      const engine = make();
      const container = map().getCanvasContainer();
      const element = document.createElement('div');
      engine.addMarker(element, 9.18, 48.78);
      engine.destroy();
      expect(container.contains(element)).toBe(false);
      expect(map().markers.size).toBe(0);
    });
  });

  describe('fitBounds', () => {
    const DEPOT = { west: 9.17, south: 48.77, east: 9.19, north: 48.79 };
    const linear = (t: number) => t;

    it('frames the bounds with the padding, over the duration by the easing, keeping the turn', () => {
      const engine = make({ view: { ...VIEW, bearing: 30, pitch: 20 } });
      const easing = (t: number) => t * t;
      engine.fitBounds(DEPOT, { padding: 30, duration: 250, easing });
      const [[bounds, options]] = map().argsOf('fitBounds') as [[unknown, Record<string, unknown>]];
      expect(bounds).toEqual([
        [9.17, 48.77],
        [9.19, 48.79],
      ]);
      expect(options).toMatchObject({ padding: 30, duration: 250, linear: true, bearing: 30 });
      expect(options['easing']).toBe(easing);
      expect(map().camera).toMatchObject({ lng: 9.18, lat: 48.78, bearing: 30, pitch: 20 });
    });

    it('tells the fit’s moves as it tells the user’s, once a frame', () => {
      const engine = make();
      engine.fitBounds(DEPOT, { padding: 0, duration: 0, easing: linear });
      runFrames();
      expect(views).toHaveBeenCalledTimes(1);
      expect(views.mock.calls[0][0].center.lon).toBeCloseTo(9.18);
      expect(views.mock.calls[0][1]).toBe('fit');
      // A user's move in the same frame makes the frame's move the user's.
      engine.fitBounds(DEPOT, { padding: 0, duration: 0, easing: linear });
      map().userMove({ zoom: 13 });
      runFrames();
      expect(views).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 13 }), 'user');
      views.mockClear();
      // A setView after it is still not told.
      engine.setView(VIEW);
      runFrames();
      expect(views).not.toHaveBeenCalled();
    });

    it('keeps to the zoom extent: a small box zooms no further than its maximum', () => {
      const engine = make();
      engine.setZoomExtent([2, 12]);
      engine.fitBounds(
        { west: 9.18, south: 48.78, east: 9.1801, north: 48.7801 },
        { padding: 0, duration: 0, easing: linear },
      );
      expect(map().camera.zoom).toBe(12);
    });

    it('centers a box of no size, a single position, at the current zoom', () => {
      const engine = make();
      engine.fitBounds(
        { west: 9.2, south: 48.8, east: 9.2, north: 48.8 },
        { padding: 30, duration: 250, easing: linear },
      );
      expect(map().argsOf('fitBounds')).toEqual([]);
      expect(map().argsOf('easeTo')[0][0]).toMatchObject({ duration: 250, easing: linear });
      expect(map().camera).toMatchObject({ lng: 9.2, lat: 48.8, zoom: VIEW.zoom });
      runFrames();
      expect(views).toHaveBeenCalledTimes(1);
    });

    it('frames bounds across the antimeridian, east past 180, on the antimeridian', () => {
      const engine = make();
      engine.fitBounds(
        { west: 179.9, south: -17, east: 180.1, north: -16 },
        { padding: 0, duration: 0, easing: linear },
      );
      expect(map().argsOf('fitBounds')[0][0]).toEqual([
        [179.9, -17],
        [180.1, -16],
      ]);
      expect(map().camera.lng).toBeCloseTo(180);
    });

    it('holds the latitudes to the projection’s, and frames nothing for a side that is no number', () => {
      const engine = make();
      engine.fitBounds(
        { west: 9, south: 80, east: 10, north: 95 },
        { padding: 0, duration: 0, easing: linear },
      );
      expect((map().argsOf('fitBounds')[0][0] as number[][])[1][1]).toBeCloseTo(85.051129, 6);
      engine.fitBounds({ ...DEPOT, east: Number.NaN }, { padding: 0, duration: 0, easing: linear });
      expect(map().argsOf('fitBounds')).toHaveLength(1);
      expect(map().argsOf('easeTo')).toHaveLength(0);
    });
  });

  it('lets a failing map constructor fail the engine, with nothing left behind', () => {
    const failing = fakeMaplibre(new Error('WebGL is not supported'));
    expect(() => make({}, failing)).toThrow(/WebGL is not supported/);
    expect(failing.listenerCount).toBe(0);
    expect(frames).toHaveLength(0);
  });

  describe('the data', () => {
    /** A style with the data's sources and layers, on a land of the color named. */
    const dataStyle = (land = 'land-a'): StyleSpecification => ({
      version: 8,
      sources: dataSources(),
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': land } },
        ...dataLayers('background'),
        ...dataLayers('frame'),
        ...dataLayers('foreground'),
      ],
    });
    const collection = (lat: number): FeatureCollection => ({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [8, lat] },
          properties: { color: 'a-color', width: 2, dash: 'solid' },
        },
      ],
    });
    const BOUNDS = { west: 8, south: 49, east: 8.1, north: 49.1 };
    /** A grid's image: the engine only hands it on, so any object stands in. */
    const picture = (name: string) => ({ name }) as unknown as ImageData;
    const geojson = (id: string) => map().getSource(id) as FakeGeoJSONSource;
    const image = (id: string) => map().getSource(`neat-grid-${id}`) as FakeImageSource;
    const shown = () => map().layers.map((layer) => layer.id);
    const given = (index = -1) => map().argsOf('setStyle').at(index)![0] as StyleSpecification;
    const loaded = (): MapEngine => {
      const engine = make();
      engine.setStyle(dataStyle());
      map().loadStyle();
      return engine;
    };

    it('keeps data given before the style loads, carries it in the style and holds it once loaded', () => {
      const engine = make();
      const data = collection(49);
      engine.setData('neat-frame-lines', data);
      engine.setStyle(dataStyle());
      expect(given().sources['neat-frame-lines']).toEqual({ type: 'geojson', data });
      map().loadStyle();
      expect(geojson('neat-frame-lines').data).toEqual(data);
      expect(errors).not.toHaveBeenCalled();
    });

    it('gives a loaded style’s source new data at once, and the same data only once', () => {
      const engine = loaded();
      const data = collection(49);
      engine.setData('neat-frame-lines', data);
      engine.setData('neat-frame-lines', data);
      expect(geojson('neat-frame-lines').setDataCalls).toEqual([data]);
      const next = collection(50);
      engine.setData('neat-frame-lines', next);
      expect(geojson('neat-frame-lines').setDataCalls).toEqual([data, next]);
    });

    it('brings data given while a new style loads to that style once it has loaded', () => {
      const engine = make();
      engine.setData('neat-frame-lines', collection(49));
      engine.setStyle(dataStyle());
      const later = collection(50);
      engine.setData('neat-frame-lines', later);
      map().loadStyle();
      expect(geojson('neat-frame-lines').data).toBe(later);
    });

    it('holds data for a source the style lacks, without a word', () => {
      const engine = loaded();
      engine.setData('neat-elsewhere', collection(49));
      engine.setStyle(dataStyle('land-b'));
      expect(given().sources).not.toHaveProperty('neat-elsewhere');
      expect(errors).not.toHaveBeenCalled();
    });

    it('keeps the data, the grids and the highlight through a new style, so nothing blinks out', () => {
      const engine = loaded();
      const data = collection(49);
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setData('neat-frame-objects', data);
      engine.setGrids([grid]);
      engine.setHighlight(1);
      const source = geojson('neat-frame-objects');
      const gridSource = image('a');
      const order = shown();
      engine.setStyle(dataStyle('land-b'));
      // The scheme changed, and the diff touched nothing of the data.
      expect(map().getLayer('background')).toMatchObject({
        paint: { 'background-color': 'land-b' },
      });
      expect(geojson('neat-frame-objects')).toBe(source);
      expect(source.data).toBe(data);
      expect(source.setDataCalls).toEqual([data]);
      expect(image('a')).toBe(gridSource);
      expect(gridSource.image).toBe(grid.image);
      expect(gridSource.updates).toHaveLength(1);
      expect(shown()).toEqual(order);
      expect(map().getLayer(HIGHLIGHT_LAYER)).toMatchObject({ filter: highlightFilter(1) });
      expect(errors).not.toHaveBeenCalled();
    });

    it('puts the data, the grids and the highlight into a style built anew', () => {
      const engine = make();
      engine.setStyle(dataStyle());
      const data = collection(49);
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setData('neat-foreground-areas', data);
      engine.setGrids([grid]);
      engine.setHighlight(4);
      // A second style before the first loaded: MapLibre builds it from scratch.
      engine.setStyle(dataStyle('land-b'));
      map().loadStyle();
      expect(geojson('neat-foreground-areas').data).toEqual(data);
      expect(image('a').image).toBe(grid.image);
      expect(image('a').coordinates).toEqual(gridCoordinates(BOUNDS));
      expect(shown().indexOf('neat-grid-a')).toBe(shown().indexOf('neat-frame-areas') + 1);
      expect(map().getLayer(HIGHLIGHT_LAYER)).toMatchObject({ filter: highlightFilter(4) });
      expect(errors).not.toHaveBeenCalled();
    });

    it('adds a grid as an image over its bounds, just over the frame’s areas', () => {
      const engine = loaded();
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setGrids([grid]);
      expect(map().argsOf('addSource')).toEqual([
        ['neat-grid-a', { type: 'image', coordinates: gridCoordinates(BOUNDS) }],
      ]);
      expect(shown().indexOf('neat-grid-a')).toBe(shown().indexOf('neat-frame-areas') + 1);
      expect(image('a').updates).toEqual([
        { image: grid.image, coordinates: gridCoordinates(BOUNDS) },
      ]);
      expect(errors).not.toHaveBeenCalled();
    });

    it('updates a grid’s image only for a new image', () => {
      const engine = loaded();
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setGrids([grid]);
      engine.setGrids([grid]);
      engine.setGrids([{ ...grid, bounds: { ...BOUNDS } }]);
      expect(image('a').updates).toHaveLength(1);
      expect(image('a').moves).toHaveLength(0);
      const next = picture('b');
      engine.setGrids([{ ...grid, image: next }]);
      const moved = { west: 8.05, south: 49, east: 8.15, north: 49.1 };
      engine.setGrids([{ ...grid, image: picture('c'), bounds: moved }]);
      expect(
        image('a')
          .updates.slice(1)
          .map((u) => u['coordinates']),
      ).toEqual([gridCoordinates(BOUNDS), gridCoordinates(moved)]);
      expect(map().argsOf('addSource')).toHaveLength(1);
    });

    it('moves a grid whose image is the same with one setCoordinates, no new texture', () => {
      const engine = loaded();
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setGrids([grid]);
      const moved = { west: 8.05, south: 49, east: 8.15, north: 49.1 };
      const moved2 = { west: 8.06, south: 49, east: 8.16, north: 49.1 };
      engine.setGrids([{ ...grid, bounds: moved }]);
      engine.setGrids([{ ...grid, bounds: moved }]);
      engine.setGrids([{ ...grid, bounds: moved2 }]);
      expect(image('a').updates).toHaveLength(1);
      expect(image('a').moves).toEqual([gridCoordinates(moved), gridCoordinates(moved2)]);
      expect(image('a').image).toBe(grid.image);
      expect(image('a').coordinates).toEqual(gridCoordinates(moved2));
    });

    it('removes a grid that is gone, its layer and its source', () => {
      const engine = loaded();
      engine.setGrids([
        { id: 'a', image: picture('a'), bounds: BOUNDS },
        { id: 'b', image: picture('b'), bounds: BOUNDS },
      ]);
      engine.setGrids([{ id: 'b', image: picture('b'), bounds: BOUNDS }]);
      expect(map().getSource('neat-grid-a')).toBeUndefined();
      expect(shown()).not.toContain('neat-grid-a');
      expect(shown()).toContain('neat-grid-b');
      engine.setGrids([]);
      expect(shown().some((id) => id.startsWith('neat-grid-'))).toBe(false);
      expect(errors).not.toHaveBeenCalled();
    });

    it('stacks the grids in their order, a later one over an earlier one', () => {
      const engine = loaded();
      const a = { id: 'a', image: picture('a'), bounds: BOUNDS };
      const b = { id: 'b', image: picture('b'), bounds: BOUNDS };
      engine.setGrids([a]);
      engine.setGrids([b, a]);
      const areas = shown().indexOf('neat-frame-areas');
      expect(shown().slice(areas, areas + 3)).toEqual([
        'neat-frame-areas',
        'neat-grid-b',
        'neat-grid-a',
      ]);
    });

    it('stacks the grids anew when only their order changes, and not when it stays', () => {
      const engine = loaded();
      const a = { id: 'a', image: picture('a'), bounds: BOUNDS };
      const b = { id: 'b', image: picture('b'), bounds: BOUNDS };
      engine.setGrids([a, b]);
      const moves = map().argsOf('moveLayer').length;
      engine.setGrids([a, b]);
      expect(map().argsOf('moveLayer')).toHaveLength(moves);
      engine.setGrids([b, a]);
      const areas = shown().indexOf('neat-frame-areas');
      expect(shown().slice(areas, areas + 3)).toEqual([
        'neat-frame-areas',
        'neat-grid-b',
        'neat-grid-a',
      ]);
      expect(map().argsOf('addSource')).toHaveLength(2);
      expect(errors).not.toHaveBeenCalled();
    });

    it('holds grids given before the style loads until it has', () => {
      const engine = make();
      engine.setGrids([{ id: 'a', image: picture('a'), bounds: BOUNDS }]);
      expect(map().argsOf('addSource')).toEqual([]);
      engine.setStyle(dataStyle());
      map().loadStyle();
      expect(image('a').image).toEqual(picture('a'));
    });

    it('highlights the object at an index, and none with null', () => {
      const engine = make();
      engine.setHighlight(5);
      expect(map().argsOf('setFilter')).toEqual([]);
      engine.setStyle(dataStyle());
      expect(given().layers.find((layer) => layer.id === HIGHLIGHT_LAYER)).toMatchObject({
        filter: highlightFilter(5),
      });
      map().loadStyle();
      engine.setHighlight(3);
      engine.setHighlight(3);
      engine.setHighlight(null);
      // Set again on each style load (a no-op for MapLibre when equal), then once per change.
      expect(map().argsOf('setFilter')).toEqual([
        [HIGHLIGHT_LAYER, highlightFilter(5)],
        [HIGHLIGHT_LAYER, highlightFilter(3)],
        [HIGHLIGHT_LAYER, false],
      ]);
      expect(map().getLayer(HIGHLIGHT_LAYER)).toMatchObject({ filter: false });
    });

    it('hits the topmost object under a point, on the objects’ fill and outlines', () => {
      const engine = loaded();
      map().rendered = [
        { layer: { id: 'neat-frame-objects-outline-dashed' }, properties: { id: 'b', index: 1 } },
        { layer: { id: 'neat-frame-objects' }, properties: { id: 'a', index: 0 } },
      ];
      expect(engine.hit(10, 20)).toEqual({ index: 1, id: 'b' });
      expect(map().argsOf('queryRenderedFeatures')).toEqual([
        [[10, 20], { layers: [...OBJECT_LAYERS] }],
      ]);
      map().rendered = [{ layer: { id: 'neat-frame-objects' }, properties: { id: 0, index: 0 } }];
      expect(engine.hit(1, 2)).toEqual({ index: 0, id: 0 });
    });

    it('hits an object within 4 px of the point, as the bird’s-eye view does, and not further', () => {
      const engine = loaded();
      map().rendered = [
        {
          layer: { id: 'neat-frame-objects' },
          properties: { id: 'a', index: 0 },
          covers: [
            [0, 0],
            [10, 10],
          ],
        },
      ];
      expect(engine.hit(13, 5), '3 px off').toEqual({ index: 0, id: 'a' });
      expect(engine.hit(16, 5), '6 px off').toBeNull();
    });

    it('prefers the object right under the point to a higher one beside it', () => {
      const engine = loaded();
      map().rendered = [
        {
          layer: { id: 'neat-frame-objects-outline-solid' },
          properties: { id: 'beside', index: 1 },
          covers: [
            [12, 0],
            [20, 10],
          ],
        },
        {
          layer: { id: 'neat-frame-objects' },
          properties: { id: 'under', index: 0 },
          covers: [
            [0, 0],
            [10, 10],
          ],
        },
      ];
      expect(engine.hit(9, 5)).toEqual({ index: 0, id: 'under' });
      expect(engine.hit(11, 5), 'under neither: the topmost near').toEqual({
        index: 1,
        id: 'beside',
      });
    });

    it('hits nothing where no object is, before the style loads, or on a feature it did not make', () => {
      const engine = make();
      expect(engine.hit(10, 20)).toBeNull();
      engine.setStyle(dataStyle());
      expect(engine.hit(10, 20)).toBeNull();
      map().loadStyle();
      expect(engine.hit(10, 20)).toBeNull();
      map().rendered = [{ layer: { id: 'neat-frame-objects' }, properties: { id: 'a' } }];
      expect(engine.hit(10, 20)).toBeNull();
      map().rendered = [
        { layer: { id: 'neat-frame-objects' }, properties: { index: 2, id: true } },
      ];
      expect(engine.hit(10, 20)).toBeNull();
      expect(errors).not.toHaveBeenCalled();
    });

    describe('the frame’s points', () => {
      const RADAR = [0, 0, 1] as const;
      const radar = () => [{ lonLat: new Float64Array([8, 49, 8.001, 49.001]), rgb: RADAR }];
      const gl = () => map().gl;
      const uploads = () => gl().argsOf('bufferData').length;
      const customAdds = () =>
        map()
          .argsOf('addLayer')
          .filter(([layer]) => (layer as { type: string }).type === 'custom');
      /** Where the points' layer is: just over the frame's lines, just under its objects. */
      const expectPointsInPlace = () => {
        const at = shown().indexOf('neat-frame-points');
        expect(shown()[at - 1]).toBe('neat-frame-lines-dotted');
        expect(shown()[at + 1]).toBe('neat-frame-objects');
      };

      it('adds its layer once the style has loaded, between the frame’s lines and its objects', () => {
        const engine = make();
        engine.setStyle(dataStyle());
        expect(given().layers.map((layer) => layer.id)).not.toContain('neat-frame-points');
        map().loadStyle();
        expectPointsInPlace();
        expect(map().getLayer('neat-frame-points')).toMatchObject({ type: 'custom' });
        expect(errors).not.toHaveBeenCalled();
      });

      it('draws each set in its color from its arrays, and asks MapLibre for the frame', () => {
        const engine = loaded();
        engine.setPoints(radar());
        expect(map().argsOf('triggerRepaint')).toHaveLength(1);
        map().drawFrame();
        expect(gl().draws.map((draw) => [draw.count, draw.uniforms['u_color']])).toEqual([
          [2, [...RADAR]],
        ]);
        expect(uploads()).toBe(1);
        expect(gl().errors).toEqual([]);
      });

      it('draws points given before the style loads once it has', () => {
        const engine = make();
        engine.setPoints(radar());
        engine.setStyle(dataStyle());
        map().loadStyle();
        map().drawFrame();
        expect(gl().draws).toHaveLength(1);
      });

      it('keeps its layer through a new style, a scheme’s diff, uploading nothing again', () => {
        const engine = loaded();
        engine.setPoints(radar());
        map().drawFrame();
        engine.setStyle(dataStyle('land-b'));
        expect(map().getLayer('background')).toMatchObject({
          paint: { 'background-color': 'land-b' },
        });
        expectPointsInPlace();
        map().drawFrame();
        expect(customAdds()).toHaveLength(1);
        expect(gl().argsOf('createProgram')).toHaveLength(1);
        expect(uploads()).toBe(1);
        expect(gl().draws).toHaveLength(2);
        expect(errors).not.toHaveBeenCalled();
      });

      it('moves its layer back under the objects where a diff put a layer between, and only then', () => {
        const engine = loaded();
        const moves = () =>
          map()
            .argsOf('moveLayer')
            .filter(([id]) => id === 'neat-frame-points');
        const style = dataStyle('land-b');
        const objects = style.layers.findIndex((layer) => layer.id === 'neat-frame-objects');
        style.layers.splice(objects, 0, {
          id: 'between',
          type: 'background',
          paint: { 'background-color': 'x' },
        });
        engine.setStyle(style);
        const at = shown().indexOf('neat-frame-points');
        expect(shown().slice(at - 1, at + 2)).toEqual([
          'between',
          'neat-frame-points',
          'neat-frame-objects',
        ]);
        expect(moves()).toEqual([['neat-frame-points', 'neat-frame-objects']]);
        engine.setStyle(dataStyle('land-c'));
        expect(moves()).toHaveLength(1);
        expect(errors).not.toHaveBeenCalled();
      });

      it('adds its layer to a style built anew, and draws the points it holds', () => {
        const engine = loaded();
        engine.setPoints(radar());
        map().drawFrame();
        // MapLibre builds a style anew where it cannot apply a diff: without its custom layers,
        // which it drops without removing them.
        map().setStyle(dataStyle('land-b'), { diff: false });
        map().loadStyle();
        expectPointsInPlace();
        expect(customAdds()).toHaveLength(2);
        map().drawFrame();
        expect(gl().draws).toHaveLength(2);
        // The same context: the program and the points' buffer are kept.
        expect(gl().argsOf('createProgram')).toHaveLength(1);
        expect(uploads()).toBe(1);
        expect(errors).not.toHaveBeenCalled();
      });

      it('builds its program and buffer anew after a lost context, and draws again', () => {
        const engine = loaded();
        engine.setPoints(radar());
        map().drawFrame();
        map().loseContext();
        expect(() => map().drawFrame()).not.toThrow();
        map().restoreContext();
        map().loadStyle();
        expectPointsInPlace();
        map().drawFrame();
        expect(gl().argsOf('createProgram')).toHaveLength(2);
        expect(uploads()).toBe(2);
        expect(gl().draws).toHaveLength(2);
        expect(gl().errors).toEqual([]);
        expect(errors).not.toHaveBeenCalled();
      });

      it('says it once where the points cannot be drawn', () => {
        const engine = make();
        engine.setStyle(dataStyle());
        map().gl.compileFails = 'no points here';
        map().loadStyle();
        map().setStyle(dataStyle('land-b'), { diff: false });
        map().loadStyle();
        expect(errors.mock.calls).toEqual([['The map’s points cannot be drawn: no points here']]);
      });
    });

    it('stops listening for style loads once destroyed', () => {
      const engine = make();
      engine.setStyle(dataStyle());
      engine.setData('neat-frame-lines', collection(49));
      engine.destroy();
      expect(map().listeners.get('style.load')?.size).toBe(0);
    });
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
