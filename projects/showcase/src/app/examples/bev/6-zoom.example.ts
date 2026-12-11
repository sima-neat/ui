import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatBev } from '@sima-palette/ui/bev';
import { streetFrames } from './scene';

/**
 * With `interactive`, the view zooms and pans. On the left the guides lie over the data, the default. On
 * the right they lie under it.
 *
 * The circle zooms with what it holds, in to four times the default. Every wheel over the view is
 * its own, so the page does not scroll away under the pointer. Without `interactive`, the default, the
 * wheel scrolls the page.
 *
 * Try scrolling or pinching to zoom and dragging to pan, then reset with the button that shows. Or
 * focus the view and use the arrow keys, `+`, `-` and `0`.
 */
@Component({
  selector: 'app-zoom',
  imports: [NeatBev],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-zoom.example.html',
  styleUrl: './bev.example.css',
})
export class Zoom {
  protected readonly frame = streetFrames();
}
