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
} from './map-host';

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
    expect(map.tiles()).toBe('map/karlsruhe-ostring.pmtiles');
    expect(map.interactive()).toBe(false);
    fixture.destroy();
  });

  it('takes the full look where the query names none or nonsense', () => {
    expect(basemapOf({ get: () => null })).toBe('full');
    expect(basemapOf({ get: () => 'pretty' })).toBe('full');
    expect(basemapOf({ get: () => 'none' })).toBe('none');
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
});
