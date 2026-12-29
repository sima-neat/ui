import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';

/**
 * A label of unknown length, such as one an app or a model writes, binds `wrap`: it takes more
 * lines, even inside a word as long as an address, reads from the start, and the button grows with
 * it, never wider than its container. A picture above its caption binds `stacked`: the content in a
 * column, edge to edge, the button's rounded corners clipping the picture; the caption's own
 * padding spaces it. Here in a column as narrow as a phone's.
 */
@Component({
  selector: 'app-long-labels-and-pictures',
  imports: [NeatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-long-labels-and-pictures.example.html',
  styleUrl: './long-labels-and-pictures.example.css',
})
export class LongLabelsAndPictures {}
