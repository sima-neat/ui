import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatDetails } from '@sima-palette/ui/details';
import { NeatGrid, type NeatGridLayout } from '@sima-palette/ui/grid';

/**
 * A grid in another grid's cell, each arranged by its own width. The outer grid puts the board
 * beside the figures from 40rem; the figures' grid takes two columns from 28rem of its own.
 *
 * Widen the box past 40rem: the board moves beside the figures, and their grid, narrower now, goes
 * back to one column. Widen it further and the figures take two columns again.
 */
@Component({
  selector: 'app-nested',
  imports: [NeatCard, NeatChartCard, NeatDetails, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-nested.example.html',
  styleUrl: './resizable.example.css',
})
export class Nested {
  protected readonly page: NeatGridLayout[] = [{ minWidth: '40rem', columns: [2, 1] }];
  protected readonly figures: NeatGridLayout[] = [{ minWidth: '28rem', columns: 2 }];
}
