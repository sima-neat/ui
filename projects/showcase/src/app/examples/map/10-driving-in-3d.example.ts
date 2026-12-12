import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapObjectId } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';
import { trafficFrames } from './traffic';

/** The vehicle the camera drives behind: the first car on the loop round the block. */
const CAR: NeatMapObjectId = 'car 1';

/**
 * The map in 3D. Tilted, with `pitch` above 0, it draws each object of the frame standing up, and
 * the buildings rise to their heights from the tiles. Here the camera is tilted 60° and drives
 * behind car 1 through the traffic at the Ostring, turning with it (`follow` and `followBearing`).
 *
 * An object labeled `car` is drawn as the kit's sedan, a 3D model stretched to the object's
 * `length` and `width`. Any other label is a box, as tall as the object's `height` (the buses and
 * trucks here give theirs), else 1.5 m. `models` gives a label a 3D model of the app's own, a glTF
 * file, and one for `car` replaces the sedan. Each is drawn see-through in its label's color, with
 * its edges.
 *
 * At `pitch` 0 the map is flat, and nothing of 3D is drawn or loaded: the first tilt loads it, and
 * until it is there the objects lie on the ground as on a flat map.
 *
 * Hover a vehicle to read it out. On a touch screen, tap it.
 *
 * @animated 2.5s 6fps lossy
 */
@Component({
  selector: 'app-driving-in-3d',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './10-driving-in-3d.example.html',
  styleUrl: './driving-in-3d.example.css',
})
export class DrivingIn3D {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly car = CAR;
  protected readonly frame = trafficFrames();
}
