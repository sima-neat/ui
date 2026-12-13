import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NEAT_MAP_SEDAN,
  NeatMap,
  type NeatMapModels,
  type NeatMapTerrain,
} from '@sima-palette/ui/map';
import {
  AREA_BOUNDS,
  AREA_CENTER,
  AREA_EXTRAS,
  AREA_TERRAIN,
  AREA_TILES,
  AREA_ZOOMS as ZOOMS,
} from './area';
import { trafficFrames } from './traffic';

/**
 * The map with terrain: the hills and the valley under it. `terrain` takes elevation tiles, here
 * the showcase's own, and is null by default, when the map is as it was and fetches nothing of it.
 *
 * With terrain the map shades the slopes, flat as well as tilted (the hillshade, in the theme's
 * colors), and while it is tilted, as here, the land rises: the city stands on the ground, and the
 * hills beyond it stand above it. `exaggeration` stretches the heights: 1, the default, is true
 * scale; this example sets 2 so that the slopes of a gentle valley show. Drag to pan, turn the
 * wheel to zoom, and right-drag to turn and tilt. The map keeps to the area its tiles cover
 * (`panBounds`, `zoomExtent`): beyond the elevation tiles the ground lies at 0 m, a wall on a
 * tilted map, so they reach wider than the view can. They reach twice as far as the base tiles, so
 * from this view the hills beyond the city show as the land and its shading alone.
 *
 * The app's data goes with the ground: the traffic round the loop lies on it flat, and stands on it
 * in 3D while the map is tilted, each vehicle at the height of the ground under it and, with
 * `objects` set to `slope`, tilted to it, nose up a hill and leaning across one. By default
 * (`level`) a vehicle stands level, one end in the slope.
 *
 * The showcase cut its elevation tiles with the map region command (`npx neat-map-region …
 * --terrain`), which reads them once from Mapterhorn, a free online service that joins open
 * elevation data of the whole world into one set of tiles; `NeatMap` says how.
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
  protected readonly terrain: NeatMapTerrain = {
    ...AREA_TERRAIN,
    exaggeration: 2,
    objects: 'slope',
  };
  protected readonly center = AREA_CENTER;
  protected readonly area = AREA_BOUNDS;
  /**
   * From 15.5, half a zoom further out than the area's other maps: the terrain reaches 4 km, twice
   * the base tiles, and the hills around the valley show from there.
   */
  protected readonly zooms = [15.5, ZOOMS[1]] as const;
  /** Looking north-east across the valley, at the ridge beyond it. */
  protected readonly bearing = 60;
  protected readonly models: NeatMapModels = { car: NEAT_MAP_SEDAN };
  protected readonly frame = trafficFrames();
}
