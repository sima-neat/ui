import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  NeatMap,
  type NeatMapBasemap,
  type NeatMapFrame,
  type NeatMapRoute,
  type NeatMapTerrain,
} from '@sima-palette/ui/map';
import {
  describeResult,
  type FrameResult,
  FrameMeasurement,
  NO_FRAMES,
  WARMUP_MS,
} from '../measure/frame-measurement';
import { tierOf, type Tier } from '../measure/stats';
import { type LoadQuery, loadSizeOf } from '../measure/load-size';
import { MAP_FLIGHT, MAP_TERRAIN, MAP_TILES, MAX_PITCH, AREA_CENTER } from '../synth/map-flight';
import { MAP_LOAD, MapLoad } from '../synth/map-load';
import { MAP_ROUTE } from '../synth/map-route';

/**
 * The bench's route after `seconds`: a new object each time, its path the same array, its progress
 * moving, or held halfway for a still one.
 */
const routeAt = (seconds: number, still: boolean): NeatMapRoute => ({
  id: 'bench',
  lonLat: MAP_ROUTE.lonLat,
  progress: still ? MAP_ROUTE.meters / 2 : MAP_ROUTE.progressAt(seconds),
});

/** What the page says when the map never finished loading its tiles, fonts and style. */
export const MAP_NOT_IDLE =
  'The map did not become idle: no WebGL, or tiles that did not load. Nothing was measured.';

/** How long the page waits for the map's first load, and how often it looks. */
export const MAP_IDLE_TIMEOUT_MS = 30_000;
const IDLE_POLL_MS = 100;

/** How long the page records frames: the whole flight, once. */
export const MAP_MEASURE_MS = MAP_FLIGHT.durationMs;

/** What the map's measurement found, as the page shows it and `benchMap` holds it. */
export interface MapBenchResult extends FrameResult {
  /** The bench's verdict on the frames shown: p95 within 1.25 refresh intervals, at most 5 % dropped. */
  readonly tier: Tier;
  /** The tilt in degrees the page held throughout (`?tilt=`), or null for the flight's own. */
  readonly tilt: number | null;
  /** Whether the map drew the showcase's terrain (`?terrain=1`). */
  readonly terrain: boolean;
  /** Whether the objects stood tilted to the terrain's slope (`?slope=1` with `?terrain=1`). */
  readonly slope: boolean;
  /**
   * The bench's route the map drew: `moving` (`?route=1`), its progress given anew at 20 Hz;
   * `still` (`?route=still`), given anew as often with its progress held; null for none.
   */
  readonly route: BenchRoute | null;
}

/** What `benchMap` holds when the page could not measure: why, as the page says it. */
export interface MapBenchFailure {
  readonly error: string;
}

declare global {
  interface Window {
    /** The map's measurement once it is done (`page.waitForFunction` waits for it). */
    benchMap?: MapBenchResult | MapBenchFailure;
  }
}

const BASEMAPS: readonly NeatMapBasemap[] = ['full', 'quiet', 'none'];

/** The look from the page's query (`basemap`), `full` where it says none or nonsense. */
export function basemapOf(query: { get(name: string): string | null }): NeatMapBasemap {
  const value = query.get('basemap');
  return BASEMAPS.find((look) => look === value) ?? 'full';
}

/**
 * The tilt the query holds the whole flight at (`tilt`, degrees), or null for the flight's own: a
 * finite number from 0 to the flight's maximum is taken, anything else, or nothing, is ignored.
 */
export function tiltOf(query: { get(name: string): string | null }): number | null {
  const text = query.get('tilt');
  const value = text === null || text.trim() === '' ? Number.NaN : Number(text);
  return Number.isFinite(value) && value >= 0 && value <= MAX_PITCH ? value : null;
}

/** Whether the query asks for the showcase's terrain: `terrain=1`, and nothing else. */
export function terrainOf(query: { get(name: string): string | null }): boolean {
  return query.get('terrain') === '1';
}

/**
 * Whether the query asks for the objects tilted to the terrain's slope (`terrain.objects`
 * `slope`): `slope=1` with the terrain, and nothing else.
 */
export function slopeOf(query: { get(name: string): string | null }): boolean {
  return terrainOf(query) && query.get('slope') === '1';
}

/** How the bench's route is driven: its progress moving, or held still. */
export type BenchRoute = 'moving' | 'still';

/**
 * The bench's route the query asks for (`MAP_ROUTE`): `route=1` a moving one, `route=still` one
 * held still, null for anything else.
 */
export function routeOf(query: { get(name: string): string | null }): BenchRoute | null {
  const route = query.get('route');
  return route === '1' ? 'moving' : route === 'still' ? 'still' : null;
}

/**
 * The data load the query asks for, or null for none: a page whose query names `objects` or
 * `points` draws that load (the other at the budget's, `MAP_LOAD`), a page that names neither draws
 * the base map alone.
 */
export function mapLoadOf(query: LoadQuery): MapLoad | null {
  if (query.get('objects') === null && query.get('points') === null) return null;
  return new MapLoad(1, loadSizeOf(query, MAP_LOAD));
}

/**
 * The map's measured page: `neat-map` filling the window over the bench's tiles, its four view
 * models written once a frame along `MAP_FLIGHT`. It first waits until the map is idle (loaded
 * and drawn), so the tiles' first load is not measured as frames, then, as the bird's-eye view's
 * page does, warms up and records the whole flight's frames (`MAP_MEASURE_MS`) and each frame's
 * script in its animation-frame callbacks; the warm-up holds the flight's first pose, and the
 * flight starts with the measurement. With `?objects=` or `?points=` the map also draws a seeded
 * data load over the flight's area (`MapLoad`: objects driving about and radar returns, at 20 Hz
 * from a timer outside Angular, as the bird's-eye view's page feeds its own), from the start of the
 * measurement. The result shows on the page and as `window.benchMap` for
 * the harness (`harness/map-budget.mjs`). `?basemap=` picks the look, `?tilt=` holds the pitch at
 * that many degrees (up to the flight's 60) at every pose, and `?terrain=1` draws the showcase's
 * terrain under it all (its mesh only while tilted, as the map draws it), its objects tilted to
 * its slope with `?slope=1`. `?route=1` draws the bench's route (`MAP_ROUTE`), its progress given
 * anew with the load's frames at 20 Hz, its path the same array; `?route=still` gives it as often
 * with its progress held, so the line is drawn but never recolored.
 */
@Component({
  selector: 'bench-map-host',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./host.css', './map-host.css'],
  template: `
    <neat-map
      [tiles]="tiles"
      [basemap]="basemap"
      [terrain]="terrain"
      label="The showcase's area, flown over"
      [center]="center()"
      [zoom]="zoom()"
      [bearing]="bearing()"
      [pitch]="pitch()"
      [frame]="frame()"
      [routes]="routes()"
    />
    <output class="map-result">{{ result() }}</output>
  `,
})
export class MapHost {
  /** The page's query, which picks the look, the tilt and the load. */
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly tiles = MAP_TILES;
  protected readonly basemap = basemapOf(this.query);
  private readonly withTerrain = terrainOf(this.query);
  private readonly withSlope = slopeOf(this.query);
  protected readonly terrain: NeatMapTerrain | null = !this.withTerrain
    ? null
    : this.withSlope
      ? { ...MAP_TERRAIN, objects: 'slope' }
      : MAP_TERRAIN;
  private readonly start = MAP_FLIGHT.viewAt(0);
  protected readonly center = signal<{ lat: number; lon: number }>({ ...AREA_CENTER });
  protected readonly zoom = signal(this.start.zoom);
  protected readonly bearing = signal(0);
  private readonly tilt = tiltOf(this.query);
  protected readonly pitch = signal(this.tilt ?? this.start.pitch);
  protected readonly result = signal('Loading the map…');
  private readonly load = mapLoadOf(this.query);
  protected readonly frame = signal<NeatMapFrame | null>(this.load?.frameAt(0) ?? null);
  private readonly withRoute = routeOf(this.query);
  protected readonly routes = signal<readonly NeatMapRoute[]>(
    this.withRoute ? [routeAt(0, this.withRoute === 'still')] : [],
  );

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const measurement = new FrameMeasurement(WARMUP_MS, MAP_MEASURE_MS);
    let look: ReturnType<typeof setInterval> | undefined;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let feed: ReturnType<typeof setInterval> | undefined;
    let flying = false;
    // The flight's start on the frames' clock: set by the first frame, one warm-up later.
    let from: number | undefined;
    const fail = (error: string) => {
      this.result.set(error);
      window.benchMap = { error };
    };

    const fly: FrameRequestCallback = (now) => {
      if (!flying) return;
      from ??= now + WARMUP_MS;
      const view = MAP_FLIGHT.viewAt(Math.max(0, now - from));
      this.center.set(view.center);
      this.zoom.set(view.zoom);
      this.bearing.set(view.bearing);
      this.pitch.set(this.tilt ?? view.pitch);
      frame = requestAnimationFrame(fly);
    };
    const stop = () => {
      flying = false;
      clearInterval(feed);
      cancelAnimationFrame(frame);
    };

    afterNextRender(() => {
      const map = host.querySelector('neat-map');
      this.result.set('Loading the map…');
      look = setInterval(() => {
        // Idle is a drawn map (its canvas) that is not busy: `aria-busy` is absent once the base
        // map is loaded and drawn, but also before the map has started loading, hence the canvas.
        if (!map || map.hasAttribute('aria-busy') || !map.querySelector('canvas')) return;
        clearInterval(look);
        clearTimeout(giveUp);
        this.result.set('Measuring…');
        measurement.start({
          onNoFrames: () => {
            stop();
            fail(NO_FRAMES);
          },
          onResult: (result, intervalMs) => {
            stop();
            const whole: MapBenchResult = {
              ...result,
              tier: tierOf(result.frames, intervalMs),
              tilt: this.tilt,
              terrain: this.withTerrain,
              slope: this.withSlope,
              route: this.withRoute,
            };
            window.benchMap = whole;
            this.result.set(`${describeResult(whole)}, ${whole.tier}`);
          },
        });
        if (this.load || this.withRoute) {
          const load = this.load;
          const route = this.withRoute;
          const started = performance.now();
          feed = setInterval(() => {
            const seconds = (performance.now() - started) / 1000;
            if (load) this.frame.set(load.frameAt(seconds));
            if (route) this.routes.set([routeAt(seconds, route === 'still')]);
          }, 1000 / MAP_LOAD.hz);
        }
        flying = true;
        frame = requestAnimationFrame(fly);
      }, IDLE_POLL_MS);
      giveUp = setTimeout(() => {
        clearInterval(look);
        fail(MAP_NOT_IDLE);
      }, MAP_IDLE_TIMEOUT_MS);
    });
    inject(DestroyRef).onDestroy(() => {
      clearInterval(look);
      clearTimeout(giveUp);
      stop();
      measurement.dispose();
    });
  }
}
