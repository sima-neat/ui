import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapBasemap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';

/**
 * The three looks of the base map, from the same tiles: `full`, `quiet` and `none`.
 *
 * `full` draws everything the tiles have. `quiet` is paler, with only the major labels and no
 * points of interest, so the app's data stands out, as in a driving demo. `none` draws nothing but
 * the background, for an app whose data is the whole picture. The attribution stays in every look.
 */
@Component({
  selector: 'app-looks',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-looks.example.html',
  styleUrl: './map.example.css',
})
export class Looks {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly looks: readonly NeatMapBasemap[] = ['full', 'quiet', 'none'];
}
