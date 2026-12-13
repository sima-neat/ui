import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NEAT_MAP_SEDAN,
  NeatMap,
  type NeatMapModels,
  type NeatMapObjectId,
} from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_TILES } from './area';
import { trafficFrames } from './traffic';

/** The vehicle the camera drives behind: the first car on the loop round the block. */
const CAR: NeatMapObjectId = 'car 1';

/**
 * The map in 3D. Tilted, with `pitch` above 0, it draws each object of the frame standing up, and
 * the buildings rise to their heights from the tiles. Here the camera is tilted 60° and drives
 * behind car 1 through the traffic round the loop, turning with it (`follow` and `followBearing`).
 *
 * `models` gives a label a 3D model, a glTF file: here `car` is the sedan the map's assets hold,
 * `NEAT_MAP_SEDAN`, stretched to each car's `length` and `width`, and a label of the app's own
 * would name its own file. Every other label is a box, as tall as the object's `height` (the buses
 * and trucks here give theirs), else 1.5 m. Each is drawn see-through in its label's color, with
 * its edges.
 *
 * At `pitch` 0 the map is flat, and nothing of 3D is drawn or loaded: the first tilt loads it, and
 * until it is there the objects lie on the ground as on a flat map.
 *
 * Hover a vehicle to read it out. On a touch screen, tap it.
 *
 * @animated 1.8s 5fps lossy
 */
@Component({
  selector: 'app-driving-in-3d',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './10-driving-in-3d.example.html',
  styleUrl: './driving-in-3d.example.css',
})
export class DrivingIn3D {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  protected readonly car = CAR;
  protected readonly models: NeatMapModels = { car: NEAT_MAP_SEDAN };
  protected readonly frame = trafficFrames();
}
