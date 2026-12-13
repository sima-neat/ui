import { ChangeDetectionStrategy, Component } from '@angular/core';
import { type NeatMapMarker, NeatMap, NeatMapMarkerTemplate } from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_TILES } from './area';

/**
 * Markers: places the app marks with content of its own. Each marker is an id, a position and the
 * app's `data`; the `ng-template[neatMapMarker]` inside the map renders each one, with its middle
 * at the position, and the map keeps it there as the view moves.
 *
 * The content is the app's, styled by its own stylesheet, here a small card with the place's name.
 * A marker given anew with the same id keeps its content and moves.
 */
@Component({
  selector: 'app-markers',
  imports: [NeatMap, NeatMapMarkerTemplate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './8-markers.example.html',
  styleUrl: './map.example.css',
})
export class Markers {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  protected readonly stops: readonly NeatMapMarker[] = [
    { id: 'depot', lat: AREA_CENTER.lat + 0.0006, lon: AREA_CENTER.lon - 0.0012, data: 'Depot' },
    {
      id: 'charger',
      lat: AREA_CENTER.lat - 0.0005,
      lon: AREA_CENTER.lon + 0.0011,
      data: 'Charger',
    },
  ];
}
