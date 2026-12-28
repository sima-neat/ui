<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Transcript

_Components › Chat_ · [All topics](../README.md)

A conversation with a model, drawn from the app's messages on Spartan's message: the visitor's questions with their pictures on a tint of the primary at the end side, the model's replies as Markdown across the width, without a box.

```html
<neat-page scroll="none">
  <neat-chat-transcript [messages]="conversation.messages()" />
  <neat-message-box (send)="conversation.ask($event)" />
</neat-page>
```

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/transcript/conversation.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/transcript/conversation.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/conversation.dark.animated.webp">
<img src="../images/transcript/conversation.light.animated.webp" alt="Transcript: Conversation" width="867">
</picture>

```ts
import { NeatChatTranscript, NeatChatMessageFooter, NeatChatErrorActions, NEAT_PICTURE_MOTIONS } from '@sima-palette/ui/chat';
```

## Examples

### Conversation

A question with a picture and its reply streaming in, as the app writes it: the whole text so far, once per piece. While the reply waits, the picture comes into focus as the board reads it and an orb counts to the first word. Once it is done, the app's line under it gives the board's figures. The picture's Expand shows it whole over the conversation. The conversation starts again after a pause, with a new reply.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/transcript/conversation.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/transcript/conversation.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/conversation.dark.animated.webp">
<img src="../images/transcript/conversation.light.animated.webp" alt="Transcript: Conversation" width="867">
</picture>

<details>
<summary>Code</summary>

`1-conversation.example.ts`

```ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  NeatChatMessageFooter,
  NeatChatTranscript,
  type NeatChatMessage,
} from '@sima-palette/ui/chat';

/** The reply this example streams. */
const REPLY =
  'Three jars of dried pasta, a bottle of **olive oil** and canned tomatoes. Together that is most ' +
  'of a *pasta al pomodoro*: sauté the garlic in the oil, add the tomatoes, and let them simmer ' +
  'while the pasta boils.';

const PIECES = REPLY.match(/\s+|\S+/g) ?? [];

@Component({
  selector: 'app-conversation',
  imports: [NeatChatTranscript, NeatChatMessageFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-conversation.example.html',
  styleUrl: './conversation.example.css',
})
export class Conversation {
  private readonly reply = signal<NeatChatMessage>({
    id: 'reply-1',
    role: 'assistant',
    text: '',
    state: 'waiting',
  });

  protected readonly messages = computed<NeatChatMessage[]>(() => [
    {
      id: 'q1',
      role: 'user',
      text: "What's on this shelf, and what could I cook with it?",
      pictures: [{ id: 'shelf', src: 'examples/shelf.webp', name: 'A kitchen shelf' }],
    },
    this.reply(),
  ]);

  constructor() {
    let tick = 0;
    let round = 1;
    const timer = setInterval(() => {
      tick++;
      const shown = tick - 10; // a first word after 0.4 s
      if (shown > 0 && shown <= PIECES.length) {
        this.reply.set({
          id: `reply-${round}`,
          role: 'assistant',
          text: PIECES.slice(0, shown).join(''),
          state: shown === PIECES.length ? 'done' : 'streaming',
        });
      } else if (shown > PIECES.length + 60) {
        tick = 0;
        round++;
        // A new reply, so the transcript sees it wait and reads the picture again.
        this.reply.set({ id: `reply-${round}`, role: 'assistant', text: '', state: 'waiting' });
      }
    }, 40);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
```

`1-conversation.example.html`

```html
<neat-chat-transcript [messages]="messages()">
  <ng-template neatChatMessageFooter let-message>
    @if (message.role === 'assistant' && message.state === 'done') {
      <span>first word 0.22 s · 24.6 words/s</span>
    }
  </ng-template>
</neat-chat-transcript>
```

`conversation.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height. */
:host {
  display: flex;
  flex-direction: column;
  height: 23rem;
}
```

</details>

### Before the first message

Before the first message the transcript says there are none yet: the no-messages icon, large and muted, over `emptyTitle` and the app's `emptyHint`, how to begin. Only the app knows whether the visitor can also speak, so the hint is its own.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/before-the-first-message.dark.webp">
<img src="../images/transcript/before-the-first-message.light.webp" alt="Transcript: Before the first message" width="266">
</picture>

<details>
<summary>Code</summary>

`2-before-the-first-message.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatChatTranscript } from '@sima-palette/ui/chat';

@Component({
  selector: 'app-before-the-first-message',
  imports: [NeatChatTranscript],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-before-the-first-message.example.html',
  styleUrl: './before-the-first-message.example.css',
})
export class BeforeTheFirstMessage {}
```

`2-before-the-first-message.example.html`

```html
<neat-chat-transcript [messages]="[]" emptyHint="Type or speak to start a conversation." />
```

`before-the-first-message.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height: room for its note, no more. */
:host {
  display: flex;
  flex-direction: column;
  height: 16rem;
}
```

</details>

### States

The other states of a reply: one the visitor stopped, one that failed, with the app's New chat button in its callout, and one still waiting for its first word.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/states.dark.webp">
<img src="../images/transcript/states.light.webp" alt="Transcript: States" width="867">
</picture>

<details>
<summary>Code</summary>

`3-states.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import {
  NeatChatErrorActions,
  NeatChatTranscript,
  type NeatChatMessage,
} from '@sima-palette/ui/chat';

/** A conversation that holds every state a reply has. */
const CONVERSATION: NeatChatMessage[] = [
  { id: 'q1', role: 'user', text: 'Describe the picture in detail.' },
  { id: 'a1', role: 'assistant', text: 'A kitchen shelf with three jars of', state: 'stopped' },
  { id: 'q2', role: 'user', text: 'And now in one sentence?' },
  {
    id: 'a2',
    role: 'assistant',
    text: '',
    state: 'error',
    error: 'The conversation is too long for the model. Start a new chat to go on.',
  },
  { id: 'q3', role: 'user', text: 'What do you see?' },
  { id: 'a3', role: 'assistant', text: '', state: 'waiting' },
];

@Component({
  selector: 'app-states',
  imports: [NeatButton, NeatChatErrorActions, NeatChatTranscript],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-states.example.html',
  styleUrl: './states.example.css',
})
export class States {
  protected readonly messages = signal<NeatChatMessage[]>(CONVERSATION);

  protected newChat(): void {
    this.messages.set([]);
    setTimeout(() => this.messages.set(CONVERSATION), 1500);
  }
}
```

`3-states.example.html`

```html
<neat-chat-transcript [messages]="messages()">
  <ng-template neatChatErrorActions>
    <button neatButton variant="secondary" size="small" type="button" (click)="newChat()">
      New chat
    </button>
  </ng-template>
</neat-chat-transcript>
```

`states.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height. */
:host {
  display: flex;
  flex-direction: column;
  height: 36rem;
}
```

</details>

### Motion

The transcript's motions: while the reply waits, its question's picture shows the board reading it (`pictureMotion`), its patches flying into the reply's orb with `pictureFlight`, and the reply counts to its first word; then its text streams in the `textMotion`. Pick any, and the next round shows it. Each round's reply is a new message, so the transcript sees it wait.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/motion.dark.webp">
<img src="../images/transcript/motion.light.webp" alt="Transcript: Motion" width="884">
</picture>

<details>
<summary>Code</summary>

`4-motion.example.ts`

```ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  NEAT_PICTURE_MOTIONS,
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatPictureMotion,
} from '@sima-palette/ui/chat';
import { NEAT_TEXT_MOTIONS, type NeatTextMotion } from '@sima-palette/ui/markdown';
import { NeatSelect, type NeatSelectOption } from '@sima-palette/ui/select';
import { NeatSwitch } from '@sima-palette/ui/switch';

/** The reply this example streams. */
const REPLY =
  'Three jars of dried pasta, a bottle of **olive oil** and canned tomatoes. Together that is most ' +
  'of a *pasta al pomodoro*: sauté the garlic in the oil, add the tomatoes, and let them simmer ' +
  'while the pasta boils.';

const PIECES = REPLY.match(/\s+|\S+/g) ?? [];

/** How long the board reads the picture before the first word, and the pause after a reply. */
const WAIT_MS = 1300;
const PAUSE_MS = 3000;
/** How often a piece arrives: 25 a second. */
const PIECE_MS = 40;

const TEXT_NAMES: Record<NeatTextMotion, string> = {
  plain: 'Plain',
  focus: 'Focus',
  decrypt: 'Decrypt',
  'reverse-explosion': 'Reverse explosion',
  'token-flash': 'Token flash',
  'drop-in': 'Drop-in',
  'word-cloud': 'Word cloud',
};

const PICTURE_NAMES: Record<NeatPictureMotion, string> = {
  'coming-into-focus': 'Coming into focus',
  'beam-and-patches': 'Beam and patches',
  viewfinder: 'Viewfinder',
  none: 'None',
};

@Component({
  selector: 'app-motion',
  imports: [NeatChatTranscript, NeatSelect, NeatSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-motion.example.html',
  styleUrl: './motion.example.css',
})
export class Motion {
  protected readonly textMotions: NeatSelectOption<NeatTextMotion>[] = NEAT_TEXT_MOTIONS.map(
    (motion) => ({ value: motion, label: TEXT_NAMES[motion] }),
  );
  protected readonly pictureMotions: NeatSelectOption<NeatPictureMotion>[] =
    NEAT_PICTURE_MOTIONS.map((motion) => ({ value: motion, label: PICTURE_NAMES[motion] }));
  protected readonly textMotion = signal<NeatTextMotion | null>('focus');
  protected readonly pictureMotion = signal<NeatPictureMotion | null>('coming-into-focus');
  protected readonly pictureFlight = signal(true);

  private readonly reply = signal<NeatChatMessage>({
    id: 'reply-1',
    role: 'assistant',
    text: '',
    state: 'waiting',
  });

  protected readonly messages = computed<NeatChatMessage[]>(() => [
    {
      id: 'question',
      role: 'user',
      text: "What's on this shelf, and what could I cook with it?",
      pictures: [{ id: 'shelf', src: 'examples/shelf.webp', name: 'A kitchen shelf' }],
    },
    this.reply(),
  ]);

  constructor() {
    let round = 1;
    let timer: ReturnType<typeof setTimeout>;
    const stream = (shown: number) => {
      const id = `reply-${round}`;
      this.reply.set({
        id,
        role: 'assistant',
        text: PIECES.slice(0, shown).join(''),
        state: shown === PIECES.length ? 'done' : 'streaming',
      });
      if (shown < PIECES.length) timer = setTimeout(() => stream(shown + 1), PIECE_MS);
      else timer = setTimeout(wait, PAUSE_MS);
    };
    const wait = () => {
      round++;
      this.reply.set({ id: `reply-${round}`, role: 'assistant', text: '', state: 'waiting' });
      timer = setTimeout(() => stream(1), WAIT_MS);
    };
    timer = setTimeout(() => stream(1), WAIT_MS);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
```

`4-motion.example.html`

```html
<div class="controls">
  <neat-select
    label="Text motion"
    showLabel
    labelPosition="inline"
    width="content"
    [options]="textMotions"
    [(value)]="textMotion"
  />
  <neat-select
    label="Picture motion"
    showLabel
    labelPosition="inline"
    width="content"
    [options]="pictureMotions"
    [(value)]="pictureMotion"
  />
  <button neatSwitch [(checked)]="pictureFlight">Patches fly to the reply</button>
</div>
<neat-chat-transcript
  [messages]="messages()"
  [textMotion]="textMotion() ?? 'plain'"
  [pictureMotion]="pictureMotion() ?? 'none'"
  [pictureFlight]="pictureFlight()"
/>
```

`motion.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height. */
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
  height: 26rem;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--neat-space-4);
}
```

</details>

### Heard question

A heard question (`heard`, a question the visitor spoke) arriving in the transcript deciphered: its letters come out of glyphs, again every few seconds. The bubble has its whole size from the start.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/transcript/heard-question.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/transcript/heard-question.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/heard-question.dark.animated.webp">
<img src="../images/transcript/heard-question.light.animated.webp" alt="Transcript: Heard question" width="468">
</picture>

<details>
<summary>Code</summary>

`5-heard-question.example.ts`

```ts
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import {
  NeatChatMessageFooter,
  NeatChatTranscript,
  type NeatChatMessage,
} from '@sima-palette/ui/chat';

/** The question as speech-to-text heard it. */
const HEARD = "What's on this shelf, and which of it would you cook with?";
/** How long each heard question stays before the next. */
const ROUND_MS = 3000;

@Component({
  selector: 'app-heard-question',
  imports: [NeatChatTranscript, NeatChatMessageFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-heard-question.example.html',
  styleUrl: './heard-question.example.css',
})
export class HeardQuestion {
  protected readonly messages = signal<NeatChatMessage[]>([]);

  constructor() {
    let round = 0;
    const ask = () => {
      // A new id each round: the transcript sees a new heard question arrive.
      this.messages.set([{ id: `heard-${round}`, role: 'user', text: HEARD, heard: true }]);
      round++;
    };
    // The first round starts after the transcript's first render, so its question arrives.
    let timer = setTimeout(ask, 100);
    const interval = setInterval(() => {
      clearTimeout(timer);
      timer = setTimeout(ask);
    }, ROUND_MS);
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(timer);
      clearInterval(interval);
    });
  }
}
```

`5-heard-question.example.html`

```html
<neat-chat-transcript [messages]="messages()">
  <ng-template neatChatMessageFooter let-message>
    @if (message.heard) {
      <span>heard in 0.31 s · English</span>
    }
  </ng-template>
</neat-chat-transcript>
```

`heard-question.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height. */
:host {
  display: flex;
  flex-direction: column;
  height: 12rem;
}
```

</details>

### Read aloud

A reply read aloud: its sentences come from [`neatSpeakable`](../components/markdown.md#neatspeakable), and each is "spoken" in turn at the pace of a voice, with a pretend voice's samples. The app gives the sentence being said to the reply as its `speech`, and the transcript shows it in the `speakingMotion`: the sentence, the equalizer, or the waveform's strip under the reply. Pick one; the reply is read again after a pause.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/transcript/read-aloud.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/transcript/read-aloud.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/transcript/read-aloud.dark.animated.webp">
<img src="../images/transcript/read-aloud.light.animated.webp" alt="Transcript: Read aloud" width="900">
</picture>

<details>
<summary>Code</summary>

`6-read-aloud.example.ts`

```ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { NeatChatTranscript, type NeatChatMessage } from '@sima-palette/ui/chat';
import {
  NEAT_SPEAKING_MOTIONS,
  neatSpeakable,
  type NeatSpeakingMotion,
  type NeatSpeech,
} from '@sima-palette/ui/markdown';
import { NeatSelect, type NeatSelectOption } from '@sima-palette/ui/select';

/** The reply read aloud: the moments mockup's two sentences. */
const REPLY =
  'Three jars of dried pasta, a bottle of olive oil, canned tomatoes and a braid of garlic. ' +
  'Together that is most of a *pasta al pomodoro*.';
/** How long a sentence takes to say: 55 ms a character, the mockup's pace. */
const MS_PER_CHARACTER = 55;
/** The pretend voice: its sample rate, its pitch, and the strip's bars its loudness follows. */
const SAMPLE_RATE = 8000;
const PITCH = 220;
const BARS = 90;
/** The pause after the reply before it is read again. */
const PAUSE_MS = 600;

const NAMES: Record<NeatSpeakingMotion, string> = {
  sentence: 'Sentence',
  equalizer: 'Equalizer',
  waveform: 'Waveform',
};

/** A seeded random, so the pretend voice is the same each time (mulberry32). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A pretend voice for sentence `k` lasting `ms`: a tone whose loudness follows the mockup's waveform. */
function voice(k: number, ms: number): Float32Array {
  const random = seeded(k + 1);
  const shape = Array.from({ length: BARS }, (_, i) =>
    Math.max(0.05, Math.abs(Math.sin(i * 0.35) * Math.sin(i * 0.11 + k)) * (0.5 + random() * 0.5)),
  );
  const samples = new Float32Array(Math.round((ms / 1000) * SAMPLE_RATE));
  for (let j = 0; j < samples.length; j++) {
    const bar = Math.min(BARS - 1, Math.floor((j / samples.length) * BARS));
    samples[j] = shape[bar] * Math.sin((2 * Math.PI * PITCH * j) / SAMPLE_RATE);
  }
  return samples;
}

@Component({
  selector: 'app-read-aloud',
  imports: [NeatChatTranscript, NeatSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-read-aloud.example.html',
  styleUrl: './read-aloud.example.css',
})
export class ReadAloud {
  protected readonly motions: readonly NeatSelectOption<NeatSpeakingMotion>[] =
    NEAT_SPEAKING_MOTIONS.map((motion) => ({ value: motion, label: NAMES[motion] }));
  protected readonly motion = signal<NeatSpeakingMotion | null>('waveform');
  private readonly speech = signal<NeatSpeech | null>(null);

  protected readonly messages = computed<NeatChatMessage[]>(() => {
    const speech = this.speech();
    return [
      { id: 'question', role: 'user', text: "What's on this shelf?" },
      { id: 'reply', role: 'assistant', text: REPLY, ...(speech ? { speech } : {}) },
    ];
  });

  constructor() {
    const sentences = neatSpeakable(REPLY);
    let timer: ReturnType<typeof setTimeout>;
    const say = (k: number) => {
      if (k === sentences.length) {
        this.speech.set(null);
        timer = setTimeout(() => say(0), PAUSE_MS);
        return;
      }
      const sentence = sentences[k];
      const ms = sentence.text.length * MS_PER_CHARACTER;
      this.speech.set({
        from: sentence.from,
        to: sentence.to,
        startedAt: performance.now(),
        audio: { samples: voice(k, ms), sampleRate: SAMPLE_RATE },
      });
      timer = setTimeout(() => say(k + 1), ms);
    };
    timer = setTimeout(() => say(0), 500);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
```

`6-read-aloud.example.html`

```html
<neat-select
  label="Speaking motion"
  showLabel
  labelPosition="inline"
  [options]="motions"
  [(value)]="motion"
/>
<neat-chat-transcript [messages]="messages()" [speakingMotion]="motion() ?? 'sentence'" />
```

`read-aloud.example.css`

```css
/* The transcript scrolls itself, so its parent gives it a height; the choice above it. */
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
  height: 18rem;
}
```

</details>

## API

### `NeatChatTranscript`

Component from `@sima-palette/ui/chat`, selector `neat-chat-transcript`.

**The messages are plain data the app owns** ([`NeatChatMessage`](../components/transcript.md#neatchatmessage)). While a reply streams, the app writes its whole text so far, once for each piece that arrives; the transcript shows what is new and keeps what it already drew. A reply is `waiting` (an orb and clock, the seconds since it began to wait, until its first word), `streaming` (its newest text in the `textMotion`), `done`, `stopped` ("Stopped" after its text) or `error` (the message's `error` in a danger callout, with the app's `neatChatErrorActions` buttons). `neatChatMessageFooter` adds the app's own line under each message. Until the first message it shows the no-messages icon, large and muted, over `emptyTitle` and `emptyHint`.

**Its ****`textMotion`** is how a reply's newest text appears ([`NeatTextMotion`](../components/markdown.md#neattextmotion), `plain` by default), for every reply the transcript saw waiting or streaming; a reply it first sees mid-stream (a page opened late) shows whole, and only its later pieces move. A motion changed while a reply streams moves what comes after the change. **Its ****`pictureMotion`** shows the model reading a question's pictures while the reply waits ([`NeatPictureMotion`](../components/transcript.md#neatpicturemotion), coming into focus by default), finishing soon after the first word. Under reduced motion the text and the pictures are plain, and the orb stands still while its clock counts. **A heard question** (`heard`, spoken by the visitor) arrives deciphered when it joins the conversation: its letters come out of glyphs, two more every 30 ms. Reduced motion shows it plain, as is a heard question restored with the conversation. The question has its whole size from the start, and the text is plain again once it has arrived.

**Read aloud:** a reply's `speech` ([`NeatSpeech`](../components/markdown.md#neatspeech), from the app's read aloud) is the sentence being said; the reply shows it in the `speakingMotion` ([`NeatSpeakingMotion`](../components/markdown.md#neatspeakingmotion)), the text after it muted, and with `waveform` a strip of the sentence's audio grows in under the reply, its playhead where the voice is, and shrinks away when the speech goes.

**It scrolls itself**, as the page's one scroll area (put it in `neat-page scroll="none"` with its parent giving it the height): it follows a growing reply (and a picture that loads) while the reader is at the end, stops as soon as they scroll up, and then shows Latest, which goes back to the end and follows again. A question the visitor sends brings it back to the end too.

**Suggestions:** a message's `suggestions` ([`NeatSuggestion`](../components/suggestions.md#neatsuggestion)) show under it, after the app's footer, once it is `done` or `stopped`, as a `neat-suggestions` group laid out by the message's `suggestionsLayout`, named by its `suggestionsLabel` and sized by its `suggestionsSize`; `suggestionChosen` reports a tap with its message ([`NeatSuggestionPick`](../components/suggestions.md#neatsuggestionpick)), and the app decides what the tap does (send the label as a question, or anything else). By default a group takes one answer: the tap marks the suggestion chosen and the group stops taking taps, the chosen suggestion shown as pressed. A message with `suggestionsStay` keeps its group active and marks nothing. Either way a group stops taking taps once a later message is in the conversation. `suggestionsActive` lets the app overrule both rules for any message. The chosen suggestion is kept by message id, so it survives new copies of the messages, and is forgotten when the message's suggestions change (other labels or images), when the message is seen waiting or streaming again (a reply asked again comes back with its suggestions active) or when it goes. A group that stops taking taps while the keyboard's focus is on it hands the focus on to where Tab would go next (usually the message box), or to the log; a finger's or a mouse's tap leaves the focus alone, so a phone opens no keyboard. Whether the focus came from the keyboard is the browser's judgment (`:focus-visible`): a screen reader's browse mode and voice control tap as a pointer does and keep their own place.

**For assistive technology** it is a `log` named by `label` that is not live, so a reply is not read token by token, and a tab stop, so it scrolls by keys; once a reply is done, a polite announcement reads "Reply finished:" and its beginning, and "Reply failed:" and why when it fails. Suggestions are announced by their number, after the group's name when the message gives one ("Which car: 4 suggestions"), not read out, once when they appear taking taps and once when a group starts taking taps again (the app's `suggestionsActive`, a later message gone); groups that come in the same render are each announced. The conversation the transcript is first drawn with announces nothing; one that arrives after a first render without messages (loaded later) announces the suggestions taking taps, usually its last message's. Latest leaves the focus on the log.

**Inputs**

- **`messages`** `readonly NeatChatMessage[]`, required

  The conversation, oldest first.

- **`label`** `string`, default `'Conversation'`

  The name of the conversation for assistive technology.

- **`emptyTitle`** `string`, default `'No messages yet'`

  What the transcript says while it has no messages, under the no-messages icon.

- **`emptyHint`** `string`, default `'Type a question to start a conversation.'`

  How to begin, under `emptyTitle`: the app's, since only it knows if the visitor can speak.

- **`textMotion`** `NeatTextMotion`, default `'plain'`

  How a streaming reply's newest text appears: `plain`, the default, or one of the kit's text motions ([`NEAT_TEXT_MOTIONS`](../components/markdown.md#neat_text_motions)), for the replies the transcript saw waiting or streaming.

- **`cloudWords`** `number`, default `12`

  How many words float in the word cloud (`textMotion` `word-cloud`): 1 to 40, 12 by default.

- **`cloudBox`** `NeatCloudBox`, default `NEAT_CLOUD_BOX`

  Where the word cloud floats ([`NeatCloudBox`](../components/markdown.md#neatcloudbox), `textMotion` `word-cloud`): its width, height and offset from the newest piece, [`NEAT_CLOUD_BOX`](../components/markdown.md#neat_cloud_box) by default.

- **`pictureMotion`** `NeatPictureMotion`, default `'coming-into-focus'`

  How a question's pictures show that the model reads them while its reply waits ([`NeatPictureMotion`](../components/transcript.md#neatpicturemotion)): `coming-into-focus`, the default, another of [`NEAT_PICTURE_MOTIONS`](../components/transcript.md#neat_picture_motions), or `none`. A reading begins when the transcript first sees the reply waiting and ends soon after its first word; a motion changed meanwhile applies to the next.

- **`pictureFlight`** `boolean`, default `false`, transform `booleanAttribute`

  Whether patches of a question's pictures fly into the reply's orb while they are read, in any `pictureMotion` (the data going into the model): every third tile revealed, or one from each region the viewfinder hops to. Off by default; a change applies to the next reading.

- **`pictureScale`** `number`, default `1`

  How large a message's pictures show: each keeps its proportions within a 20 × 14 rem box times this, 1 by default, and never wider than the conversation. Each also has an Expand button that shows it whole over the conversation, Close or Escape putting it back.

- **`speakingMotion`** `NeatSpeakingMotion`, default `'sentence'`

  How a reply being read aloud (its `speech`) shows how far the voice got ([`NeatSpeakingMotion`](../components/markdown.md#neatspeakingmotion)): `sentence`, the default and the still form, `equalizer`, or `waveform`, which adds a strip of the sentence's audio under the reply. Under reduced motion every motion is `sentence`.

- **`suggestionsActive`** `(message: NeatChatMessage) => boolean | undefined`

  The app's say over whether a message's suggestions take a tap, asked for each message that shows them: true makes them active, false inactive, and undefined (or no function, the default) leaves the transcript's rule, active until one is chosen (unless `suggestionsStay`) and while no later message exists. It may read signals: the transcript asks again when they change.

  ```ts
  // The board still waits for an answer to its question, whatever came after it.
  readonly suggestionsActive = (message: NeatChatMessage) =>
    message.id === this.board.openQuestion() || undefined;
  ```

**Outputs**

- **`suggestionChosen`** `NeatSuggestionPick`

  A suggestion under a message was tapped ([`NeatSuggestionPick`](../components/suggestions.md#neatsuggestionpick)): the message, and the suggestion as it is in the message's `suggestions`.

### `NeatChatMessage`

Interface from `@sima-palette/ui/chat`.

One message of a conversation, plain data the app owns: a question or a reply. While a reply streams, the app writes its whole text so far with each piece that arrives (a new object each time, the same `id`); the transcript shows what is new.

**Members**

- **`id`** `string`

  Stable for the message's life: the transcript keeps its elements by it.

- **`role`** `NeatChatRole`

- **`text`** `string`

  A reply's text is Markdown; a question's is shown as written.

- **`pictures`** `readonly NeatChatPicture[]`, optional

- **`state`** `NeatChatState`, optional

  `done` when not given.

- **`error`** `string`, optional

  Why the reply failed, shown while `state` is `error`: the server's message, as it is.

- **`heard`** `boolean`, optional

  A question the visitor spoke: its text is what speech-to-text heard, and it arrives in the transcript deciphered.

- **`speech`** `NeatSpeech`, optional

  What read aloud is saying of this reply now ([`NeatSpeech`](../components/markdown.md#neatspeech)): keep it on the last sentence played until the next begins, and clear it when reading ends.

- **`suggestions`** `readonly NeatSuggestion[]`, optional

  Suggestions under the message ([`NeatSuggestion`](../components/suggestions.md#neatsuggestion)), shown once it is `done` or `stopped`: the board's candidates to pick from, questions to ask next. The transcript reports a tap (`suggestionChosen`), shows the suggestion chosen and stops the group taking taps; they stop too once a later message is in the conversation. Replacing them with other suggestions (other labels or images) starts the group afresh, as does the reply asked again (seen `waiting` or `streaming` again); other values alone keep the suggestion chosen, so a new question takes a new message (id), new labels or images, or the reply asked again.

- **`suggestionsStay`** `boolean`, optional

  The suggestions stay active after a tap, nothing marked as chosen: for suggestions with an effect of their own that may be tapped again, such as "Show more". A later message still ends them.

- **`suggestionsLayout`** `NeatSuggestionsLayout`, optional

  How the suggestions are laid out ([`NeatSuggestionsLayout`](../components/suggestions.md#neatsuggestionslayout)); `auto`, the default, picks from them.

- **`suggestionsLabel`** `string`, optional

  The suggestions' group's accessible name, such as the question they answer ("Which car"); "Suggestions" by default. Not shown: the message above them is their visible question.

- **`suggestionsSize`** `NeatButtonSize`, optional

  The size of the suggestions' buttons ([`NeatButtonSize`](../components/button.md#neatbuttonsize)); `small`, the default, keeps them compact, `touch` makes each a 48 px target.

### `NeatChatRole`

Type from `@sima-palette/ui/chat`.

Who wrote a message: the visitor (`user`) or the model (`assistant`), as OpenAI's API says.

```ts
type NeatChatRole = 'user' | 'assistant'
```

### `NeatChatState`

Type from `@sima-palette/ui/chat`.

Where a reply is:

- `waiting`: sent, no word yet;
- `streaming`: its text grows;
- `done`: complete (a message without a state is done);
- `stopped`: cut short by the visitor (Stop), its text as far as it came;
- `error`: it failed, and `error` says why.

```ts
type NeatChatState = 'waiting' | 'streaming' | 'done' | 'stopped' | 'error'
```

### `NeatChatMessageFooter`

Template directive from `@sima-palette/ui/chat`, selector `ng-template[neatChatMessageFooter]`.

The app's line under a message, given the message: a reply's figures ("first word 0.22 s · 24.6 words/s"), how a spoken question was heard. One template for every message; match the message inside it.

```html
<ng-template neatChatMessageFooter let-message>
  @if (figures(message.id); as f) { first word {{ f.firstWord }} s }
</ng-template>
```

**Template context**

- **`$implicit`** `NeatChatMessage`

### `NeatChatErrorActions`

Template directive from `@sima-palette/ui/chat`, selector `ng-template[neatChatErrorActions]`.

The app's buttons in a failed reply's callout, given the message: "New chat" when the conversation outgrew the model, "Try again" for a lost connection.

**Template context**

- **`$implicit`** `NeatChatMessage`

### `NeatPictureMotion`

Type from `@sima-palette/ui/chat`.

How the transcript shows that the model reads a question's pictures, from the moment the reply begins to wait until its first word ([`NeatChatTranscript`](../components/transcript.md#neatchattranscript)'s `pictureMotion`):

- `coming-into-focus`, the default: the picture starts blurred, gray and dim, and comes into focus tile by tile in a ragged sweep from left to right;
- `beam-and-patches`: a beam sweeps over the picture while its patches light up one by one;
- `viewfinder`: the picture dims and a viewfinder's brackets hop from region to region, the region's position in the picture's pixels above them;
- `none`: the picture stays as it is.

With the transcript's `pictureFlight`, patches of the picture also fly into the reply's orb, where the reply will come: every third tile revealed, or one from each region the viewfinder hops to. Under reduced motion the picture stays as it is.

```ts
type NeatPictureMotion = 'coming-into-focus' | 'beam-and-patches' | 'viewfinder' | 'none'
```

### `NEAT_PICTURE_MOTIONS`

Constant from `@sima-palette/ui/chat`.

Every picture motion, in the order a picker lists them.

```ts
const NEAT_PICTURE_MOTIONS: readonly NeatPictureMotion[]
```
