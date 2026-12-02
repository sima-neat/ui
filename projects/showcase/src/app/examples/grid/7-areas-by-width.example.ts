import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatChartCard, NeatTimeChart } from '@sima-palette/ui/charts';
import { NeatDetails } from '@sima-palette/ui/details';
import { NeatGrid, NeatGridCell, type NeatGridLayout } from '@sima-palette/ui/grid';
import { CPU, percent, TIMES } from './data';

/**
 * Areas that change with the grid's width, and a cell a narrow arrangement leaves out. Below 32rem
 * the areas name the chart and the power card only, so the board's card is not shown; from 32rem
 * a layout's areas put it beside them, two rows high.
 *
 * Drag the box's corner to make it narrower or wider.
 */
@Component({
  selector: 'app-areas-by-width',
  imports: [NeatCard, NeatChartCard, NeatDetails, NeatGrid, NeatGridCell, NeatTimeChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-areas-by-width.example.html',
  styleUrl: './resizable.example.css',
})
export class AreasByWidth {
  protected readonly layouts: NeatGridLayout[] = [
    { minWidth: '32rem', areas: ['chart board', 'power board'], columns: [2, 1] },
  ];
  protected readonly cpu = CPU;
  protected readonly times = TIMES;
  protected readonly percent = percent;
}
