/*
 * The gauge's closing motion, played: the frames of `finishFrame` written into the gauge's
 * elements on the kit's frame loop, outside change detection, and the way back to measuring. It
 * knows no Angular; it writes only attributes and the reading's and label's inline `transform` and
 * `opacity`. Internal.
 */
import { NEAT_EASINGS, ɵFrameLoop, type ɵFrameClock } from '@sima-palette/ui';
import { arcPath } from './arc';
import {
  finishFrame,
  OUTER_RADIUS,
  TRACK_WIDTH,
  type FinishFrame,
  type NeatGaugeFinish,
} from './finish';

/** The elements a closing motion writes; the gauge's template renders them. */
export interface FinishTargets {
  /** The gauge track: its `d` and `stroke-width`. */
  readonly track: SVGPathElement;
  /** The value arc: its `d` and `stroke-width`, from `show` until `measure`. */
  readonly value: SVGPathElement;
  /** The bright sweep: its `d`, `stroke-width` and `opacity`. */
  readonly sweep: SVGPathElement;
  /** The figure and its unit: their inline `transform`, `translate(-50%, -50%) scale(s)`. */
  readonly reading: HTMLElement;
  /** The result's label: its inline `opacity`. */
  readonly label: HTMLElement;
  /** The gauge's host: `data-result-shown` while the result shows in the result color. */
  readonly host: HTMLElement;
}

/** What a closing motion runs by: its clock, the document whose visibility it follows. */
export interface FinishMotionHost {
  readonly clock: ɵFrameClock;
  readonly document: Document;
  /** Whether the user asked for reduced motion: the motion then shows its rest state at once. */
  readonly reduced: () => boolean;
}

/** What the gauge shows now, so a new motion or the way back starts from it. */
interface Shown {
  readonly arc: number;
  readonly width: number;
  readonly scale: number;
  readonly label: number;
  readonly colored: boolean;
}

type Phase =
  | { readonly kind: 'still' }
  | {
      readonly kind: 'finish';
      readonly finish: NeatGaugeFinish;
      readonly from: number;
      readonly startedAt: number;
      /** What showed when it started, carried into its frames so that none jumps. */
      readonly carried: Shown;
      readonly start: FinishFrame;
      readonly rest: FinishFrame;
    }
  | { readonly kind: 'measure'; readonly startedAt: number; readonly fromWidth: number };

/** The measuring look: the whole track, no result. */
const MEASURING: Shown = { arc: 0, width: TRACK_WIDTH, scale: 1, label: 0, colored: false };

/** How long the track takes to thicken back, and a carried value to ease to a new motion's. */
const EASE_BACK_MS = 300;
const easeOut = NEAT_EASINGS['ease-out'];

/**
 * A value carried from what showed into a new motion that goes from `start` to `rest`. Where it
 * lies on the motion's way, it is held until the motion passes it (a thinned track does not
 * thicken back to thin again); otherwise it eases to the motion's own `next` over 300 ms.
 */
function carry(shown: number, next: number, start: number, rest: number, ms: number): number {
  if ((shown - start) * (rest - shown) >= 0) {
    return rest < start ? Math.min(shown, next) : Math.max(shown, next);
  }
  return shown + (next - shown) * easeOut(Math.min(1, ms / EASE_BACK_MS));
}

/** A number short enough for an attribute or a style, without float noise. */
const round = (value: number): number => Math.round(value * 1e4) / 1e4;

/**
 * The closing motion of a gauge's result phase: `show` plays one of the four motions from the
 * value arc's share, `measure` goes back to measuring. Frames run one at a time while something
 * moves, never while the page is hidden; back in view, a frame shows the clock's moment.
 */
export class FinishMotion {
  private phase: Phase = { kind: 'still' };
  private shown: Shown = MEASURING;
  private readonly frames: ɵFrameLoop;

  constructor(
    private readonly host: FinishMotionHost,
    private readonly targets: FinishTargets,
  ) {
    this.frames = new ɵFrameLoop(
      host,
      () => this.frame(),
      () => this.phase.kind !== 'still',
    );
  }

  /** The result came: run `finish` from the value arc's share `from` (0 to 1). */
  show(finish: NeatGaugeFinish, from: number): void {
    if (this.host.reduced()) {
      this.phase = { kind: 'still' };
      this.write(finishFrame(finish, Infinity, from));
      return;
    }
    this.phase = {
      kind: 'finish',
      finish,
      from,
      startedAt: this.host.clock.now(),
      carried: this.shown,
      start: finishFrame(finish, 0, from),
      rest: finishFrame(finish, Infinity, from),
    };
    this.frame();
    this.frames.start();
  }

  /**
   * Back to measuring: the sweep, the reading's scale, the label and the result color go at once,
   * and the track thickens back to its whole width over 300 ms (ease-out) from the width it has.
   * The value arc's `d` is the gauge's again.
   */
  measure(): void {
    const fromWidth = this.shown.width;
    this.shown = { ...MEASURING, width: fromWidth };
    const { value, sweep } = this.targets;
    value.setAttribute('stroke-width', String(TRACK_WIDTH));
    sweep.setAttribute('d', '');
    sweep.setAttribute('opacity', '0');
    this.writeReading(MEASURING);
    if (this.host.reduced() || fromWidth === TRACK_WIDTH) {
      this.phase = { kind: 'still' };
      this.writeTrack(TRACK_WIDTH);
      return;
    }
    this.phase = { kind: 'measure', startedAt: this.host.clock.now(), fromWidth };
    this.frame();
    this.frames.start();
  }

  /** The share the value arc shows now, for a result that restarts the motion. */
  get arc(): number {
    return this.shown.arc;
  }

  /** Cancels the frame waiting and stops following the page's visibility. */
  destroy(): void {
    this.frames.destroy();
  }

  private frame(): void {
    const phase = this.phase;
    if (phase.kind === 'still') return;
    const ms = this.host.clock.now() - phase.startedAt;
    if (phase.kind === 'measure') {
      const p = Math.min(1, ms / EASE_BACK_MS);
      this.writeTrack(phase.fromWidth + (TRACK_WIDTH - phase.fromWidth) * easeOut(p));
      if (p === 1) this.phase = { kind: 'still' };
      return;
    }
    const f = finishFrame(phase.finish, ms, phase.from);
    const { carried, start, rest } = phase;
    const width = carry(carried.width, f.width, start.width, rest.width, ms);
    this.write({
      ...f,
      width,
      radius: OUTER_RADIUS - width / 2,
      scale: carry(carried.scale, f.scale, start.scale, rest.scale, ms),
      label: carry(carried.label, f.label, start.label, rest.label, ms),
      colored: f.colored || (carried.colored && rest.colored),
    });
    if (f.done && ms >= EASE_BACK_MS) this.phase = { kind: 'still' };
  }

  /** Writes a frame of a motion into the targets. */
  private write(f: FinishFrame): void {
    const { value, sweep } = this.targets;
    this.writeTrack(f.width);
    value.setAttribute('d', arcPath(0, f.arc, f.radius));
    value.setAttribute('stroke-width', String(round(f.width)));
    sweep.setAttribute('d', f.sweep ? arcPath(f.sweep.from, f.sweep.to, f.radius) : '');
    sweep.setAttribute('opacity', String(f.sweep ? round(f.sweep.opacity) : 0));
    // The sweep is one unit wider than the track it runs along.
    sweep.setAttribute('stroke-width', String(round(f.width + 1)));
    this.writeReading(f);
    this.shown = f;
  }

  /** The track at `width`, its outer edge where the whole track's is. */
  private writeTrack(width: number): void {
    const { track } = this.targets;
    track.setAttribute('d', arcPath(0, 1, OUTER_RADIUS - width / 2));
    track.setAttribute('stroke-width', String(round(width)));
    this.shown = { ...this.shown, width };
  }

  /** The reading's scale about its center, the label's opacity and the result color. */
  private writeReading({ scale, label, colored }: Shown): void {
    const { reading, host } = this.targets;
    reading.style.transform = `translate(-50%, -50%) scale(${round(scale)})`;
    this.targets.label.style.opacity = String(round(label));
    host.toggleAttribute('data-result-shown', colored);
  }
}
