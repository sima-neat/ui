import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { NeatButton, type NeatButtonSize } from '@sima-palette/ui';
import { keepSuggestionFocus } from './suggestion-groups';
import type { NeatSuggestion, NeatSuggestionsLayout } from './types';

/** The group's name when the app gives none, or an empty one. */
const DEFAULT_LABEL = 'Suggestions';

let nextSuggestionsId = 0;

/** The layout `auto` picks for these suggestions: tiles when any has an image, else a row. */
function autoLayout(
  suggestions: readonly NeatSuggestion[],
): Exclude<NeatSuggestionsLayout, 'auto'> {
  return suggestions.some((suggestion) => suggestion.image) ? 'tiles' : 'row';
}

/**
 * A group of suggestions: what the visitor taps instead of typing, such as the numbers of the
 * candidates a board asks about, or questions to ask next.
 *
 * ```html
 * <neat-suggestions
 *   label="Which car"
 *   [suggestions]="cars"
 *   [chosen]="picked()"
 *   [disabled]="picked() !== null"
 *   (suggestionChosen)="follow($event)"
 * />
 * ```
 *
 * ```ts
 * readonly cars: NeatSuggestion<number>[] = [
 *   { label: '1', value: 11 },
 *   { label: '2', value: 12 },
 * ];
 * readonly picked = signal<NeatSuggestion<number> | null>(null);
 *
 * follow(suggestion: NeatSuggestion<number>): void {
 *   this.picked.set(suggestion);
 *   this.board.follow(suggestion.value);
 * }
 * ```
 *
 * The app sets every suggestion (`NeatSuggestion`: a label, a value of any type, an optional
 * image and description) and decides what a tap does: send the label as a question, or anything
 * else. The kit shows them and emits the tapped suggestion as it was given, nothing more.
 *
 * **Layout** follows the content unless `layout` says otherwise (`NeatSuggestionsLayout`): the
 * labels side by side in a row that wraps, each button as wide as its label, and an image makes it
 * tiles, each its image above its label (a suggestion without one gets a placeholder). A label
 * wider than the place wraps inside its button. A `column` of full-width buttons, one per line, is
 * the app's to ask for. Images show only as tiles: a `row` or `column` the app forces shows the
 * labels alone. Tiles take the width of the box around the group, so give that box a width: in a
 * box sized by its content (an inline block, a flex item without a width) they stand in one column.
 *
 * **Keyboard and screen readers:** a group named by `label`, one button per suggestion, so Tab
 * reaches each and Enter or Space taps it. A button's name is its label, also as a tile (the
 * image's alternative text), so a voice command says what the button shows; a suggestion's
 * `description` is said after it, as the button's description (the car a number stands for).
 *
 * **After a tap** the app decides: to take one answer, it sets `chosen` to the tapped suggestion
 * and `disabled`, and the group stays in view with the chosen suggestion shown as pressed; to keep
 * the group active (a "Show more"), it sets neither. While `disabled`, the buttons take no tap and
 * leave the Tab order. A group that stops taking taps while the keyboard's focus is on one of its
 * buttons hands the focus on to where Tab would go next, which a disabled button would drop to
 * the page; a finger's or a mouse's tap leaves the focus alone. Whether the focus came from the
 * keyboard is the browser's judgment (`:focus-visible`): a screen reader in browse mode or a voice
 * command that taps a suggestion counts as a pointer, so the focus is left alone, and those tools
 * keep their own place on the page.
 *
 * Its buttons are the kit's `NeatButton`, `outlined` (an outline shows on a card in both themes,
 * where the `secondary` fill is the card's own color in dark) and `small` unless `size` says
 * otherwise (`touch` for a kiosk or a phone), with `wrap`, since an app or a model writes the
 * labels and their length is not known, and as tiles `stacked`.
 *
 * An empty `suggestions` draws nothing, and the host is no group then.
 */
@Component({
  selector: 'neat-suggestions',
  imports: [NeatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.role]': "suggestions().length ? 'group' : null",
    '[attr.aria-label]': 'suggestions().length ? name() : null',
    '[attr.data-layout]': 'shownLayout()',
  },
  template: `
    @for (item of items(); track $index) {
      <button
        neatButton
        type="button"
        variant="outlined"
        wrap
        [size]="size()"
        [stacked]="tiles()"
        [disabled]="disabled()"
        [pressed]="item.pressed"
        [attr.aria-describedby]="item.suggestion.description ? id + '-' + $index : null"
        (click)="suggestionChosen.emit(item.suggestion)"
      >
        @if (tiles()) {
          @if (item.suggestion.image) {
            <img class="image" [src]="item.suggestion.image" [alt]="item.suggestion.label" />
          } @else {
            <span class="image placeholder" aria-hidden="true"></span>
          }
          <span class="caption" [attr.aria-hidden]="item.suggestion.image ? 'true' : null">{{
            item.suggestion.label
          }}</span>
        } @else {
          {{ item.suggestion.label }}
        }
      </button>
      @if (item.suggestion.description; as description) {
        <!-- Said after the button's name, as its description; never shown. -->
        <span hidden [id]="id + '-' + $index">{{ description }}</span>
      }
    }
  `,
  styleUrl: './suggestions.css',
})
export class NeatSuggestions<T = unknown> {
  /** The suggestions, in their order: one button each. */
  readonly suggestions = input.required<readonly NeatSuggestion<T>[]>();
  /**
   * How they are laid out (`NeatSuggestionsLayout`): `auto`, the default, picks `tiles` when any
   * suggestion has an image, else `row`.
   */
  readonly layout = input<NeatSuggestionsLayout>('auto');
  /** No tap: the buttons stay in view, dimmed and out of the Tab order. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * The suggestion to show as chosen, pressed, also while `disabled`: one of `suggestions`, the
   * same object (given twice, its first button). One that is not among them (the app replaced the
   * suggestions) marks nothing. While one is shown, every button of the group says whether it is
   * the chosen one (`aria-pressed`).
   */
  readonly chosen = input<NeatSuggestion<T> | null>(null);
  /**
   * The group's accessible name, such as the question the suggestions answer ("Which car");
   * "Suggestions" when none is given, or an empty one.
   */
  readonly label = input<string>();
  /**
   * The buttons' size (`NeatButtonSize`): `small`, the default, keeps the group compact; `touch`
   * makes each a 48 px target, for a kiosk or a phone.
   */
  readonly size = input<NeatButtonSize>('small');
  /** A suggestion was tapped: the suggestion itself, as it is in `suggestions`. */
  readonly suggestionChosen = output<NeatSuggestion<T>>();

  /** The prefix of the ids of the suggestions' descriptions. */
  protected readonly id = `neat-suggestions-${nextSuggestionsId++}`;
  /** The group's accessible name. */
  protected readonly name = computed(() => this.label() || DEFAULT_LABEL);

  /** The layout drawn, `auto` resolved. */
  protected readonly shownLayout = computed(() => {
    const layout = this.layout();
    return layout === 'auto' ? autoLayout(this.suggestions()) : layout;
  });
  protected readonly tiles = computed(() => this.shownLayout() === 'tiles');
  /**
   * Each suggestion with its button's `pressed`: undefined while none is chosen, so the buttons are
   * plain buttons, not toggles.
   */
  protected readonly items = computed(() => {
    const suggestions = this.suggestions();
    const chosen = this.chosen();
    const marked = chosen === null ? -1 : suggestions.indexOf(chosen);
    return suggestions.map((suggestion, index) => ({
      suggestion,
      pressed: marked < 0 ? undefined : index === marked,
    }));
  });

  constructor() {
    // A button that stops taking taps while the keyboard's focus is on it would drop the focus to
    // the page: it goes on as Tab would. The transcript and the message box around a group do the
    // same for a group that goes, which the group cannot see.
    keepSuggestionFocus(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, () => {
      this.items();
      this.disabled();
    });
  }
}
