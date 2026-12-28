import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapFrame } from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_PICTURE, AREA_PICTURE_CREDITS, AREA_TILES } from './area';
import { LOOP } from './tracks';

/**
 * A base picture under the app's data: `pictures` lays the app's own images north up over their
 * bounds, and with `basemap="none"` they are the whole base. In `full` and `quiet` the base map's
 * roads and labels would lie over them. Here a list of one, with a track round the loop; several
 * are drawn in the list's order, a later one over an earlier one, such as a sharper photo of a
 * detail over a wider one.
 *
 * The picture stands in for an aerial or satellite photo of the area: it is the showcase's own
 * tiles, drawn once and saved as one WebP file the showcase serves. Without a base map the map
 * reads no tile (`tiles` is required, and not read), so it needs no network. It credits no tiles
 * either; the app credits the picture's sources in `attribution`.
 *
 * Drag to pan and use the wheel to zoom. Switch the page to dark: the picture stays as it is, as a
 * photo would, and the track keeps its color.
 */
@Component({
  selector: 'app-picture',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './17-picture.example.html',
  styleUrl: './map.example.css',
})
export class BasePicture {
  protected readonly tiles = AREA_TILES;
  protected readonly pictures = [AREA_PICTURE] as const;
  protected readonly credits = AREA_PICTURE_CREDITS;
  protected readonly center = AREA_CENTER;
  protected readonly zooms = [15.5, 18] as const;
  protected readonly frame: NeatMapFrame = {
    lines: [{ label: 'track', lonLat: LOOP, closed: true }],
  };
}
