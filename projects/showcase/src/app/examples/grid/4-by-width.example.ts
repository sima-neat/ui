import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatGrid, type NeatGridLayout } from '@sima-palette/ui/grid';

/**
 * One column, two from a width of 24rem and four from 40rem. The widths are the grid's own, not
 * the window's, so the same grid arranges itself to the room it is given: a side panel, a card,
 * a whole page.
 *
 * Drag the box's corner to make it narrower or wider; the line under it says how wide the grid is.
 */
@Component({
  selector: 'app-by-width',
  imports: [NeatChartCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-by-width.example.html',
  styleUrl: './resizable.example.css',
})
export class ByWidth {
  protected readonly layouts: NeatGridLayout[] = [
    { minWidth: '24rem', columns: 2 },
    { minWidth: '40rem', columns: 4 },
  ];

  /** The grid's width in rem, for the line under the box. */
  protected readonly width = signal<number | null>(null);
  private readonly grid = viewChild.required(NeatGrid, { read: ElementRef<HTMLElement> });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.grid().nativeElement;
      const rem = parseFloat(getComputedStyle(element.ownerDocument.documentElement).fontSize);
      const observer = new ResizeObserver(([entry]) =>
        this.width.set(entry.contentRect.width / rem),
      );
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
