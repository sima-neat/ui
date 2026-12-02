import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton, NeatElapsed } from '@sima-palette/ui';

/**
 * Time to a first word. Send starts the count, in seconds since the start, muted while it runs;
 * Arrive stops it and keeps the time it took, in the text color.
 *
 * @animated
 * @hide button
 * @play click button:first-of-type
 * @play wait 1500
 * @play click button:last-of-type
 */
@Component({
  selector: 'app-time-to-first',
  imports: [NeatButton, NeatElapsed],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-time-to-first.example.html',
})
export class TimeToFirst {
  /** When Send was pressed, on the frame clock. */
  protected readonly since = signal<number | null>(null);
  /** The seconds the wait took, once the first word arrived. */
  protected readonly took = signal<number | null>(null);

  protected send(): void {
    this.took.set(null);
    this.since.set(performance.now());
  }

  protected arrive(): void {
    const since = this.since();
    if (since !== null) this.took.set((performance.now() - since) / 1000);
  }
}
