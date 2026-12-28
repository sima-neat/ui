import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatDock, type NeatDockNode } from '@sima-palette/ui/dock';
import { DOWN, FRONT, LOG, PANEL_TYPES, STATUS } from './panels';

/**
 * Four panels in a default layout: the two cameras as tabs of one group, and the status over the
 * log beside them. Each panel is a component of the app's, named by its panel type
 * (`panelTypes`); the two cameras are one component with different inputs. The status cannot be
 * closed (`closable: false`).
 *
 * Drag a tab onto another group's tabs, or to an edge of a group or of the dock. Float and
 * Maximize are at the end of each group's header.
 *
 * @gallery
 */
@Component({
  selector: 'app-panels',
  imports: [NeatDock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-panels.example.html',
  styleUrl: './dock.example.css',
})
export class Panels {
  protected readonly types = PANEL_TYPES;
  protected readonly layout: NeatDockNode = {
    row: [
      { tabs: [DOWN, FRONT] },
      { column: [{ tabs: [{ ...STATUS, closable: false }] }, { tabs: [LOG] }] },
    ],
    shares: [2, 1],
  };
}
