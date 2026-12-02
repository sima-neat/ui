import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatFileBrowser } from '@sima-palette/ui/file-browser';
import { DEMO_TREE } from './demo-tree';

/**
 * Picking one file from a media tree.
 *
 * The `archive` folder has a thousand files. `readme.md` is tagged and grayed, but can still be
 * selected.
 *
 * Try clicking a folder: it is only highlighted. Open it with a double click, its chevron or Enter.
 * Move over a folder with the arrow keys or a click, and the selection stays on the file it was on.
 */
@Component({
  selector: 'app-picking',
  imports: [NeatFileBrowser],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-picking.example.html',
  styleUrls: ['./browser-box.css', './stack.css'],
})
export class Picking {
  protected readonly tree = DEMO_TREE;
  protected readonly folder = signal('');
  protected readonly selected = signal<string | null>(null);
}
