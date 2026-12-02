import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatLevelMeter } from '@sima-palette/ui/level-meter';

/**
 * A meter fed a sine wave, as a microphone test is fed a level. Stop passes `null` and the meter
 * goes dark.
 *
 * @gallery
 * @animated
 */
@Component({
  selector: 'app-sine-wave',
  imports: [NeatButton, NeatLevelMeter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-sine-wave.example.html',
  styleUrl: './sine-wave.example.css',
})
export class SineWave {
  protected readonly running = signal(true);
  /** Swings from -50 to 0 dBFS and back about every four seconds. */
  protected readonly sineLevel = () => -25 + 25 * Math.sin(performance.now() / 600);
}
