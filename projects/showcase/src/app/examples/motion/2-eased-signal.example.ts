import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton, neatEased } from '@sima-palette/ui';
import { NeatProgress } from '@sima-palette/ui/progress';

/** The shares the bar moves through, in turn, in percent. */
const SHARES = [20, 85, 40, 100];

/**
 * A progress bar whose value is `neatEased` of a signal. The signal jumps on every press, and the
 * bar eases to it. Nothing else in the component deals with the animation.
 *
 * @animated
 * @hide button
 * @play click button
 * @play wait 500
 * @play click button
 * @play wait 500
 * @play click button
 * @play wait 500
 */
@Component({
  selector: 'app-eased-signal',
  imports: [NeatButton, NeatProgress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-eased-signal.example.html',
  styleUrl: './eased-signal.example.css',
})
export class EasedSignal {
  private readonly share = signal(SHARES[0]);
  private readonly eased = neatEased(this.share);
  protected readonly value = computed(() => this.eased() ?? 0);
  private index = 0;

  protected next(): void {
    this.index = (this.index + 1) % SHARES.length;
    this.share.set(SHARES[this.index]);
  }
}
