import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatSlider } from '@sima-palette/ui/slider';
import { NeatTileGrid, type NeatTileLayout, NeatVideoTile } from '@sima-palette/ui/video';

const TILE_COUNT = 48;
const TILES = Array.from({ length: TILE_COUNT }, (_, index) => index + 1);

/**
 * Forty-eight video tiles, each named by its channel, in a box of a fixed height. The slider sets the tile width, and the
 * readout is the layout the grid reported: the page shows only the tiles that fit. Resize the
 * window to repack.
 */
@Component({
  selector: 'app-packing',
  imports: [NeatSlider, NeatTileGrid, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-packing.example.html',
  styleUrl: './tile-box.css',
})
export class Packing {
  protected readonly tileWidth = signal(240);
  protected readonly layout = signal<NeatTileLayout | null>(null);
  protected readonly visible = computed(() => TILES.slice(0, this.layout()?.perPage ?? TILE_COUNT));
  protected readonly summary = computed(() => {
    const layout = this.layout();
    return layout
      ? `${layout.columns} × ${layout.rows} = ${layout.perPage} per page of ${TILE_COUNT}, gap ${layout.gap} px`
      : 'Measuring';
  });
}
