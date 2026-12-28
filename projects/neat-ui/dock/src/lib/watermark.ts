import {
  ChangeDetectionStrategy,
  Component,
  type ComponentRef,
  effect,
  type EffectRef,
  input,
  type Signal,
} from '@angular/core';
import { NeatEmpty } from '@sima-palette/ui/empty';
import type { IWatermarkRenderer } from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';

/**
 * What the dock shows once every panel is closed: the kit's empty state, saying so, and where the
 * dock offers panels (`entries`), that the Panels menu opens them again.
 */
@Component({
  selector: 'neat-dock-watermark',
  imports: [NeatEmpty],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './watermark.css',
  template: `
    <neat-empty icon="panels" heading="All panels are closed">
      @if (offered()) {
        Open one from Panels.
      }
    </neat-empty>
  `,
})
export class DockWatermark {
  /** Whether the dock offers panels in its Panels menu. */
  readonly offered = input(false);
}

/**
 * The dock's empty state inside dockview, which shows it while no group holds a panel: a
 * `DockWatermark`, told whether the dock offers panels whenever that changes.
 */
export class WatermarkRenderer implements IWatermarkRenderer {
  /** The empty state's element, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<DockWatermark>;
  private follow?: EffectRef;

  constructor(
    private readonly host: ComponentHost,
    private readonly offered: Signal<boolean>,
  ) {
    this.element = host.document.createElement('div');
    this.element.className = 'neat-dock-watermark-part';
  }

  init(): void {
    const component = mountComponent(this.host, DockWatermark, this.element, {
      offered: this.offered(),
    });
    this.follow = effect(() => component.setInput('offered', this.offered()), {
      injector: this.host.elementInjector,
    });
    this.component = component;
  }

  dispose(): void {
    this.follow?.destroy();
    this.component?.destroy();
  }
}
