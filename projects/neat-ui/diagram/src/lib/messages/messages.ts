import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  NgZone,
  type Signal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { neatThemeColors, ɵseriesTokenName } from '@sima-palette/ui';
import { MUTED_TOKEN } from '../drawing';
import { DIAGRAM_MESSAGES_CONTEXT, DOT_FRAME_PROBE, type MessagesEdge } from './context';
import { DotCanvas, type DotMark } from './dot-canvas';
import {
  chainOf,
  type Dot,
  DotEvery,
  DotModel,
  dotRadius,
  MAX_DOTS,
  type NeatDiagramMessageStep,
  travelTime,
} from './dot-model';
import { EdgeGeometry } from './edge-geometry';
import { EdgeRates, sumHistories } from './rates';

/** How the layer animates its dots: tuning only, the numbers count every message regardless. */
export interface NeatDiagramMessageSettings {
  /** How fast a dot moves along any edge, in diagram units per second: a long edge takes longer. */
  readonly speed: number;
  /** A factor on each dot's radius (which grows with its message's size). */
  readonly size: number;
  /**
   * Messages per dot, a whole number.
   *
   * Each edge shows a dot for every Nth message on it, and 1 is every message. So a busy edge shows
   * gaps instead of a solid band.
   */
  readonly every: number;
}

/** The demo's settings: its median overview edge takes about 1.2 s at this speed. */
export const NEAT_DIAGRAM_MESSAGE_DEFAULTS: NeatDiagramMessageSettings = Object.freeze({
  speed: 270,
  size: 1,
  every: 1,
});

/** An edge's messages and bytes per second over the last second, and its messages per second. */
export interface NeatDiagramEdgeRate {
  readonly msgsPerSec: number;
  readonly bytesPerSec: number;
  /** Messages in each whole second before this one, oldest first, at most the last 60. */
  readonly history: readonly number[];
}

/** How long a message's mark shows at its edge's end under reduced motion. */
export const MARK_MS = 400;

/** How often the rates read are refreshed (about 12 Hz: they still read as live). */
const NUMBERS_MS = 80;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * The dots' colors, by color number (0 the muted color of an edge without a series, 1 to 8 the
 * series): the tokens `lineColor` in drawing.ts draws the edges in, named where those are, so a
 * dot is its edge's color.
 */
const PALETTE_ORDER = ['muted', ...Array.from({ length: 8 }, (_, i) => `series${i + 1}`)];
const PALETTE_TOKENS: Record<string, string> = Object.fromEntries(
  PALETTE_ORDER.map((name, i) => [name, i === 0 ? MUTED_TOKEN : ɵseriesTokenName(i - 1)]),
);

const NO_DOTS: readonly Dot[] = [];

const isSeries = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 8;

/** An edge's dots' color number: the app's choice, else the edge's series as it is drawn. */
function colorOf(edge: MessagesEdge, chosen: unknown): number {
  if (isSeries(chosen)) return chosen;
  return edge.line !== 'ghost' && isSeries(edge.series) ? edge.series : 0;
}

const sameRate = (a: NeatDiagramEdgeRate, b: NeatDiagramEdgeRate) =>
  a.msgsPerSec === b.msgsPerSec && a.bytesPerSec === b.bytesPerSec && a.history === b.history;

/**
 * The messages moving through a diagram, projected into it:
 *
 * ```html
 * <neat-diagram [diagram]="system" label="The demo's system">
 *   <neat-diagram-messages [steps]="steps" [settings]="settings()" />
 * </neat-diagram>
 * ```
 *
 * The app feeds it by id: `push(edgeId, bytes)` for each message on an edge, and
 * `stageMs(nodeId, stage, ms)` for the stage times its step dots take.
 *
 * A message on an edge drawn now is a dot along it, sized by its bytes. It takes as long on its
 * way as the edge's length at `speed`. With `every`, only every Nth message gets a dot. Its color
 * is its edge's, and `colors` picks another series.
 *
 * A step (`steps`, keyed by edge id) is an edge inside a block that no message feeds. A dot
 * arriving at its start goes on along it once the stage's time has passed, and so on along the
 * chain. So the dots inside a block follow its real input and its measured stages. The edges in
 * `passive`, fed edges or steps, end their messages where they enter, and start no steps.
 *
 * `rate(edgeId)` is the edge's messages and bytes per second, and its history, for the notes an
 * app fills. `rate(['a', 'b'])` is their sum, for a note over several edges. It is refreshed at
 * 12 Hz while something reads it.
 *
 * A push counts on any edge of any level, drawn or not, so a level opens with its numbers. The step
 * edges are the exception. They count only while their level is drawn and the page is visible,
 * since it is their dots that count them. An id that is no edge of the diagram is ignored, so the
 * rates' memory stays bounded by the diagram's edges.
 *
 * At most 16 384 dots exist at once, and the oldest are dropped past that. The rates still count
 * every message. A burst, such as 10 000 pushes in one tick, costs the cap's worth of dots, not the
 * burst's. So an app pushes each message as it arrives, and does not sample or drop any to protect
 * the page.
 *
 * All dots are drawn on one canvas over the drawing, at the device's pixel ratio. The canvas is
 * sized to this element's box, which fills the diagram's. The dots scale with the zoom, and lie
 * behind the cards and the edge labels. Dots of edges out of focus fade with them.
 *
 * The frames run only while a dot is on its way. They stop while the page is hidden, and its
 * messages then still count, without dots. Under reduced motion no dot travels: each message shows
 * as a brief mark at its edge's end.
 */
@Component({
  selector: 'neat-diagram-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: '<canvas #canvas></canvas>',
  styleUrl: './messages.css',
})
export class NeatDiagramMessages {
  /** The steps, keyed by edge id: whose stage times each and what follows it. */
  readonly steps = input<Readonly<Record<string, NeatDiagramMessageStep>>>({});
  /**
   * Edges whose messages end where they enter, starting no step dots (a side input): fed edges
   * and steps alike.
   */
  readonly passive = input<readonly string[]>([]);
  /** A series (1 to 8) per edge id for its dots, in place of the edge's own color. */
  readonly colors = input<Readonly<Record<string, number>>>({});
  /**
   * The British spelling of `colors`, kept so apps that bind it keep working; `colors` wins for an
   * edge both name.
   *
   * @deprecated Use `colors`; this name goes in a later release.
   */
  readonly colours = input<Readonly<Record<string, number>>>({});
  /**
   * How the dots animate: speed, size, messages per dot and whether they follow the steps. The
   * rates and counts do not depend on it. Defaults to `NEAT_DIAGRAM_MESSAGE_DEFAULTS`; give the
   * `neat-diagram-animation-settings` panel's model to let the user tune it.
   */
  readonly settings = input<NeatDiagramMessageSettings>(NEAT_DIAGRAM_MESSAGE_DEFAULTS);

  private readonly diagram = inject(DIAGRAM_MESSAGES_CONTEXT);
  private readonly probe = inject(DOT_FRAME_PROBE, { optional: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly canvasElement = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  /** Read again on a scheme change, so the next frame paints the new colors. */
  private readonly theme = neatThemeColors(PALETTE_TOKENS, () => this.host);
  private readonly palette = computed(() => {
    const colors = this.theme();
    return PALETTE_ORDER.map((name) => colors[name]);
  });
  /** Read by the canvas once it has a box to draw in: resolving the colors draws on a canvas. */
  private readonly readPalette = () => this.palette();

  private readonly rates = new EdgeRates();
  /** The rates hear every dot placed, step dots and dots the pool drops included. */
  private readonly model = new DotModel(MAX_DOTS, (edge, atMs, bytes) =>
    this.rates.count(edge, bytes, atMs, this.pushedAt),
  );
  /** When the push under way was made, for the rates: its step dots start later than that. */
  private pushedAt = 0;
  private readonly every = new DotEvery();
  /** The latest stage times, by node and stage. */
  private readonly stages = new Map<string, Map<string, number>>();
  /**
   * Under reduced motion, each drawn edge's latest message, shown at its end: by edge, and in a
   * list for the frames (an array's for-of is optimized away; a Map's iterator would be an object
   * per frame).
   */
  private readonly marks = new Map<string, DotMark>();
  private readonly markList: DotMark[] = [];
  private marksUntil = -Infinity;
  /** Its `matches` is read at each frame, so a setting changed on an open page applies. */
  private readonly motion: MediaQueryList | null =
    typeof matchMedia === 'function' ? matchMedia(REDUCED_MOTION) : null;
  private canvas: DotCanvas | null = null;
  private frame = 0;
  /** The latest time drawn for, so a frame never goes back. */
  private lastNow = -Infinity;
  private destroyed = false;

  /** What the model was last given: the level's key, its chain and travel times. */
  private levelKey: string | null = null;
  private chainGiven: ReadonlyMap<string, readonly string[]> | null = null;
  private travelGiven: ReadonlyMap<string, number> | null = null;

  /** Ticks at 12 Hz while the rates are read (`rate`); each rate signal reads it. */
  private readonly numbers = signal(0);
  private numbersTimer: ReturnType<typeof setInterval> | undefined;
  /** Whether a rate signal was read since the last tick. */
  private numbersRead = false;
  private readonly rateSignals = new Map<string, Signal<NeatDiagramEdgeRate>>();

  /** Each drawn edge's shape, sampled once per layout (a new level value). */
  private readonly geometry = computed(
    () =>
      new Map(
        this.diagram.level().edges.map((edge) => [edge.id, EdgeGeometry.fromPoints(edge.points)]),
      ),
  );
  private readonly speed = computed(() => this.settings().speed);
  private readonly travel = computed(() => {
    const speed = this.speed();
    const travel = new Map<string, number>();
    for (const [id, edge] of this.geometry()) travel.set(id, travelTime(edge.length, speed));
    return travel;
  });
  /** What follows each drawn edge: the steps leaving the node it enters, unless it is passive. */
  private readonly chain = computed(() => {
    const next = chainOf(this.diagram.level().edges, this.steps());
    for (const id of this.passive()) next.delete(id);
    return next;
  });
  private readonly edgeColors = computed(() => {
    const chosen = { ...this.colours(), ...this.colors() };
    return new Map(
      this.diagram
        .level()
        .edges.map((edge) => [
          edge.id,
          colorOf(edge, Object.hasOwn(chosen, edge.id) ? chosen[edge.id] : undefined),
        ]),
    );
  });

  constructor() {
    const stopTransform = this.diagram.onTransform(this.wake);
    let observer: ResizeObserver | null = null;
    // The canvas and the observer once rendered; the listeners outside the zone, as the frames.
    afterNextRender(() =>
      this.zone.runOutsideAngular(() => {
        if (this.destroyed) return;
        this.canvas = new DotCanvas(this.canvasElement().nativeElement, this.host);
        observer = new ResizeObserver((entries) => {
          const box = entries.at(-1)?.borderBoxSize?.[0];
          if (!box) return;
          this.canvas?.size(box.inlineSize, box.blockSize);
          this.wake();
        });
        observer.observe(this.host);
        this.document.addEventListener('visibilitychange', this.visibility);
      }),
    );
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.cancel();
      stopTransform();
      observer?.disconnect();
      this.document.removeEventListener('visibilitychange', this.visibility);
      clearInterval(this.numbersTimer);
      this.numbersTimer = undefined;
      this.model.clear();
    });
  }

  /**
   * A message of `bytes` on `edgeId`, starting at `atMs`.
   *
   * `atMs` is on the `performance.now()` clock: now by default, or a little later to spread a batch
   * received together. The message counts in the edge's rate, and is drawn as a dot while the edge
   * is drawn. A push for a level not drawn only counts.
   *
   * A size that is not a number counts as no bytes. An id that is no edge of the diagram is
   * ignored.
   */
  push(edgeId: string, bytes: number, atMs: number = performance.now()): void {
    if (this.destroyed) return;
    untracked(() => {
      if (!this.diagram.edgeIds().has(edgeId)) return;
      const size = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
      const drawn = this.sync().has(edgeId);
      this.pushedAt = performance.now();
      if (!drawn || this.document.hidden) {
        this.rates.count(edgeId, size, atMs, this.pushedAt);
        return;
      }
      this.every.set(this.settings().every);
      const color = this.edgeColors().get(edgeId) ?? 0;
      this.model.spawn(edgeId, atMs, size, color, this.every.take(edgeId));
      if (this.reduced()) this.mark(edgeId, atMs, size, color);
      this.request();
    });
  }

  /**
   * The time `stage` of `nodeId` takes now, in ms: what a step dot timed by it waits before it
   * starts (`steps`). A time that is not a number, or below 0, forgets the stage's time.
   */
  stageMs(nodeId: string, stage: string, ms: number): void {
    const stages = this.stages.get(nodeId) ?? new Map<string, number>();
    this.stages.set(nodeId, stages);
    if (Number.isFinite(ms) && ms >= 0) stages.set(stage, ms);
    else stages.delete(stage);
  }

  /**
   * `edgeIds`' messages and bytes per second over the last second, and their history.
   *
   * It is refreshed at 12 Hz while something reads it, such as a template or an effect. It is the
   * same signal for the same id or list of ids.
   *
   * Several ids give the sum: the rates added, and the histories added second by second from the
   * newest. So an edge whose messages began later adds nothing before its first second. An id twice
   * counts once. An id that is no edge counts nothing.
   */
  rate(edgeIds: string | readonly string[]): Signal<NeatDiagramEdgeRate> {
    const ids = [...new Set(typeof edgeIds === 'string' ? [edgeIds] : edgeIds)];
    const key = JSON.stringify(ids);
    let rate = this.rateSignals.get(key);
    if (!rate) {
      let summed: ReturnType<typeof sumHistories> | undefined;
      rate = computed(
        () => {
          this.numbers();
          this.numbersWanted();
          const now = performance.now();
          let msgsPerSec = 0;
          let bytesPerSec = 0;
          for (const id of ids) {
            const edge = this.rates.snapshot(id, now);
            msgsPerSec += edge.msgsPerSec;
            bytesPerSec += edge.bytesPerSec;
          }
          summed = sumHistories(
            ids.map((id) => this.rates.history(id, now)),
            summed,
          );
          return { msgsPerSec, bytesPerSec, history: summed.sum };
        },
        { equal: sameRate },
      );
      this.rateSignals.set(key, rate);
    }
    return rate;
  }

  /**
   * Keeps the 12 Hz tick going while the rates are read. A tick nobody read since the last stops
   * it; the tick left the signals stale, so the next read computes afresh and starts it again.
   */
  private numbersWanted(): void {
    this.numbersRead = true;
    if (this.numbersTimer !== undefined || this.destroyed) return;
    this.numbersTimer = this.zone.runOutsideAngular(() =>
      setInterval(() => {
        if (!this.numbersRead) {
          clearInterval(this.numbersTimer);
          this.numbersTimer = undefined;
          return;
        }
        this.numbersRead = false;
        this.numbers.update((n) => n + 1);
      }, NUMBERS_MS),
    );
  }

  /**
   * Gives the model what the level and the inputs say, when they have changed: another level
   * clears the dots (its edges are other edges), the chain and the travel times follow the
   * layout and the settings. Answers the drawn edges' shapes. Called by each push and frame, so
   * a push right after a change of level already goes by the new one.
   */
  private sync(): ReadonlyMap<string, EdgeGeometry> {
    const level = this.diagram.level();
    if (level.key !== this.levelKey) {
      if (this.levelKey !== null) this.clear();
      this.levelKey = level.key;
    }
    const chain = this.chain();
    if (chain !== this.chainGiven) {
      this.model.setChain(chain, this.stageDelay);
      this.chainGiven = chain;
    }
    const travel = this.travel();
    if (travel !== this.travelGiven) {
      this.model.setTravel(travel);
      this.travelGiven = travel;
    }
    return this.geometry();
  }

  /** A step's wait: its stage's latest time, split evenly over the steps that share it. */
  private readonly stageDelay = (step: string): number => {
    const steps = this.steps();
    if (!Object.hasOwn(steps, step)) return 0;
    const { from, stage, shares } = steps[step];
    const ms = this.stages.get(from)?.get(stage) ?? 0;
    return shares !== undefined && Number.isFinite(shares) && shares > 0 ? ms / shares : ms;
  };

  private mark(edge: string, at: number, bytes: number, color: number): void {
    let mark = this.marks.get(edge);
    if (!mark) {
      mark = { edge, at, r: 0, color };
      this.marks.set(edge, mark);
      this.markList.push(mark);
    }
    mark.at = at;
    mark.r = dotRadius(bytes);
    mark.color = color;
    this.marksUntil = Math.max(this.marksUntil, at + MARK_MS);
  }

  private clear(): void {
    this.model.clear();
    this.marks.clear();
    this.markList.length = 0;
    this.marksUntil = -Infinity;
  }

  /** Read at each push and frame, so a setting changed on an open page applies. */
  private reduced(): boolean {
    return this.motion?.matches ?? false;
  }

  /**
   * Whether a dot or a mark still has to be drawn after `now`. Dots the model holds for the rates
   * only (messages without a dot, see `every`) draw nothing, so only its visible ones count. Under
   * reduced motion only marks are: the model's dots are placed all the same (the rates hear them,
   * step dots included), but nothing draws them, so they keep no frames running; the first frame
   * with motion again forgets those that have arrived since.
   */
  private busy(now: number): boolean {
    return this.marksUntil > now || (!this.reduced() && this.model.visibleSize > 0);
  }

  private cancel(): void {
    if (this.frame !== 0) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** A frame, unless one is coming, the page is hidden or the layer is gone. */
  private request(): void {
    if (this.frame !== 0 || this.destroyed || this.document.hidden) return;
    this.frame = this.zone.runOutsideAngular(() => requestAnimationFrame(this.tick));
  }

  /** A new transform or box: drawn again in the next frame, if anything is on the canvas. */
  private readonly wake = (): void => {
    if (this.busy(this.lastNow)) this.request();
  };

  private readonly visibility = (): void => {
    if (this.document.hidden) {
      this.cancel();
      // What was on its way while the page was away would all come at once, long after.
      this.clear();
    } else {
      // One frame clears what was drawn before the page was hidden.
      this.request();
    }
  };

  private readonly tick = (time: number): void => {
    this.frame = 0;
    if (this.destroyed) return;
    const started = this.probe ? performance.now() : 0;
    const drawn = this.draw(time);
    if (drawn !== null) this.probe?.(performance.now() - started, drawn);
    if (this.busy(this.lastNow)) this.request();
  };

  /** This frame's dots or marks; null while there is nothing to draw on. */
  private draw(time: number): number | null {
    const now = Math.max(time, this.lastNow);
    this.lastNow = now;
    const geometry = this.sync();
    const reduced = this.reduced();
    const dots = reduced ? NO_DOTS : this.model.advance(now);
    const ratio =
      typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const canvas = this.canvas;
    if (!canvas?.begin(ratio, this.readPalette, geometry, this.diagram.transform())) return null;
    const size = this.settings().size;
    const scale = Number.isFinite(size) && size > 0 ? size : 1;
    const focus = this.diagram.focus();
    const covers = this.diagram.covers();
    return reduced
      ? canvas.drawMarks(this.markList, now - MARK_MS, now, scale, focus, covers)
      : canvas.drawDots(dots, scale, focus, covers);
  }
}
