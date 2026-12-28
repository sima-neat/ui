import { type ComponentRef, NgZone, reflectComponentType, type Type } from '@angular/core';
import type { GroupPanelPartInitParameters, IContentRenderer } from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';
import { paramsOf } from './dock-layout';
import type { NeatDockInputValue, NeatDockPanel, NeatDockPanelTypes } from './dock-model';

/** What a panel renderer needs of its dock: the host of its components, and its panel types. */
export interface PanelHost extends ComponentHost {
  /** The dock's panel types as they are now. */
  readonly types: () => NeatDockPanelTypes;
}

/** What shows a panel: the component of its panel type, and the inputs it is given. */
interface PanelContent {
  readonly component: Type<unknown>;
  readonly inputs?: Readonly<Record<string, NeatDockInputValue>>;
}

/**
 * What shows a panel of these `params` among `types`; undefined where the params are not the
 * dock's (`paramsOf`), `types` has no component of their panel type, or the component declares
 * not every input they set (`undeclaredInput`): as for a saved layout's panel of a type the app
 * no longer has, or whose inputs an app release renamed.
 */
export function contentOf(types: NeatDockPanelTypes, params: unknown): PanelContent | undefined {
  const panel = paramsOf(params);
  if (!panel || !Object.hasOwn(types, panel.type)) return undefined;
  const component = types[panel.type];
  if (undeclaredInput(component, panel.inputs) !== undefined) return undefined;
  return { component, inputs: panel.inputs };
}

/**
 * Whether `types` can show a panel of this type and these inputs: it has the panel type, and that
 * component declares each of the inputs. Where not, it throws (`neat-dock: …`) when `strict`, as
 * the dock is in dev mode, and gives false otherwise, for the dock to leave the panel out.
 */
export function checkPanel(
  types: NeatDockPanelTypes,
  { type, inputs }: Pick<NeatDockPanel, 'type' | 'inputs'>,
  strict: boolean,
): boolean {
  let problem: string | undefined;
  if (!Object.hasOwn(types, type)) problem = `no panel type "${type}" in panelTypes`;
  else {
    const input = undeclaredInput(types[type], inputs);
    if (input !== undefined) problem = `the panel type "${type}" has no input "${input}"`;
  }
  if (problem === undefined) return true;
  if (strict) throw new Error(`neat-dock: ${problem}`);
  return false;
}

/**
 * The first of `inputs` that `component` does not declare, by the name `setInput` takes (an
 * alias where it has one); undefined where it declares them all.
 */
function undeclaredInput(
  component: Type<unknown>,
  inputs: Readonly<Record<string, unknown>> = {},
): string | undefined {
  const declared = new Set(
    reflectComponentType(component)?.inputs.map((each) => each.templateName),
  );
  return Object.keys(inputs).find((name) => !declared.has(name));
}

/**
 * The content of one panel inside dockview: the component of its panel type, made when dockview
 * gives the panel its `params`, with every input set through `setInput`. Signal inputs take
 * nothing else; dockview's own Angular binding assigns inputs as plain properties, which
 * overwrites them, which is why the dock renders its panels itself. The component is attached to
 * the application, so change detection reaches it wherever dockview puts the element, and is
 * destroyed when dockview disposes of the panel. A panel nothing shows (`contentOf`) stays empty,
 * and the dock removes it once its layout is loaded.
 *
 * The element is the panel's box, which scrolls what overflows. A browser shows an element from
 * the top whenever it, or an element around it, is put into the document, even when it is only
 * moved: dockview takes the box out while the panel is behind another tab and puts it in again to
 * show it, and moves it, or its group's element, when the user moves or floats the panel. So the box
 * remembers where it was scrolled to from its own `scroll` events, outside Angular, and goes back
 * there each time dockview shows it (`onShow`, right after it is put in; `onHide` comes once it is
 * out, when the position is already gone) and lays it out (`layout`, which follows a move of its
 * group, as a float). Where nothing was lost, going back is no change.
 */
export class PanelRenderer implements IContentRenderer {
  /** The panel's element in dockview, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<unknown>;
  /** Where the box was last scrolled to, kept while it is out of the document. */
  private scrolled = { top: 0, left: 0 };

  constructor(private readonly host: PanelHost) {
    const element = host.document.createElement('div');
    element.className = 'neat-dock-panel';
    host.environmentInjector
      .get(NgZone)
      .runOutsideAngular(() =>
        element.addEventListener(
          'scroll',
          () => (this.scrolled = { top: element.scrollTop, left: element.scrollLeft }),
          { passive: true },
        ),
      );
    this.element = element;
  }

  init({ params }: GroupPanelPartInitParameters): void {
    const content = contentOf(this.host.types(), params);
    if (!content) return;
    this.component = mountComponent(this.host, content.component, this.element, content.inputs);
  }

  onShow(): void {
    this.scrollBack();
  }

  layout(): void {
    this.scrollBack();
  }

  /** Puts the box back where it was scrolled to. */
  private scrollBack(): void {
    this.element.scrollTop = this.scrolled.top;
    this.element.scrollLeft = this.scrolled.left;
  }

  dispose(): void {
    this.component?.destroy();
  }
}
