import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';
import { trafficFrames } from './traffic';

/**
 * The app's data on the map: a frame of objects, here 21 vehicles driving along the roads at
 * the Ostring's roundabout, with a new frame 20 times a second.
 *
 * An object is a box at its `lat` and `lon`, `length` long along its heading `bearing` and `width`
 * wide. The map draws it in its label's color, with a line to its front. Give a new frame object
 * for each moment: the map takes the data again only from a new object. The `quiet` look keeps the
 * base map pale, so the vehicles stand out.
 *
 * Hover a vehicle to read it out: its label and its `text`, here its speed. On a touch screen, tap
 * it.
 *
 * @animated
 */
@Component({
  selector: 'app-live-objects',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-live-objects.example.html',
  styleUrl: './map.example.css',
})
export class LiveObjects {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly frame = trafficFrames();
}
