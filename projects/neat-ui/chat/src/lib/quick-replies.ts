import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import type { NeatQuickRepliesLayout, NeatQuickReply } from './types';

/** How many characters a quick reply's label may have before an `auto` group is a column. */
export const NEAT_QUICK_REPLY_LONG_LABEL = 24;

/** The layout `auto` picks for these replies. */
function autoLayout(replies: readonly NeatQuickReply[]): Exclude<NeatQuickRepliesLayout, 'auto'> {
  if (replies.some((reply) => reply.image)) return 'tiles';
  return replies.some((reply) => reply.label.length > NEAT_QUICK_REPLY_LONG_LABEL)
    ? 'column'
    : 'row';
}

/**
 * A group of quick replies: suggestions the visitor taps instead of typing, such as the numbers of
 * the candidates a board asks about, or questions to ask next.
 *
 * ```html
 * <neat-quick-replies
 *   label="Which car"
 *   [replies]="cars"
 *   [chosen]="picked()"
 *   [disabled]="picked() !== null"
 *   (choose)="follow($event)"
 * />
 * ```
 *
 * ```ts
 * readonly cars: NeatQuickReply<number>[] = [
 *   { label: '1', value: 11 },
 *   { label: '2', value: 12 },
 * ];
 * readonly picked = signal<NeatQuickReply<number> | null>(null);
 *
 * follow(reply: NeatQuickReply<number>): void {
 *   this.picked.set(reply);
 *   this.board.follow(reply.value);
 * }
 * ```
 *
 * The app sets every reply (`NeatQuickReply`: a label, a value of any type, an optional image) and
 * decides what a tap does: send the label as a question, or anything else. The kit shows them and
 * emits the tapped reply as it was given, nothing more.
 *
 * **Layout** follows the content unless `layout` says otherwise (`NeatQuickRepliesLayout`): short
 * labels side by side in a row that wraps, a label longer than `NEAT_QUICK_REPLY_LONG_LABEL` makes
 * it a column of full-width buttons, and an image makes it tiles, each its image above its label (a
 * reply without one gets a placeholder). Images show only as tiles: a `row` or `column` the app
 * forces shows the labels alone. A label too long for its line wraps inside its button.
 *
 * **Keyboard and screen readers:** a group named by `label`, one button per reply, so Tab reaches
 * each and Enter or Space taps it. An image's alternative text is its label.
 *
 * **After a tap** the app decides: to take one answer, it sets `chosen` to the tapped reply and
 * `disabled`, and the group stays in view with the chosen reply shown as pressed; to keep the group
 * active (a "Show more"), it sets neither. While `disabled`, the buttons take no tap and leave the
 * Tab order.
 *
 * Its buttons are the kit's `NeatButton`, `outlined` and `small` (an outline shows on a card in
 * both themes, where the `secondary` fill is the card's own color in dark), with `wrap`, since an
 * app or a model writes the labels and their length is not known, and as tiles `stacked`.
 *
 * An empty `replies` draws nothing, and the host is no group then.
 */
@Component({
  selector: 'neat-quick-replies',
  imports: [NeatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.role]': "replies().length ? 'group' : null",
    '[attr.aria-label]': 'replies().length ? label() : null',
    '[attr.data-layout]': 'shownLayout()',
  },
  template: `
    @for (item of items(); track $index) {
      <button
        neatButton
        type="button"
        variant="outlined"
        size="small"
        wrap
        [stacked]="tiles()"
        [disabled]="disabled()"
        [pressed]="item.pressed"
        (click)="choose.emit(item.reply)"
      >
        @if (tiles()) {
          @if (item.reply.image) {
            <img class="image" [src]="item.reply.image" [alt]="item.reply.label" />
          } @else {
            <span class="image placeholder" aria-hidden="true"></span>
          }
          <span class="caption" [attr.aria-hidden]="item.reply.image ? 'true' : null">{{
            item.reply.label
          }}</span>
        } @else {
          {{ item.reply.label }}
        }
      </button>
    }
  `,
  styleUrl: './quick-replies.css',
})
export class NeatQuickReplies<T = unknown> {
  /** The replies, in their order: one button each. */
  readonly replies = input.required<readonly NeatQuickReply<T>[]>();
  /**
   * How they are laid out (`NeatQuickRepliesLayout`): `auto`, the default, picks `tiles`,
   * `column` or `row` from the replies.
   */
  readonly layout = input<NeatQuickRepliesLayout>('auto');
  /** No tap: the buttons stay in view, dimmed and out of the Tab order. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * The reply to show as chosen, pressed, also while `disabled`: one of `replies`, the same
   * object. One that is not among them (the app replaced the replies) marks nothing. While one is
   * shown, every button of the group says whether it is the chosen one (`aria-pressed`).
   */
  readonly chosen = input<NeatQuickReply<T> | null>(null);
  /** The group's accessible name, such as the question the replies answer. */
  readonly label = input('Quick replies');
  /** A reply was tapped: the reply itself, as it is in `replies`. */
  readonly choose = output<NeatQuickReply<T>>();

  /** The layout drawn, `auto` resolved. */
  protected readonly shownLayout = computed(() => {
    const layout = this.layout();
    return layout === 'auto' ? autoLayout(this.replies()) : layout;
  });
  protected readonly tiles = computed(() => this.shownLayout() === 'tiles');
  /**
   * Each reply with its button's `pressed`: undefined while none is chosen, so the buttons are
   * plain buttons, not toggles.
   */
  protected readonly items = computed(() => {
    const replies = this.replies();
    const chosen = this.chosen();
    const marked = chosen !== null && replies.includes(chosen);
    return replies.map((reply) => ({ reply, pressed: marked ? reply === chosen : undefined }));
  });
}
