import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatSwatch, SIMA_PALETTE } from '@sima-palette/ui';

/**
 * `neat-swatch` shows any color, with the series swatch's look.
 *
 * Here it makes a legend of the classes an app draws in colors of its own. They are the same rows
 * the app gives the video tiles and the bird's-eye view as `styles`, so the legend matches the
 * boxes.
 */
@Component({
  selector: 'app-any-color',
  imports: [NeatSwatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-any-color.example.html',
  styleUrl: './run-chips.example.css',
})
export class AnyColor {
  protected readonly classes = [
    { label: 'car', color: SIMA_PALETTE.blue },
    { label: 'pedestrian', color: SIMA_PALETTE.orange },
    { label: 'bicycle', color: SIMA_PALETTE.green },
  ];
}
