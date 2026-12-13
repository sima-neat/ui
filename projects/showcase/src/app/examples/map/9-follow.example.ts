import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatMap, type NeatMapFollowState, type NeatMapObjectId } from '@sima-palette/ui/map';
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
 * The user can zoom and tilt and the map keeps tracking the car. Drag the map, and it pauses:
 * `follow` keeps the car, and `followState`, a model, says `paused`, which the line beside the
 * buttons shows. With Turn with it on, turning the map keeps the car in the middle but stops
 * turning with it (`centered`). The map's own follow button, in its top right corner, takes the car
 * back: "Back to car 1" after a drag, "Turn with car 1" after a turn. Fit shows all the traffic
 * with the map's `fit()`, which pauses following too.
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
  protected readonly state = signal<NeatMapFollowState>('tracking');
  protected readonly turn = signal(false);

  /** What the camera does about the car, in words. */
  protected readonly stateText = computed(() => {
    if (this.follow() === null) return 'Not following';
    const state = this.state();
    return state === 'tracking'
      ? 'Tracking'
      : state === 'centered'
        ? 'Centered, not turning'
        : 'Paused';
  });

  protected toggleFollow(): void {
    this.follow.update((id) => (id === null ? CAR : null));
  }

  protected toggleTurn(): void {
    this.turn.update((on) => !on);
    if (!this.turn()) this.bearing.set(0);
  }
}
