import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { NEAT_MAP_OPENFREEMAP } from './tiles';
import { MapEngine, tileSource, type MapEngineOptions, type MapView } from './map-engine';
import { FakeMap, HANDLER_NAMES, fakeMaplibre, type FakeModule } from './maplibre.testing';

const VIEW = { center: { lat: 48.78, lon: 9.18 }, zoom: 10, bearing: 0, pitch: 0 };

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
  let engines: MapEngine[];

  const make = (over: Partial<MapEngineOptions> = {}, using = module): MapEngine => {
    const engine = new MapEngine(
      {
        container: document.createElement('div'),
        view: VIEW,
        interactive: true,
        wheel: 'ctrl',
        zoomExtent: [2, 18],
        panBounds: null,
        onView: views,
        onError: errors,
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

  it('passes a style on with diff on', () => {
    const style = { version: 8, sources: {}, layers: [] };
    make().setStyle(style as never);
    expect(map().argsOf('setStyle')).toEqual([[style, { diff: true }]]);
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
