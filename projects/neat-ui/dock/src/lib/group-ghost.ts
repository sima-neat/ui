import { ChangeDetectionStrategy, Component, type ComponentRef, input } from '@angular/core';
import type { IDockviewGroupPanel, IGroupDragGhostRenderer } from 'dockview-core';
import { type ComponentHost, mountComponent } from './component-host';

/**
 * The picture under the pointer while the user drags a group by its header: the title of the
 * group's front panel, and how many more panels the group holds ("Camera +2"), in a tab's colors.
 */
@Component({
  selector: 'neat-dock-group-ghost',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './group-ghost.css',
  template: `
    <span class="title">{{ title() }}</span>
    @if (more() > 0) {
      <span class="more">+{{ more() }}</span>
    }
  `,
})
export class DockGroupGhost {
  /** The title of the group's front panel. */
  readonly title = input.required<string>();
  /** How many panels the group holds besides it. */
  readonly more = input(0);
}

/**
 * A group's drag picture inside dockview, which asks for one as the drag starts, appends it to the
 * page's body, hands it to the browser and removes it right after: a `DockGroupGhost`. It is
 * rendered at once, since the browser takes the picture from the element as it is at that moment.
 */
export class GroupGhostRenderer implements IGroupDragGhostRenderer {
  /** The picture's element, the component's host inside it. */
  readonly element: HTMLElement;
  private component?: ComponentRef<DockGroupGhost>;

  constructor(private readonly host: ComponentHost) {
    this.element = host.document.createElement('div');
  }

  init({ group }: { readonly group: IDockviewGroupPanel }): void {
    const front = group.activePanel ?? group.panels[0];
    const component = mountComponent(this.host, DockGroupGhost, this.element, {
      title: front?.title ?? '',
      more: Math.max(group.panels.length - 1, 0),
    });
    component.changeDetectorRef.detectChanges();
    this.component = component;
  }

  dispose(): void {
    this.component?.destroy();
  }
}
