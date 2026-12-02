import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatGrid } from '@sima-palette/ui/grid';

/**
 * Four cards in two equal columns. `columns="2"` is the whole arrangement: the cards fill the
 * places in order, a row at a time, with the grid's gap between them.
 */
@Component({
  selector: 'app-two-columns',
  imports: [NeatChartCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-two-columns.example.html',
})
export class TwoColumns {}
