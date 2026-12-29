import type { NeatButtonSize } from '@sima-palette/ui';
import type { NeatSpeech } from '@sima-palette/ui/markdown';

/** Who wrote a message: the visitor (`user`) or the model (`assistant`), as OpenAI's API says. */
export type NeatChatRole = 'user' | 'assistant';

/**
 * Where a reply is:
 * - `waiting`: sent, no word yet;
 * - `streaming`: its text grows;
 * - `done`: complete (a message without a state is done);
 * - `stopped`: cut short by the visitor (Stop), its text as far as it came;
 * - `error`: it failed, and `error` says why.
 */
export type NeatChatState = 'waiting' | 'streaming' | 'done' | 'stopped' | 'error';

/**
 * A picture attached to a question: shown as a thumbnail in the message box and in the message.
 * `src` is what an `img` shows (an object URL from `pictureFromFile`, or any address), `name` its
 * alternative text, and `file` the picture itself, for the app to send.
 */
export interface NeatChatPicture {
  /** Unique among the pictures shown together. */
  readonly id: string;
  readonly src: string;
  readonly name: string;
  readonly file?: File;
}

/**
 * One message of a conversation, plain data the app owns: a question or a reply. While a reply
 * streams, the app writes its whole text so far with each piece that arrives (a new object each
 * time, the same `id`); the transcript shows what is new.
 */
export interface NeatChatMessage {
  /** Stable for the message's life: the transcript keeps its elements by it. */
  readonly id: string;
  readonly role: NeatChatRole;
  /** A reply's text is Markdown; a question's is shown as written. */
  readonly text: string;
  readonly pictures?: readonly NeatChatPicture[];
  /** `done` when not given. */
  readonly state?: NeatChatState;
  /** Why the reply failed, shown while `state` is `error`: the server's message, as it is. */
  readonly error?: string;
  /**
   * A question the visitor spoke: its text is what speech-to-text heard, and it arrives in the
   * transcript deciphered.
   */
  readonly heard?: boolean;
  /**
   * What read aloud is saying of this reply now (`NeatSpeech`): keep it on the last sentence
   * played until the next begins, and clear it when reading ends.
   */
  readonly speech?: NeatSpeech;
  /**
   * Suggestions under the message (`NeatSuggestion`), shown once it is `done` or `stopped`: the
   * board's candidates to pick from, questions to ask next. The transcript reports a tap
   * (`suggestionChosen`), shows the suggestion chosen and stops the group taking taps; they stop
   * too once a later message is in the conversation. Replacing them with other suggestions (other
   * labels or images) starts the group afresh, as does the reply asked again (seen `waiting` or
   * `streaming` again); other values alone keep the suggestion chosen, so a new question takes a
   * new message (id), new labels or images, or the reply asked again.
   */
  readonly suggestions?: readonly NeatSuggestion[];
  /**
   * The suggestions stay active after a tap, nothing marked as chosen: for suggestions with an
   * effect of their own that may be tapped again, such as "Show more". A later message still ends
   * them.
   */
  readonly suggestionsStay?: boolean;
  /**
   * How the suggestions are laid out (`NeatSuggestionsLayout`); `auto`, the default, picks from
   * them.
   */
  readonly suggestionsLayout?: NeatSuggestionsLayout;
  /**
   * The suggestions' group's accessible name, such as the question they answer ("Which car");
   * "Suggestions" by default. Not shown: the message above them is their visible question.
   */
  readonly suggestionsLabel?: string;
  /**
   * The size of the suggestions' buttons (`NeatButtonSize`); `small`, the default, keeps them
   * compact, `touch` makes each a 48 px target.
   */
  readonly suggestionsSize?: NeatButtonSize;
}

/**
 * A suggestion under a message that a tap (or Enter or Space) chose: the message, and the
 * suggestion as it is in the message's `suggestions`.
 */
export interface NeatSuggestionPick {
  /** The message the suggestion is under, as it is in `messages`. */
  readonly message: NeatChatMessage;
  /** The suggestion tapped, as it is in the message's `suggestions`. */
  readonly suggestion: NeatSuggestion;
}

/**
 * A suggestion: something the visitor can tap instead of typing, such as a number to pick a
 * candidate by or a question to ask next. The app sets every suggestion and handles its tap; the
 * kit only shows `label` (and `image`) and hands the suggestion back as it was given, `value`
 * untouched.
 */
export interface NeatSuggestion<T = unknown> {
  /**
   * The text on its button and the button's name, which a voice command says; also the image's
   * alternative text.
   */
  readonly label: string;
  /** What the app needs to act on the tap: any type, never read by the kit. */
  readonly value: T;
  /**
   * A picture shown above the label, such as a crop of the object it names: an address an `img`
   * shows, a data URL included. A suggestion with an image lays an `auto` group out as tiles; a
   * `row` or `column` the app forces shows no images.
   */
  readonly image?: string;
  /**
   * What the suggestion stands for, said by a screen reader after the label (the button's
   * description), never shown: what a number or a picture means, such as "the red sedan" for
   * car 1. The label stays the button's name.
   */
  readonly description?: string;
}

/**
 * How a group of suggestions is laid out:
 *
 * - `auto`, the default: `tiles` when any suggestion has an image, else `row`;
 * - `row`: side by side, wrapping onto the next line, each as wide as its label, labels alone (no
 *   images);
 * - `column`: one per line, across the width, labels alone (no images); never picked by `auto`;
 * - `tiles`: a grid of tiles, each its image above its label, a placeholder where a suggestion has
 *   none.
 */
export type NeatSuggestionsLayout = 'auto' | 'row' | 'column' | 'tiles';

/** What the message box sends: the question's text and its pictures. */
export interface NeatChatDraft {
  readonly text: string;
  readonly pictures: readonly NeatChatPicture[];
}
