import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NeatGauge } from '@sima-palette/ui/gauge';
import { NeatTab, NeatTabs } from '@sima-palette/ui/tabs';

/** The readings the gauge takes in turn, in tokens per second. */
export const READINGS = [22, 41, 35, 52, 28] as const;

/**
 * Two tabs with `keepViews`: a tab that has been open keeps its view, so the gauge on the first
 * does not start over when you come back to it. Without it, the gauge is made anew on every visit
 * and rises from zero again.
 */
@Component({
  selector: 'app-kept-views',
  imports: [NeatGauge, NeatTab, NeatTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-kept-views.example.html',
})
export class KeptViews {
  protected readonly tab = signal('speed');
  protected readonly speed = signal<number>(READINGS[0]);

  constructor() {
    let step = 0;
    const timer = setInterval(() => this.speed.set(READINGS[++step % READINGS.length]), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
