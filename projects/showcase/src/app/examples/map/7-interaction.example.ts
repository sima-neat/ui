import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatSwatch } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import {
  NeatMap,
  type NeatMapObjectId,
  type NeatMapPick,
  type NeatMapPosition,
} from '@sima-palette/ui/map';
import { NeatNumeric, NeatTable } from '@sima-palette/ui/table';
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

/** A vehicle in the card's table: its id, its label and how far it is from the roundabout. */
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
 * Its table of the vehicles near the roundabout is bound to `hovered` both ways. Hover a vehicle
 * on the map: its row is marked. Hover a row, and the map outlines its vehicle. On a touch screen,
 * tap a vehicle on the map to read it out.
 *
 * The rows answer a mouse or pen, not a tap: after a tap, the map goes on reading out what lies
 * under it, which would take `hovered` back from a row. The traffic stands still here for the same
 * reason: a vehicle driving on would leave a tap's readout behind.
 *
 * Each row's swatch is the color the map draws its label in, from the map's `colorOf`.
 *
 * @unpictured
 */
@Component({
  selector: 'app-interaction',
  imports: [NeatCard, NeatMap, NeatNumeric, NeatSwatch, NeatTable],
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

  /** A mouse or pen on a row outlines its vehicle on the map, and off it, none. */
  protected point(event: PointerEvent, id: NeatMapObjectId | null): void {
    if (event.pointerType !== 'touch') this.hovered.set(id);
  }
}
