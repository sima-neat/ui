import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NeatIcon } from '@sima-palette/ui';
import type { NeatMapPin } from './model';

/** The content of a built-in pin, positioned above the map's geographic anchor. */
@Component({
  selector: 'neat-map-pin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NeatIcon, NgTemplateOutlet],
  host: {
    '[attr.data-shape]': 'pin().shape ?? "pill"',
    '[attr.data-style]': 'pin().style ?? "outlined"',
    '[style.--pin-color]': 'pin().color ?? null',
  },
  template: `
    <ng-template #content>
      @if (pin().image; as image) {
        <img class="media" [src]="image" alt="" width="20" height="20" />
      } @else if (pin().icon; as icon) {
        <span class="media icon" aria-hidden="true"><neat-icon [name]="icon" [size]="12" /></span>
      }
      <span class="label">{{ pin().label }}</span>
    </ng-template>
    @if (pin().interactive) {
      <button
        type="button"
        class="pill neat-map-pin-button"
        [attr.aria-label]="pin().label"
        [attr.aria-pressed]="pin().selected ?? null"
      >
        <ng-container [ngTemplateOutlet]="content" />
      </button>
    } @else {
      <span class="pill"><ng-container [ngTemplateOutlet]="content" /></span>
    }
  `,
  styleUrl: './map-pin.css',
})
export class MapPin {
  readonly pin = input.required<NeatMapPin>();
}
