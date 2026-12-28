import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { NeatButton, NeatIcon } from '@sima-palette/ui';
import {
  NeatPopover,
  NeatPopoverContent,
  NeatPopoverDivider,
  NeatPopoverItem,
  NeatPopoverTrigger,
} from '@sima-palette/ui/popover';
import type { NeatDock } from './dock';
import type { NeatDockPanel } from './dock-model';

/**
 * A dock's Panels menu: the panels the app offers, and "Reset layout".
 *
 * ```html
 * <neat-dock #dock="neatDock" label="Live view" [panelTypes]="types" [defaultLayout]="layout"
 *   [entries]="entries" />
 * <neat-dock-menu [dock]="dock" />
 * ```
 *
 * Put it where the page keeps its controls, such as its toolbar. It is the kit's small text
 * button "Panels", which opens a `neat-popover` named "Panels" lined up with its end. The menu
 * lists the dock's `entries` in their order, each by its `label`, with a check mark beside an
 * entry whose panel is open (", open" in its accessible name). Choosing one opens its panel, or
 * brings it to the front where it is open: the menu never closes a panel, and a panel that cannot
 * be closed (`closable: false`) stays open once opened.
 *
 * The dock keeps the panels open whatever the entries become: the app may change them at any time
 * (when what it shows changes). An open panel without an entry is listed below the entries, by its
 * tab's title, so it can be found; choosing it brings it to the front. The last row, "Reset
 * layout", calls the dock's `reset()`. Choosing any row closes the menu.
 */
@Component({
  selector: 'neat-dock-menu',
  imports: [
    NeatButton,
    NeatIcon,
    NeatPopover,
    NeatPopoverContent,
    NeatPopoverDivider,
    NeatPopoverItem,
    NeatPopoverTrigger,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './dock-menu.css',
  template: `
    <neat-popover label="Panels" align="end" [(open)]="open">
      <button neatButton neatPopoverTrigger type="button" variant="text" size="small">
        <neat-icon name="dock" [size]="16" />
        Panels
      </button>
      <ng-template neatPopoverContent>
        @for (entry of dock().entries(); track entry.id) {
          <button neatPopoverItem type="button" (click)="choose(entry)">
            <span class="row">
              <span class="label">{{ entry.label }}</span>
              @if (openIds().has(entry.id)) {
                <span class="sr-only">, open</span>
                <neat-icon name="check" [size]="16" />
              }
            </span>
          </button>
        }
        @if (strays().length > 0) {
          @if (dock().entries().length > 0) {
            <hr neatPopoverDivider />
          }
          @for (panel of strays(); track panel.id) {
            <button neatPopoverItem type="button" (click)="choose(panel)">{{ panel.title }}</button>
          }
        }
        @if (dock().entries().length > 0 || strays().length > 0) {
          <hr neatPopoverDivider />
        }
        <button neatPopoverItem type="button" (click)="resetLayout()">Reset layout</button>
      </ng-template>
    </neat-popover>
  `,
})
export class NeatDockMenu {
  /** The dock the menu acts on: `<neat-dock #dock="neatDock">`. */
  readonly dock = input.required<NeatDock>();

  protected readonly open = signal(false);
  /** The ids of the dock's open panels. */
  protected readonly openIds = computed(() => {
    const open = this.dock().openPanels();
    return new Set(open.map((panel) => panel.id));
  });
  /** The open panels no entry offers, in the order they were opened. */
  protected readonly strays = computed(() => {
    const { entries, openPanels } = this.dock();
    const offered = new Set(entries().map((entry) => entry.id));
    return openPanels().filter((panel) => !offered.has(panel.id));
  });

  /** Opens the panel, or brings it to the front where it is open, and closes the menu. */
  protected choose(panel: NeatDockPanel): void {
    this.dock().open(panel);
    this.open.set(false);
  }

  protected resetLayout(): void {
    this.dock().reset();
    this.open.set(false);
  }
}
