import {
  afterNextRender,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  input,
  signal,
} from '@angular/core';
import { createDockview, type DockviewApi } from 'dockview-core';
import { dockviewLayout, panelOf, panelOptions } from './dock-layout';
import type { NeatDockEntry, NeatDockNode, NeatDockPanel, NeatDockPanelTypes } from './dock-model';
import { type PanelHost, PanelRenderer } from './panel-renderer';

/**
 * Panels in groups of tabs, side by side and one over another, which the user arranges:
 *
 * ```html
 * <neat-dock label="Live view" [panelTypes]="types" [defaultLayout]="layout" />
 * ```
 *
 * ```ts
 * readonly types: NeatDockPanelTypes = { camera: CameraPanel, status: StatusPanel };
 * readonly layout: NeatDockNode = {
 *   row: [
 *     { tabs: [{ id: 'down', title: 'Down', type: 'camera', inputs: { camera: 'down' } }] },
 *     { tabs: [{ id: 'status', title: 'Status', type: 'status' }] },
 *   ],
 *   shares: [3, 1],
 * };
 * ```
 *
 * For a page of several views the user arranges to the task at hand, as in an editor: a camera
 * beside a map beside a log. Each panel is a component of the app's, named by its panel type in
 * `panelTypes`, with its inputs set through `setInput`, so signal inputs take them. The dock
 * starts from `defaultLayout`.
 *
 * The dock fills its container, which gives it its size: a page's body with `padding="none"`, or
 * any box with a height of its own. It is a region named by `label`.
 */
@Component({
  selector: 'neat-dock',
  exportAs: 'neatDock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  styleUrl: './dock.css',
  host: { role: 'region', '[attr.aria-label]': 'label()' },
})
export class NeatDock {
  /** The app's panel components, by panel type. */
  readonly panelTypes = input.required<NeatDockPanelTypes>();
  /** The layout the dock starts from, and that `reset()` brings back. */
  readonly defaultLayout = input.required<NeatDockNode>();
  /** The dock region's accessible name ("Live view"). */
  readonly label = input.required<string>();
  /** The menu entries: the panels the Panels menu offers, in the order it lists them. */
  readonly entries = input<readonly NeatDockEntry[]>([]);
  /** Where the dock keeps its layout in the browser; without one, it keeps none. */
  readonly storageKey = input<string>();

  private readonly opened = signal<readonly NeatDockPanel[]>([]);
  /** The open panels, in the order they were opened. */
  readonly openPanels = this.opened.asReadonly();

  private api?: DockviewApi;

  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const host: PanelHost = {
      document: inject(DOCUMENT),
      types: this.panelTypes,
      environmentInjector: inject(EnvironmentInjector),
      elementInjector: inject(Injector),
      appRef: inject(ApplicationRef),
    };
    afterNextRender(() => {
      const api = createDockview(element, { createComponent: () => new PanelRenderer(host) });
      api.onDidAddPanel((panel) => this.opened.update((open) => [...open, panelOf(panel)]));
      api.onDidRemovePanel((panel) =>
        this.opened.update((open) => open.filter((each) => each.id !== panel.id)),
      );
      this.api = api;
      this.reset();
    });
    inject(DestroyRef).onDestroy(() => this.api?.dispose());
  }

  /**
   * Opens the panel as a new tab of the active group (a new group if there is none), or brings it
   * to the front if a panel of its id is open. The dock holds panels from its first render on;
   * before it, this does nothing.
   */
  open(panel: NeatDockPanel): void {
    const api = this.api;
    if (!api) return;
    const open = api.getPanel(panel.id);
    if (open) open.api.setActive();
    else api.addPanel(panelOptions(panel));
  }

  /** Replaces the layout with `defaultLayout`. Before the dock's first render, does nothing. */
  reset(): void {
    const api = this.api;
    if (!api) return;
    api.fromJSON(dockviewLayout(this.defaultLayout(), api.width, api.height));
  }
}
