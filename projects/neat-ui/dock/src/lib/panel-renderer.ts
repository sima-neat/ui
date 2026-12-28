import {
  type ApplicationRef,
  type ComponentRef,
  createComponent,
  type EnvironmentInjector,
  type Injector,
} from '@angular/core';
import type { GroupPanelPartInitParameters, IContentRenderer } from 'dockview-core';
import type { PanelParams } from './dock-layout';
import type { NeatDockPanelTypes } from './dock-model';

/** What a panel renderer needs of its dock to make and check a panel's component. */
export interface PanelHost {
  readonly document: Document;
  /** The dock's panel types as they are now. */
  readonly types: () => NeatDockPanelTypes;
  readonly environmentInjector: EnvironmentInjector;
  /** The dock's own injector, so a panel's component can inject what the dock's place provides. */
  readonly elementInjector: Injector;
  readonly appRef: ApplicationRef;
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
    this.component = createComponent(component, {
      environmentInjector: this.host.environmentInjector,
      elementInjector: this.host.elementInjector,
    });
    for (const [name, value] of Object.entries(inputs ?? {})) {
      this.component.setInput(name, value);
    }
    this.element.append(this.component.location.nativeElement);
    this.host.appRef.attachView(this.component.hostView);
  }

  dispose(): void {
    this.component?.destroy();
  }
}
