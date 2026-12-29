<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Suggestions

_Components › Chat_ · [All topics](../README.md)

A group of suggestions: what the visitor taps instead of typing, such as the numbers of the candidates a board asks about, or questions to ask next.

```html
<neat-suggestions
  label="Which car"
  [suggestions]="cars"
  [chosen]="picked()"
  [disabled]="picked() !== null"
  (suggestionChosen)="follow($event)"
/>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/suggestions/pictures-under-a-message.dark.webp">
<img src="../images/suggestions/pictures-under-a-message.light.webp" alt="Suggestions: Pictures under a message" width="868">
</picture>

```ts
import { NeatSuggestions } from '@sima-palette/ui/chat';
```

## Examples

### Under a message

Suggestions under a message: the board asks which car to follow and offers the numbers of the cars it sees. Short labels sit side by side. Tap one, or reach it with Tab and press Enter: the app sends its label as the visitor's answer and the board replies. The tapped suggestion stays marked and the group takes no more taps, since the conversation has moved on. The message's `suggestionsLabel` names the group for a screen reader ("Which car"); its `suggestionsLayout` would force a layout.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/suggestions/under-a-message.dark.webp">
<img src="../images/suggestions/under-a-message.light.webp" alt="Suggestions: Under a message" width="868">
</picture>

<details>
<summary>Code</summary>

`1-under-a-message.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatSuggestion,
} from '@sima-palette/ui/chat';

/** The board's question, with the suggestions the visitor can tap instead of typing. */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  suggestions: [
    { label: '1', value: 1 },
    { label: '2', value: 2 },
    { label: '3', value: 3 },
    { label: '4', value: 4 },
    { label: 'All of them', value: 'all' },
  ],
  suggestionsLabel: 'Which car',
};

@Component({
  selector: 'app-under-a-message',
  imports: [NeatChatTranscript],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-under-a-message.example.html',
  styleUrl: './under-a-message.example.css',
})
export class UnderAMessage {
  protected readonly messages = signal<readonly NeatChatMessage[]>([
    { id: 'ask', role: 'user', text: 'Follow the car' },
    QUESTION,
  ]);

  protected answer(suggestion: NeatSuggestion): void {
    const text =
      suggestion.value === 'all' ? 'Following all 4 cars.' : `Following car ${suggestion.label}.`;
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: suggestion.label },
      { id: 'following', role: 'assistant', text },
    ]);
  }
}
```

`1-under-a-message.example.html`

```html
<neat-chat-transcript [messages]="messages()" (suggestionChosen)="answer($event.suggestion)" />
```

`under-a-message.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height: room for the answer too. */
:host {
  display: flex;
  flex-direction: column;
  height: 20rem;
}
```

</details>

### Pictures under a message

Suggestions with pictures: the board offers a crop of each car it sees, so the visitor picks by looking rather than by number. A suggestion with an `image` lays its group out as tiles, each the picture above its label. The label is the button's name, which a voice command says ("click 3"), and each suggestion's `description` tells a screen reader which car it is ("3, the white van"), as the message's `suggestionsLabel` names the group ("Which car"). The app hands the pictures over as any address an `img` shows (a crop from the board would come as a data URL).

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/suggestions/pictures-under-a-message.dark.webp">
<img src="../images/suggestions/pictures-under-a-message.light.webp" alt="Suggestions: Pictures under a message" width="868">
</picture>

<details>
<summary>Code</summary>

`2-pictures-under-a-message.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatSuggestion,
} from '@sima-palette/ui/chat';

/** The cars the board sees, by their number: a crop of each, and what it calls it. */
const CARS = [
  { label: '1', image: 'examples/car-1.svg', name: 'the red sedan' },
  { label: '2', image: 'examples/car-2.svg', name: 'the blue hatchback' },
  { label: '3', image: 'examples/car-3.svg', name: 'the white van' },
  { label: '4', image: 'examples/car-4.svg', name: 'the dark pickup truck' },
] as const;

/**
 * The board's question, with a suggestion per car: its picture above its number, and what the
 * board calls it as the description a screen reader says after the number.
 */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  suggestions: CARS.map(({ label, image, name }) => ({
    label,
    image,
    description: name,
    value: name,
  })),
  suggestionsLabel: 'Which car',
};

@Component({
  selector: 'app-pictures-under-a-message',
  imports: [NeatChatTranscript],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-pictures-under-a-message.example.html',
  styleUrl: './pictures-under-a-message.example.css',
})
export class PicturesUnderAMessage {
  protected readonly messages = signal<readonly NeatChatMessage[]>([
    { id: 'ask', role: 'user', text: 'Follow the car' },
    QUESTION,
  ]);

  protected answer(suggestion: NeatSuggestion): void {
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: suggestion.label },
      { id: 'following', role: 'assistant', text: `Following ${String(suggestion.value)}.` },
    ]);
  }
}
```

`2-pictures-under-a-message.example.html`

```html
<neat-chat-transcript [messages]="messages()" (suggestionChosen)="answer($event.suggestion)" />
```

`pictures-under-a-message.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height: room for the tiles. */
:host {
  display: flex;
  flex-direction: column;
  height: 26rem;
}
```

</details>

### Above the message box

Suggestions above the message box, under a heading (`suggestionsLabel`): questions the visitor could ask next, or starters when a chat begins. They flow in a row, each button as wide as its question, wrapping onto the next line, so the box stays compact. Tap one: the app sends it as a question and takes the suggestions away; a typed question takes them away too.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/suggestions/above-the-message-box.dark.webp">
<img src="../images/suggestions/above-the-message-box.light.webp" alt="Suggestions: Above the message box" width="900">
</picture>

<details>
<summary>Code</summary>

`3-above-the-message-box.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  NeatMessageBox,
  type NeatChatMessage,
  type NeatSuggestion,
} from '@sima-palette/ui/chat';

/** What the visitor could ask next, each with the pretend board's answer as its value. */
const SUGGESTIONS: readonly NeatSuggestion<string>[] = [
  {
    label: 'Describe the truck in more detail',
    value: 'A blue box truck with a white cab, waiting at the crossing behind the train.',
  },
  { label: 'How many cars are there?', value: 'Four cars: two in each lane.' },
  { label: 'Follow the blue truck', value: 'Following the blue truck.' },
];

@Component({
  selector: 'app-above-the-message-box',
  imports: [NeatChatTranscript, NeatMessageBox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-above-the-message-box.example.html',
  styleUrl: './above-the-message-box.example.css',
})
export class AboveTheMessageBox {
  protected readonly messages = signal<readonly NeatChatMessage[]>([
    { id: 'q1', role: 'user', text: 'What is in the picture?' },
    {
      id: 'a1',
      role: 'assistant',
      text: 'A street with a light-rail train, several cars and a blue truck at a crossing.',
    },
  ]);
  protected readonly suggestions = signal<readonly NeatSuggestion[]>(SUGGESTIONS);

  /** A suggestion's value is the answer here; an app's could be anything it needs. */
  protected choose(suggestion: NeatSuggestion): void {
    this.ask(suggestion.label, String(suggestion.value));
  }

  protected ask(
    question: string,
    answer = 'This pretend board answers its suggestions only.',
  ): void {
    const turn = this.messages().length;
    this.suggestions.set([]);
    this.messages.update((messages) => [
      ...messages,
      { id: `q${turn}`, role: 'user', text: question },
      { id: `a${turn}`, role: 'assistant', text: answer },
    ]);
  }
}
```

`3-above-the-message-box.example.html`

```html
<neat-chat-transcript [messages]="messages()" />
<neat-message-box
  suggestionsLabel="You could ask"
  [suggestions]="suggestions()"
  (suggestionChosen)="choose($event)"
  (send)="ask($event.text)"
/>
```

`above-the-message-box.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height, the message box under it. */
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
  height: 25rem;
}
```

</details>

### Layouts

How a group lays itself out, here in a column as narrow as a phone's. By default (`auto`) the suggestions flow in a row that wraps onto the next line, each button as wide as its label; a label wider than the place wraps inside its button, even inside a word as long as a recording's id. Any suggestion with an image makes the group tiles, a placeholder where a suggestion has none. `auto` never picks a column: an app that wants one button per line, across the width, asks for it with `layout` ([`NeatSuggestionsLayout`](../components/suggestions.md#neatsuggestionslayout)), as the last group does.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/suggestions/layouts.dark.webp">
<img src="../images/suggestions/layouts.light.webp" alt="Suggestions: Layouts" width="352">
</picture>

<details>
<summary>Code</summary>

`4-layouts.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatSuggestions, type NeatSuggestion } from '@sima-palette/ui/chat';

@Component({
  selector: 'app-layouts',
  imports: [NeatSuggestions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-layouts.example.html',
  styleUrl: './layouts.example.css',
})
export class Layouts {
  protected readonly row: readonly NeatSuggestion[] = [
    { label: 'Play it', value: 'play' },
    { label: 'Stop following', value: 'stop' },
    {
      label: 'Recording 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      value: 'recording-9f86d081',
    },
  ];
  protected readonly pictures: readonly NeatSuggestion[] = [
    { label: 'Red sedan', image: 'examples/car-1.svg', value: 1 },
    { label: 'Blue hatchback', image: 'examples/car-2.svg', value: 2 },
    { label: 'Someone else', value: 'other' },
  ];
  protected readonly questions: readonly NeatSuggestion[] = [
    { label: 'What is the red car doing?', value: 'red' },
    { label: 'How many people are crossing?', value: 'people' },
    { label: 'Show the last minute again', value: 'replay' },
  ];
}
```

`4-layouts.example.html`

```html
<section>
  <h4>A row, each as wide as its label</h4>
  <neat-suggestions label="Recording found" [suggestions]="row" />
</section>
<section>
  <h4>Pictures: tiles</h4>
  <neat-suggestions label="Who to follow" [suggestions]="pictures" />
</section>
<section>
  <h4>A column, when the app asks for one</h4>
  <neat-suggestions label="You could ask" layout="column" [suggestions]="questions" />
</section>
```

`layouts.example.css`

```css
/* A column as narrow as a phone's chat, its groups one under the other. */
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-4);
  max-width: 20rem;
}

/* What each group shows, above it. */
h4 {
  margin: 0 0 var(--neat-space-2);
  font-weight: 500;
}
```

</details>

### One answer

`neat-suggestions` on its own, outside the transcript and the message box: the app keeps the suggestion tapped, shows it as `chosen` and sets `disabled`, so the group takes one answer and stays in view, the chosen suggestion pressed, the rest dimmed. Ask again clears both.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/suggestions/one-answer.dark.webp">
<img src="../images/suggestions/one-answer.light.webp" alt="Suggestions: One answer" width="282">
</picture>

<details>
<summary>Code</summary>

`5-one-answer.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatSuggestions, type NeatSuggestion } from '@sima-palette/ui/chat';

@Component({
  selector: 'app-one-answer',
  imports: [NeatButton, NeatSuggestions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-one-answer.example.html',
  styleUrl: './one-answer.example.css',
})
export class OneAnswer {
  protected readonly cars: readonly NeatSuggestion<number>[] = [
    { label: '1', value: 11 },
    { label: '2', value: 12 },
    { label: '3', value: 13 },
    { label: '4', value: 14 },
  ];
  protected readonly picked = signal<NeatSuggestion<number> | null>(null);
}
```

`5-one-answer.example.html`

```html
<p>Which car should the board follow?</p>
<neat-suggestions
  label="Which car"
  [suggestions]="cars"
  [chosen]="picked()"
  [disabled]="picked() !== null"
  (suggestionChosen)="picked.set($event)"
/>
@if (picked(); as car) {
  <p>Following car {{ car.label }} (track {{ car.value }}).</p>
  <button neatButton class="again" type="button" variant="text" (click)="picked.set(null)">
    Ask again
  </button>
}
```

`one-answer.example.css`

```css
/* The question, its suggestions and what the app made of the tap, one under the other. */
:host {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--neat-space-3);
}
```

</details>

## API

### `NeatSuggestions`

Component from `@sima-palette/ui/chat`, selector `neat-suggestions`.

```ts
readonly cars: NeatSuggestion<number>[] = [
  { label: '1', value: 11 },
  { label: '2', value: 12 },
];
readonly picked = signal<NeatSuggestion<number> | null>(null);

follow(suggestion: NeatSuggestion<number>): void {
  this.picked.set(suggestion);
  this.board.follow(suggestion.value);
}
```

The app sets every suggestion ([`NeatSuggestion`](../components/suggestions.md#neatsuggestion): a label, a value of any type, an optional image and description) and decides what a tap does: send the label as a question, or anything else. The kit shows them and emits the tapped suggestion as it was given, nothing more.

**Layout** follows the content unless `layout` says otherwise ([`NeatSuggestionsLayout`](../components/suggestions.md#neatsuggestionslayout)): the labels side by side in a row that wraps, each button as wide as its label, and an image makes it tiles, each its image above its label (a suggestion without one gets a placeholder). A label wider than the place wraps inside its button. A `column` of full-width buttons, one per line, is the app's to ask for. Images show only as tiles: a `row` or `column` the app forces shows the labels alone. Tiles take the width of the box around the group, so give that box a width: in a box sized by its content (an inline block, a flex item without a width) they stand in one column.

**Keyboard and screen readers:** a group named by `label`, one button per suggestion, so Tab reaches each and Enter or Space taps it. A button's name is its label, also as a tile (the image's alternative text), so a voice command says what the button shows; a suggestion's `description` is said after it, as the button's description (the car a number stands for).

**After a tap** the app decides: to take one answer, it sets `chosen` to the tapped suggestion and `disabled`, and the group stays in view with the chosen suggestion shown as pressed; to keep the group active (a "Show more"), it sets neither. While `disabled`, the buttons take no tap and leave the Tab order. A group that stops taking taps while the keyboard's focus is on one of its buttons hands the focus on to where Tab would go next, which a disabled button would drop to the page; a finger's or a mouse's tap leaves the focus alone. Whether the focus came from the keyboard is the browser's judgment (`:focus-visible`): a screen reader in browse mode or a voice command that taps a suggestion counts as a pointer, so the focus is left alone, and those tools keep their own place on the page.

Its buttons are the kit's [`NeatButton`](../components/button.md#neatbutton), `outlined` (an outline shows on a card in both themes, where the `secondary` fill is the card's own color in dark) and `small` unless `size` says otherwise (`touch` for a kiosk or a phone), with `wrap`, since an app or a model writes the labels and their length is not known, and as tiles `stacked`.

An empty `suggestions` draws nothing, and the host is no group then.

**Inputs**

- **`suggestions`** `readonly NeatSuggestion<T>[]`, required

  The suggestions, in their order: one button each.

- **`layout`** `NeatSuggestionsLayout`, default `'auto'`

  How they are laid out ([`NeatSuggestionsLayout`](../components/suggestions.md#neatsuggestionslayout)): `auto`, the default, picks `tiles` when any suggestion has an image, else `row`.

- **`disabled`** `boolean`, default `false`, transform `booleanAttribute`

  No tap: the buttons stay in view, dimmed and out of the Tab order.

- **`chosen`** `NeatSuggestion<T> | null`, default `null`

  The suggestion to show as chosen, pressed, also while `disabled`: one of `suggestions`, the same object (given twice, its first button). One that is not among them (the app replaced the suggestions) marks nothing. While one is shown, every button of the group says whether it is the chosen one (`aria-pressed`).

- **`label`** `string`

  The group's accessible name, such as the question the suggestions answer ("Which car"); "Suggestions" when none is given, or an empty one.

- **`size`** `NeatButtonSize`, default `'small'`

  The buttons' size ([`NeatButtonSize`](../components/button.md#neatbuttonsize)): `small`, the default, keeps the group compact; `touch` makes each a 48 px target, for a kiosk or a phone.

**Outputs**

- **`suggestionChosen`** `NeatSuggestion<T>`

  A suggestion was tapped: the suggestion itself, as it is in `suggestions`.

### `NeatSuggestion`

Interface from `@sima-palette/ui/chat`.

A suggestion: something the visitor can tap instead of typing, such as a number to pick a candidate by or a question to ask next. The app sets every suggestion and handles its tap; the kit only shows `label` (and `image`) and hands the suggestion back as it was given, `value` untouched.

**Members**

- **`label`** `string`

  The text on its button and the button's name, which a voice command says; also the image's alternative text.

- **`value`** `T`

  What the app needs to act on the tap: any type, never read by the kit.

- **`image`** `string`, optional

  A picture shown above the label, such as a crop of the object it names: an address an `img` shows, a data URL included. A suggestion with an image lays an `auto` group out as tiles; a `row` or `column` the app forces shows no images.

- **`description`** `string`, optional

  What the suggestion stands for, said by a screen reader after the label (the button's description), never shown: what a number or a picture means, such as "the red sedan" for car 1. The label stays the button's name.

### `NeatSuggestionPick`

Interface from `@sima-palette/ui/chat`.

A suggestion under a message that a tap (or Enter or Space) chose: the message, and the suggestion as it is in the message's `suggestions`.

**Members**

- **`message`** `NeatChatMessage`

  The message the suggestion is under, as it is in `messages`.

- **`suggestion`** `NeatSuggestion`

  The suggestion tapped, as it is in the message's `suggestions`.

### `NeatSuggestionsLayout`

Type from `@sima-palette/ui/chat`.

How a group of suggestions is laid out:

- `auto`, the default: `tiles` when any suggestion has an image, else `row`;
- `row`: side by side, wrapping onto the next line, each as wide as its label, labels alone (no images);
- `column`: one per line, across the width, labels alone (no images); never picked by `auto`;
- `tiles`: a grid of tiles, each its image above its label, a placeholder where a suggestion has none.

```ts
type NeatSuggestionsLayout = 'auto' | 'row' | 'column' | 'tiles'
```
