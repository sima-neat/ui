import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { type NeatBevFrame, NeatBev } from '@sima-palette/ui/bev';
import {
  describeResult,
  type FrameResult,
  FrameMeasurement,
  MEASURE_MS,
  NO_FRAMES,
  WARMUP_MS,
} from '../measure/frame-measurement';
import { ActivatedRoute } from '@angular/router';
import { BEV_LOAD, BevLoad, type BevLoadSize } from '../synth/bev-load';

/** How long the page settles (and calibrates the refresh) before it measures, and measures. */
export const BEV_WARMUP_MS = WARMUP_MS;
export const BEV_MEASURE_MS = MEASURE_MS;

/** What the bird's-eye view's measurement found, as the page shows it and `benchBev` holds it. */
export type BevBenchResult = FrameResult;

declare global {
  interface Window {
    /** The bird's-eye view's measurement once it is done (`page.waitForFunction` waits for it). */
    benchBev?: BevBenchResult;
  }
}

/**
 * The bird's-eye view's measured page (its budget, `BEV_LOAD`): `neat-bev` filling the
 * window, fed 100 moving objects, 30,000 lidar returns, 4 lines and a 128 × 128 grid at 20 Hz.
 * After a warm-up that calibrates the refresh it measures for ten seconds: the frames shown (the
 * bench's frame recorder and statistics) and each frame's script time in its animation-frame
 * callbacks, timed from outside through `requestAnimationFrame`, so nothing of the kit's is
 * reached into. The result shows on the page and as `window.benchBev` for the harness.
 * `?objects=` and `?points=` change the load's size, to find which part of it a cost comes from.
 */
@Component({
  selector: 'bench-bev-host',
  imports: [NeatBev],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./host.css', './bev-host.css'],
  template: `
    <neat-bev class="view" [frame]="frame()" [range]="range" />
    <output class="bev-result">{{ result() }}</output>
  `,
})
export class BevHost {
  protected readonly range = BEV_LOAD.range;
  private readonly load = new BevLoad(1, loadSize(inject(ActivatedRoute).snapshot.queryParamMap));
  protected readonly frame = signal<NeatBevFrame>(this.load.frameAt(0));
  protected readonly result = signal('Measuring…');

  constructor() {
    const measurement = new FrameMeasurement();
    let feed: ReturnType<typeof setInterval> | undefined;
    afterNextRender(() => {
      const started = performance.now();
      feed = setInterval(
        () => this.frame.set(this.load.frameAt((performance.now() - started) / 1000)),
        1000 / BEV_LOAD.hz,
      );
      measurement.start({
        onNoFrames: () => this.result.set(NO_FRAMES),
        onResult: (result) => {
          clearInterval(feed);
          window.benchBev = result;
          this.result.set(describeResult(result));
        },
      });
    });
    inject(DestroyRef).onDestroy(() => {
      clearInterval(feed);
      measurement.dispose();
    });
  }
}

/** The load's size from the page's query (`objects`, `points`), the budget's where it says none. */
export function loadSize(query: { get(name: string): string | null }): BevLoadSize {
  const count = (name: keyof BevLoadSize): number => {
    const value = Number(query.get(name) ?? Number.NaN);
    return Number.isInteger(value) && value >= 0 ? value : BEV_LOAD[name];
  };
  return { objects: count('objects'), points: count('points') };
}
