import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatSwatch } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import {
  NeatMap,
  type NeatMapObjectId,
  type NeatMapPick,
  type NeatMapPosition,
} from '@sima-palette/ui/map';
import { NeatColumn, NeatSelectList } from '@sima-palette/ui/select-list';
import { degreesText, metersBetween } from './geo';
import { OSTRING, OSTRING_TILES } from './ostring';
import { Traffic } from './traffic';

/** The moment of the traffic the example shows, s: with nine vehicles near the roundabout. */
const MOMENT = 2;
/** How far from the roundabout a vehicle is listed, m. */
const NEAR = 150;
/** Whole meters from the roundabout to `position`. */
function fromRoundabout(position: NeatMapPosition): number {
  return Math.round(metersBetween(OSTRING, position));
}

/** A vehicle in the card's list: its id, its label and how far it is from the roundabout. */
interface Vehicle {
  readonly id: NeatMapObjectId;
  readonly label: string;
  readonly distance: number;
}

/**
 * The map tells the app what happens on it, and the app can set what it outlines.
 *
 * The card beside it reads:
 *
 * - `hovered`, the vehicle under the pointer, by its id;
 * - `activated`, what a click hit, and where;
 * - `pointerMove`, where the pointer is, in degrees.
 *
 * Its list of the vehicles near the roundabout is bound to `hovered` both ways. Hover a vehicle on
 * the map: its row is selected. Select a row, by a click or the arrow keys, and the map outlines
 * its vehicle, until the pointer comes back over the map. On a touch screen, tap a vehicle on the
 * map to read it out.
 *
 * The traffic stands still here, so that a tap's readout stays on its vehicle: the map reads out
 * what lies under the tap, and a vehicle driving on would leave it.
 *
 * Each row's swatch is the color the map draws its label in, from the map's `colorOf`.
 *
 * @unpictured
 */
@Component({
  selector: 'app-interaction',
  imports: [NeatCard, NeatColumn, NeatMap, NeatSelectList, NeatSwatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-interaction.example.html',
  styleUrl: './map.example.css',
})
export class Interaction {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly frame = new Traffic().frameAt(MOMENT);
  protected readonly hovered = signal<NeatMapObjectId | null>(null);
  protected readonly picked = signal<NeatMapPick | null>(null);
  protected readonly pointer = signal<NeatMapPosition | null>(null);

  /** The vehicles near the roundabout, nearest first. */
  protected readonly near: readonly Vehicle[] = (this.frame.objects ?? [])
    .map((object) => ({
      id: object.id ?? '',
      label: object.label,
      distance: fromRoundabout(object),
    }))
    .filter((vehicle) => vehicle.distance <= NEAR)
    .sort((a, b) => a.distance - b.distance);
  protected readonly vehicleId = (vehicle: Vehicle) => vehicle.id;

  /** The row of the vehicle outlined, if it is listed. */
  protected readonly selectedVehicle = computed(
    () => this.near.find((vehicle) => vehicle.id === this.hovered()) ?? null,
  );

  protected readonly hoveredText = computed(() => {
    const id = this.hovered();
    const object = this.frame.objects?.find((candidate) => candidate.id === id);
    return object ? `${object.id}, ${fromRoundabout(object)} m from the roundabout` : 'Nothing';
  });

  protected readonly pickedText = computed(() => {
    const pick = this.picked();
    if (!pick) return 'None yet';
    const what = pick.object ? String(pick.id) : 'Nothing';
    return `${what}, at ${degreesText(pick)}`;
  });

  protected readonly pointerText = computed(() => {
    const position = this.pointer();
    return position ? degreesText(position) : 'Not over the map';
  });
}
