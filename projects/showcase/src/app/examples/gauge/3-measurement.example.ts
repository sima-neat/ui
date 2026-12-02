import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NEAT_GAUGE_FINISHES, NeatGauge, type NeatGaugeFinish } from '@sima-palette/ui/gauge';
import { NeatSegmented, type NeatSegmentedOption } from '@sima-palette/ui/segmented';
import { MEASURED_AVERAGE, MEASURED_SPEEDS, READING_MS } from './measurement-data';

const NAMES: Record<NeatGaugeFinish, string> = {
  settle: 'Settle',
  thin: 'Thin',
  lap: 'Lap',
  'thin-lap': 'Thin lap',
};

const FINISHES: NeatSegmentedOption<NeatGaugeFinish>[] = NEAT_GAUGE_FINISHES.map((finish) => ({
  value: finish,
  label: NAMES[finish],
}));

/**
 * A reply's speed, measured while the model writes and then shown as a result. While the reply
 * streams, the gauge shows the current speed, four readings a second. Once it ends, the app sets
 * `result` to the reply's average and the result phase begins. The value arc drains to `min`, the
 * figure eases to the average under "avg.", and a closing motion marks it.
 *
 * Pick a closing motion, then press Measure again to see it.
 *
 * @play click .again
 * @play wait 4500
 * @hide .again
 * @animated 7s
 */
@Component({
  selector: 'app-measurement',
  imports: [NeatButton, NeatChartCard, NeatGauge, NeatSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-measurement.example.html',
  styleUrl: './measurement.example.css',
})
export class Measurement {
  protected readonly finishes = FINISHES;
  protected readonly finish = signal<NeatGaugeFinish>('thin-lap');
  /** The current speed while the reply streams. */
  protected readonly speed = signal<number | null>(null);
  /** The reply's average once it has ended, null while it streams. */
  protected readonly average = signal<number | null>(null);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    this.measure();
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  /** Streams the made-up reply from its start: a reading every `READING_MS`, then its average. */
  protected measure(): void {
    clearInterval(this.timer);
    let reading = 0;
    this.average.set(null);
    this.speed.set(MEASURED_SPEEDS[reading]);
    this.timer = setInterval(() => {
      if (++reading < MEASURED_SPEEDS.length) {
        this.speed.set(MEASURED_SPEEDS[reading]);
        return;
      }
      clearInterval(this.timer);
      this.average.set(MEASURED_AVERAGE);
    }, READING_MS);
  }
}
