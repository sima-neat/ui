import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { AREA_EXTRAS, AREA_TILES } from './area';

/**
 * The map's extras in a park at zoom 18: single trees, hedges, fences and walls, drawn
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
  protected readonly tiles = AREA_TILES;
  protected readonly extras = AREA_EXTRAS;
  protected readonly center = { lat: 48.77753, lon: 9.18298 };
}
