import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';

/**
 * A street map in the kit's colors: the roundabout on the Ostring in Karlsruhe at zoom 17, light
 * or dark as the page is.
 *
 * Its tiles are one file the showcase serves beside its pages, a `.pmtiles` cut of about 2 km × 2
 * km, so the map needs no tile server and no network. The map is still: the app sets its view.
 *
 * The map's assets, its label fonts and MapLibre's worker, are the kit's: the showcase copies the
 * package's `assets/neat-map` folder into its build, as an app does (see `NeatMap`).
 *
 * @gallery
 */
@Component({
  selector: 'app-basic',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-basic.example.html',
  styleUrl: './map.example.css',
})
export class Basic {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
}
