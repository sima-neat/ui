import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatMap } from '@sima-palette/ui/map';
import { degreesText } from './geo';
import { AREA_CENTER, AREA_BOUNDS, AREA_TILES, AREA_ZOOMS as ZOOMS } from './area';

/** How far Tilt tilts the map, in degrees from straight down. */
const TILT = 60;

/**
 * A map the user moves, and the view it reports: its `center`, `zoom`, `bearing` and `pitch` are
 * models, which the card beside it reads and its buttons set.
 *
 * Drag to pan, turn the wheel to zoom, and right-drag to turn and tilt; turned, the map shows its
 * north button, which turns it back. On a touch screen, drag with a finger and pinch to zoom. With
 * the keyboard's focus on the map, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows
 * turns and tilts. There is no key that resets the view, as `0` does in the bird's-eye view: Reset
 * view does it here.
 *
 * The map keeps to the area its tiles cover (`panBounds`) and to the zooms they suit
 * (`zoomExtent`).
 */
@Component({
  selector: 'app-interactive',
  imports: [NeatButton, NeatCard, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-interactive.example.html',
  styleUrl: './map.example.css',
})
export class Interactive {
  protected readonly tiles = AREA_TILES;
  protected readonly area = AREA_BOUNDS;
  protected readonly zooms = ZOOMS;

  protected readonly center = signal(AREA_CENTER);
  protected readonly zoom = signal(17);
  protected readonly bearing = signal(0);
  protected readonly pitch = signal(0);

  protected readonly centerText = computed(() => degreesText(this.center()));

  /** To the next whole zoom in or out, from wherever the user left it. */
  protected zoomIn(): void {
    this.zoom.update((zoom) => Math.min(ZOOMS[1], Math.floor(zoom) + 1));
  }

  protected zoomOut(): void {
    this.zoom.update((zoom) => Math.max(ZOOMS[0], Math.ceil(zoom) - 1));
  }

  /** A quarter turn clockwise. */
  protected turn(): void {
    this.bearing.update((bearing) => (((bearing + 90) % 360) + 360) % 360);
  }

  protected tilt(): void {
    this.pitch.update((pitch) => (pitch > 0 ? 0 : TILT));
  }

  protected reset(): void {
    this.center.set(AREA_CENTER);
    this.zoom.set(17);
    this.bearing.set(0);
    this.pitch.set(0);
  }
}
