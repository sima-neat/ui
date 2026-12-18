import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatMap, type NeatMapNavigationChevron } from '@sima-palette/ui/map';
import { NeatSlider } from '@sima-palette/ui/slider';
import { AREA_BOUNDS, AREA_TILES } from './area';
import { ROUND_CENTER, roundAt } from './drive';

/**
 * Bind `navigationChevron` to the vehicle's position and compass bearing. Drag Route position to
 * drive the route. Zoom or tilt the map to see how the chevron keeps its size on screen.
 * To tilt, right-drag vertically or press Shift with the up or down arrow on the focused map.
 */
@Component({
  selector: 'app-navigation-chevron',
  imports: [NeatButton, NeatMap, NeatSlider],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './16-navigation-chevron.example.html',
  styleUrl: './navigation-chevron.example.css',
})
export class NavigationChevron {
  protected readonly tiles = AREA_TILES;
  protected readonly bounds = AREA_BOUNDS;
  protected readonly center = ROUND_CENTER;
  protected readonly zooms = [15, 19] as const;
  protected readonly seconds = signal(40);
  protected readonly size = signal<number | undefined>(undefined);
  protected readonly round = computed(() => roundAt(this.seconds()));
  protected readonly routes = computed(() => [this.round().route]);
  protected readonly chevron = computed((): NeatMapNavigationChevron => {
    const { lon, lat, bearing } = this.round().frame.objects![0];
    return { lon, lat, bearing, size: this.size() };
  });
}
