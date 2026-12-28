import type { ComponentRef } from '@angular/core';
import type { GroupPanelPartInitParameters, IContentRenderer } from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';
import type { PanelParams } from './dock-layout';
import type { NeatDockPanelTypes } from './dock-model';

/** What a panel renderer needs of its dock: the host of its components, and its panel types. */
export interface PanelHost extends ComponentHost {
  /** The dock's panel types as they are now. */
  readonly types: () => NeatDockPanelTypes;
}

/**
 * The content of one panel inside dockview: the component of its panel type, made when dockview
 * gives the panel its `params`, with every input set through `setInput`. Signal inputs take
 * nothing else; dockview's own Angular binding assigns inputs as plain properties, which
 * overwrites them, which is why the dock renders its panels itself. The component is attached to
 * the application, so change detection reaches it wherever dockview puts the element, and is
 * destroyed when dockview disposes of the panel.
 */
export class PanelRenderer implements IContentRenderer {
  /** The panel's element in dockview, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<unknown>;

  constructor(private readonly host: PanelHost) {
    this.element = host.document.createElement('div');
    this.element.className = 'neat-dock-panel';
  }

  init({ params }: GroupPanelPartInitParameters): void {
    const { type, inputs } = params as PanelParams;
    const component = this.host.types()[type];
    if (!component) throw new Error(`neat-dock: no panel type "${type}" in panelTypes`);
    this.component = mountComponent(this.host, component, this.element, inputs);
  }

  dispose(): void {
    this.component?.destroy();
  }
}
