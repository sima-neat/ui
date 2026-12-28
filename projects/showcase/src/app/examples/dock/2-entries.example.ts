import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NeatDock,
  type NeatDockEntry,
  NeatDockMenu,
  type NeatDockNode,
} from '@sima-palette/ui/dock';
import { DOWN, FRONT, LOG, PANEL_TYPES, STATUS } from './panels';

/**
 * The Panels menu (`neat-dock-menu`) lists the panels the app offers (`entries`), with a check
 * mark beside each open one. Two entries are one camera panel type with different inputs: the
 * down camera is open, the front camera is not.
 *
 * Choose Camera ▸ Front to open it, or an open panel to bring it to the front. Reset layout brings
 * back the default layout.
 *
 * @capture click neat-dock-menu button
 */
@Component({
  selector: 'app-menu-entries',
  imports: [NeatDock, NeatDockMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-entries.example.html',
  styleUrl: './dock.example.css',
})
export class MenuEntries {
  protected readonly types = PANEL_TYPES;
  protected readonly entries: readonly NeatDockEntry[] = [DOWN, FRONT, STATUS, LOG];
  protected readonly layout: NeatDockNode = {
    row: [{ tabs: [DOWN] }, { tabs: [STATUS] }],
    shares: [2, 1],
  };
}
