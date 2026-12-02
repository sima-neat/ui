import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatSeriesSwatch } from '@sima-palette/ui';
import { NeatTimeChart } from '@sima-palette/ui/charts';
import { percent, RUNS, TIMES } from './data';

/**
 * A chip for each of three compared runs, over the chart that draws them. The chip's swatch is the
 * run's place in `series`, so it matches the run's line in both themes.
 *
 * @gallery
 */
@Component({
  selector: 'app-run-chips',
  imports: [NeatSeriesSwatch, NeatTimeChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-run-chips.example.html',
  styleUrl: './run-chips.example.css',
})
export class RunChips {
  protected readonly runs = RUNS;
  protected readonly times = TIMES;
  protected readonly percent = percent;
}
