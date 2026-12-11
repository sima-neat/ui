import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatMap, type NeatMapObjectId } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_AREA, OSTRING_TILES, OSTRING_ZOOMS } from './ostring';
import { trafficFrames } from './traffic';

/** The vehicle the example follows: the first on the loop round the roundabout and a block. */
const CAR: NeatMapObjectId = 'car 1';

/**
 * The camera follows a vehicle: `follow` names it, and the map keeps it in the middle, frame by
 * frame, at the zoom it shows. With `followBearing` the map also turns with it, its heading up.
 *
 * The vehicle is car 1, the first car on the loop round the block west of the roundabout. The app
 * outlines it by setting `hovered` to the id it follows.
 *
 * Any move of the user's lets go: drag the map, and Follow car 1 is no longer pressed, since
 * `follow` is a model that the map sets to null. Fit shows all the traffic with the map's `fit()`,
 * which lets go too.
 *
 * Turning with the car off turns the map back to north up: the map leaves its bearing where the
 * car last headed, and the app sets `bearing` to 0.
 *
 * Only the loop goes round. The other vehicles drive tracks with two ends and start again at the
 * first, so after a fit they vanish at one end and come back at the other.
 */
@Component({
  selector: 'app-follow',
  imports: [NeatButton, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './9-follow.example.html',
  styleUrl: './map.example.css',
})
export class Follow {
  protected readonly tiles = OSTRING_TILES;
  protected readonly area = OSTRING_AREA;
  protected readonly zooms = OSTRING_ZOOMS;
  protected readonly frame = trafficFrames();

  protected readonly center = signal(OSTRING);
  protected readonly zoom = signal(17.5);
  protected readonly bearing = signal(0);
  protected readonly follow = signal<NeatMapObjectId | null>(CAR);
  protected readonly turn = signal(false);

  protected toggleFollow(): void {
    this.follow.update((id) => (id === null ? CAR : null));
  }

  protected toggleTurn(): void {
    this.turn.update((on) => !on);
    if (!this.turn()) this.bearing.set(0);
  }
}
