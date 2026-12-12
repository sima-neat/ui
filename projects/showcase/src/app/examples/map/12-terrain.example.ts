import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NEAT_MAP_SEDAN,
  NeatMap,
  type NeatMapModels,
  type NeatMapTerrain,
} from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_EXTRAS, AREA_TERRAIN, AREA_TILES } from './area';
import { trafficFrames } from './traffic';

/**
 * The map with terrain: the hills and the valley under it. `terrain` takes elevation tiles, here
 * the showcase's own, and is null by default, when the map is as it was and fetches nothing of it.
 *
 * With terrain the map shades the slopes, flat as well as tilted (the hillshade, in the theme's
 * colors), and while it is tilted, as here, the land rises: the city stands on the ground, and the
 * hills beyond it stand above it. `exaggeration` stretches the heights (here twice, to show the
 * slopes of a gentle valley). Drag to turn and tilt the map.
 *
 * The app's data goes with the ground: the traffic round the loop lies on it flat, and stands on it
 * in 3D while the map is tilted, each vehicle at the height of the ground under it.
 *
 * The showcase cut its elevation tiles with the map region command (`npx neat-map-region …
 * --terrain`), which reads them from Mapterhorn once; `NeatMap` says how.
 */
@Component({
  selector: 'app-terrain',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './12-terrain.example.html',
  styleUrl: './map.example.css',
})
export class Terrain {
  protected readonly tiles = AREA_TILES;
  protected readonly extras = AREA_EXTRAS;
  protected readonly terrain: NeatMapTerrain = { ...AREA_TERRAIN, exaggeration: 2 };
  protected readonly center = AREA_CENTER;
  protected readonly bearing = 120;
  protected readonly models: NeatMapModels = { car: NEAT_MAP_SEDAN };
  protected readonly frame = trafficFrames();
}
