import {
  ChangeDetectionStrategy,
  Component,
  type ComponentRef,
  computed,
  input,
  type Signal,
} from '@angular/core';
import { NeatEmpty } from '@sima-palette/ui/empty';
import type { IWatermarkRenderer, WatermarkRendererInitParameters } from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';

/**
 * What the dock's empty state says: whether every panel is closed, and whether the Panels menu
 * offers panels.
 */
export interface DockEmptiness {
  readonly closed: boolean;
  readonly offered: boolean;
}

/**
 * What the dock shows once every panel is closed: the kit's empty state, saying so, and where the
 * dock offers panels (`entries`), that the Panels menu opens them again. While a panel is open
 * (dockview shows it as soon as no group of the grid holds one: in a floating window, say), it
 * shows nothing.
 */
@Component({
  selector: 'neat-dock-watermark',
  imports: [NeatEmpty],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './watermark.css',
  template: `
    @if (now().closed) {
      <neat-empty icon="panels" heading="All panels are closed">
        @if (now().offered) {
          Open one from Panels.
        }
      </neat-empty>
    }
  `,
})
export class DockWatermark {
  /**
   * The dock's state, as a signal the template reads: dockview mounts the empty state in the
   * middle of its changes, which may run inside the app's effect, where no effect may be made to
   * follow it.
   */
  readonly emptiness = input.required<Signal<DockEmptiness>>();

  protected readonly now = computed(() => this.emptiness()());
}

/**
 * The dock's empty state inside dockview: a `DockWatermark`. dockview asks for one for the whole
 * dock while no group of its grid holds a panel, and for a group that holds none; the dock says
 * nothing in a group, whose neighbors may hold open panels.
 */
export class WatermarkRenderer implements IWatermarkRenderer {
  /** The empty state's element, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<DockWatermark>;

  constructor(
    private readonly host: ComponentHost,
    private readonly emptiness: Signal<DockEmptiness>,
  ) {
    this.element = host.document.createElement('div');
    this.element.className = 'neat-dock-watermark-part';
  }

  init({ group }: WatermarkRendererInitParameters): void {
    if (group) return;
    this.component = mountComponent(this.host, DockWatermark, this.element, {
      emptiness: this.emptiness,
    });
  }

  dispose(): void {
    this.component?.destroy();
  }
}
