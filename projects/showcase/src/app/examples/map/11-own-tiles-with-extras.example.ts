import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING_EXTRAS, OSTRING_TILES } from './ostring';

/**
 * The map's extras: the details the OpenMapTiles schema leaves out, here west of the Ostring at
 * zoom 18. Single trees are their crowns, tree rows and hedges green bands, fences and walls thin
 * lines, all under the roads, so a road and the vehicles on it stay clear.
 *
 * They come from tiles of their own, `extras`, beside the base map's `tiles`: a second `.pmtiles`
 * file, which the showcase cut from the same OpenStreetMap extract with the kit's Planetiler
 * profile (`planetiler/neat-map-extras.yml` in the package). `NeatMap` says how to cut both.
 * They show in the `full` and `quiet` looks; without `extras` the map fetches none.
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
