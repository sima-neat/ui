import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NeatButton } from '../button/button';
import { NeatIcon } from '../icon/icon';
import { NeatTooltip } from '../tooltip/tooltip';
import { NeatExpand } from './expand';

/**
 * The kit's Expand button, for a part that carries `NeatExpand`: the small secondary icon button
 * that shows the part over its region and, while it is, closes it. Internal, shared by the video
 * tile, the diagram and the chat's pictures as `ɵNeatExpandButton`, so the three look, read and
 * show alike; each places it in its own corner.
 *
 * It drives the nearest `NeatExpand` around it. It says "Expand" (or "Expand <label>") with the
 * `expand-window` icon, and "Close" with the `close` icon while expanded. It shows while the
 * pointer is over that host, while expanded and while the button has the keyboard's focus, and
 * fades otherwise, still taking a click and the focus: one rule, in `expand-button.css` in the kit
 * stylesheet. Escape closes too (`NeatExpand`).
 */
@Component({
  selector: 'neat-expand-button',
  imports: [NeatButton, NeatIcon, NeatTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-expanded]': 'expand.expanded() ? "" : null' },
  template: `
    <button
      neatButton
      type="button"
      variant="secondary"
      size="small"
      iconOnly
      neatTooltipPosition="bottom"
      [attr.aria-label]="name()"
      [neatTooltip]="name()"
      (click)="toggle($event)"
    >
      <neat-icon [name]="expand.expanded() ? 'close' : 'expand-window'" [size]="16" />
    </button>
  `,
})
export class NeatExpandButton {
  /** What is expanded, after "Expand" in the button's name ("Expand Camera 1"); none by default. */
  readonly label = input('');

  protected readonly expand = inject(NeatExpand);
  protected readonly name = computed(() => {
    if (this.expand.expanded()) return 'Close';
    return this.label() ? `Expand ${this.label()}` : 'Expand';
  });

  protected toggle(event: MouseEvent): void {
    // The focus goes on the button first, which Safari's click does not do: it stays there as the
    // button becomes Close, and comes back to it on closing (`NeatExpand` returns it).
    (event.currentTarget as HTMLElement).focus({ preventScroll: true });
    this.expand.toggle();
  }
}
