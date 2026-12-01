import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NeatElapsed } from '@sima/neat-ui';
import { CHAT_CLOCK } from './chat-clock';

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
  /** The moment the orb appeared, on the chat's clock. */
  protected readonly since = inject(CHAT_CLOCK).now();
}
