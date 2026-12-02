import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LiveArea } from './live-area';
import type { DocsExample } from './model';

/**
 * An example alone, for the docs' pictures: its live area at the pictures' fixed width, with no
 * shell, page or card around it, so that nothing but the example moves its picture. Routed at the
 * example's capture route (`captureRoutes`), in the capture app, whose root renders the toast host;
 * `npm run docs:capture` takes it there. The page scrolls on its own and holds the area in its
 * middle with room around it, so that what the example opens (a popover, a tooltip) has room on
 * every side.
 */
@Component({
  selector: 'app-capture-page',
  imports: [LiveArea],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<app-live-area [example]="example()" width="picture" />',
  styleUrl: './capture-page.css',
})
export class CapturePage {
  /** The example, which its route hands over as data. */
  readonly example = input.required<DocsExample>();
}
