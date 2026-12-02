import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton, NeatElapsed } from '@sima-palette/ui';
import { NeatChartCard, NeatChartCardValue } from '@sima-palette/ui/charts';

/**
 * Two times as cards without a chart. A `neat-elapsed` marked `neatChartCardValue` is the first
 * card's value: Send starts its count, muted while it runs, and Arrive keeps the time it took. The
 * card draws the unit, so the figure leaves its own out, and the unit waits for a figure. The
 * second card's time has settled, and its caption says what it is.
 *
 * @hide .actions
 * @play click button:first-of-type
 * @play wait 1500
 * @play click button:last-of-type
 */
@Component({
  selector: 'app-time-figures',
  imports: [NeatButton, NeatChartCard, NeatChartCardValue, NeatElapsed],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-time-figures.example.html',
  styleUrl: './time-figures.example.css',
})
export class TimeFigures {
  /** When Send was pressed, on the frame clock. */
  protected readonly since = signal<number | null>(null);
  /** The seconds the wait took, once the first word arrived. */
  protected readonly took = signal<number | null>(null);
  /** The card's unit, once there is a figure to follow. */
  protected readonly unit = computed(() =>
    this.since() === null && this.took() === null ? '' : 's',
  );

  protected send(): void {
    this.took.set(null);
    this.since.set(performance.now());
  }

  protected arrive(): void {
    const since = this.since();
    if (since !== null) this.took.set((performance.now() - since) / 1000);
  }
}
