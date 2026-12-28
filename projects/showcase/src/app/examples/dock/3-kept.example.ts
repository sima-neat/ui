import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NeatDock,
  type NeatDockEntry,
  NeatDockMenu,
  type NeatDockNode,
} from '@sima-palette/ui/dock';
import { DOWN, FRONT, LOG, PANEL_TYPES, STATUS } from './panels';

/**
 * A dock with a `storageKey` keeps its layout in the browser: rearrange the panels, open or close
 * some, then reload the page, and the dock starts from the layout you left. Reset layout, in the
 * Panels menu, brings back the default layout.
 */
@Component({
  selector: 'app-saved-layout',
  imports: [NeatDock, NeatDockMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-kept.example.html',
  styleUrl: './dock.example.css',
})
export class SavedLayout {
  protected readonly types = PANEL_TYPES;
  protected readonly entries: readonly NeatDockEntry[] = [DOWN, FRONT, STATUS, LOG];
  protected readonly layout: NeatDockNode = {
    row: [{ tabs: [DOWN, FRONT] }, { column: [{ tabs: [STATUS] }, { tabs: [LOG] }] }],
    shares: [2, 1],
  };
}
