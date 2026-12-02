import { DOCUMENT } from '@angular/common';
import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  NgZone,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  neatEased,
  NeatEasedNumber,
  type NeatEasing,
  ɵBROWSER_CLOCK,
  ɵreducedMotion,
} from '@sima-palette/ui';
import {
  ARC_RADIUS,
  arcPath,
  GAUGE_CENTER,
  GAUGE_VIEW,
  gaugeShare,
  pointAt,
  validRange,
} from './arc';
import { type NeatGaugeFinish, TRACK_WIDTH } from './finish';
import { FinishMotion } from './finish-motion';
import { type GaugeZone, type NeatGaugeZones, zoneAt } from './zones';

/**
 * The color of a gauge's result: of the sweep, and of the figure while the result shows. `line` is
 * the value arc's own, `--neat-line`, or with `zones` the color of the zone the result is in;
 * `primary` is `--primary`; a number is that series' color, `--neat-series-1` to
 * `--neat-series-5`.
 *
 * Each is held to 3:1 on the page, a card and the gauge track: the sweep is a graphic, and the
 * figure is large text once the gauge is about 140 px wide, where its size reaches 24 px. The
 * result's label is small text, so it stays muted. Series 6 to 8 are left out: in the light scheme
 * they are below 3:1 on the page.
 */
export type NeatGaugeResultColor = 'line' | 'primary' | 1 | 2 | 3 | 4 | 5;

/** The value a figure or a meter can show: a finite number, else none. */
const shown = (value: number | null): number | null =>
  value !== null && Number.isFinite(value) ? value : null;

/** The gauge track: the whole turn, the same for every gauge. */
const TRACK = arcPath(0, 1, ARC_RADIUS);
/** Where the range's ends stand below the track's ends, in percent of the drawing's width. */
const END_AT = [0, 1].map((share) => (pointAt(share, ARC_RADIUS).x / GAUGE_VIEW.width) * 100);

/**
 * A live value within a range, drawn as a ¾ arc: tokens per second, a frame rate, a power draw or
 * a temperature.
 *
 * ```html
 * <neat-gauge label="Reply speed" [value]="tokensPerSecond()" [max]="60" unit="tokens/s" />
 * ```
 *
 * The gauge track, thick and round-capped, turns from the bottom left clockwise to the bottom
 * right, and the value arc covers it from the start to the value. The figure and its unit stand
 * inside, and `min` and `max` below the track's ends. With `zones`, the value arc takes the color
 * of the zone it has reached: the threshold lines' colors (`--neat-line-warning`, then
 * `--neat-line-danger`) from where each zone starts, `--neat-line` below. The thresholds are not
 * drawn ahead of the value. The color follows the arc as it eases, turning where its end crosses
 * a threshold, while the words say the new value's zone at once; once the arc has settled, its
 * color and the words name the same zone, also for a value past `max`.
 *
 * The value arc and the figure move to a new value with `neatEased`, by `easing`, and follow at
 * once under reduced motion. A first value, and one after none, rises from `min`, as a dial does.
 * The value arc holds a value outside the range to it; the figure and the words say the value
 * itself. With no value, or one that is no finite number, there is no value arc and the
 * figure says "–". A range with `min` not below `max` draws no value arc, and says so once in dev
 * mode.
 *
 * A gauge that measures something with an end, such as a reply's speed, shows its result: set
 * `result` once the measurement ends, and the gauge's result phase begins. The value arc drains
 * to `min` from where it stood, the figure eases to the result, `resultLabel` ("avg.") appears
 * above it, and a closing motion, `finish`, marks it: `thin-lap` by default, one of
 * `NEAT_GAUGE_FINISHES`. `lap` and `thin-lap` send a sweep, a bright arc, once around the gauge
 * track, and every motion but `settle` shows the figure in `resultColor`. `value` moves nothing
 * while the result shows; `result` back to null measures again. Under reduced motion the result
 * shows its end state at once.
 *
 * ```html
 * <neat-gauge label="Reply speed" [value]="speed()" [result]="average()" resultLabel="avg."
 *   [max]="40" unit="tokens/s" [digits]="1" />
 * ```
 *
 * The host is a `meter` named by `label`, with the range, the value held to it, and the value in
 * words: "42 tokens/s of 60", with ", warning" or ", danger" while the value is in a zone. While
 * the result shows, the meter's value is the result, with the label after the unit: "21.5
 * tokens/s avg. of 40", and the zone the result is in. The range's ends, there and below the
 * track, take the figure's `digits`. A meter must have a value (ARIA 1.2 requires
 * `aria-valuenow`), so while there is no value to show (none, one that is no finite number, or a
 * range that is none) the host is a `group` named by `label` instead, with no `aria-value*`. Its
 * figure and unit are read as they show, and the range as the meter's words end, "– tokens/s of
 * 60", while it has one. An end that is no finite number shows "–". `showLabel` also shows the
 * label as a title above the gauge, for a gauge on its own. In a `NeatChartCard` the card's
 * heading says it, so the gauge takes the chart's place.
 *
 * It fills the width it is given and keeps its proportions, the text growing with it (the unit
 * and the range no smaller than `--neat-text-xs`). A row or a centered column gives it no width of
 * its own, so give it one there.
 *
 * A part of the kit's own: Spartan 1.8 has no gauge (brain's progress is a bar), and an arc needs
 * none of the charts' d3, so an app that shows only gauges carries none.
 */
@Component({
  selector: 'neat-gauge',
  imports: [NeatEasedNumber],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.role]': 'meter() ? "meter" : "group"',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuemin]': 'meter() ? min() : null',
    '[attr.aria-valuemax]': 'meter() ? max() : null',
    '[attr.aria-valuenow]': 'held()',
    '[attr.aria-valuetext]': 'words()',
    '[attr.data-result-color]': 'resultColor()',
    '[attr.data-result-zone]': 'resultZone()',
  },
  template: `
    @if (showLabel()) {
      <div class="label">{{ label() }}</div>
    }
    <div class="dial" [style.aspect-ratio]="aspect">
      <svg [attr.viewBox]="viewBox" aria-hidden="true" focusable="false">
        <path #trackPath class="track" [attr.d]="track" [attr.stroke-width]="width" />
        <!-- The measuring arc is a new element each time the gauge measures, so it never keeps
          the path the closing motion drew. -->
        @if (!phase() && arc(); as d) {
          <path
            class="value"
            [attr.d]="d"
            [attr.stroke-width]="width"
            [attr.data-zone]="arcZone()"
          />
        }
        <!-- The value arc the closing motion draws, shown only in the result phase. -->
        <path
          #drainPath
          class="drain"
          [attr.stroke-width]="width"
          [attr.data-zone]="drainZone()"
          [attr.visibility]="phase() ? null : 'hidden'"
        />
        <path #sweepPath class="sweep" />
      </svg>
      <div
        #readingBox
        class="reading"
        [style.top.%]="centerTop"
        [attr.aria-hidden]="meter() ? 'true' : null"
      >
        <span
          #resultLabelBox
          class="result-label"
          [attr.aria-hidden]="meter() ? 'true' : null"
          [hidden]="!phase() || !resultLabel()"
          >{{ resultLabel() }}</span
        >
        <neat-eased-number
          class="figure"
          [value]="figure()"
          [digits]="digits()"
          [easing]="easing()"
        />
        @if (unit()) {
          <span class="unit">{{ unit() }}</span>
        }
        @if (!meter() && range()) {
          <span class="sr-only">of {{ worded(max()) }}</span>
        }
      </div>
    </div>
    <div class="ends" aria-hidden="true">
      <span class="end" [style.left.%]="endAt[0]">{{ worded(min()) }}</span>
      <span class="end" [style.left.%]="endAt[1]">{{ worded(max()) }}</span>
    </div>
  `,
  styleUrl: './gauge.css',
})
export class NeatGauge {
  /** The value to show; null while there is none. */
  readonly value = input.required<number | null>();
  /** The low end of the range, where the arc starts. */
  readonly min = input(0);
  /** The high end of the range, where the arc ends. */
  readonly max = input.required<number>();
  /** The value's unit, small beside the figure and in the words: "tokens/s". */
  readonly unit = input('');
  /** What the value is: the meter's accessible name, and its title with `showLabel`. */
  readonly label = input.required<string>();
  /** Shows the label as a title above the gauge, for a gauge on its own. */
  readonly showLabel = input(false, { transform: booleanAttribute });
  /** Digits after the decimal point, in the figure and the words. */
  readonly digits = input(0);
  /** Where the warning and the danger zones start, which color the value arc; none by default. */
  readonly zones = input<NeatGaugeZones | null>(null);
  /**
   * The curve the value arc and the figure move by: a `NEAT_EASINGS` name, or a function where none
   * fits.
   */
  readonly easing = input<NeatEasing>('ease-in-out');
  /**
   * The result of a measurement, which ends it: null (the default) while the gauge measures.
   *
   * While it is a finite number the gauge is in its result phase: the value arc drains to `min`,
   * the figure eases to the result, `resultLabel` shows above it and the `finish` motion closes it.
   * `value` then moves nothing. A new result plays the motion again from what shows; null (or a
   * number that is not finite) measures again, the arc following `value`.
   */
  readonly result = input<number | null>(null);
  /**
   * The closing motion that marks the result, one of `NEAT_GAUGE_FINISHES`; read when a result
   * comes, so a change applies to the next one.
   */
  readonly finish = input<NeatGaugeFinish>('thin-lap');
  /** The word above the figure while the result shows, and after the unit in the words: "avg.". */
  readonly resultLabel = input('');
  /** The color of the sweep, and of the figure while the result shows. */
  readonly resultColor = input<NeatGaugeResultColor>('line');

  protected readonly viewBox = `0 0 ${GAUGE_VIEW.width} ${GAUGE_VIEW.height}`;
  protected readonly aspect = `${GAUGE_VIEW.width} / ${GAUGE_VIEW.height}`;
  protected readonly centerTop = (GAUGE_CENTER.y / GAUGE_VIEW.height) * 100;
  protected readonly endAt = END_AT;
  protected readonly track = TRACK;
  /** The strokes' width while the gauge measures; the closing motion writes its own. */
  protected readonly width = TRACK_WIDTH;

  protected readonly range = computed(() => validRange(this.min(), this.max()));
  /** The value, while it is a finite number. */
  private readonly measured = computed(() => shown(this.value()));
  /** The result, while it is a finite number: the result phase's. */
  private readonly given = computed(() => shown(this.result()));
  /** What the gauge says: the result while there is one, else the value. */
  private readonly said = computed(() => this.given() ?? this.measured());
  /** Whether the host is a meter: it has a value and a range, as `aria-valuenow` needs. */
  protected readonly meter = computed(() => this.said() !== null && this.range());
  /** The value held to the range: `aria-valuenow`. */
  protected readonly held = computed(() => {
    const value = this.said();
    if (value === null || !this.meter()) return null;
    return Math.min(this.max(), Math.max(this.min(), value));
  });

  /**
   * Whether the closing motion draws the value arc: from the moment it starts, once rendered,
   * until the gauge measures again.
   */
  protected readonly phase = signal(false);
  /** Where a value rises from: `min`, while there is a range. */
  private readonly floor = computed(() => (this.range() ? this.min() : null));
  /**
   * Whether the gauge is in its result phase or entering it: decided on the given result as well,
   * so a result that comes in the same change as `value` going to null still drains from the arc
   * that showed, before the closing motion has started.
   */
  private readonly resulting = computed(() => this.given() !== null || this.phase());
  /** Whether the gauge measures a value: it has one, and no result shows. */
  private readonly measuringAValue = computed(() => this.measured() !== null && !this.resulting());
  /**
   * How far a value that the gauge starts measuring has come in: none for a render, so what
   * showed before is dropped at once, then `min` for a render, then the value itself. Back to
   * `none` whenever the gauge starts or stops measuring a value: a first value, one after none,
   * and the value after a result.
   */
  private readonly stage = linkedSignal<boolean, 'none' | 'min' | 'value'>({
    source: this.measuringAValue,
    computation: () => 'none',
  });
  /**
   * What the value arc and the figure ease to while the gauge measures: none, then `min`, then
   * the value (`stage`), so a value rises from `min`. Without a range there is nothing to rise
   * from, and the value shows at once.
   */
  private readonly measuring = computed(() => {
    const value = this.measured();
    switch (this.stage()) {
      case 'none':
        return null;
      case 'min':
        return this.floor() ?? value;
      case 'value':
        return value;
    }
  });
  /**
   * The value as given, eased: what the arc and its color follow. Once a result comes it goes to
   * `min`, as the drain does, so measuring again starts from there. It eases there unseen, since
   * the closing motion draws the arc then; easing rather than jumping keeps the share the arc
   * showed when the result came, which the drain starts from.
   */
  private readonly eased = neatEased(
    computed(() => {
      if (!this.range()) return null;
      return this.resulting() ? this.min() : this.measuring();
    }),
    { easing: this.easing },
  );
  /**
   * What the figure (`NeatEasedNumber`) eases to: the result while there is one, else as the arc,
   * so a value rises from `min`; none, "–", while there is nothing to say.
   */
  protected readonly figure = computed(() =>
    this.said() === null ? null : (this.given() ?? this.measuring()),
  );

  protected readonly arc = computed(
    () => arcPath(0, gaugeShare(this.eased(), this.min(), this.max()) ?? 0, ARC_RADIUS) || null,
  );
  /**
   * The zone the value arc's head is in, which colors the arc. It follows the eased value, as
   * given and not held to the range (`gaugeShare` holds it for the geometry alone), so the color
   * turns where the arc crosses a threshold, never shows a zone the arc has not reached, and
   * settles on the zone the words say, even for a zone that starts past `max`. The eased value
   * moves one way between two targets and lands on the target, so the color changes once per
   * threshold, never back and forth; under reduced motion it is the target at once. The words say
   * the target's zone, ahead of the arc.
   */
  protected readonly arcZone = computed(() => zoneAt(this.eased(), this.zones()));
  /** The zone the value arc was in when the result came, which colors it while it drains. */
  protected readonly drainZone = signal<GaugeZone | null>(null);
  /** The zone the result is in, which colors the result in `line`. */
  protected readonly resultZone = computed(() => zoneAt(this.given(), this.zones()));

  /**
   * The meter's value in words, "42 tokens/s of 60, warning", or the result's with its label,
   * "21.5 tokens/s avg. of 40"; none while it is no meter.
   */
  protected readonly words = computed(() => {
    const value = this.said();
    if (value === null || !this.meter()) return null;
    const unit = this.unit() ? ` ${this.unit()}` : '';
    const label = this.given() !== null && this.resultLabel() ? ` ${this.resultLabel()}` : '';
    const zone = zoneAt(value, this.zones());
    const range = ` of ${this.worded(this.max())}${zone ? `, ${zone}` : ''}`;
    return `${this.worded(value)}${unit}${label}${range}`;
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly trackPath = viewChild.required<ElementRef<SVGPathElement>>('trackPath');
  private readonly drainPath = viewChild.required<ElementRef<SVGPathElement>>('drainPath');
  private readonly sweepPath = viewChild.required<ElementRef<SVGPathElement>>('sweepPath');
  private readonly readingBox = viewChild.required<ElementRef<HTMLElement>>('readingBox');
  private readonly resultLabelBox = viewChild.required<ElementRef<HTMLElement>>('resultLabelBox');
  /** The closing motion, made when the first result comes. */
  private motion: FinishMotion | null = null;

  /**
   * A number with the figure's digits, so a computed end (0.1 + 0.2) reads as the figure does;
   * "–" for one that is no finite number, as the figure says it.
   */
  protected worded(value: number): string {
    return Number.isFinite(value) ? value.toFixed(this.digits()) : '–';
  }

  constructor() {
    let said = false;
    effect(() => {
      if (said || this.range() || !isDevMode()) return;
      said = true;
      const range = `min (${this.min()}) is not below max (${this.max()})`;
      console.warn(`neat-gauge "${this.label()}": ${range}, so no arc is drawn`);
    });
    // A value the gauge starts measuring steps in a render at a time: none, `min`, itself.
    afterRenderEffect(() => {
      const stage = this.stage();
      if (!this.measuringAValue() || stage === 'value') return;
      this.stage.set(stage === 'none' ? 'min' : 'value');
    });
    // After rendering, since the closing motion draws into the rendered elements.
    afterRenderEffect(() => {
      const result = this.given();
      untracked(() => this.follow(result));
    });
    inject(DestroyRef).onDestroy(() => this.motion?.destroy());
  }

  /** Starts, restarts or ends the result phase for a new result (null: measure again). */
  private follow(result: number | null): void {
    if (result === null) {
      if (!this.phase()) return;
      this.withMotion((motion) => motion.measure());
      this.phase.set(false);
      return;
    }
    const finish = this.finish();
    if (this.phase()) {
      this.withMotion((motion) => motion.show(finish, motion.arc));
      return;
    }
    this.drainZone.set(this.arcZone());
    const from = gaugeShare(this.eased(), this.min(), this.max()) ?? 0;
    this.withMotion((motion) => motion.show(finish, from));
    this.phase.set(true);
  }

  /**
   * Runs `act` on the closing motion outside Angular's zone, as the kit's other frame-loop engines
   * run, so that its frames cause no change detection in an app with zone.js.
   */
  private withMotion(act: (motion: FinishMotion) => void): void {
    this.zone.runOutsideAngular(() => act(this.finishMotion()));
  }

  private finishMotion(): FinishMotion {
    this.motion ??= new FinishMotion(
      { clock: ɵBROWSER_CLOCK, document: this.document, reduced: ɵreducedMotion },
      {
        track: this.trackPath().nativeElement,
        value: this.drainPath().nativeElement,
        sweep: this.sweepPath().nativeElement,
        reading: this.readingBox().nativeElement,
        label: this.resultLabelBox().nativeElement,
        host: this.host.nativeElement,
      },
    );
    return this.motion;
  }
}
