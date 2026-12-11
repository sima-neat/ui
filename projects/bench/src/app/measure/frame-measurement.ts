import { CallbackTimer } from './callback-timer';
import { calibrateRefresh, FrameRecorder } from './frame-recorder';
import { type FrameStats, frameStats, percentile } from './stats';

/** What a page says when it gets too few frames to measure by. */
export const NO_FRAMES =
  'Too few frames came to measure by: a hidden tab, or a browser without a display.';

/** How long a page settles (and calibrates the refresh) before it measures, and measures. */
export const WARMUP_MS = 2000;
export const MEASURE_MS = 10_000;

/** What a measurement found: the frames shown and the script each frame ran. */
export interface FrameResult {
  readonly hz: number;
  /** The frames the page showed while it drew its load. */
  readonly frames: FrameStats;
  /** Each frame's script in its animation-frame callbacks (the page's draw and what it starts), ms. */
  readonly script: { readonly p50: number; readonly p95: number; readonly worst: number };
}

/** What `FrameMeasurement` tells its page: the result with the refresh interval it was judged by, or none. */
export interface FrameMeasurementHandlers {
  readonly onResult: (result: FrameResult, intervalMs: number) => void;
  /** Too few frames came to calibrate on: a hidden tab, or a browser without a display. */
  readonly onNoFrames: () => void;
}

/**
 * The measurement the bench's single-load pages share (the bird's-eye view, the map): after a
 * warm-up that calibrates the refresh it records the frames shown for `measureMs` and each
 * frame's script in its animation-frame callbacks, timed from outside through
 * `requestAnimationFrame`, so nothing of the kit's is reached into. A raw-browser-API unit: no
 * Angular, no signals. A page starts it before it starts the frames it drives, so the timer wraps
 * them, and disposes it when the page goes.
 */
export class FrameMeasurement {
  private readonly recorder = new FrameRecorder({ capacity: 4096 });
  private readonly timer = new CallbackTimer(window);
  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  constructor(
    private readonly warmupMs = WARMUP_MS,
    private readonly measureMs = MEASURE_MS,
  ) {}

  start({ onResult, onNoFrames }: FrameMeasurementHandlers): void {
    this.timer.install();
    this.recorder.start();
    let from = 0;
    let refresh: ReturnType<typeof calibrateRefresh> | null = null;
    this.timers.push(
      setTimeout(() => {
        try {
          refresh = calibrateRefresh(this.recorder.between(0, this.recorder.mark()));
        } catch {
          // No frames, or too few to calibrate on.
          this.dispose();
          onNoFrames();
          return;
        }
        from = this.recorder.mark();
        this.timer.reset();
      }, this.warmupMs),
      setTimeout(() => {
        if (!refresh) return;
        const phase = this.recorder.between(from, this.recorder.mark());
        const script = Float64Array.from(this.timer.results()).sort();
        this.dispose();
        onResult(
          {
            hz: refresh.hz,
            frames: frameStats(phase.deltas, phase.windowMs, refresh.intervalMs),
            script: script.length
              ? {
                  p50: percentile(script, 50),
                  p95: percentile(script, 95),
                  worst: script[script.length - 1],
                }
              : { p50: 0, p95: 0, worst: 0 },
          },
          refresh.intervalMs,
        );
      }, this.warmupMs + this.measureMs),
    );
  }

  /** Stops the recording and the timer and cancels what is still to come. Safe to call twice. */
  dispose(): void {
    this.timers.forEach(clearTimeout);
    this.timers.length = 0;
    this.recorder.stop();
    this.timer.uninstall();
  }
}

/** A result in a line: the frames shown and the script each frame ran. */
export function describeResult({ hz, frames, script }: FrameResult): string {
  const ms = (value: number) => value.toFixed(1);
  return (
    `${frames.fps.toFixed(1)} fps at ${hz} Hz, frame p95 ${ms(frames.p95)} ms, ` +
    `${frames.dropped} dropped, script p50 ${ms(script.p50)} / p95 ${ms(script.p95)} / ` +
    `worst ${ms(script.worst)} ms`
  );
}
