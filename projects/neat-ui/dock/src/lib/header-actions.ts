import {
  ChangeDetectionStrategy,
  Component,
  type ComponentRef,
  computed,
  input,
  output,
} from '@angular/core';
import { NeatButton, NeatIcon, NeatTooltip } from '@sima-palette/ui';
import type {
  DockviewGroupPanel,
  DockviewIDisposable,
  FloatingGroupOptions,
  IGroupHeaderProps,
  IHeaderActionsRenderer,
} from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';

/** How far a floated group's window is from the dock's top-left corner, as dockview puts it. */
const FLOAT_OFFSET = 100;

/**
 * The box a group floats in, in pixels from the dock's top-left corner: the group's size in the
 * grid, as far as the dock holds it, `FLOAT_OFFSET` from the corner, or nearer where the group
 * needs the room to stay inside the dock. Why the size in the grid: dockview's own default, 300 ×
 * 300, wraps a table or a form that had room in the grid.
 */
export function floatingBoxOf(
  group: { readonly width: number; readonly height: number },
  dock: { readonly width: number; readonly height: number },
): Required<Pick<FloatingGroupOptions, 'x' | 'y' | 'width' | 'height'>> {
  const width = Math.min(group.width, dock.width);
  const height = Math.min(group.height, dock.height);
  return {
    x: Math.min(FLOAT_OFFSET, dock.width - width),
    y: Math.min(FLOAT_OFFSET, dock.height - height),
    width,
    height,
  };
}

/**
 * The buttons at the end of a group's header: "Float" puts the group in a floating window over
 * the dock ("Dock" puts it back), "Maximize" lets it fill the dock ("Restore" brings the others
 * back). A floating group offers no Maximize: dockview maximizes only groups of its grid. Each is
 * the kit's small text icon button, named by its label and showing it as its tooltip. The dock
 * hosts one per group through `HeaderActionsRenderer`, which keeps the state and acts on the
 * presses.
 */
@Component({
  selector: 'neat-dock-header-actions',
  imports: [NeatButton, NeatIcon, NeatTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './header-actions.css',
  template: `
    <button
      neatButton
      type="button"
      variant="text"
      size="small"
      iconOnly
      neatTooltipPosition="bottom"
      [attr.aria-label]="floatName()"
      [neatTooltip]="floatName()"
      (click)="floatToggled.emit()"
    >
      <neat-icon [name]="floating() ? 'dock' : 'float'" [size]="16" />
    </button>
    @if (!floating()) {
      <button
        neatButton
        type="button"
        variant="text"
        size="small"
        iconOnly
        neatTooltipPosition="bottom"
        [attr.aria-label]="maximizeName()"
        [neatTooltip]="maximizeName()"
        (click)="maximizeToggled.emit()"
      >
        <neat-icon [name]="maximized() ? 'restore' : 'expand-window'" [size]="16" />
      </button>
    }
  `,
})
export class DockHeaderActions {
  /** Whether the group is in a floating window. */
  readonly floating = input(false);
  /** Whether the group fills the dock. */
  readonly maximized = input(false);
  /** "Float" or "Dock" was pressed. */
  readonly floatToggled = output();
  /** "Maximize" or "Restore" was pressed. */
  readonly maximizeToggled = output();

  protected readonly floatName = computed(() => (this.floating() ? 'Dock' : 'Float'));
  protected readonly maximizeName = computed(() => (this.maximized() ? 'Restore' : 'Maximize'));
}

/**
 * A group's header actions inside dockview: a `DockHeaderActions`, told whether its group floats
 * or is maximized whenever that changes, whose presses float and dock the group or maximize and
 * restore it. A maximized group is restored before it floats, since a floating group cannot be
 * maximized, and floats at its size in the grid (`floatingBoxOf`). Docking puts the group back at
 * the dock's right edge.
 */
export class HeaderActionsRenderer implements IHeaderActionsRenderer {
  /** The actions' element in the group's header, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<DockHeaderActions>;
  private subscriptions: DockviewIDisposable[] = [];

  constructor(
    private readonly host: ComponentHost,
    private readonly group: DockviewGroupPanel,
  ) {
    this.element = host.document.createElement('div');
  }

  init({ api, containerApi }: IGroupHeaderProps): void {
    const state = () => ({
      floating: api.location.type === 'floating',
      maximized: api.isMaximized(),
    });
    const component = mountComponent(this.host, DockHeaderActions, this.element, state());
    const update = () => {
      for (const [name, value] of Object.entries(state())) component.setInput(name, value);
    };
    // The outputs' subscriptions end with the component.
    component.instance.floatToggled.subscribe(() => {
      if (api.location.type === 'floating') {
        api.moveTo({ position: 'right' });
        return;
      }
      api.exitMaximized();
      containerApi.addFloatingGroup(this.group, floatingBoxOf(api, containerApi));
    });
    component.instance.maximizeToggled.subscribe(() => {
      if (api.isMaximized()) api.exitMaximized();
      else api.maximize();
    });
    this.component = component;
    this.subscriptions = [
      api.onDidLocationChange(update),
      containerApi.onDidMaximizedGroupChange(update),
    ];
  }

  dispose(): void {
    for (const subscription of this.subscriptions) subscription.dispose();
    this.component?.destroy();
  }
}
