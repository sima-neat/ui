import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING_EXTRAS, OSTRING_TILES } from './ostring';

/**
 * The map's extras west of the Ostring at zoom 18: single trees, hedges, fences and walls, drawn
 * under the roads from tiles of their own, `extras`.
 *
 * The showcase cut them from the same OpenStreetMap extract as its base map, with the kit's
 * Planetiler profile (`planetiler/neat-map-extras.yml` in the package); `NeatMap` says how.
 */
@Component({
  selector: 'app-own-tiles-with-extras',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './11-own-tiles-with-extras.example.html',
  styleUrl: './map.example.css',
})
export class OwnTilesWithExtras {
  protected readonly tiles = OSTRING_TILES;
  protected readonly extras = OSTRING_EXTRAS;
  protected readonly center = { lat: 49.00297, lon: 8.41628 };
}
