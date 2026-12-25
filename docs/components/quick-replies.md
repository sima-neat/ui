<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Quick replies

_Components › Chat_ · [All topics](../README.md)

A group of quick replies: suggestions the visitor taps instead of typing, such as the numbers of the candidates a board asks about, or questions to ask next.

```html
<neat-quick-replies
  label="Which car"
  [replies]="cars"
  [chosen]="picked()"
  [disabled]="picked() !== null"
  (choose)="follow($event)"
/>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/quick-replies/pictures-under-a-message.dark.webp">
<img src="../images/quick-replies/pictures-under-a-message.light.webp" alt="Quick replies: Pictures under a message" width="868">
</picture>

```ts
import { NeatQuickReplies, NEAT_QUICK_REPLY_LONG_LABEL } from '@sima-palette/ui/chat';
```

## Examples

### Under a message

Quick replies under a message: the board asks which car to follow and offers the numbers of the cars it sees. Short labels sit side by side. Tap one, or reach it with Tab and press Enter: the app sends its label as the visitor's answer and the board replies. The tapped reply stays marked and the group takes no more taps, since the conversation has moved on.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/quick-replies/under-a-message.dark.webp">
<img src="../images/quick-replies/under-a-message.light.webp" alt="Quick replies: Under a message" width="868">
</picture>

<details>
<summary>Code</summary>

`1-under-a-message.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatQuickReply,
} from '@sima-palette/ui/chat';

/** The board's question, with the replies the visitor can tap instead of typing. */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  replies: [
    { label: '1', value: 1 },
    { label: '2', value: 2 },
    { label: '3', value: 3 },
    { label: '4', value: 4 },
    { label: 'All of them', value: 'all' },
  ],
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

  protected answer(reply: NeatQuickReply): void {
    const text = reply.value === 'all' ? 'Following all 4 cars.' : `Following car ${reply.label}.`;
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: reply.label },
      { id: 'following', role: 'assistant', text },
    ]);
  }
}
```

`1-under-a-message.example.html`

```html
<neat-chat-transcript [messages]="messages()" (replyChosen)="answer($event.reply)" />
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

Quick replies with pictures: the board offers a crop of each car it sees, so the visitor picks by looking rather than by number. A reply with an `image` lays its group out as tiles, each the picture above its label; the label is the picture's alternative text too. The app hands the pictures over as any address an `img` shows (a crop from the board would come as a data URL).

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/quick-replies/pictures-under-a-message.dark.webp">
<img src="../images/quick-replies/pictures-under-a-message.light.webp" alt="Quick replies: Pictures under a message" width="868">
</picture>

<details>
<summary>Code</summary>

`2-pictures-under-a-message.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatQuickReply,
} from '@sima-palette/ui/chat';

/** The cars the board sees, by their number: a crop of each, and what it calls it. */
const CARS = [
  { label: '1', image: 'examples/car-1.svg', name: 'the red sedan' },
  { label: '2', image: 'examples/car-2.svg', name: 'the blue hatchback' },
  { label: '3', image: 'examples/car-3.svg', name: 'the white van' },
  { label: '4', image: 'examples/car-4.svg', name: 'the dark pickup truck' },
] as const;

/** The board's question, with a reply per car: its picture above its number. */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  replies: CARS.map(({ label, image, name }) => ({ label, image, value: name })),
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

  protected answer(reply: NeatQuickReply): void {
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: reply.label },
      { id: 'following', role: 'assistant', text: `Following ${String(reply.value)}.` },
    ]);
  }
}
```

`2-pictures-under-a-message.example.html`

```html
<neat-chat-transcript [messages]="messages()" (replyChosen)="answer($event.reply)" />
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

Suggestions above the message box, under a heading (`suggestionsLabel`): questions the visitor could ask next, or starters when a chat begins. Labels longer than a few words take a line each. Tap one: the app sends it as a question and takes the suggestions away; a typed question takes them away too.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/quick-replies/above-the-message-box.dark.webp">
<img src="../images/quick-replies/above-the-message-box.light.webp" alt="Quick replies: Above the message box" width="900">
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
  type NeatQuickReply,
} from '@sima-palette/ui/chat';

/** What the visitor could ask next, each with the pretend board's answer as its value. */
const SUGGESTIONS: readonly NeatQuickReply<string>[] = [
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
  protected readonly suggestions = signal<readonly NeatQuickReply[]>(SUGGESTIONS);

  /** A suggestion's value is the answer here; an app's could be anything it needs. */
  protected choose(suggestion: NeatQuickReply): void {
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

How a group lays itself out by default (`auto`), here in a column as narrow as a phone's: short labels side by side, wrapping onto the next line; a label longer than [`NEAT_QUICK_REPLY_LONG_LABEL`](../components/quick-replies.md#neat_quick_reply_long_label) characters makes the group a column, and a label too long for its line wraps inside its button, even inside a word as long as an address; any reply with an image makes the group tiles, a placeholder where a reply has none. The app can force a layout with `layout` ([`NeatQuickRepliesLayout`](../components/quick-replies.md#neatquickreplieslayout)).

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/quick-replies/layouts.dark.webp">
<img src="../images/quick-replies/layouts.light.webp" alt="Quick replies: Layouts" width="352">
</picture>

<details>
<summary>Code</summary>

`4-layouts.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatQuickReplies, type NeatQuickReply } from '@sima-palette/ui/chat';

@Component({
  selector: 'app-layouts',
  imports: [NeatQuickReplies],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-layouts.example.html',
  styleUrl: './layouts.example.css',
})
export class Layouts {
  protected readonly short: readonly NeatQuickReply[] = [
    { label: 'Yes', value: true },
    { label: 'No', value: false },
    { label: 'Not sure', value: null },
    { label: 'Show me first', value: 'show' },
  ];
  protected readonly long: readonly NeatQuickReply[] = [
    {
      label: 'https://board.local/recordings/camera-3/2026-12-25T10-42-07Z/clip-000412.mp4',
      value: 'clip-000412',
    },
    { label: 'Stop following', value: 'stop' },
  ];
  protected readonly pictures: readonly NeatQuickReply[] = [
    { label: 'Red sedan', image: 'examples/car-1.svg', value: 1 },
    { label: 'Blue hatchback', image: 'examples/car-2.svg', value: 2 },
    { label: 'Someone else', value: 'other' },
  ];
}
```

`4-layouts.example.html`

```html
<section>
  <h4>Short labels: a row</h4>
  <neat-quick-replies label="Is this the car" [replies]="short" />
</section>
<section>
  <h4>A long label: a column</h4>
  <neat-quick-replies label="Recording found" [replies]="long" />
</section>
<section>
  <h4>Pictures: tiles</h4>
  <neat-quick-replies label="Who to follow" [replies]="pictures" />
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

`neat-quick-replies` on its own, outside the transcript and the message box: the app keeps the reply tapped, shows it as `chosen` and sets `disabled`, so the group takes one answer and stays in view, the chosen reply pressed, the rest dimmed. Ask again clears both.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/quick-replies/one-answer.dark.webp">
<img src="../images/quick-replies/one-answer.light.webp" alt="Quick replies: One answer" width="282">
</picture>

<details>
<summary>Code</summary>

`5-one-answer.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatQuickReplies, type NeatQuickReply } from '@sima-palette/ui/chat';

@Component({
  selector: 'app-one-answer',
  imports: [NeatButton, NeatQuickReplies],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-one-answer.example.html',
  styleUrl: './one-answer.example.css',
})
export class OneAnswer {
  protected readonly cars: readonly NeatQuickReply<number>[] = [
    { label: '1', value: 11 },
    { label: '2', value: 12 },
    { label: '3', value: 13 },
    { label: '4', value: 14 },
  ];
  protected readonly picked = signal<NeatQuickReply<number> | null>(null);
}
```

`5-one-answer.example.html`

```html
<p>Which car should the board follow?</p>
<neat-quick-replies
  label="Which car"
  [replies]="cars"
  [chosen]="picked()"
  [disabled]="picked() !== null"
  (choose)="picked.set($event)"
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
/* The question, its replies and what the app made of the tap, one under the other. */
:host {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--neat-space-3);
}
```

</details>

## API

### `NeatQuickReplies`

Component from `@sima-palette/ui/chat`, selector `neat-quick-replies`.

```ts
readonly cars: NeatQuickReply<number>[] = [
  { label: '1', value: 11 },
  { label: '2', value: 12 },
];
readonly picked = signal<NeatQuickReply<number> | null>(null);

follow(reply: NeatQuickReply<number>): void {
  this.picked.set(reply);
  this.board.follow(reply.value);
}
```

The app sets every reply ([`NeatQuickReply`](../components/quick-replies.md#neatquickreply): a label, a value of any type, an optional image) and decides what a tap does: send the label as a question, or anything else. The kit shows them and emits the tapped reply as it was given, nothing more.

**Layout** follows the content unless `layout` says otherwise ([`NeatQuickRepliesLayout`](../components/quick-replies.md#neatquickreplieslayout)): short labels side by side in a row that wraps, a label longer than [`NEAT_QUICK_REPLY_LONG_LABEL`](../components/quick-replies.md#neat_quick_reply_long_label) makes it a column of full-width buttons, and an image makes it tiles, each its image above its label (a reply without one gets a placeholder). Images show only as tiles: a `row` or `column` the app forces shows the labels alone. A label too long for its line wraps inside its button.

**Keyboard and screen readers:** a group named by `label`, one button per reply, so Tab reaches each and Enter or Space taps it. An image's alternative text is its label.

**After a tap** the app decides: to take one answer, it sets `chosen` to the tapped reply and `disabled`, and the group stays in view with the chosen reply shown as pressed; to keep the group active (a "Show more"), it sets neither. While `disabled`, the buttons take no tap and leave the Tab order.

Its buttons are the kit's [`NeatButton`](../components/button.md#neatbutton), `outlined` and `small` (an outline shows on a card in both themes, where the `secondary` fill is the card's own color in dark), with `wrap`, since an app or a model writes the labels and their length is not known, and as tiles `stacked`.

An empty `replies` draws nothing, and the host is no group then.

**Inputs**

- **`replies`** `readonly NeatQuickReply<T>[]`, required

  The replies, in their order: one button each.

- **`layout`** `NeatQuickRepliesLayout`, default `'auto'`

  How they are laid out ([`NeatQuickRepliesLayout`](../components/quick-replies.md#neatquickreplieslayout)): `auto`, the default, picks `tiles`, `column` or `row` from the replies.

- **`disabled`** `boolean`, default `false`, transform `booleanAttribute`

  No tap: the buttons stay in view, dimmed and out of the Tab order.

- **`chosen`** `NeatQuickReply<T> | null`, default `null`

  The reply to show as chosen, pressed, also while `disabled`: one of `replies`, the same object. One that is not among them (the app replaced the replies) marks nothing. While one is shown, every button of the group says whether it is the chosen one (`aria-pressed`).

- **`label`** `string`, default `'Quick replies'`

  The group's accessible name, such as the question the replies answer.

**Outputs**

- **`choose`** `NeatQuickReply<T>`

  A reply was tapped: the reply itself, as it is in `replies`.

### `NeatQuickReply`

Interface from `@sima-palette/ui/chat`.

A quick reply: one suggestion the visitor can tap instead of typing, such as a number to pick a candidate by or a question to ask next. The app sets every reply and handles its tap; the kit only shows `label` (and `image`) and hands the reply back as it was given, `value` untouched.

**Members**

- **`label`** `string`

  The text on its button; also the image's alternative text.

- **`value`** `T`

  What the app needs to act on the tap: any type, never read by the kit.

- **`image`** `string`, optional

  A picture shown above the label, such as a crop of the object it names: an address an `img` shows, a data URL included. A reply with an image lays an `auto` group out as tiles; a `row` or `column` the app forces shows no images.

### `NeatQuickRepliesLayout`

Type from `@sima-palette/ui/chat`.

How a group of quick replies is laid out:

- `auto`, the default: `tiles` when any reply has an image, else `column` when any label is longer than [`NEAT_QUICK_REPLY_LONG_LABEL`](../components/quick-replies.md#neat_quick_reply_long_label), else `row`;
- `row`: side by side, wrapping onto the next line, labels alone (no images);
- `column`: one per line, across the width, labels alone (no images);
- `tiles`: a grid of tiles, each its image above its label, a placeholder where a reply has none.

```ts
type NeatQuickRepliesLayout = 'auto' | 'row' | 'column' | 'tiles'
```

### `NEAT_QUICK_REPLY_LONG_LABEL`

Constant from `@sima-palette/ui/chat`.

How many characters a quick reply's label may have before an `auto` group is a column.

```ts
const NEAT_QUICK_REPLY_LONG_LABEL: 24
```
