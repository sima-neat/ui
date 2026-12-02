/*
 * The gauge's closing motions as a function of time. Once a measurement ends, the value arc drains
 * to min and one of four motions marks the result. `finishFrame` says what the gauge shows a given
 * time after the result came; it knows no Angular and no DOM. Internal but for `NeatGaugeFinish`
 * and `NEAT_GAUGE_FINISHES`, which the entry exports.
 */
import { NEAT_EASINGS } from '@sima-palette/ui';

/**
 * How a gauge marks its result once the measurement ends. `settle` drains the arc and shows the
 * label; `thin` also thins the track, enlarges the figure with its unit and shows the figure in the
 * result color; `lap` drains the arc faster and sends one bright sweep around the track into a pop
 * of the figure with its unit; `thin-lap` thins the track while it does that.
 */
export type NeatGaugeFinish = 'settle' | 'thin' | 'lap' | 'thin-lap';

/**
 * The names of the gauge's closing motions, from the quietest to the liveliest: `settle`, `thin`,
 * `lap` and `thin-lap`. For a control that lets a reader pick one.
 */
export const NEAT_GAUGE_FINISHES: readonly NeatGaugeFinish[] = [
  'settle',
  'thin',
  'lap',
  'thin-lap',
];

/** The track's stroke width, in viewBox units. */
export const TRACK_WIDTH = 14;
/** The track's stroke width once thinned. */
export const THIN_WIDTH = 3;
/** The track's outer edge: the radius of its middle plus half its width stays here as it thins. */
export const OUTER_RADIUS = 87;

/** What the gauge shows `ms` after the result came, for a value arc that stood at `from`. */
export interface FinishFrame {
  /** The value arc's end, a share of the gauge track (0 = min). */
  readonly arc: number;
  /** The track's and the arcs' stroke width, viewBox units. */
  readonly width: number;
  /** Their radius: `OUTER_RADIUS - width / 2`. */
  readonly radius: number;
  /** The sweep's ends, shares of the gauge track, or null while there is none. */
  readonly sweep: { readonly from: number; readonly to: number; readonly opacity: number } | null;
  /** The reading's scale. */
  readonly scale: number;
  /** Whether the figure shows in the result color. */
  readonly colored: boolean;
  /** The label's opacity, 0 to 1. */
  readonly label: number;
  /** Whether nothing moves any more. */
  readonly done: boolean;
}

const easeInOut = NEAT_EASINGS['ease-in-out'];
const easeOut = NEAT_EASINGS['ease-out'];
const square = (t: number): number => t * t;

/** The sweep's length, as a share of the gauge track (70 of 270 degrees). */
const SWEEP_LENGTH = 70 / 270;
/** How long the sweep's tail takes to run into the end after its head has landed. */
const TAIL_MS = 180;
/** How long the reading's pop takes, and how early it starts before the sweep ends. */
const POP_MS = 450;
const POP_LEAD_MS = 30;
const LAP_LABEL_MS = 250;

interface Timing {
  /** The drain's length, its curve, and how long the thinning takes and when it starts. */
  readonly drain: number;
  readonly drainCurve: (t: number) => number;
  readonly thin: { readonly start: number; readonly ms: number } | null;
  /** How long the sweep takes to run around, null for the motions that have none. */
  readonly lap: number | null;
  /**
   * The reading's growth to 1.1 and when it takes the result color, for the motions without a
   * pop.
   */
  readonly grow: { readonly start: number; readonly ms: number; readonly colorAt: number } | null;
}

const TIMINGS: Readonly<Record<NeatGaugeFinish, Timing>> = {
  settle: { drain: 700, drainCurve: easeInOut, thin: null, lap: null, grow: null },
  thin: {
    drain: 700,
    drainCurve: easeInOut,
    thin: { start: 100, ms: 800 },
    lap: null,
    grow: { start: 300, ms: 500, colorAt: 450 },
  },
  lap: { drain: 600, drainCurve: square, thin: null, lap: 420, grow: null },
  'thin-lap': { drain: 600, drainCurve: square, thin: { start: 0, ms: 800 }, lap: 470, grow: null },
};

/** How far `ms` is through the span that starts at `start` and takes `length`, held to 0 to 1. */
function progress(ms: number, start: number, length: number): number {
  if (ms <= start) return 0;
  if (length <= 0) return 1;
  return Math.min(1, (ms - start) / length);
}

/** The reading's pop: up past its rest and back to 1.04, as the sweep lands. */
const pop = (x: number): number => 1 + 0.11 * Math.sin(Math.PI * x) + 0.04 * easeOut(x);

/** The sweep's frame, or null before it starts and after it has faded. */
function sweepFrame(
  ms: number,
  start: number,
  length: number,
  drain: number,
  from: number,
): FinishFrame['sweep'] {
  if (ms < start) return null;
  const end = start + length;
  if (ms <= end) {
    // The head leaves min at the speed the drain hit it, then speeds up to full speed at the end.
    const speed = Math.min(0.9, ((2 * from) / drain) * length);
    const u = progress(ms, start, length);
    const head = speed * u + (1 - speed) * u * u;
    return { from: Math.max(0, head - SWEEP_LENGTH), to: head, opacity: 1 };
  }
  if (ms > end + TAIL_MS) return null;
  const q = progress(ms, end, TAIL_MS);
  return { from: 1 - SWEEP_LENGTH + SWEEP_LENGTH * easeOut(q), to: 1, opacity: 1 - q };
}

/**
 * What the gauge shows `ms` after the result came, for a value arc that stood at `from` (a share
 * of the gauge track, from 0 to 1: the caller holds it to that, `finishFrame` does not clamp it).
 * `ms` of `Infinity` is the rest state, which reduced motion shows.
 */
export function finishFrame(finish: NeatGaugeFinish, ms: number, from: number): FinishFrame {
  const t = TIMINGS[finish];
  // An arc that is already at min has nothing to drain, so a sweep starts at once.
  const drain = from === 0 ? 0 : t.drain;
  const arc = from * (1 - t.drainCurve(progress(ms, 0, drain)));

  const width = t.thin
    ? TRACK_WIDTH - (TRACK_WIDTH - THIN_WIDTH) * easeOut(progress(ms, t.thin.start, t.thin.ms))
    : TRACK_WIDTH;
  const radius = OUTER_RADIUS - width / 2;

  if (t.lap === null) {
    // settle and thin
    const { grow } = t;
    const end = Math.max(t.drain, t.thin ? t.thin.start + t.thin.ms : 0);
    return {
      arc,
      width,
      radius,
      sweep: null,
      scale: grow ? 1 + 0.1 * easeOut(progress(ms, grow.start, grow.ms)) : 1,
      colored: grow !== null && ms >= grow.colorAt,
      label: progress(ms, 200, 400),
      done: ms >= end,
    };
  }

  const popStart = drain + t.lap - POP_LEAD_MS;
  return {
    arc,
    width,
    radius,
    sweep: sweepFrame(ms, drain, t.lap, t.drain, from),
    scale: pop(progress(ms, popStart, POP_MS)),
    colored: ms >= popStart,
    label: t.thin ? progress(ms, 200, 400) : progress(ms, popStart, LAP_LABEL_MS),
    done: ms >= Math.max(drain + t.lap + TAIL_MS, popStart + POP_MS),
  };
}
