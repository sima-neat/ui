import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatChartCard, NeatTimeChart } from '@sima-palette/ui/charts';
import { NeatDetails } from '@sima-palette/ui/details';
import { NeatGrid, NeatGridCell } from '@sima-palette/ui/grid';
import { CPU, percent, TIMES } from './data';

/**
 * A dashboard laid out by areas. Each row of `areas` names the cells in it, and a name written in
 * neighboring places spans them: the chart takes two columns, the board's card two rows.
 *
 * @gallery
 */
@Component({
  selector: 'app-areas',
  imports: [NeatCard, NeatChartCard, NeatDetails, NeatGrid, NeatGridCell, NeatTimeChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-areas.example.html',
})
export class Areas {
  protected readonly areas = ['chart chart side', 'power temperature side'];
  protected readonly cpu = CPU;
  protected readonly times = TIMES;
  protected readonly percent = percent;
}
