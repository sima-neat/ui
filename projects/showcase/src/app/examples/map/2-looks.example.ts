import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapBasemap, type NeatMapBasemapLabels } from '@sima-palette/ui/map';
import { AREA_TILES } from './area';

/** A look of the base map and the labels it shows, as the example names it. */
interface Look {
  readonly basemap: NeatMapBasemap;
  readonly labels: NeatMapBasemapLabels;
  readonly name: string;
}

/**
 * The three looks of the base map, from the same tiles: `full`, `quiet` and `none`, over a city
 * square, its streets and shops, and last `full` with only the major labels.
 *
 * `full` draws everything the tiles have. `quiet` is paler, with only the major labels and no
 * points of interest, so the app's data stands out, as in a driving demo. `none` draws nothing but
 * the background, for an app whose data is the whole picture, and credits no tiles, since it draws
 * none.
 *
 * `basemapLabels` chooses the labels apart from the colors: the last map is `full`'s colors with
 * `quiet`'s labels (`major`). It also takes `all` and `none`; `auto`, the default, is each look's
 * own set.
 */
@Component({
  selector: 'app-looks',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-looks.example.html',
  styleUrl: './map.example.css',
})
export class Looks {
  protected readonly tiles = AREA_TILES;
  protected readonly center = { lat: 48.77866, lon: 9.17793 };
  protected readonly looks: readonly Look[] = [
    { basemap: 'full', labels: 'auto', name: 'full' },
    { basemap: 'quiet', labels: 'auto', name: 'quiet' },
    { basemap: 'none', labels: 'auto', name: 'none' },
    { basemap: 'full', labels: 'major', name: 'full with major labels' },
  ];
}
