import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NeatElapsed, ɵELAPSED_CLOCK } from '@sima-palette/ui';

/**
 * A waiting reply's orb and clock: an orb that turns once a second (still under reduced motion)
 * and the seconds since it appeared, "to the first word", counted by a `neat-elapsed`. Both are
 * hidden from assistive technology; the transcript says "Waiting for the reply" in words.
 * Internal to the transcript.
 */
@Component({
  selector: 'neat-chat-orb',
  imports: [NeatElapsed],
  host: { 'aria-hidden': 'true' },
  template: `<span class="orb"></span
    ><span class="clock"
      ><span class="figure"><neat-elapsed [since]="since" /></span
      ><span class="caption">to the first word</span></span
    >`,
  styleUrl: './orb.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeatChatOrb {
  /** The moment the orb appeared, on the clock the figure counts by, so the two agree. */
  protected readonly since = inject(ɵELAPSED_CLOCK).now();
}
