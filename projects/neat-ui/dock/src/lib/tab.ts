import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  type ComponentRef,
  computed,
  type ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { NeatButton, NeatIcon, NeatTooltip } from '@sima-palette/ui';
import type { DockviewIDisposable, ITabRenderer, TabPartInitParameters } from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';
import { closableOf } from './dock-layout';

/**
 * What a tab shows inside dockview's tab element: the panel's title and its close button, the
 * kit's small text icon button with the `close` icon, named "Close <title>". dockview's element
 * around it stays the tab (`role="tab"`, the tablist's arrow keys, Delete to close, dragging), so
 * the button is no tab stop of its own: a stop inside a tab would nest one control in another.
 * A press on the button is the button's: it neither selects the tab first nor starts a drag.
 * The button shows on the front tab, and on another while the pointer is on it. A panel that
 * cannot be closed (`closable: false`) has none.
 */
@Component({
  selector: 'neat-dock-tab',
  imports: [NeatButton, NeatIcon, NeatTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tab.css',
  template: `
    <span class="title">{{ title() }}</span>
    @if (closable()) {
      <button
        #closeButton
        neatButton
        type="button"
        variant="text"
        size="small"
        iconOnly
        neatTooltipPosition="bottom"
        [attr.aria-label]="closeName()"
        [neatTooltip]="closeName()"
        (pointerdown)="$event.preventDefault()"
        (click)="close($event)"
      >
        <neat-icon name="close" [size]="16" />
      </button>
    }
  `,
})
export class DockTab {
  /** The panel's title, the tab's text. */
  readonly title = input.required<string>();
  /** Whether the panel can be closed: without, the tab has no close button. */
  readonly closable = input(true);
  /** The close button was pressed. */
  readonly closed = output();

  protected readonly closeName = computed(() => `Close ${this.title()}`);
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  constructor() {
    // Out of the Tab order. Not with a `tabindex` in the template: brain's button binds the
    // attribute itself (-1 only while disabled, none otherwise) and runs after the template's
    // bindings, so it would win; it writes it again only when `disabled` changes, which this
    // button never binds.
    afterRenderEffect(() => {
      const button = this.closeButton()?.nativeElement;
      if (button) button.tabIndex = -1;
    });
  }

  protected close(event: MouseEvent): void {
    // Handled: dockview's own click on the tab (or on its row in the overflow list) does nothing.
    event.preventDefault();
    this.closed.emit();
  }
}

/**
 * A panel's tab inside dockview, in the group header and in the list of tabs that do not fit: a
 * `DockTab`, given the panel's title whenever it changes, whose close button closes the panel.
 * It replaces dockview's default tab, so no glyph or look of dockview's shows in the header.
 */
export class TabRenderer implements ITabRenderer {
  /** The tab's content in dockview's tab element, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<DockTab>;
  private subscription?: DockviewIDisposable;

  constructor(private readonly host: ComponentHost) {
    this.element = host.document.createElement('div');
    this.element.className = 'neat-dock-tab-part';
  }

  init({ title, params, api }: TabPartInitParameters): void {
    const component = mountComponent(this.host, DockTab, this.element, {
      title,
      closable: closableOf(params),
    });
    // The output's subscription ends with the component.
    component.instance.closed.subscribe(() => api.close());
    this.component = component;
    this.subscription = api.onDidTitleChange(({ title }) => component.setInput('title', title));
  }

  dispose(): void {
    this.subscription?.dispose();
    this.component?.destroy();
  }
}
