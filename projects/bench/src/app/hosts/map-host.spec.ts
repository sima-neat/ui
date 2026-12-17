import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NeatMap } from '@sima-palette/ui/map';
import { NO_FRAMES, WARMUP_MS } from '../measure/frame-measurement';
import {
  MAP_MEASURE_MS,
  MAP_NOT_IDLE,
  MAP_IDLE_TIMEOUT_MS,
  MapHost,
  type MapBenchResult,
  basemapOf,
  routeOf,
  slopeOf,
  terrainOf,
  tiltOf,
} from './map-host';
import { MAP_LOAD } from '../synth/map-load';
import { MAP_ROUTE } from '../synth/map-route';

const FAKES = [
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'performance',
] as const;

function setup(query: Record<string, string> = {}) {
  vi.useFakeTimers({ toFake: [...FAKES] });
  // jsdom has no canvas context: null, as a browser without WebGL answers, and no "not
  // implemented" message from jsdom in the output.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), disconnect: vi.fn(), unobserve: vi.fn() })),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
      },
    ],
  });
  const fixture = TestBed.createComponent(MapHost);
  fixture.detectChanges();
  TestBed.tick();
  const host = fixture.nativeElement as HTMLElement;
  const mapElement = host.querySelector('neat-map') as HTMLElement;
  const map = fixture.debugElement.query(By.directive(NeatMap)).componentInstance as NeatMap;
  /** What a map that has drawn and gone idle looks like: a canvas and no `aria-busy`. */
  const goIdle = () => {
    mapElement.removeAttribute('aria-busy');
    mapElement.append(document.createElement('canvas'));
  };
  return { fixture, host, map, goIdle };
}

function teardown(): void {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.benchMap;
}

describe('MapHost', () => {
  afterEach(teardown);

  it('shows the map over the bench tiles in the look the query names', () => {
    const { fixture, map } = setup({ basemap: 'quiet' });
    expect(map.basemap()).toBe('quiet');
    expect(map.tiles()).toBe('map/showcase.pmtiles');
    expect(map.interactive()).toBe(false);
    fixture.destroy();
  });

  it('takes the full look where the query names none or nonsense', () => {
    expect(basemapOf({ get: () => null })).toBe('full');
    expect(basemapOf({ get: () => 'pretty' })).toBe('full');
    expect(basemapOf({ get: () => 'none' })).toBe('none');
  });

  it('takes a tilt from 0 to 60 degrees and ignores any other value', () => {
    const tilt = (value: string | null) => tiltOf({ get: () => value });
    expect(tilt('60')).toBe(60);
    expect(tilt('0')).toBe(0);
    expect(tilt('22.5')).toBe(22.5);
    for (const bad of [null, '', ' ', '61', '-1', 'steep', 'NaN', 'Infinity']) {
      expect(tilt(bad)).toBeNull();
    }
  });

  it('holds the pitch at the tilt through the whole flight and publishes it', async () => {
    const { fixture, map, goIdle } = setup({ tilt: '45' });
    expect(map.pitch()).toBe(45);
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS);
    const pitches = new Set<number>();
    for (let ms = 0; ms < MAP_MEASURE_MS + 1000; ms += 100) {
      await vi.advanceTimersByTimeAsync(100);
      pitches.add(map.pitch());
    }
    expect([...pitches]).toEqual([45]);
    expect((window.benchMap as MapBenchResult).tilt).toBe(45);
    fixture.destroy();
  });

  it('draws the showcase’s terrain where the query says terrain=1', () => {
    const { fixture, map } = setup({ terrain: '1' });
    expect(map.terrain()).toEqual({ tiles: 'map/showcase-terrain.pmtiles' });
    fixture.destroy();
  });

  it('draws no terrain without terrain=1', () => {
    const { fixture, map } = setup();
    expect(map.terrain()).toBeNull();
    fixture.destroy();
  });

  it('takes terrain=1 for the terrain, and nothing else', () => {
    const terrain = (value: string | null) => terrainOf({ get: () => value });
    expect(terrain('1')).toBe(true);
    for (const other of [null, '', '0', 'yes', 'true']) expect(terrain(other)).toBe(false);
  });

  it('stands the objects on the slope with slope=1 over the terrain, and only there', () => {
    const { fixture, map } = setup({ terrain: '1', slope: '1' });
    expect(map.terrain()).toEqual({ tiles: 'map/showcase-terrain.pmtiles', objects: 'slope' });
    fixture.destroy();
    const slope = (query: Record<string, string>) =>
      slopeOf({ get: (name) => query[name] ?? null });
    expect(slope({ terrain: '1', slope: '1' })).toBe(true);
    expect(slope({ slope: '1' }), 'no terrain, no slope').toBe(false);
    for (const other of ['', '0', 'yes']) expect(slope({ terrain: '1', slope: other })).toBe(false);
  });

  it('publishes that it drew the terrain', async () => {
    const { fixture, goIdle } = setup({ terrain: '1', tilt: '60' });
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS + MAP_MEASURE_MS + 1000);
    expect((window.benchMap as MapBenchResult).terrain).toBe(true);
    expect((window.benchMap as MapBenchResult).slope).toBe(false);
    fixture.destroy();
  });

  it('publishes that it drew none without terrain=1', async () => {
    const { fixture, goIdle } = setup();
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS + MAP_MEASURE_MS + 1000);
    expect((window.benchMap as MapBenchResult).terrain).toBe(false);
    fixture.destroy();
  });

  it('publishes no tilt where the flight tilts itself', async () => {
    const { fixture, goIdle } = setup({ tilt: 'steep' });
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS + MAP_MEASURE_MS + 1000);
    expect((window.benchMap as MapBenchResult).tilt).toBeNull();
    fixture.destroy();
  });

  it('holds the first pose while it warms up, then flies the whole flight', async () => {
    const { fixture, map, goIdle } = setup();
    const first = map.zoom();
    await vi.advanceTimersByTimeAsync(1000);
    expect(map.zoom()).toBe(first);
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS - 500);
    expect(map.zoom()).toBe(first);
    expect(map.bearing()).toBe(0);
    const zooms: number[] = [];
    const bearings: number[] = [];
    const pitches: number[] = [];
    for (let ms = 0; ms < MAP_MEASURE_MS + 1000; ms += 100) {
      await vi.advanceTimersByTimeAsync(100);
      zooms.push(map.zoom());
      bearings.push(map.bearing());
      pitches.push(map.pitch());
    }
    expect(Math.min(...zooms)).toBeLessThan(14.2);
    expect(Math.max(...zooms)).toBeGreaterThan(17.8);
    expect(Math.max(...bearings)).toBeGreaterThan(340);
    expect(Math.max(...pitches)).toBeGreaterThan(55);
    fixture.destroy();
  });

  it('publishes its result once, after the warm-up and the measure', async () => {
    const { fixture, host, goIdle } = setup();
    let published = 0;
    Object.defineProperty(window, 'benchMap', {
      configurable: true,
      set: () => (published += 1),
      get: () => undefined,
    });
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS + MAP_MEASURE_MS + 1000);
    fixture.detectChanges();
    expect(published).toBe(1);
    expect(host.querySelector('.map-result')?.textContent).toMatch(/fps at \d+ Hz/);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(published).toBe(1);
    fixture.destroy();
  });

  it('holds the result with its tier', async () => {
    const { fixture, goIdle } = setup();
    goIdle();
    await vi.advanceTimersByTimeAsync(WARMUP_MS + MAP_MEASURE_MS + 1000);
    const result = window.benchMap as MapBenchResult;
    expect(result.tier).toMatch(/smooth|usable|failing/);
    expect(result.frames.frames).toBeGreaterThan(100);
    fixture.destroy();
  });

  it('publishes why when the map never gets idle', async () => {
    const { fixture, host } = setup();
    await vi.advanceTimersByTimeAsync(MAP_IDLE_TIMEOUT_MS + 500);
    fixture.detectChanges();
    expect(host.querySelector('.map-result')?.textContent).toBe(MAP_NOT_IDLE);
    expect(window.benchMap).toEqual({ error: MAP_NOT_IDLE });
    fixture.destroy();
  });

  it('publishes why when too few frames come to measure by', async () => {
    const { fixture, host, goIdle } = setup();
    // Frames that never come, as in a browser without a display: stubbed after the page is up.
    goIdle();
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    await vi.advanceTimersByTimeAsync(WARMUP_MS + 500);
    fixture.detectChanges();
    expect(window.benchMap).toEqual({ error: NO_FRAMES });
    expect(host.querySelector('.map-result')?.textContent).toBe(NO_FRAMES);
    fixture.destroy();
  });

  describe('the route', () => {
    it('draws no route without route=1', () => {
      const { fixture, map } = setup();
      expect(map.routes()).toEqual([]);
      fixture.destroy();
    });

    it('takes route=1 for a moving route, route=still for a still one, and nothing else', () => {
      expect(routeOf(convertToParamMap({ route: '1' }))).toBe('moving');
      expect(routeOf(convertToParamMap({ route: 'still' }))).toBe('still');
      for (const route of ['yes', '0', '']) {
        expect(routeOf(convertToParamMap({ route }))).toBeNull();
      }
      expect(routeOf(convertToParamMap({}))).toBeNull();
    });

    it('gives a still route anew at 20 Hz with its progress held halfway', async () => {
      const { fixture, map, goIdle } = setup({ route: 'still' });
      const given = new Set<unknown>();
      goIdle();
      await vi.advanceTimersByTimeAsync(WARMUP_MS);
      for (let i = 0; i < 20; i += 1) {
        await vi.advanceTimersByTimeAsync(50);
        given.add(map.routes());
        expect(map.routes()[0].lonLat).toBe(MAP_ROUTE.lonLat);
        expect(map.routes()[0].progress).toBe(MAP_ROUTE.meters / 2);
      }
      expect(given.size).toBeGreaterThanOrEqual(20);
      fixture.destroy();
    });

    it('moves its progress at 20 Hz while it measures, its path the same array', async () => {
      const { fixture, map, goIdle } = setup({ route: '1' });
      expect(map.routes()).toHaveLength(1);
      expect(map.routes()[0].lonLat).toBe(MAP_ROUTE.lonLat);
      const given = new Set<unknown>();
      goIdle();
      await vi.advanceTimersByTimeAsync(WARMUP_MS);
      for (let i = 0; i < 20; i += 1) {
        await vi.advanceTimersByTimeAsync(50);
        given.add(map.routes());
        expect(map.routes()[0].lonLat).toBe(MAP_ROUTE.lonLat);
      }
      expect(given.size).toBeGreaterThanOrEqual(20);
      expect(map.routes()[0].progress).toBeGreaterThan(0);
      fixture.destroy();
    });

    it('publishes that it drew the route', async () => {
      const { fixture, goIdle } = setup({ route: '1' });
      goIdle();
      await vi.advanceTimersByTimeAsync(WARMUP_MS + MAP_MEASURE_MS + 1000);
      expect((window.benchMap as MapBenchResult | undefined)?.route).toBe('moving');
      fixture.destroy();
    });
  });

  describe('the data load', () => {
    it('draws no data without a size in the query', () => {
      const { fixture, map } = setup();
      expect(map.frame()).toBeNull();
      fixture.destroy();
    });

    it('draws the budget’s load where the query names a size, and the size it names', () => {
      const { fixture, map } = setup({ objects: '7', points: '11' });
      expect(map.frame()?.objects).toHaveLength(7);
      expect(map.frame()?.points?.[0].lonLat.length).toBe(22);
      fixture.destroy();
    });

    it('takes the budget’s size for what the query leaves out', () => {
      const { fixture, map } = setup({ objects: '100' });
      expect(map.frame()?.points?.[0].lonLat.length).toBe(MAP_LOAD.points * 2);
      fixture.destroy();
    });

    it('feeds a new frame at 20 Hz while it measures, and stops with the result', async () => {
      const { fixture, map, goIdle } = setup({ objects: '5', points: '10' });
      const frames = new Set<unknown>();
      const note = () => frames.add(map.frame());
      goIdle();
      await vi.advanceTimersByTimeAsync(WARMUP_MS);
      note();
      for (let i = 0; i < 20; i += 1) {
        await vi.advanceTimersByTimeAsync(50);
        note();
      }
      expect(frames.size).toBeGreaterThanOrEqual(20);
      await vi.advanceTimersByTimeAsync(MAP_MEASURE_MS + 1000);
      const last = map.frame();
      await vi.advanceTimersByTimeAsync(1000);
      expect(map.frame()).toBe(last);
      fixture.destroy();
    });

    it('stays still before the map is idle', async () => {
      const { fixture, map } = setup({ objects: '5', points: '10' });
      const first = map.frame();
      await vi.advanceTimersByTimeAsync(1000);
      expect(map.frame()).toBe(first);
      fixture.destroy();
    });
  });
});
