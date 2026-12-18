import { NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  NgZone,
  viewChild,
} from '@angular/core';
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
        #button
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
  private readonly button = viewChild<ElementRef<HTMLButtonElement>>('button');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);

  constructor() {
    afterRenderEffect((onCleanup) => {
      const button = this.button()?.nativeElement;
      const root = this.host.closest('neat-map');
      const Observer = this.host.ownerDocument.defaultView?.IntersectionObserver;
      if (!button || !root || !Observer) return;
      // Keep tab order tied to the list while skipping pins fully clipped by the map.
      this.zone.runOutsideAngular(() => {
        button.tabIndex = -1;
        const observer = new Observer(
          ([entry]) => {
            button.tabIndex = entry.isIntersecting ? 0 : -1;
          },
          { root },
        );
        observer.observe(button);
        onCleanup(() => observer.disconnect());
      });
    });
  }
}
