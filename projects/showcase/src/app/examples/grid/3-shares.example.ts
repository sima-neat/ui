import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima/neat-ui/card';
import { NeatGrid } from '@sima/neat-ui/grid';

/**
 * Columns of different widths: two shares, one share and a fixed 12rem. The fixed column keeps
 * its width, and the shares split what is left, two to one.
 */
@Component({
  selector: 'app-shares',
  imports: [NeatCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-shares.example.html',
  styleUrl: './shares.example.css',
})
export class Shares {}
