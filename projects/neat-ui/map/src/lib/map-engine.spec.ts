import type { FeatureCollection } from 'geojson';
import type { StyleSpecification } from 'maplibre-gl';
import { GPUInitializationError } from 'maplibre-gl';
import * as three from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { boundsCoordinates, DATA_SOURCES, dataLayers, dataSources } from './data-layers';
import {
  ALTERNATIVES_SOURCE,
  ROUTE_CASING_EXTRA,
  routeWidthAt,
  ROUTE_MARKS,
  ROUTES_LAST,
  routeStyleLayers,
  WAYPOINT_LAYERS,
  waypointLayers,
} from './route-layers';
import {
  type MapRouteLine,
  ROUTE_LINES_LAYER,
  type RouteLineColors,
  RouteLinesLayer,
} from './route-lines-layer';
import { ROUTE_MARK, routeMarkImage } from './route-mark';
import { measureRoute } from './routes';
import { isLabel, MAP_TOKENS, type MapColors, type MapColorToken, mapStyle } from './map-style';
import { mercatorX, mercatorY } from './mercator';
import type { Three } from './model-template';
import { OBJECTS_3D_LAYER, Objects3dLayer } from './objects-3d-layer';
import { OBJECTS_LAYER, ObjectsLayer } from './objects-layer';
import type { ThreeModules } from './three-modules';
import { FakeRenderer } from './three.testing';
import { NEAT_MAP_OPENFREEMAP } from './tiles';
import {
  constrainBounds,
  constrainView,
  MapEngine,
  sameView,
  tileSource,
  zoomRange,
  type MapEngineOptions,
  type MapObject,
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
  type FakeRenderedFeature,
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
  let sourceErrors: Mock<(sourceId: string, message: string) => void>;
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
        onBaseSourceError: sourceErrors,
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

  it('creates a map without multisampling if its navigation context was refused', () => {
    const Map = module.Map;
    const create = vi.spyOn(module, 'Map').mockImplementation(function (options) {
      if (options.canvasContextAttributes?.antialias) {
        throw new GPUInitializationError(options.canvasContextAttributes, null);
      }
      return new Map(options);
    });
    make({ navigationAntialias: true });
    expect(create.mock.calls.map(([options]) => options.canvasContextAttributes?.antialias)).toEqual([
      true,
      false,
    ]);
    expect(module.maps).toHaveLength(1);
  });

  beforeEach(() => {
    module = fakeMaplibre();
    frames = [];
    engines = [];
    views = vi.fn<(view: MapView) => void>();
    errors = vi.fn<(message: string) => void>();
    sourceErrors = vi.fn<(sourceId: string, message: string) => void>();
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

    it('is busy while the extras’ tiles load too, and follows them coming and going', () => {
      const engine = drawn();
      const EXTRAS = 'extras';
      const withExtras = (): StyleSpecification => {
        const style = baseStyle();
        return {
          ...style,
          sources: { ...style.sources, [EXTRAS]: { type: 'vector', url: 'pmtiles://h/x.pmtiles' } },
        };
      };
      engine.setStyle(withExtras());
      const extras = map().getSource(EXTRAS)!;
      extras.loaded = false;
      map().fire('dataloading', { dataType: 'source', sourceId: EXTRAS });
      map().fire('render');
      expect(busy.mock.calls.at(-1), 'the extras’ tiles still load').toEqual([true]);
      extras.loaded = true;
      map().fire('render');
      expect(busy.mock.calls.at(-1)).toEqual([false]);
      // Without the extras again, the map waits for nothing of theirs.
      engine.setStyle(baseStyle());
      expect(map().getSource(EXTRAS)).toBeUndefined();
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
        engine.setData('neat-frame-lines', {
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
      expect((map().getSource('neat-frame-lines') as FakeGeoJSONSource).setDataCalls).toHaveLength(
        5,
      );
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
    expect(map().listeners.get('sourcedata')?.size).toBe(0);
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

  it('tells of every camera change once a frame: the user’s, the app’s and a resize', () => {
    const engine = make();
    map().userMove({ zoom: 5 });
    engine.setView({ ...VIEW, zoom: 6 });
    expect(cameras).not.toHaveBeenCalled();
    runFrames();
    expect(cameras).toHaveBeenCalledTimes(1);
    // The user's move is told as before, with the camera as it is now.
    expect(views).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ zoom: 6 }));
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

  it('orders tilted pins on the nearby world copy and puts higher terrain toward the camera', () => {
    const engine = make({
      view: { ...VIEW, center: { lat: 0, lon: 179.95 }, pitch: 45, bearing: 90 },
    });
    const flat = engine.pinFrontness();
    expect(flat(-179.9, 0)).toBeLessThan(flat(179.9, 0));
    map().setTerrain({ source: 'terrain', exaggeration: 1 });
    map().elevation = (_lon, lat) => (lat > 0 ? 100 : 0);
    const elevated = engine.pinFrontness();
    expect(elevated(179.95, 0.001)).toBeGreaterThan(elevated(179.95, -0.001));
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

  it('says pan bounds that are no rectangle once, and pans without bounds', () => {
    const inverted = { west: 8, south: 49, east: 10, north: 48 };
    const engine = make({ panBounds: inverted });
    expect(map().options['maxBounds']).toBeUndefined();
    engine.setPanBounds(inverted);
    expect(map().argsOf('setMaxBounds').at(-1)).toEqual([null]);
    expect(errors.mock.calls).toEqual([
      [
        'panBounds (west 8, south 49, east 10, north 48) are no rectangle on the map, so the camera pans without bounds',
      ],
    ]);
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

  it('tells each error of a base source with its id, every time, and none of the app’s data', () => {
    const engine = make();
    const failed = (sourceId: string, message: string) =>
      map().fire('error', { error: new Error(message), sourceId });
    failed('picture-0', 'Could not load image a.webp');
    failed('picture-0', 'Could not load image a.webp');
    failed('openmaptiles', 'tiles 500');
    failed(DATA_SOURCES[0], 'bad data');
    map().fire('error', { error: new Error('glyph 404') });
    expect(sourceErrors.mock.calls).toEqual([
      ['picture-0', 'Could not load image a.webp'],
      ['picture-0', 'Could not load image a.webp'],
      ['openmaptiles', 'tiles 500'],
    ]);
    expect(errors.mock.calls).toEqual([
      ['Could not load image a.webp'],
      ['tiles 500'],
      ['bad data'],
      ['glyph 404'],
    ]);
    engine.destroy();
    failed('picture-0', 'late');
    expect(sourceErrors).toHaveBeenCalledTimes(3);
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
      // A user's move in the same frame is told with it, once.
      engine.fitBounds(DEPOT, { padding: 0, duration: 0, easing: linear });
      map().userMove({ zoom: 13 });
      runFrames();
      expect(views).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 13 }));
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

    it('keeps the data, the grids and the objects’ layer through a new style, so nothing blinks out', () => {
      const engine = loaded();
      const data = collection(49);
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setData('neat-frame-lines', data);
      engine.setGrids([grid]);
      const source = geojson('neat-frame-lines');
      const gridSource = image('a');
      const order = shown();
      engine.setStyle(dataStyle('land-b'));
      // The scheme changed, and the diff touched nothing of the data.
      expect(map().getLayer('background')).toMatchObject({
        paint: { 'background-color': 'land-b' },
      });
      expect(geojson('neat-frame-lines')).toBe(source);
      expect(source.data).toBe(data);
      expect(source.setDataCalls).toEqual([data]);
      expect(image('a')).toBe(gridSource);
      expect(gridSource.image).toBe(grid.image);
      expect(gridSource.updates).toHaveLength(1);
      expect(shown()).toEqual(order);
      expect(shown()).toContain(OBJECTS_LAYER);
      expect(errors).not.toHaveBeenCalled();
    });

    it('puts the data, the grids and the objects’ layer into a style built anew', () => {
      const engine = make();
      engine.setStyle(dataStyle());
      const data = collection(49);
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setData('neat-foreground-areas', data);
      engine.setGrids([grid]);
      // A second style before the first loaded: MapLibre builds it from scratch.
      engine.setStyle(dataStyle('land-b'));
      map().loadStyle();
      expect(geojson('neat-foreground-areas').data).toEqual(data);
      expect(image('a').image).toBe(grid.image);
      expect(image('a').coordinates).toEqual(boundsCoordinates(BOUNDS));
      expect(shown().indexOf('neat-grid-a')).toBe(shown().indexOf('neat-frame-areas') + 1);
      expect(shown()).toContain(OBJECTS_LAYER);
      expect(errors).not.toHaveBeenCalled();
    });

    it('adds a grid as an image over its bounds, just over the frame’s areas', () => {
      const engine = loaded();
      const grid = { id: 'a', image: picture('a'), bounds: BOUNDS };
      engine.setGrids([grid]);
      expect(map().argsOf('addSource')).toEqual([
        ['neat-grid-a', { type: 'image', coordinates: boundsCoordinates(BOUNDS) }],
      ]);
      expect(shown().indexOf('neat-grid-a')).toBe(shown().indexOf('neat-frame-areas') + 1);
      expect(image('a').updates).toEqual([
        { image: grid.image, coordinates: boundsCoordinates(BOUNDS) },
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
      ).toEqual([boundsCoordinates(BOUNDS), boundsCoordinates(moved)]);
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
      expect(image('a').moves).toEqual([boundsCoordinates(moved), boundsCoordinates(moved2)]);
      expect(image('a').image).toBe(grid.image);
      expect(image('a').coordinates).toEqual(boundsCoordinates(moved2));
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

    describe('the routes', () => {
      const ROUTE_STYLE_COLORS = Object.fromEntries(
        (Object.keys(MAP_TOKENS) as MapColorToken[]).map((name) => [name, `c-${name}`]),
      ) as MapColors;
      /** The data's style with the routes' fixed layers just over the background's. */
      const routeStyle = (land = 'land-a'): StyleSpecification => {
        const style = dataStyle(land);
        const at = style.layers.findIndex((l) => l.id === dataLayers('frame')[0].id);
        style.layers.splice(at, 0, ...routeStyleLayers(ROUTE_STYLE_COLORS));
        style.layers.push(...waypointLayers(ROUTE_STYLE_COLORS));
        return style;
      };
      const COLORS: RouteLineColors = {
        route: [1, 0.5, 0],
        casing: [0.3, 0.1, 0],
        driven: [0.6, 0.6, 0.6],
      };
      const { lng, lat } = { lng: 9.18, lat: 48.78 };
      /** A route due east from the camera's center, `px` fake px long, `dy` px below it. */
      const route = (id: string, share: number | null, dy = 0, px = 100): MapRouteLine => ({
        id,
        measure: measureRoute(
          new Float64Array([
            lng - px / 2 / FAKE_PIXELS_PER_DEGREE,
            lat - dy / FAKE_PIXELS_PER_DEGREE,
            lng + px / 2 / FAKE_PIXELS_PER_DEGREE,
            lat - dy / FAKE_PIXELS_PER_DEGREE,
          ]),
        )!,
        share,
      });
      const routed = (): MapEngine => {
        const engine = make({ view: { ...VIEW, center: { lon: lng, lat }, zoom: 16 } });
        engine.setRouteColors(COLORS);
        engine.setStyle(routeStyle());
        map().loadStyle();
        return engine;
      };
      const count = (name: string) => map().argsOf(name).length;

      it('hands the routes to their layer, which it adds just under their marks', () => {
        const setRoutes = vi.spyOn(RouteLinesLayer.prototype, 'setRoutes');
        const engine = routed();
        const routes = [route('a', 0.5)];
        engine.setRoutes(routes);
        expect(setRoutes).toHaveBeenLastCalledWith(routes);
        const at = shown().indexOf(ROUTE_MARKS);
        expect(shown()[at - 1]).toBe(ROUTE_LINES_LAYER);
        expect(shown()[at - 2]).toBe(`${ALTERNATIVES_SOURCE}-line`);
        expect(map().getLayer(ROUTE_LINES_LAYER)).toMatchObject({ type: 'custom' });
        expect(errors).not.toHaveBeenCalled();
      });

      it('gives the layer its colors', () => {
        const setColors = vi.spyOn(RouteLinesLayer.prototype, 'setColors');
        routed();
        expect(setColors).toHaveBeenLastCalledWith(COLORS);
      });

      it('moves a split with no data, paint, source or layer changed', () => {
        const engine = routed();
        const a = route('a', 0.2);
        engine.setRoutes([a]);
        const calls = () => [
          ...['setPaintProperty', 'addSource', 'addLayer', 'moveLayer'].map(count),
          [...map().sources.values()].reduce(
            (sum, source) =>
              sum + (source instanceof FakeGeoJSONSource ? source.setDataCalls.length : 0),
            0,
          ),
        ];
        const before = calls();
        engine.setRoutes([{ ...a, share: 0.3 }]);
        expect(calls()).toEqual(before);
      });

      it('keeps the layer in its place through a scheme’s new style', () => {
        const engine = routed();
        engine.setRoutes([route('a', 0.5)]);
        const added = count('addLayer');
        const moved = count('moveLayer');
        engine.setStyle(routeStyle('land-b'));
        expect([count('addLayer'), count('moveLayer')]).toEqual([added, moved]);
        expect(shown()[shown().indexOf(ROUTE_MARKS) - 1]).toBe(ROUTE_LINES_LAYER);
      });

      it('adds the layer again to a style built anew after a lost context', () => {
        const engine = routed();
        engine.setRoutes([route('a', 0.5)]);
        map().loseContext();
        map().restoreContext();
        map().loadStyle();
        expect(shown()[shown().indexOf(ROUTE_MARKS) - 1]).toBe(ROUTE_LINES_LAYER);
        expect(errors).not.toHaveBeenCalled();
      });

      it('adds no layer and no mark’s image to a style without the routes’ layers', () => {
        const engine = make();
        engine.setStyle(dataStyle());
        map().loadStyle();
        expect(shown()).not.toContain(ROUTE_LINES_LAYER);
        expect(count('addImage')).toBe(0);
        expect(errors).not.toHaveBeenCalled();
      });

      describe('the image of their direction marks', () => {
        it('is added as a distance field at the map’s pixel ratio when the style loads', () => {
          const engine = make();
          map().pixelRatio = 2;
          engine.setStyle(routeStyle());
          map().loadStyle();
          expect(map().argsOf('addImage')).toEqual([
            [ROUTE_MARK, routeMarkImage(2), { sdf: true, pixelRatio: 2 }],
          ]);
          expect(map().hasImage(ROUTE_MARK)).toBe(true);
        });

        it('is not added again for a scheme’s new style, which keeps it', () => {
          const engine = routed();
          engine.setStyle(routeStyle('land-b'));
          expect(count('addImage')).toBe(1);
        });

        it('is added again to a style built anew after a lost context', () => {
          routed();
          map().loseContext();
          map().restoreContext();
          map().loadStyle();
          expect(count('addImage')).toBe(2);
          expect(map().hasImage(ROUTE_MARK)).toBe(true);
        });
      });

      describe('the hit test of their lines', () => {
        const { x, y } = FAKE_SCREEN_CENTER;
        /** Half the drawn width at the map's zoom, its casing's included. */
        const half = () => (routeWidthAt(map().getZoom()) + ROUTE_CASING_EXTRA) / 2;

        it('names the route within half its drawn width and 4 px, and none beyond', () => {
          const engine = routed();
          engine.setRoutes([route('a', 0.5)]);
          expect(engine.hitRouteLine(x, y)).toBe('a');
          expect(engine.hitRouteLine(x + 20, y + half() + 3.9)).toBe('a');
          expect(engine.hitRouteLine(x + 20, y + half() + 4.1)).toBeNull();
          expect(engine.hitRouteLine(x - 50 - half() - 3, y), 'round past its end').toBe('a');
        });

        it('takes the topmost route, the last given', () => {
          const engine = routed();
          engine.setRoutes([route('a', null), route('b', null, 2)]);
          expect(engine.hitRouteLine(x, y)).toBe('b');
          engine.setRoutes([route('b', null, 2), route('a', null)]);
          expect(engine.hitRouteLine(x, y)).toBe('a');
        });

        it('names none without routes', () => {
          const engine = routed();
          expect(engine.hitRouteLine(x, y)).toBeNull();
        });
      });

      describe('the hit test of a route', () => {
        const { x, y } = FAKE_SCREEN_CENTER;
        const [, MARKS] = WAYPOINT_LAYERS;
        /** A feature of `layer` drawn over the 10 px box around `at`, `dy` px below the center. */
        const drawn = (
          layer: string,
          properties: Record<string, unknown>,
          dx = 0,
          dy = 0,
        ): FakeRenderedFeature => ({
          layer: { id: layer },
          properties,
          covers: [
            [x + dx - 5, y + dy - 5],
            [x + dx + 5, y + dy + 5],
          ],
        });

        it('names a waypoint over the line it is on, with its index', () => {
          const engine = routed();
          engine.setRoutes([route('a', 0.5)]);
          map().rendered = [drawn(MARKS, { route: 'a', waypoint: 2 })];
          expect(engine.hitRoute(x, y)).toEqual({ id: 'a', waypoint: 2 });
        });

        it('names a route’s line, with no waypoint, where no waypoint is', () => {
          const engine = routed();
          engine.setRoutes([route('a', 0.5)]);
          map().rendered = [drawn(MARKS, { route: 'a', waypoint: 2 }, 30)];
          expect(engine.hitRoute(x - 30, y)).toEqual({ id: 'a', waypoint: null });
        });

        it('names an alternative under no route, and none where nothing is', () => {
          const engine = routed();
          engine.setRoutes([route('a', 0.5)]);
          map().rendered = [drawn(`${ALTERNATIVES_SOURCE}-line`, { route: 'alt' }, 0, 60)];
          expect(engine.hitRoute(x, y + 60)).toEqual({ id: 'alt', waypoint: null });
          expect(engine.hitRoute(x, y + 120)).toBeNull();
        });

        it('asks MapLibre only about the routes’ layers, within the tolerance', () => {
          const engine = routed();
          engine.hitRoute(x, y);
          const asked = map().argsOf('queryRenderedFeatures') as [unknown, { layers: string[] }][];
          expect(asked.length).toBeGreaterThan(0);
          for (const [box, { layers }] of asked) {
            expect(box).toEqual([
              [x - 4, y - 4],
              [x + 4, y + 4],
            ]);
            for (const id of layers)
              expect([...WAYPOINT_LAYERS, `${ALTERNATIVES_SOURCE}-line`]).toContain(id);
          }
          expect(errors).not.toHaveBeenCalled();
        });

        it('names none before the style has loaded, nor in a style without the routes’ layers', () => {
          const engine = make();
          expect(engine.hitRoute(x, y)).toBeNull();
          engine.setStyle(dataStyle());
          map().loadStyle();
          map().rendered = [drawn(MARKS, { route: 'a', waypoint: 0 })];
          expect(engine.hitRoute(x, y)).toBeNull();
          expect(errors).not.toHaveBeenCalled();
        });
      });
    });

    describe('the frame’s objects', () => {
      const { lng, lat } = { lng: 9.18, lat: 48.78 };
      /** Meters to a fake px north to south, as the fake projects a degree. */
      const METERS_PER_PX = 111320 / FAKE_PIXELS_PER_DEGREE;
      /**
       * The frame's object at `index`, centered `dx`, `dy` fake px from the camera's center, `px`
       * fake px long (north to south) and as wide on the screen.
       */
      const object = (index: number, dx = 0, dy = 0, px = 10): MapObject => ({
        lon: lng + dx / FAKE_PIXELS_PER_DEGREE,
        lat: lat - dy / FAKE_PIXELS_PER_DEGREE,
        bearing: 0,
        length: px * METERS_PER_PX,
        width: px * METERS_PER_PX * Math.cos((lat * Math.PI) / 180),
        rgb: [0, 0, 1],
        model: null,
        lineWidth: 2,
        dash: 'solid',
        index,
        id: `object-${index}`,
      });
      const { x, y } = FAKE_SCREEN_CENTER;

      it('hands the objects to their layer, which it adds over the points', () => {
        const setObjects = vi.spyOn(ObjectsLayer.prototype, 'setObjects');
        const engine = loaded();
        const objects = [object(0)];
        engine.setObjects(objects);
        expect(setObjects).toHaveBeenLastCalledWith(objects);
        const at = shown().indexOf(OBJECTS_LAYER);
        expect(shown().slice(at - 2, at + 1)).toEqual([
          'neat-frame-lines-dotted',
          'neat-frame-points',
          OBJECTS_LAYER,
        ]);
        expect(map().getLayer(OBJECTS_LAYER)).toMatchObject({ type: 'custom' });
      });

      it('outlines the object at the frame’s index, held through new objects, and none with null', () => {
        const setHighlight = vi.spyOn(ObjectsLayer.prototype, 'setHighlight');
        const engine = loaded();
        engine.setObjects([object(2), object(5)]);
        engine.setHighlight(5);
        expect(setHighlight).toHaveBeenLastCalledWith(1);
        engine.setObjects([object(5), object(7)]);
        expect(setHighlight).toHaveBeenLastCalledWith(0);
        engine.setHighlight(9);
        expect(setHighlight).toHaveBeenLastCalledWith(null);
        engine.setHighlight(null);
        expect(setHighlight).toHaveBeenLastCalledWith(null);
      });

      it('hits the topmost object under a point, by its footprint on the screen', () => {
        const engine = loaded();
        engine.setObjects([object(3, 0, 0, 20), object(5, 4, 0, 20)]);
        expect(engine.hit(x, y)).toEqual({ index: 5, id: 'object-5' });
        expect(engine.hit(x - 8, y)).toEqual({ index: 3, id: 'object-3' });
      });

      it('hits an object within 4 px of the point, as the bird’s-eye view does, and not further', () => {
        const engine = loaded();
        engine.setObjects([object(0)]);
        expect(engine.hit(x, y + 5 + 3), '3 px off').toEqual({ index: 0, id: 'object-0' });
        expect(engine.hit(x, y + 5 + 6), '6 px off').toBeNull();
      });

      it('prefers the object right under the point to a higher one beside it', () => {
        const engine = loaded();
        engine.setObjects([object(0), object(1, 12)]);
        expect(engine.hit(x + 4, y)).toEqual({ index: 0, id: 'object-0' });
        expect(engine.hit(x + 6, y), 'under neither: the topmost near').toEqual({
          index: 1,
          id: 'object-1',
        });
      });

      it('hits nothing where no object is, nor before the style loads', () => {
        const engine = make();
        engine.setObjects([object(0)]);
        expect(engine.hit(x, y)).toBeNull();
        engine.setStyle(dataStyle());
        map().loadStyle();
        expect(engine.hit(x, y)).toEqual({ index: 0, id: 'object-0' });
        expect(engine.hit(x + 50, y)).toBeNull();
        engine.setObjects([]);
        expect(engine.hit(x, y)).toBeNull();
        expect(errors).not.toHaveBeenCalled();
      });
    });

    describe('a following camera', () => {
      const target = (lat: number, bearing: number | null = null) => ({
        center: { lat, lon: 9.2 },
        bearing,
      });
      const jumps = () =>
        map()
          .argsOf('jumpTo')
          .map(([options]) => options);

      it('moves at once, keeping the zoom and the tilt, told as a move of the kit’s', () => {
        const engine = loaded();
        engine.follow(target(48.7));
        expect(jumps()).toEqual([{ center: [9.2, 48.7] }]);
        engine.follow(target(48.71, 40));
        expect(jumps().at(-1)).toEqual({ center: [9.2, 48.71], bearing: 40 });
        // Told as a move of the kit's, once a frame.
        runFrames();
        expect(views).toHaveBeenCalledTimes(1);
        expect(views.mock.calls[0][0].center.lat).toBe(48.71);
      });

      it('tells a pan from a drag or the arrow keys, and a turn; Shift with the arrows is none of them', () => {
        const gestures = vi.fn();
        make({ onGesture: gestures });
        const key = (init: KeyboardEventInit) =>
          map().fire('movestart', { originalEvent: new KeyboardEvent('keydown', init) });
        map().fire('dragstart', { originalEvent: new MouseEvent('mousedown') });
        key({ key: 'ArrowLeft' });
        key({ key: 'ArrowUp', shiftKey: true });
        key({ key: '+' });
        map().fire('dragstart', {});
        map().fire('rotatestart', { originalEvent: new MouseEvent('mousedown') });
        expect(gestures.mock.calls).toEqual([['pan'], ['pan'], ['turn']]);
      });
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
        expect(shown()[at + 1]).toBe(OBJECTS_LAYER);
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
        expect(customAdds()).toHaveLength(2);
        // The points' program and the objects' two.
        expect(gl().argsOf('createProgram')).toHaveLength(3);
        expect(uploads()).toBe(1);
        expect(gl().draws).toHaveLength(2);
        expect(errors).not.toHaveBeenCalled();
      });

      it('puts the layers back over the frame’s lines where they were moved, and only then', () => {
        const engine = loaded();
        const moves = () => map().argsOf('moveLayer');
        // Moved to the top, as nothing of the kit's does: the next style load puts them back.
        map().moveLayer('neat-frame-points');
        map().moveLayer(OBJECTS_LAYER);
        const moved = moves().length;
        engine.setStyle(dataStyle('land-b'));
        expectPointsInPlace();
        expect(moves().slice(moved)).toEqual([
          ['neat-frame-points', 'neat-foreground-areas'],
          [OBJECTS_LAYER, 'neat-foreground-areas'],
        ]);
        engine.setStyle(dataStyle('land-c'));
        expect(moves()).toHaveLength(moved + 2);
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
        expect(customAdds()).toHaveLength(4);
        map().drawFrame();
        expect(gl().draws).toHaveLength(2);
        // The same context: the programs and the points' buffer are kept.
        expect(gl().argsOf('createProgram')).toHaveLength(3);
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
        expect(gl().argsOf('createProgram')).toHaveLength(6);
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
        expect(errors.mock.calls).toEqual([
          ['The map’s points cannot be drawn: no points here'],
          ['The map’s objects cannot be drawn: no points here'],
        ]);
      });
    });

    describe('the tilt', () => {
      const KARLSRUHE = { lon: 8.424319, lat: 49.003269 };
      const FLAT_VIEW = {
        center: { lat: KARLSRUHE.lat, lon: KARLSRUHE.lon },
        zoom: 18,
        bearing: 0,
        pitch: 0,
      };
      const SEDAN = 'https://h/ui/neat-map/models/sedan.glb';
      /** The map's style in the full look, its colors named after the scheme. */
      const schemeStyle = (scheme = 'light'): StyleSpecification =>
        mapStyle({
          colors: Object.fromEntries(
            (Object.keys(MAP_TOKENS) as MapColorToken[]).map((name) => [name, `${name}-${scheme}`]),
          ) as MapColors,
          basemap: 'full',
          labels: 'all',
          source: { type: 'vector', url: 'https://tiles.example/planet' },
          glyphs: 'https://fonts.example/{fontstack}/{range}.pbf',
          attribution: 'OSM',
          extras: null,
          terrain: null,
          pictures: [],
          buildings: 'solid',
        });
      const shown = () => map().layers.map((layer) => layer.id);
      const given = (index = -1) => map().argsOf('setStyle').at(index)![0] as StyleSpecification;
      const visibilityOf = (
        id: string,
        layers = map().layers as { id: string; layout?: unknown }[],
      ) =>
        (layers.find((layer) => layer.id === id)?.layout as { visibility?: string } | undefined)
          ?.visibility ?? 'visible';
      /** Whether the objects' layer was last told to show the footprints. */
      let footprints: Mock<(shown: boolean) => void>;
      beforeEach(() => {
        footprints = vi.spyOn(ObjectsLayer.prototype, 'setFootprintsShown');
      });
      /**
       * Whether the map draws the objects' footprints flat (by what the objects' layer was last
       * told) and the buildings flat, by what it shows, or by what a style gives.
       */
      const looks = (layers?: { id: string; layout?: unknown }[]) => ({
        objects: layers ? 'given' : (footprints.mock.calls.at(-1)?.[0] ?? true) ? 'flat' : 'none',
        buildings: ['building', 'building-line', 'building-3d'].map((id) =>
          visibilityOf(id, layers),
        ),
      });
      const FLAT = { objects: 'flat', buildings: ['visible', 'visible', 'none'] };
      const TILTED_2D = { objects: 'flat', buildings: ['none', 'none', 'visible'] };
      const TILTED_3D = { objects: 'none', buildings: TILTED_2D.buildings };
      /** What a style gives: the buildings alone, since the objects' footprints are a layer's. */
      const given2d = (tilted: boolean) => ({
        objects: 'given',
        buildings: tilted ? TILTED_2D.buildings : FLAT.buildings,
      });
      const customAdds = (id: string) =>
        map()
          .argsOf('addLayer')
          .filter(([layer]) => (layer as { id: string }).id === id);
      /**
       * The 3D layer is on the map over the frame, its objects on the ground and the buildings in
       * 3D, and under the foreground.
       */
      const labels = () =>
        (map().layers as { id: string; type: string; source?: unknown }[])
          .filter(isLabel)
          .map((layer) => layer.id);
      const expect3dInPlace = () => {
        // The labels a tilt moves over the buildings aside (the next spec places them).
        const order = shown().filter((id) => !labels().includes(id));
        const at = order.indexOf(OBJECTS_3D_LAYER);
        expect(at, 'the 3D layer is on the map').toBeGreaterThan(0);
        expect(order.slice(at - 2, at + 2)).toEqual([
          OBJECTS_LAYER,
          'building-3d',
          OBJECTS_3D_LAYER,
          'neat-foreground-areas',
        ]);
      };
      /** Lets a load that settled reach the engine. */
      const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

      let renderers: FakeRenderer[];
      let gltfLoads: string[];
      let loadThree: Mock<() => Promise<ThreeModules>>;
      let modules: ThreeModules;

      beforeEach(() => {
        renderers = [];
        gltfLoads = [];
        modules = {
          three: {
            ...three,
            WebGLRenderer: class {
              constructor({
                canvas,
                context,
              }: {
                canvas: HTMLCanvasElement;
                context: WebGL2RenderingContext;
              }) {
                const renderer = new FakeRenderer(context, canvas);
                renderers.push(renderer);
                return renderer;
              }
            },
          } as unknown as Three,
          GLTFLoader: class {
            loadAsync(address: string) {
              gltfLoads.push(address);
              const scene = new three.Group();
              scene.add(new three.Mesh(new three.BoxGeometry(2, 1, 4)));
              return Promise.resolve({ scene });
            }
          } as unknown as typeof GLTFLoader,
          mergeGeometries,
        };
        loadThree = vi.fn(() => Promise.resolve(modules));
      });
      afterEach(() => vi.restoreAllMocks());

      const tiltEngine = (over: Partial<MapEngineOptions> = {}): MapEngine => {
        const engine = make({ view: FLAT_VIEW, loadThree, ...over });
        engine.setStyle(schemeStyle());
        map().loadStyle();
        return engine;
      };
      const tilt = (pitch: number) => map().userMove({ pitch });

      /** A car at the center of the map, the frame's object at `index`. */
      const car = (index: number, over: Partial<MapObject> = {}): MapObject => ({
        lon: KARLSRUHE.lon,
        lat: KARLSRUHE.lat,
        bearing: 0,
        length: 4.5,
        width: 2,
        rgb: [0, 0, 1],
        model: null,
        lineWidth: 2,
        dash: 'solid',
        index,
        id: `car-${index}`,
        ...over,
      });

      /** A camera over the map's center from straight above, at zoom 18: as the fake's canvas. */
      const camera = (): Float64Array => {
        const world = 512 * 2 ** 18;
        const sx = (2 * world) / 400;
        const sy = (-2 * world) / 300;
        const m = new Float64Array(16);
        m[0] = sx;
        m[5] = sy;
        m[10] = 1;
        m[12] = -sx * mercatorX(KARLSRUHE.lon);
        m[13] = -sy * mercatorY(KARLSRUHE.lat);
        m[15] = 1;
        return m;
      };

      describe('the terrain', () => {
        const DEM = {
          type: 'raster-dem',
          url: 'https://tiles.example/dem.json',
          encoding: 'terrarium',
          tileSize: 512,
        } as const;
        const terrainStyle = (scheme = 'light'): StyleSpecification =>
          mapStyle({
            colors: Object.fromEntries(
              (Object.keys(MAP_TOKENS) as MapColorToken[]).map((name) => [
                name,
                `${name}-${scheme}`,
              ]),
            ) as MapColors,
            basemap: 'full',
            labels: 'all',
            source: { type: 'vector', url: 'https://tiles.example/planet' },
            glyphs: 'https://fonts.example/{fontstack}/{range}.pbf',
            attribution: 'OSM',
            extras: null,
            terrain: DEM,
            pictures: [],
            buildings: 'solid',
          });
        const calls = () => map().argsOf('setTerrain');
        const SPEC = { source: 'terrain', exaggeration: 1.5 };
        /** An engine whose style has the terrain source, loaded and drawn. */
        const terrainEngine = (): MapEngine => {
          const engine = make({ view: FLAT_VIEW, loadThree });
          engine.setStyle(terrainStyle());
          map().loadStyle();
          return engine;
        };

        it('gives MapLibre the terrain while tilted, and none again when flat', () => {
          const engine = terrainEngine();
          engine.setTerrain(1.5);
          expect(calls(), 'flat: no mesh').toEqual([]);
          tilt(30);
          expect(calls()).toEqual([[SPEC]]);
          tilt(50);
          expect(calls(), 'more tilt changes nothing').toHaveLength(1);
          tilt(0);
          expect(calls()).toEqual([[SPEC], [null]]);
          expect(map().getTerrain()).toBeNull();
        });

        it('gives the terrain again on tilting again after flat', () => {
          const engine = terrainEngine();
          engine.setTerrain(1.5);
          tilt(30);
          tilt(0);
          tilt(30);
          expect(calls()).toEqual([[SPEC], [null], [SPEC]]);
          expect(map().getTerrain()).toEqual(SPEC);
          tilt(0);
          engine.setTerrain(2);
          tilt(45);
          expect(calls().at(-1), 'with the exaggeration set while flat').toEqual([
            { source: 'terrain', exaggeration: 2 },
          ]);
          expect(calls()).toHaveLength(5);
        });

        it('follows a new exaggeration while tilted, and drops the mesh when set to none', () => {
          const engine = terrainEngine();
          tilt(30);
          engine.setTerrain(2);
          engine.setTerrain(2);
          engine.setTerrain(3);
          expect(calls()).toEqual([
            [{ source: 'terrain', exaggeration: 2 }],
            [{ source: 'terrain', exaggeration: 3 }],
          ]);
          engine.setTerrain(null);
          expect(calls().at(-1)).toEqual([null]);
          expect(calls()).toHaveLength(3);
        });

        it('never calls MapLibre while terrain was never set', () => {
          const engine = terrainEngine();
          tilt(30);
          tilt(0);
          engine.setTerrain(null);
          engine.setStyle(terrainStyle('dark'));
          expect(calls()).toEqual([]);
          expect(given().terrain).toBeUndefined();
          expect(given().transition).toBeUndefined();
        });

        it('restacks pins after terrain changes while the camera stays put', () => {
          const engine = terrainEngine();
          const north = KARLSRUHE.lat + 0.001;
          map().elevation = (_, lat) => (lat > KARLSRUHE.lat ? 500 : 0);
          engine.setTerrain(2);
          tilt(30);
          runFrames();
          cameras.mockClear();
          const frontness = () => {
            const depth = engine.pinFrontness();
            return depth(KARLSRUHE.lon, north) - depth(KARLSRUHE.lon, KARLSRUHE.lat);
          };
          expect(frontness()).toBeGreaterThan(0);
          engine.setTerrain(null);
          runFrames();
          expect(cameras).toHaveBeenCalledOnce();
          expect(frontness()).toBeLessThan(0);
        });

        it('carries the terrain in a style given while tilted, so a scheme’s diff keeps it', () => {
          const engine = terrainEngine();
          engine.setTerrain(1.5);
          tilt(30);
          expect(calls()).toHaveLength(1);
          engine.setStyle(terrainStyle('dark'));
          expect(given().terrain).toEqual(SPEC);
          expect(given().transition, 'no easing the draped tiles would keep').toEqual({
            duration: 0,
            delay: 0,
          });
          expect(calls(), 'no extra call').toHaveLength(1);
          expect(map().getTerrain()).toEqual(SPEC);
          expect(map().argsOf('removeSource')).toEqual([]);
          tilt(0);
          engine.setStyle(terrainStyle('light'));
          expect(given().terrain, 'flat: none in the style').toBeUndefined();
          expect(given().transition, 'flat: the default easing').toBeUndefined();
        });

        it('waits for the style to have the terrain source', () => {
          const engine = make({ view: { ...FLAT_VIEW, pitch: 30 }, loadThree });
          engine.setTerrain(1.5);
          engine.setStyle(schemeStyle());
          map().loadStyle();
          expect(calls()).toEqual([]);
          expect(map().getTerrain()).toBeNull();
          engine.setStyle(terrainStyle());
          expect(given().terrain).toEqual(SPEC);
          expect(map().getTerrain()).toEqual(SPEC);
        });

        it('applies terrain set before the style loads once it has', () => {
          const engine = make({ view: { ...FLAT_VIEW, pitch: 30 }, loadThree });
          engine.setStyle(terrainStyle());
          engine.setTerrain(1.5);
          expect(calls()).toEqual([]);
          map().loadStyle();
          expect(map().getTerrain()).toEqual(SPEC);
        });

        describe('the 3D objects on it', () => {
          const drawn = (): readonly MapObject[] =>
            vi.mocked(Objects3dLayer.prototype.setObjects).mock.lastCall![0] as MapObject[];
          const queries = () => map().argsOf('queryTerrainElevation');
          const terrainLoaded = () =>
            map().fire('sourcedata', { sourceId: 'terrain', tile: {}, dataType: 'source' });
          beforeEach(() => {
            vi.spyOn(Objects3dLayer.prototype, 'setObjects');
          });

          it('stands each object on the terrain’s elevation at its position', async () => {
            const engine = terrainEngine();
            engine.setTerrain(2);
            map().elevation = (lon) => (lon > KARLSRUHE.lon ? 300 : 250);
            tilt(30);
            await settle();
            const objects = [car(0), car(1, { lon: KARLSRUHE.lon + 0.001 })];
            engine.setObjects(objects);
            expect(drawn()).toEqual([
              { ...objects[0], elevation: 250 },
              { ...objects[1], elevation: 300 },
            ]);
            expect(queries().at(-1)).toEqual([[KARLSRUHE.lon + 0.001, KARLSRUHE.lat]]);
          });

          it('takes the elevation anew as the terrain’s tiles load, and for a new exaggeration', async () => {
            const engine = terrainEngine();
            engine.setTerrain(2);
            tilt(30);
            await settle();
            engine.setObjects([car(0)]);
            expect(drawn()[0].elevation).toBe(0);
            map().elevation = () => 120;
            map().fire('sourcedata', { sourceId: 'openmaptiles', tile: {}, dataType: 'source' });
            map().fire('sourcedata', { sourceId: 'terrain', dataType: 'source' });
            expect(drawn()[0].elevation, 'not for another source, nor without a tile').toBe(0);
            terrainLoaded();
            expect(drawn()[0].elevation).toBe(120);
            map().elevation = () => 180;
            engine.setTerrain(3);
            expect(drawn()[0].elevation).toBe(180);
          });

          it('stands the objects anew once the map settles after a move, though the frame stays', async () => {
            const engine = terrainEngine();
            engine.setTerrain(2);
            tilt(30);
            await settle();
            engine.setObjects([car(0)]);
            expect(drawn()[0].elevation).toBe(0);
            // A zoom changes which of the terrain's tiles MapLibre draws, with no tile loading.
            map().elevation = () => 64;
            const asked = queries().length;
            map().fire('idle');
            expect(queries(), 'no move: nothing is asked').toHaveLength(asked);
            map().jumpTo({ zoom: 17 });
            expect(drawn()[0].elevation, 'not while it moves').toBe(0);
            map().fire('idle');
            expect(drawn()[0].elevation).toBe(64);
            map().fire('idle');
            expect(queries(), 'once per move').toHaveLength(asked + 1);
          });

          it('asks nothing on settling without terrain', async () => {
            const engine = terrainEngine();
            tilt(30);
            await settle();
            engine.setObjects([car(0)]);
            map().jumpTo({ zoom: 17 });
            map().fire('idle');
            expect(queries()).toEqual([]);
          });

          it('stands an object on 0 where MapLibre gives no elevation, and one with no position', async () => {
            const engine = terrainEngine();
            engine.setTerrain(2);
            tilt(30);
            await settle();
            map().elevation = () => null;
            engine.setObjects([car(0), car(1, { lon: Number.NaN })]);
            expect(drawn().map((object) => object.elevation)).toEqual([0, 0]);
            expect(queries(), 'no position is asked for').toHaveLength(1);
          });

          it('gives the objects as they are, asking nothing, without terrain or flat', async () => {
            const engine = terrainEngine();
            tilt(30);
            await settle();
            const objects = [car(0)];
            engine.setObjects(objects);
            expect(drawn()).toBe(objects);
            terrainLoaded();
            engine.setTerrain(2);
            engine.setTerrain(null);
            expect(drawn()).toBe(objects);
            tilt(0);
            engine.setTerrain(2);
            engine.setObjects(objects);
            terrainLoaded();
            expect(drawn(), 'flat: no mesh, no elevation').toBe(objects);
            const asked = queries().length;
            tilt(30);
            expect(drawn()[0].elevation).toBe(0);
            expect(queries()).toHaveLength(asked + 1);
          });

          describe('tilted to the slope', () => {
            /** A 10 % grade up to the north, 0 m at Karlsruhe, in the footprint's meters. */
            const northUp = (_lon: number, lat: number) => (lat - KARLSRUHE.lat) * 111320 * 0.1;
            const grade = Math.atan(0.1);
            const slopeEngine = async () => {
              const engine = terrainEngine();
              engine.setTerrain(1);
              engine.setObjectsOnSlope(true);
              map().elevation = northUp;
              tilt(30);
              await settle();
              return engine;
            };

            it('pitches an object up the slope ahead of it, and rolls one across it', async () => {
              const engine = await slopeEngine();
              const asked = queries().length;
              engine.setObjects([car(0), car(1, { bearing: 90 }), car(2, { bearing: 180 })]);
              const [north, east, south] = drawn();
              expect([north.pitch, north.roll]).toEqual([
                expect.closeTo(grade, 6),
                expect.closeTo(0, 9),
              ]);
              // Facing east, its left side is to the north, up the slope.
              expect([east.pitch, east.roll]).toEqual([
                expect.closeTo(0, 9),
                expect.closeTo(grade, 6),
              ]);
              expect(south.pitch).toBeCloseTo(-grade, 6);
              // On a plane the mean of the four points is the ground under the middle.
              expect(drawn().map((object) => object.elevation)).toEqual([
                expect.closeTo(0, 9),
                expect.closeTo(0, 9),
                expect.closeTo(0, 9),
              ]);
              expect(queries(), 'four points an object').toHaveLength(asked + 12);
            });

            it('rests an object on the mean of the four points, over a crest or a hollow', async () => {
              const engine = await slopeEngine();
              // A ridge along east-west: 1 m higher at the middle than half a length off.
              map().elevation = (_lon, lat) => (Math.abs(lat - KARLSRUHE.lat) < 1e-7 ? 101 : 100);
              engine.setObjects([car(0)]);
              const [object] = drawn();
              expect(object.pitch).toBeCloseTo(0, 9);
              // Ahead and behind at 100, left and right on the ridge at 101.
              expect(object.elevation).toBeCloseTo(100.5, 9);
            });

            it('takes the middle’s elevation for a point that has none, so a missing tile does not tip it', async () => {
              const engine = await slopeEngine();
              map().elevation = (_lon, lat) => (lat > KARLSRUHE.lat + 1e-7 ? null : 50);
              engine.setObjects([car(0)]);
              const [object] = drawn();
              expect([object.pitch, object.roll, object.elevation]).toEqual([0, 0, 50]);
            });

            it('stands the objects level again, asking one point, when the slope is turned off', async () => {
              const engine = await slopeEngine();
              engine.setObjects([car(0)]);
              expect(drawn()[0].pitch).toBeCloseTo(grade, 6);
              const asked = queries().length;
              engine.setObjectsOnSlope(false);
              expect(drawn()[0]).not.toHaveProperty('pitch');
              expect(queries()).toHaveLength(asked + 1);
              engine.setObjectsOnSlope(false);
              expect(queries(), 'the same again stands nothing').toHaveLength(asked + 1);
            });

            it('gives the objects as they are without terrain, on the slope or not', async () => {
              const engine = terrainEngine();
              engine.setObjectsOnSlope(true);
              tilt(30);
              await settle();
              const objects = [car(0)];
              engine.setObjects(objects);
              expect(drawn()).toBe(objects);
              expect(queries()).toEqual([]);
            });
          });

          it('stands the objects a new 3D layer is given on the terrain', async () => {
            const engine = terrainEngine();
            engine.setTerrain(2);
            map().elevation = () => 90;
            engine.setObjects([car(0)]);
            tilt(30);
            await settle();
            expect(drawn()[0].elevation).toBe(90);
          });
        });

        for (const id of ['terrain', 'hillshade']) {
          it(`counts the elevation tiles of the ${id} source for busy, as a base source`, () => {
            terrainEngine();
            map().fire('render');
            expect(busy.mock.calls.at(-1)).toEqual([false]);
            const dem = map().getSource(id)!;
            dem.loaded = false;
            map().fire('dataloading', { dataType: 'source', sourceId: id });
            map().fire('render');
            expect(busy.mock.calls.at(-1)).toEqual([true]);
            dem.loaded = true;
            map().fire('render');
            expect(busy.mock.calls.at(-1)).toEqual([false]);
          });
        }
      });

      it('loads nothing of 3D on a flat map and draws the objects and buildings flat', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(0)]);
        await settle();
        expect(loadThree).not.toHaveBeenCalled();
        expect(shown()).not.toContain(OBJECTS_3D_LAYER);
        expect(looks()).toEqual(FLAT);
        expect(looks(given().layers)).toEqual(given2d(false));
      });

      it('draws a screen-sized navigation chevron independently of frame objects at every pitch', async () => {
        const engine = tiltEngine({ navigationAntialias: true });
        const asset = 'https://h/ui/neat-map/models/navigation-chevron.glb';
        const pose = { ...KARLSRUHE, bearing: 0 };
        const id = 'neat-navigation-chevron';
        Object.defineProperties(map().getCanvas(), {
          clientWidth: { value: 400 },
          clientHeight: { value: 300 },
        });
        expect(map().options['canvasContextAttributes']).toEqual({ antialias: true });
        engine.setNavigationChevron(null, asset);
        expect(loadThree).not.toHaveBeenCalled();
        engine.setNavigationChevron(pose, asset);
        await settle();
        expect(chevronOrder()).toEqual([id, WAYPOINT_LAYERS[0]]);
        expect(shown()).not.toContain(OBJECTS_3D_LAYER);
        expect(engine.hit(200, 150)).toBeNull();
        const renderer = renderers[0];
        const span = (matrix: Float64Array) => {
          const before = renderer.projections.length;
          map().drawFrame(matrix);
          expect(renderer.projections).toHaveLength(before + 1);
          const transform = new three.Matrix4().fromArray(renderer.projections.at(-1)!);
          const corners = [-1, 1].flatMap((x) =>
            [-2, 2].map((z) => new three.Vector3(x, 0, z).applyMatrix4(transform)),
          );
          return Math.max(...corners.flatMap((a) =>
            corners.map((b) => Math.hypot((a.x - b.x) * 200, (a.y - b.y) * 150)),
          ));
        };
        expect(span(camera())).toBeCloseTo(38);
        engine.setNavigationChevron({ ...pose, size: 62 }, asset);
        const zoomedIn = camera().map((entry, index) => (index % 4 < 2 ? 4 * entry : entry));
        expect(span(zoomedIn)).toBeCloseTo(62);
        engine.setNavigationChevron({ ...pose, size: Infinity }, asset);
        expect(span(camera())).toBeCloseTo(38);
        tilt(58);
        await settle();
        const perspective = camera().map((entry, index) => (index % 4 < 2 ? 64 * entry : entry));
        perspective[7] = 2 ** 25;
        perspective[15] = 1 - perspective[7] * mercatorY(KARLSRUHE.lat);
        expect(span(perspective)).toBeCloseTo(38, 1);
        expect(loadThree).toHaveBeenCalledTimes(1);
        expect(chevronOrder()).toEqual([id, WAYPOINT_LAYERS[0]]);
        expect(customAdds(id)).toHaveLength(1);
        expect(gltfLoads).toEqual([asset]);
        engine.setNavigationChevron(null, asset);
        const draws = renderer.projections.length;
        map().drawFrame(camera());
        expect(renderer.projections).toHaveLength(draws);

        function chevronOrder(): string[] {
          const order = shown();
          return order.slice(order.indexOf(id), order.indexOf(id) + 2);
        }
      });

      it('uses the latest chevron pose and asset when three.js finishes loading', async () => {
        let resolve!: (modules: ThreeModules) => void;
        loadThree.mockImplementation(() => new Promise((yes) => (resolve = yes)));
        const engine = tiltEngine();
        const pose = { ...KARLSRUHE, bearing: 15 };
        engine.setNavigationChevron(pose, 'old.gltf');
        engine.setNavigationChevron(null, 'old.gltf');
        resolve(modules);
        await settle();
        expect(gltfLoads).toEqual([]);
        engine.setNavigationChevron(pose, 'new.gltf');
        await settle();
        expect(gltfLoads).toEqual(['new.gltf']);
        expect(loadThree).toHaveBeenCalledTimes(1);
        map().setStyle(schemeStyle('dark'), { diff: false });
        map().loadStyle();
        expect(customAdds('neat-navigation-chevron')).toHaveLength(2);
        expect(renderers).toHaveLength(1);
        expect(renderers[0].disposed).toBe(false);
        expect(gltfLoads).toEqual(['new.gltf']);
        engine.destroy();
        expect(renderers[0].disposed).toBe(true);
      });

      it('extrudes the buildings at the tilt, and draws the objects in 3D once three.js is there', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(0)]);
        tilt(30);
        // The buildings are MapLibre's own: they show in 3D at once; the objects wait for three.js.
        expect(looks()).toEqual(TILTED_2D);
        expect(shown()).not.toContain(OBJECTS_3D_LAYER);
        expect(loadThree).toHaveBeenCalledTimes(1);
        await settle();
        expect3dInPlace();
        expect(looks()).toEqual(TILTED_3D);
        // More tilt is the same 3D: nothing is loaded or added again.
        tilt(50);
        await settle();
        expect(loadThree).toHaveBeenCalledTimes(1);
        expect(customAdds(OBJECTS_3D_LAYER)).toHaveLength(1);
        expect(errors).not.toHaveBeenCalled();
      });

      it('moves the labels over the buildings in 3D while tilted, and back under the frame flat', async () => {
        tiltEngine();
        const names = labels();
        expect(names).toHaveLength(7);
        /** The layer just under the labels, and the one just over them, if they are together. */
        const around = () => {
          const at = shown().indexOf(names[0]);
          expect(shown().slice(at, at + names.length)).toEqual(names);
          return [shown()[at - 1], shown()[at + names.length]];
        };
        expect(around()).toEqual([ROUTES_LAST, 'neat-frame-areas']);
        tilt(30);
        expect(around()).toEqual(['building-3d', 'neat-foreground-areas']);
        await settle();
        expect(around(), 'under the objects in 3D').toEqual(['building-3d', OBJECTS_3D_LAYER]);
        const moves = map().argsOf('moveLayer').length;
        tilt(50);
        expect(map().argsOf('moveLayer'), 'more tilt moves nothing').toHaveLength(moves);
        tilt(0);
        expect(around()).toEqual([ROUTES_LAST, 'neat-frame-areas']);
        expect(errors).not.toHaveBeenCalled();
      });

      it('keeps the waypoints the last layers, over the objects in 3D and the labels', async () => {
        tiltEngine();
        const last = () => shown().slice(-WAYPOINT_LAYERS.length);
        expect(last()).toEqual([...WAYPOINT_LAYERS]);
        tilt(30);
        await settle();
        expect(shown()).toContain(OBJECTS_3D_LAYER);
        expect(last()).toEqual([...WAYPOINT_LAYERS]);
        tilt(0);
        expect(last()).toEqual([...WAYPOINT_LAYERS]);
      });

      it('draws the objects it was given in 3D, each by its frame’s index', async () => {
        const engine = tiltEngine();
        const setObjects = vi.spyOn(Objects3dLayer.prototype, 'setObjects');
        const objects = [car(0), car(2)];
        engine.setObjects(objects);
        tilt(30);
        await settle();
        expect(setObjects).toHaveBeenLastCalledWith(objects);
        const next = [car(1)];
        engine.setObjects(next);
        expect(setObjects).toHaveBeenLastCalledWith(next);
        map().drawFrame(camera());
        expect(renderers).toHaveLength(1);
        expect(renderers[0].names()).toContain('render');
      });

      it('goes back to the flat objects and buildings at pitch 0, and a tilt again loads nothing', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(0, { model: SEDAN })]);
        tilt(30);
        await settle();
        map().drawFrame(camera());
        await settle();
        expect(gltfLoads).toEqual([SEDAN]);
        tilt(0);
        expect(looks()).toEqual(FLAT);
        tilt(20);
        expect(looks()).toEqual(TILTED_3D);
        expect3dInPlace();
        map().drawFrame(camera());
        await settle();
        expect(loadThree).toHaveBeenCalledTimes(1);
        expect(gltfLoads).toEqual([SEDAN]);
        expect(errors).not.toHaveBeenCalled();
      });

      it('keeps the 3D layer at pitch 0, drawing nothing: a tilt again adds and makes nothing', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(0)]);
        tilt(30);
        await settle();
        map().drawFrame(camera());
        const renders = () => renderers[0].names().filter((name) => name === 'render').length;
        expect(renders()).toBe(1);
        tilt(0);
        expect3dInPlace();
        map().drawFrame(camera());
        expect(renders()).toBe(1);
        // Flat, the objects' layer hits the car, not the 3D layer's box.
        expect(engine.hit(200, 155)).toBeNull();
        tilt(20);
        map().drawFrame(camera());
        expect(renders()).toBe(2);
        expect(customAdds(OBJECTS_3D_LAYER)).toHaveLength(1);
        expect(map().argsOf('removeLayer')).toEqual([]);
        expect(renderers).toHaveLength(1);
        expect(renderers[0].disposed).toBe(false);
      });

      it('keeps the objects flat, and hits them flat, where three.js cannot draw on the context', async () => {
        modules = {
          ...modules,
          three: {
            ...modules.three,
            WebGLRenderer: class {
              constructor() {
                throw new Error('WebGL 2 is not available');
              }
            },
          } as unknown as Three,
        };
        const engine = tiltEngine();
        engine.setObjects([car(0)]);
        tilt(30);
        await settle();
        expect(looks()).toEqual(TILTED_2D);
        expect(engine.hit(200, 150)).toEqual({ index: 0, id: 'car-0' });
        tilt(0);
        tilt(30);
        engine.setStyle(schemeStyle('dark'));
        expect(looks(given().layers)).toEqual(given2d(true));
        expect(looks()).toEqual(TILTED_2D);
        expect(errors.mock.calls).toEqual([
          ['The map’s 3D objects cannot be drawn: WebGL 2 is not available'],
        ]);
      });

      it('asks MapLibre for a frame as each 3D model arrives', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(0, { model: SEDAN })]);
        tilt(30);
        await settle();
        map().drawFrame(camera());
        const repaints = map().argsOf('triggerRepaint').length;
        await settle();
        expect(map().argsOf('triggerRepaint').length).toBeGreaterThan(repaints);
      });

      it('starts tilted: loads three.js at once and draws in 3D once the style has loaded', async () => {
        const engine = make({ view: { ...FLAT_VIEW, pitch: 45 }, loadThree });
        expect(loadThree).toHaveBeenCalledTimes(1);
        await settle();
        engine.setStyle(schemeStyle());
        // The objects go to 3D once the 3D layer is added and can draw: as the style loads, before
        // it draws a frame.
        expect(looks(given().layers)).toEqual(given2d(true));
        map().loadStyle();
        expect3dInPlace();
        expect(looks()).toEqual(TILTED_3D);
      });

      it('starts tilted with a style loaded before three.js: the objects stay flat until it is there', async () => {
        let resolve!: (value: ThreeModules) => void;
        loadThree.mockImplementation(() => new Promise((yes) => (resolve = yes)));
        const engine = make({ view: { ...FLAT_VIEW, pitch: 45 }, loadThree });
        engine.setStyle(schemeStyle());
        map().loadStyle();
        expect(looks()).toEqual(TILTED_2D);
        resolve(modules);
        await settle();
        expect3dInPlace();
        expect(looks()).toEqual(TILTED_3D);
      });

      it('follows a tilt the app sets', async () => {
        const engine = tiltEngine();
        engine.setView({ ...FLAT_VIEW, pitch: 60 });
        await settle();
        expect3dInPlace();
        engine.setView(FLAT_VIEW);
        expect(looks()).toEqual(FLAT);
      });

      it('keeps the tilt through a new scheme’s diff: the 3D layer stays, nothing is made again', async () => {
        const engine = tiltEngine();
        tilt(30);
        await settle();
        map().drawFrame(camera());
        const order = shown();
        engine.setStyle(schemeStyle('dark'));
        expect(looks(given().layers)).toEqual(given2d(true));
        expect(map().getLayer('building-3d')).toMatchObject({
          paint: { 'fill-extrusion-color': 'neat-map-building-dark' },
        });
        expect(shown()).toEqual(order);
        expect(looks()).toEqual(TILTED_3D);
        map().drawFrame(camera());
        expect(customAdds(OBJECTS_3D_LAYER)).toHaveLength(1);
        expect(renderers).toHaveLength(1);
        expect(errors).not.toHaveBeenCalled();
      });

      it('adds the 3D layer to a style built anew, and tilts its layers', async () => {
        tiltEngine();
        tilt(30);
        await settle();
        // MapLibre builds a style anew without its custom layers, and from what it is given.
        map().setStyle(schemeStyle('dark'), { diff: false });
        map().loadStyle();
        expect3dInPlace();
        expect(looks()).toEqual(TILTED_3D);
        expect(customAdds(OBJECTS_3D_LAYER)).toHaveLength(2);
        expect(errors).not.toHaveBeenCalled();
      });

      it('puts the 3D layer back after a lost context, with a renderer on the new context', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(0)]);
        tilt(30);
        await settle();
        map().drawFrame(camera());
        map().loseContext();
        map().restoreContext();
        map().loadStyle();
        expect3dInPlace();
        expect(looks()).toEqual(TILTED_3D);
        map().drawFrame(camera());
        expect(renderers).toHaveLength(2);
        expect(renderers[0].disposed).toBe(true);
        expect(renderers[1].names()).toContain('render');
      });

      it('hits the objects in 3D while it draws them, and the flat ones otherwise', async () => {
        const engine = tiltEngine();
        engine.setObjects([car(3, { id: 'the-car' })]);
        // The car is about 11 px long in 3D at zoom 18, and a fraction of a pixel in the fake's
        // flat projection: 5 px from its center hits it only in 3D.
        const off = [200, 155] as const;
        expect(engine.hit(200, 150)).toEqual({ index: 3, id: 'the-car' });
        expect(engine.hit(...off)).toBeNull();
        tilt(30);
        // Until the 3D layer is there, the flat objects are drawn and hit.
        expect(engine.hit(...off)).toBeNull();
        await settle();
        map().drawFrame(camera());
        expect(engine.hit(...off)).toEqual({ index: 3, id: 'the-car' });
        expect(engine.hit(10, 10)).toBeNull();
        // Flat again, the objects' layer draws and hits them at once: nothing is handed over.
        tilt(0);
        expect(looks()).toEqual(FLAT);
        expect(engine.hit(...off)).toBeNull();
        expect(engine.hit(200, 150)).toEqual({ index: 3, id: 'the-car' });
        const renders = renderers[0].names().filter((name) => name === 'render').length;
        map().drawFrame(camera());
        expect(renderers[0].names().filter((name) => name === 'render')).toHaveLength(renders);
        expect(errors).not.toHaveBeenCalled();
      });

      it('highlights in 3D the object the frame’s index names, held through new objects', async () => {
        const engine = tiltEngine();
        const setHighlight = vi.spyOn(Objects3dLayer.prototype, 'setHighlight');
        engine.setObjects([car(0), car(2)]);
        engine.setHighlight(2);
        tilt(30);
        await settle();
        expect(setHighlight).toHaveBeenLastCalledWith(1);
        engine.setHighlight(1);
        expect(setHighlight).toHaveBeenLastCalledWith(null);
        engine.setHighlight(0);
        expect(setHighlight).toHaveBeenLastCalledWith(0);
        engine.setObjects([car(1), car(0)]);
        expect(setHighlight).toHaveBeenLastCalledWith(1);
      });

      it('keeps the objects flat where three.js does not load, said once', async () => {
        loadThree.mockImplementation(() => Promise.reject(new Error('offline')));
        tiltEngine();
        tilt(30);
        await settle();
        expect(looks()).toEqual(TILTED_2D);
        expect(shown()).not.toContain(OBJECTS_3D_LAYER);
        tilt(0);
        tilt(30);
        await settle();
        expect(loadThree).toHaveBeenCalledTimes(1);
        expect(errors.mock.calls).toEqual([
          ['three.js could not be loaded: offline; the map’s objects are drawn flat.'],
        ]);
      });

      it('adds nothing once destroyed while three.js loads', async () => {
        const engine = tiltEngine();
        tilt(30);
        engine.destroy();
        await settle();
        expect(customAdds(OBJECTS_3D_LAYER)).toHaveLength(0);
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

  it('is no bounds for an inverted pair, or one beyond the projection on one side, but keeps a position', () => {
    expect(constrainBounds({ west: 8, south: 49, east: 10, north: 48 })).toBeNull();
    expect(constrainBounds({ west: 8, south: 86, east: 10, north: 89 })).toBeNull();
    expect(constrainBounds({ west: 8, south: 48, east: 8, north: 48 })).toEqual({
      west: 8,
      south: 48,
      east: 8,
      north: 48,
    });
  });
});
