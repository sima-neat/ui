import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatMap, type NeatMapObjectId } from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_BOUNDS, AREA_TILES, AREA_ZOOMS } from './area';
import { trafficFrames } from './traffic';

/** The vehicle the example follows: the first car on the loop. */
const CAR: NeatMapObjectId = 'car 1';

/**
 * The camera follows a vehicle: `follow` names it, and the map keeps it in the middle, frame by
 * frame, at the zoom it shows. With `followBearing` the map also turns with it, its heading up.
 *
 * The vehicle is car 1, the first car on the loop round a block: the one the map keeps in the
 * middle.
 *
 * Any move of the user's lets go: drag the map, and Follow car 1 is no longer pressed, since
 * `follow` is a model that the map sets to null. Fit shows all the traffic with the map's `fit()`,
 * which lets go too.
 *
 * Turning with the car off turns the map back to north up: the map leaves its bearing where the
 * car last headed, and the app sets `bearing` to 0.
 */
@Component({
  selector: 'app-follow',
  imports: [NeatButton, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './9-follow.example.html',
  styleUrl: './map.example.css',
})
export class Follow {
  protected readonly tiles = AREA_TILES;
  protected readonly area = AREA_BOUNDS;
  protected readonly zooms = AREA_ZOOMS;
  protected readonly frame = trafficFrames();

  protected readonly center = signal(AREA_CENTER);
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
