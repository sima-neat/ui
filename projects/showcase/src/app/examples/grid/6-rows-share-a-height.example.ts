import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatGrid } from '@sima-palette/ui/grid';

/**
 * Rows that split a height: one share and two shares of the 18rem the grid is given. Without a
 * height of its own, a grid sizes such rows to their content, so the height comes from the layout
 * around it: here the example's stylesheet, in an app the page or a panel.
 */
@Component({
  selector: 'app-rows-share-a-height',
  imports: [NeatCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-rows-share-a-height.example.html',
  styleUrl: './rows-share-a-height.example.css',
})
export class RowsShareAHeight {}
