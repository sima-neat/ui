import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NeatButton, NeatViewport } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatMap, type NeatMapPin } from '@sima-palette/ui/map';
import { NeatSwitch } from '@sima-palette/ui/switch';
import { AREA_BOUNDS, AREA_TILES } from './area';
import { ROUND_CENTER, roundAt } from './drive';

/**
 * Use `pins` to show named places alongside a route. Select pins on the map or in the list to
 * make their labels solid, and use the switches to show or hide them. A pin keeps its shape when
 * its fill changes.
 *
 * Tilt or turn the map to see how Camera A and Survey site overlap.
 */
@Component({
  selector: 'app-pins',
  imports: [NeatButton, NeatCard, NeatMap, NeatSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './15-pins.example.html',
  styleUrl: './pins.example.css',
})
export class Pins {
  protected readonly tiles = AREA_TILES;
  protected readonly bounds = AREA_BOUNDS;
  protected readonly center = ROUND_CENTER;
  protected readonly zooms = [15, 19] as const;
  protected readonly narrow = inject(NeatViewport).narrow;
  protected readonly routes = [roundAt(35).route];
  protected readonly places: readonly NeatMapPin[] = [
    {
      id: 'camera',
      label: 'Camera A',
      lat: 48.77385,
      lon: 9.18666,
      icon: 'camera',
      interactive: true,
    },
    {
      id: 'survey',
      label: 'Survey site',
      lat: 48.77415,
      lon: 9.18645,
      // Photo of the Neues Schloss by Robert von Oliva (CC0 1.0).
      // https://commons.wikimedia.org/wiki/File:Neues_Schloss_in_Stuttgart_seen_from_the_Schlossplatz.jpg
      image: 'examples/stuttgart-neues-schloss.jpg',
      color: 'var(--info)',
      interactive: true,
    },
    {
      id: 'service',
      label: 'Service lot',
      lat: 48.7738,
      lon: 9.1886,
      shape: 'dot',
      color: 'var(--success)',
      interactive: true,
    },
  ];
  protected readonly hovered = signal<NeatMapPin['id'] | null>(null);
  protected readonly selected = signal<ReadonlySet<NeatMapPin['id']>>(new Set(['camera']));
  protected readonly hidden = signal<ReadonlySet<NeatMapPin['id']>>(new Set());
  protected readonly pins = computed(() =>
    this.places
      .filter(({ id }) => !this.hidden().has(id))
      .map((place): NeatMapPin => {
        const selected = this.selected().has(place.id);
        return { ...place, style: selected ? 'solid' : place.style, selected };
      }),
  );
  protected readonly hoveredLabel = computed(
    () => this.places.find(({ id }) => id === this.hovered())?.label ?? 'None',
  );

  protected toggleSelected(id: NeatMapPin['id']): void {
    this.selected.update((selected) => {
      const next = new Set(selected);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected setVisible(id: NeatMapPin['id'], visible: boolean): void {
    this.hidden.update((hidden) => {
      const next = new Set(hidden);
      if (visible) next.delete(id);
      else next.add(id);
      return next;
    });
  }
}
