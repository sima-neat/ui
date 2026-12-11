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
import { NeatMap, type NeatMapBasemap } from '@sima-palette/ui/map';
import {
  describeResult,
  type FrameResult,
  FrameMeasurement,
  NO_FRAMES,
  WARMUP_MS,
} from '../measure/frame-measurement';
import { tierOf, type Tier } from '../measure/stats';
import { MAP_FLIGHT, MAP_TILES, OSTRING } from '../synth/map-flight';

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
 * The map's measured page: `neat-map` filling the window over the bench's tiles, its four view
 * models written once a frame along `MAP_FLIGHT`. It first waits until the map is idle (loaded
 * and drawn), so the tiles' first load is not measured as frames, then, as the bird's-eye view's
 * page does, warms up and records the whole flight's frames (`MAP_MEASURE_MS`) and each frame's script in its
 * animation-frame callbacks; the warm-up holds the flight's first pose, and the flight starts
 * with the measurement. The result shows on the page and
 * as `window.benchMap` for the harness (`harness/map-budget.mjs`). `?basemap=` picks the look.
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
      label="The Ostring in Karlsruhe, flown over"
      [center]="center()"
      [zoom]="zoom()"
      [bearing]="bearing()"
      [pitch]="pitch()"
    />
    <output class="map-result">{{ result() }}</output>
  `,
})
export class MapHost {
  protected readonly tiles = MAP_TILES;
  protected readonly basemap = basemapOf(inject(ActivatedRoute).snapshot.queryParamMap);
  private readonly start = MAP_FLIGHT.viewAt(0);
  protected readonly center = signal<{ lat: number; lon: number }>({ ...OSTRING });
  protected readonly zoom = signal(this.start.zoom);
  protected readonly bearing = signal(0);
  protected readonly pitch = signal(0);
  protected readonly result = signal('Loading the map…');

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const measurement = new FrameMeasurement(WARMUP_MS, MAP_MEASURE_MS);
    let look: ReturnType<typeof setInterval> | undefined;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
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
      this.pitch.set(view.pitch);
      frame = requestAnimationFrame(fly);
    };
    const stop = () => {
      flying = false;
      cancelAnimationFrame(frame);
    };

    afterNextRender(() => {
      const map = host.querySelector('neat-map');
      this.result.set('Loading the map…');
      look = setInterval(() => {
        // Idle is a drawn map (its canvas) that is not busy: `aria-busy` is absent once everything
        // is loaded, but also before the map has started loading, hence the canvas.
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
            const whole: MapBenchResult = { ...result, tier: tierOf(result.frames, intervalMs) };
            window.benchMap = whole;
            this.result.set(`${describeResult(whole)}, ${whole.tier}`);
          },
        });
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
