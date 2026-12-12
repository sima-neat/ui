import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NEAT_MAP_OPENFREEMAP, NeatMap } from '@sima-palette/ui/map';
import { AREA_CENTER } from './area';

/**
 * The world from OpenFreeMap's tiles, for an app with no tiles of its own: pass
 * `NEAT_MAP_OPENFREEMAP` as `tiles`.
 *
 * It needs no setup, but it needs the network, and OpenFreeMap is a free service with no
 * guarantees: the map is only there while the service is. Its tiles go to zoom 14; closer, the map
 * enlarges them, so small streets and buildings show less detail than in a cut of your own. The
 * attribution names OpenFreeMap beside OpenStreetMap's credit. For a map that works offline, give
 * the address of a `.pmtiles` file instead, as the other examples do.
 *
 * Drag the map to pan it, and hold Ctrl or ⌘ while turning the wheel to zoom.
 *
 * @unpictured
 */
@Component({
  selector: 'app-online-tiles',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-openfreemap.example.html',
  styleUrl: './map.example.css',
})
export class OnlineTiles {
  protected readonly tiles = NEAT_MAP_OPENFREEMAP;
  protected readonly center = signal(AREA_CENTER);
  protected readonly zoom = signal(12);
}
