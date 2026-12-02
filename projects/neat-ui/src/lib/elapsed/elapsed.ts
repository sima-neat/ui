import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  InjectionToken,
  input,
  NgZone,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { BROWSER_CLOCK, type FrameClock } from '../motion/eased';
import { FrameLoop } from '../motion/frame-loop';

/**
 * The clock and frames an elapsed figure counts by: the browser's, or a spec's that it steps by
 * hand. Internal.
 */
export const ELAPSED_CLOCK = new InjectionToken<FrameClock>('ELAPSED_CLOCK', {
  providedIn: 'root',
  factory: () => BROWSER_CLOCK,
});

/**
 * A figure that counts the seconds since a start until its moment comes, then shows the time it
 * took: a reply's time to its first word, say.
 *
 * ```html
 * <neat-elapsed [since]="sentAt()" [value]="firstWordAfter()" />
 * ```
 *
 * While `since` is set and `value` is not, it counts, muted, written once a frame outside change
 * detection. Once `value` is set it shows that and stops, in the text color. With neither it
 * shows "–", without its unit. A `value` that is not a finite number of at least 0 counts as none,
 * as does a `since` that is not a finite number, and a count never goes below 0. Its digits are
 * tabular, so the count keeps its width. Reduced motion does not stop the count: a changing number
 * is not motion.
 *
 * In a chart card it is the card's value (`neatChartCardValue`), which draws the unit itself:
 * there it leaves its own out with `[showUnit]="false"`.
 */
@Component({
  selector: 'neat-elapsed',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-counting]': 'counting() ? "" : null' },
  template: `<span #figure></span>
    @if (showUnit() && hasFigure()) {
      <span class="unit"> s</span>
    }`,
  styleUrl: './elapsed.css',
})
export class NeatElapsed {
  /** The start, in milliseconds on the frame clock (`performance.now()`); null while there is none. */
  readonly since = input<number | null>(null);
  /**
   * The final figure in seconds. Once it is set it is shown and the count stops; it wins over
   * `since`.
   */
  readonly value = input<number | null>(null);
  /** Digits after the decimal point. */
  readonly digits = input(2);
  /**
   * Whether the figure ends in its unit, " s". Off where what holds it draws the unit, as a chart
   * card does with its `unit`.
   */
  readonly showUnit = input(true, { transform: booleanAttribute });

  private readonly figure = viewChild.required<ElementRef<HTMLElement>>('figure');
  /** `since` when it is a finite number, else none. */
  private readonly start = computed(() => finiteOrNull(this.since()));
  /** `value` when it is a finite number of at least 0, else none. */
  private readonly final = computed(() => {
    const value = finiteOrNull(this.value());
    return value !== null && value >= 0 ? value : null;
  });
  protected readonly counting = computed(() => this.start() !== null && this.final() === null);
  protected readonly hasFigure = computed(() => this.start() !== null || this.final() !== null);

  constructor() {
    const clock = inject(ELAPSED_CLOCK);
    const zone = inject(NgZone);
    const loop = new FrameLoop(
      { clock, document: inject(DOCUMENT) },
      () => this.write(clock.now()),
      () => this.counting(),
    );
    afterRenderEffect(() => {
      this.start();
      this.final();
      this.digits();
      this.write(clock.now());
      zone.runOutsideAngular(() => loop.start());
    });
    inject(DestroyRef).onDestroy(() => loop.destroy());
  }

  /** Writes the figure's text, only when it changes. */
  private write(now: number): void {
    const since = this.start();
    const seconds = this.final() ?? (since === null ? null : Math.max(0, now - since) / 1000);
    const text = seconds === null ? '–' : seconds.toFixed(this.digits());
    const element = this.figure().nativeElement;
    if (element.textContent !== text) element.textContent = text;
  }
}

/** The number when it is finite, else null. */
function finiteOrNull(value: number | null): number | null {
  return value !== null && Number.isFinite(value) ? value : null;
}
