import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, viewChild } from '@angular/core';
import type { DocsExample } from './model';

/**
 * How wide a live area is: `fill`, its container's width (a card's), or `picture`, the docs'
 * pictures' fixed width, on the example's capture route.
 */
export type LiveAreaWidth = 'fill' | 'picture';

/**
 * An example, live, on the page's own surface: what an app would draw it on. It is the example
 * card's live area and, alone at the pictures' width, the capture route's, so a picture shows an
 * example with its card's look. Inset, or not for an example that fills it
 * (`DocsExample.unpadded`); the example sizes its own height (a diagram's box).
 */
@Component({
  selector: 'app-live-area',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-container *ngComponentOutlet="example().component ?? null" />`,
  host: {
    '[attr.data-unpadded]': 'example().unpadded === true',
    '[attr.data-width]': 'width()',
  },
  styleUrl: './live-area.css',
})
export class LiveArea {
  /** The example to render; one without a component leaves the area empty. */
  readonly example = input.required<DocsExample>();
  /** Its container's width, or the pictures' fixed width. */
  readonly width = input<LiveAreaWidth>('fill');

  private readonly outlet = viewChild.required(NgComponentOutlet);

  /** The rendered example's component. */
  instance(): unknown {
    return this.outlet().componentInstance;
  }
}
