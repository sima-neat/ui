import { InteractivityChecker } from '@angular/cdk/a11y';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  NgZone,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
} from '@angular/core';
import {
  NeatButton,
  NeatExpand,
  NeatIcon,
  ɵNeatExpandButton,
  ɵreducedMotion,
  ɵtabbableAfter,
} from '@sima-palette/ui';
import { NeatCallout } from '@sima-palette/ui/callout';
import {
  NEAT_CLOUD_BOX,
  NeatMarkdown,
  type NeatCloudBox,
  type NeatSpeakingMotion,
  type NeatTextMotion,
} from '@sima-palette/ui/markdown';
import { FollowScroll } from './follow-scroll';
import { NeatChatOrb } from './orb';
import { HeardArrival } from './heard';
import { SpeechStripView } from './speech-strip';
import { type NeatPictureMotion, PictureReading } from './picture-reading';
import { NeatQuickReplies } from './quick-replies';
import { TRANSCRIPT_CLASSES } from './transcript-classes';
import type { NeatChatMessage, NeatChatState, NeatQuickReply } from './types';

/** What a message's template is given: the message, as `$implicit`. */
interface MessageContext {
  readonly $implicit: NeatChatMessage;
}

/**
 * The app's line under a message, given the message: a reply's figures ("first word 0.22 s ·
 * 24.6 words/s"), how a spoken question was heard. One template for every message; match the
 * message inside it.
 *
 * ```html
 * <ng-template neatChatMessageFooter let-message>
 *   @if (figures(message.id); as f) { first word {{ f.firstWord }} s }
 * </ng-template>
 * ```
 */
@Directive({ selector: 'ng-template[neatChatMessageFooter]' })
export class NeatChatMessageFooter {
  /** @internal */
  readonly template = inject<TemplateRef<MessageContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: NeatChatMessageFooter,
    // Only its type is read: the guard tells the template compiler what `let-` variables hold.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    context: unknown,
  ): context is MessageContext {
    return true;
  }
}

/**
 * The app's buttons in a failed reply's callout, given the message: "New chat" when the
 * conversation outgrew the model, "Try again" for a lost connection.
 */
@Directive({ selector: 'ng-template[neatChatErrorActions]' })
export class NeatChatErrorActions {
  /** @internal */
  readonly template = inject<TemplateRef<MessageContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: NeatChatErrorActions,
    // Only its type is read: the guard tells the template compiler what `let-` variables hold.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    context: unknown,
  ): context is MessageContext {
    return true;
  }
}

/** A question's pictures being read while its reply waits. */
interface Reading {
  /** Tells this reading from an earlier one of the same question, whose overlay it replaces. */
  readonly id: number;
  readonly motion: Exclude<NeatPictureMotion, 'none'>;
  /** Whether its patches fly into the reply's orb. */
  readonly flight: boolean;
  /** The reply's first word came, or the reply went. */
  readonly answered: boolean;
  /** The reply the question waits for. */
  readonly replyId: string;
  /** The reply's orb, where the patches fly. */
  readonly target: () => HTMLElement | null;
  /** The pictures still being read; a picture's reading leaves once it is done. */
  readonly pictures: ReadonlySet<string>;
}

/** How much of a finished reply the announcement reads. */
const ANNOUNCED_CHARACTERS = 200;

/** What the live region says; its `id` makes the same words said again a new announcement. */
interface Announcement {
  readonly id: number;
  readonly text: string;
}

/** The states in which a message shows its quick replies: complete, or cut short by the visitor. */
const SHOWS_REPLIES: ReadonlySet<NeatChatState> = new Set(['done', 'stopped']);

/** A message's quick replies as the transcript draws them. */
interface ReplyGroup {
  readonly replies: readonly NeatQuickReply[];
  /** The reply shown as chosen, one of `replies` (the same object), or null. */
  readonly chosen: NeatQuickReply | null;
  /** Whether the group takes a tap. */
  readonly active: boolean;
}

/**
 * The reply chosen under a message: its place among the replies it was chosen from, so it is found
 * again in the message's next copy, and dropped when the replies change.
 */
interface Choice {
  readonly replies: readonly NeatQuickReply[];
  readonly index: number;
}

/**
 * A conversation with a model, drawn from the app's messages on Spartan's message: the visitor's
 * questions with their pictures on a tint of the primary at the end side, the model's replies as
 * Markdown across the width, without a box.
 *
 * ```html
 * <neat-page scroll="none">
 *   <neat-chat-transcript [messages]="conversation.messages()" />
 *   <neat-message-box (send)="conversation.ask($event)" />
 * </neat-page>
 * ```
 *
 * **The messages are plain data the app owns** (`NeatChatMessage`). While a reply streams, the app
 * writes its whole text so far, once for each piece that arrives; the transcript shows what is new
 * and keeps what it already drew. A reply is `waiting` (an orb and clock, the seconds since it
 * began to wait, until its first word), `streaming` (its newest text in the `textMotion`), `done`,
 * `stopped` ("Stopped" after its text) or `error` (the message's `error` in a danger callout, with
 * the app's `neatChatErrorActions` buttons). `neatChatMessageFooter` adds the app's own line under
 * each message. Until the first message it shows the no-messages icon, large and muted, over
 * `emptyTitle` and `emptyHint`.
 *
 * **Its `textMotion`** is how a reply's newest text appears (`NeatTextMotion`, `plain` by
 * default), for every reply the transcript saw waiting or streaming; a reply it first sees
 * mid-stream (a page opened late) shows whole, and only its later pieces move. A motion changed
 * while a reply streams moves what comes after the change. **Its `pictureMotion`** shows the
 * model reading a question's pictures while the reply waits (`NeatPictureMotion`, coming into
 * focus by default), finishing soon after the first word. Under reduced motion the text and the
 * pictures are plain, and the orb stands still while its clock counts. **A heard question**
 * (`heard`, spoken by the visitor) arrives deciphered when it joins the conversation: its letters
 * come out of glyphs, two more every 30 ms. Reduced motion shows it plain, as is a heard question
 * restored with the conversation. The question has its whole size from the start, and the text is
 * plain again once it has arrived.
 *
 * **Read aloud:** a reply's `speech` (`NeatSpeech`, from the app's read aloud) is the sentence
 * being said; the reply shows it in the `speakingMotion` (`NeatSpeakingMotion`), the text after it
 * muted, and with `waveform` a strip of the sentence's audio grows in under the reply, its
 * playhead where the voice is, and shrinks away when the speech goes.
 *
 * **It scrolls itself**, as the page's one scroll area (put it in `neat-page scroll="none"` with
 * its parent giving it the height): it follows a growing reply (and a picture that loads) while
 * the reader is at the end, stops as soon as they scroll up, and then shows Latest, which goes back
 * to the end and follows again. A question the visitor sends brings it back to the end too.
 *
 * **Quick replies:** a message's `replies` (`NeatQuickReply`) show under it, after the app's
 * footer, once it is `done` or `stopped`, as a `neat-quick-replies` group; `replyChosen` reports a
 * tap with its message, and the app decides what the tap does (send the label as a question, or
 * anything else). By default a group takes one answer: the tap marks the reply chosen and the group
 * stops taking taps, the chosen reply shown as pressed. A message with `repliesStay` keeps its group
 * active and marks nothing. Either way a group stops taking taps once a later message is in the
 * conversation. `repliesActive` lets the app overrule both rules for any message. The chosen reply
 * is kept by message id, so it survives new copies of the messages, and is forgotten when the
 * message's replies change (other labels or images) or the message goes. A group that stops taking
 * taps while the keyboard's focus is on it hands the focus on to where Tab would go next (usually
 * the message box), or to the log; a finger's or a mouse's tap leaves the focus alone, so a phone
 * opens no keyboard.
 *
 * **For assistive technology** it is a `log` named by `label` that is not live, so a reply is not
 * read token by token, and a tab stop, so it scrolls by keys; once a reply is done, a polite
 * announcement reads "Reply finished:" and its beginning, and "Reply failed:" and why when it
 * fails. Quick replies that appear taking taps are announced once by their number ("3
 * suggestions"), not read out. Latest leaves the focus on the log.
 */
@Component({
  selector: 'neat-chat-transcript',
  imports: [
    NgTemplateOutlet,
    NeatButton,
    NeatExpand,
    NeatCallout,
    NeatChatOrb,
    NeatIcon,
    ɵNeatExpandButton,
    NeatMarkdown,
    PictureReading,
    HeardArrival,
    SpeechStripView,
    NeatQuickReplies,
  ],
  host: { '[style.--neat-picture-scale]': 'pictureScale()' },
  templateUrl: './transcript.html',
  styleUrl: './transcript.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeatChatTranscript {
  /** The conversation, oldest first. */
  readonly messages = input.required<readonly NeatChatMessage[]>();
  /** The name of the conversation for assistive technology. */
  readonly label = input('Conversation');
  /** What the transcript says while it has no messages, under the no-messages icon. */
  readonly emptyTitle = input('No messages yet');
  /** How to begin, under `emptyTitle`: the app's, since only it knows if the visitor can speak. */
  readonly emptyHint = input('Type a question to start a conversation.');
  /**
   * How a streaming reply's newest text appears: `plain`, the default, or one of the kit's text
   * motions (`NEAT_TEXT_MOTIONS`), for the replies the transcript saw waiting or streaming.
   */
  readonly textMotion = input<NeatTextMotion>('plain');
  /** How many words float in the word cloud (`textMotion` `word-cloud`): 1 to 40, 12 by default. */
  readonly cloudWords = input(12);
  /**
   * Where the word cloud floats (`NeatCloudBox`, `textMotion` `word-cloud`): its width, height and
   * offset from the newest piece, `NEAT_CLOUD_BOX` by default.
   */
  readonly cloudBox = input<NeatCloudBox>(NEAT_CLOUD_BOX);
  /**
   * How a question's pictures show that the model reads them while its reply waits
   * (`NeatPictureMotion`): `coming-into-focus`, the default, another of `NEAT_PICTURE_MOTIONS`, or
   * `none`. A reading begins when the transcript first sees the reply waiting and ends soon after
   * its first word; a motion changed meanwhile applies to the next.
   */
  readonly pictureMotion = input<NeatPictureMotion>('coming-into-focus');
  /**
   * Whether patches of a question's pictures fly into the reply's orb while they are read, in any
   * `pictureMotion` (the data going into the model): every third tile revealed, or one from each
   * region the viewfinder hops to. Off by default; a change applies to the next reading.
   */
  readonly pictureFlight = input(false, { transform: booleanAttribute });
  /**
   * How large a message's pictures show: each keeps its proportions within a 20 × 14 rem box times
   * this, 1 by default, and never wider than the conversation. Each also has an Expand button that
   * shows it whole over the conversation, Close or Escape putting it back.
   */
  readonly pictureScale = input(1);
  /**
   * How a reply being read aloud (its `speech`) shows how far the voice got
   * (`NeatSpeakingMotion`): `sentence`, the default and the still form, `equalizer`, or
   * `waveform`, which adds a strip of the sentence's audio under the reply.
   * Under reduced motion every motion is `sentence`.
   */
  readonly speakingMotion = input<NeatSpeakingMotion>('sentence');
  /**
   * The app's say over whether a message's quick replies take a tap, asked for each message that
   * shows them: true makes them active, false inactive, and undefined (or no function, the
   * default) leaves the transcript's rule, active until one is chosen (unless `repliesStay`) and
   * while no later message exists. It may read signals: the transcript asks again when they change.
   *
   * ```ts
   * // The board still waits for an answer to its question, whatever came after it.
   * readonly repliesActive = (message: NeatChatMessage) =>
   *   message.id === this.board.openQuestion() || undefined;
   * ```
   */
  readonly repliesActive = input<(message: NeatChatMessage) => boolean | undefined>();
  /** A quick reply under a message was tapped: the message, and the reply as it is in `replies`. */
  readonly replyChosen = output<{ message: NeatChatMessage; reply: NeatQuickReply }>();

  /** The classes of helm's message and helm's bubble, as the transcript takes them. */
  protected readonly classes = TRANSCRIPT_CLASSES;
  protected readonly footer = contentChild(NeatChatMessageFooter);
  protected readonly errorActions = contentChild(NeatChatErrorActions);
  /** True while the reader has scrolled up, away from the end: Latest shows. */
  protected readonly away = signal(false);
  /**
   * What the live region says, as a list of none or one: a new announcement is a new element, so
   * the same words said again ("4 suggestions" for the next question) are announced again.
   */
  protected readonly announcement = signal<readonly Announcement[]>([]);
  /** The reply chosen under each message, by message id. */
  private readonly choices = signal<ReadonlyMap<string, Choice>>(new Map());
  /** The quick replies each message shows, by message id: only messages that show some. */
  protected readonly replyGroups = computed(() => {
    const messages = this.messages();
    const choices = this.choices();
    const override = this.repliesActive();
    const groups = new Map<string, ReplyGroup>();
    messages.forEach((message, index) => {
      const replies = message.replies;
      if (!replies?.length || !SHOWS_REPLIES.has(this.stateOf(message))) return;
      const choice = choices.get(message.id);
      const chosen =
        choice && sameReplies(choice.replies, replies) ? (replies[choice.index] ?? null) : null;
      const answered = chosen !== null && !message.repliesStay;
      const active = override?.(message) ?? (!answered && index === messages.length - 1);
      groups.set(message.id, { replies, chosen, active });
    });
    return groups;
  });
  /** The questions whose pictures are being read, by question id. */
  protected readonly readings = signal<ReadonlyMap<string, Reading>>(new Map());
  /** The heard questions arriving, by question id. */
  protected readonly arrivals = signal<ReadonlySet<string>>(new Set());
  /** Whether a reply being read aloud shows the waveform's strip. */
  protected readonly strips = computed(
    () => this.speakingMotion() === 'waveform' && !ɵreducedMotion(),
  );

  private readonly scrollBox = viewChild.required<ElementRef<HTMLElement>>('scroll');
  /** The transcript's own element, which an expanded picture covers. */
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private follow: FollowScroll | null = null;
  private readonly seen = new Map<string, NeatChatState>();
  /** The replies seen waiting or streaming in a render: theirs is the text motion. */
  private readonly moving = new Set<string>();
  /** The quick replies each message showed in the last render, to announce new ones once. */
  private readonly shownReplies = new Map<string, readonly NeatQuickReply[]>();
  private rendered = false;
  private readingCount = 0;
  private announcementCount = 0;

  constructor() {
    const zone = inject(NgZone);
    afterNextRender(() => {
      zone.runOutsideAngular(() => {
        this.follow = new FollowScroll(
          this.scrollBox().nativeElement,
          (away) => zone.run(() => this.away.set(away)),
          ɵreducedMotion,
        );
        this.follow.contentChanged();
      });
    });
    inject(DestroyRef).onDestroy(() => this.follow?.destroy());
    // Before the messages are drawn: was the focus in the transcript? An element removed with its
    // message (an expanded picture's Close) leaves the focus on the page's body.
    const document = inject(DOCUMENT);
    const host = this.host;
    let focusInside = false;
    effect(() => {
      this.messages();
      focusInside = host.contains(document.activeElement);
    });
    afterRenderEffect({
      write: () => {
        const asked = this.noteChanges(this.messages());
        if (focusInside && document.activeElement === document.body) {
          this.scrollBox().nativeElement.focus({ preventScroll: true });
        }
        focusInside = false;
        // A question the visitor just sent brings the transcript back to the end, to its reply.
        if (asked) this.follow?.resume();
        else this.follow?.contentChanged();
      },
    });
    // Before the quick replies are drawn: did the keyboard put the focus on one? A group that
    // stops taking taps (a reply chosen, a later message, the app's say) disables its buttons, and
    // the browser drops the focus from a disabled button. It goes on where Tab would go, else to
    // the log. Only a keyboard's focus (`:focus-visible`, as the browser judges it): a finger or a
    // mouse that tapped a reply did not come to type, and the message box focused after a tap would
    // open a phone's keyboard, the typing the reply was there to save.
    const interactivity = inject(InteractivityChecker);
    let focusedReply: HTMLButtonElement | null = null;
    effect(() => {
      this.replyGroups();
      const active = document.activeElement;
      focusedReply =
        active instanceof HTMLButtonElement &&
        host.contains(active) &&
        active.closest('neat-quick-replies') &&
        active.matches(':focus-visible')
          ? active
          : null;
    });
    afterRenderEffect({
      write: () => {
        this.replyGroups();
        const reply = focusedReply;
        focusedReply = null;
        if (!reply?.isConnected || !reply.disabled) return;
        const log = this.scrollBox().nativeElement;
        const now = document.activeElement;
        // Left alone where the focus has gone on by itself; the log is where the rule above puts
        // a focus the browser dropped.
        if (now !== reply && now !== document.body && now !== log) return;
        const next = ɵtabbableAfter(document, interactivity, reply);
        // Scrolled into view, as Tab would scroll it: a keyboard user should see where they are.
        // The log needs no scroll, since the focus stays inside it.
        if (next) next.focus();
        else log.focus({ preventScroll: true });
      },
    });
  }

  protected stateOf(message: NeatChatMessage): NeatChatState {
    return message.state ?? 'done';
  }

  /**
   * The text motion of a reply: the chosen one for a reply seen waiting or streaming in an earlier
   * render, else plain, so a reply first seen mid-stream shows whole and only later pieces move.
   */
  protected motionFor(message: NeatChatMessage): NeatTextMotion {
    return this.moving.has(message.id) ? this.textMotion() : 'plain';
  }

  /**
   * The reading over a picture, as a list of none or one, so a new reading of the same question
   * (its reply asked again) makes a new overlay instead of changing the motion of the old one.
   */
  protected readingOf(questionId: string, pictureId: string): readonly Reading[] {
    const reading = this.readings().get(questionId);
    return reading?.pictures.has(pictureId) ? [reading] : [];
  }

  /** A heard question has arrived: its plain text shows. */
  protected finishArrival(questionId: string): void {
    if (!this.arrivals().has(questionId)) return;
    const next = new Set(this.arrivals());
    next.delete(questionId);
    this.arrivals.set(next);
  }

  /** A picture's reading is done: the plain picture shows. */
  protected finishReading(questionId: string, pictureId: string): void {
    const reading = this.readings().get(questionId);
    if (!reading?.pictures.has(pictureId)) return;
    const next = new Map(this.readings());
    const pictures = new Set(reading.pictures);
    pictures.delete(pictureId);
    if (pictures.size > 0) next.set(questionId, { ...reading, pictures });
    else next.delete(questionId);
    this.readings.set(next);
  }

  /** A quick reply was tapped: marks it chosen, unless the message's replies stay, and reports it. */
  protected choose(message: NeatChatMessage, reply: NeatQuickReply): void {
    if (!message.repliesStay) {
      const replies = message.replies ?? [];
      const choices = new Map(this.choices());
      choices.set(message.id, { replies, index: replies.indexOf(reply) });
      this.choices.set(choices);
    }
    this.replyChosen.emit({ message, reply });
  }

  /** Back to the end; the focus goes to the conversation, since the button it was on goes. */
  protected latest(): void {
    this.follow?.latest();
    this.scrollBox().nativeElement.focus({ preventScroll: true });
  }

  /**
   * Announces a reply that went from waiting or streaming to done or to a failure, once, and quick
   * replies that appear taking taps, starts and ends the readings of the questions' pictures,
   * forgets the replies chosen under messages whose replies changed or that went, and says whether
   * the visitor sent a question since the last render (not counting the first render, a
   * conversation the app restored, which announces nothing).
   */
  private noteChanges(messages: readonly NeatChatMessage[]): boolean {
    const first = this.seen.size === 0 && !this.rendered;
    this.rendered = true;
    const present = new Set<string>();
    const readings = new Map(untracked(this.readings));
    let readingsChanged = false;
    const arrivals = new Set(untracked(this.arrivals));
    let arrivalsChanged = false;
    const groups = untracked(this.replyGroups);
    const choices = new Map(untracked(this.choices));
    let choicesChanged = false;
    let asked = false;
    let said: string | null = null;
    let suggested = 0;
    for (const [index, message] of messages.entries()) {
      present.add(message.id);
      const choice = choices.get(message.id);
      if (choice && !sameReplies(choice.replies, message.replies ?? [])) {
        choices.delete(message.id);
        choicesChanged = true;
      }
      const group = groups.get(message.id);
      const shownBefore = this.shownReplies.get(message.id);
      if (group) {
        this.shownReplies.set(message.id, group.replies);
        const appeared = !shownBefore || !sameReplies(shownBefore, group.replies);
        if (appeared && group.active && !first) suggested = group.replies.length;
      } else {
        this.shownReplies.delete(message.id);
      }
      const state = this.stateOf(message);
      const before = this.seen.get(message.id);
      this.seen.set(message.id, state);
      if (message.role === 'user') {
        const fresh = before === undefined && !first;
        asked ||= fresh;
        // A heard question arrives deciphered; under reduced motion it shows plain.
        if (fresh && message.heard && !ɵreducedMotion()) {
          arrivals.add(message.id);
          arrivalsChanged = true;
        }
        continue;
      }
      if (state === 'waiting' || state === 'streaming') this.moving.add(message.id);
      const question = messages[index - 1];
      if (before === undefined && state === 'waiting' && question?.role === 'user') {
        const reading = this.startReading(question, message.id);
        if (reading) {
          readings.set(question.id, reading);
          readingsChanged = true;
        }
      }
      const reading = question && readings.get(question.id);
      if (reading && !reading.answered && state !== 'waiting') {
        readings.set(question.id, { ...reading, answered: true });
        readingsChanged = true;
      }
      const was = before === 'waiting' || before === 'streaming';
      if (was && state === 'done') {
        said = `Reply finished: ${plainText(message.text).slice(0, ANNOUNCED_CHARACTERS)}`;
      } else if (was && state === 'error') {
        said = `Reply failed: ${message.error ?? ''}`.trim();
      }
    }
    const announced = said ? [said] : [];
    if (suggested) announced.push(`${suggested} suggestion${suggested === 1 ? '' : 's'}`);
    if (announced.length) this.announce(sentences(announced));
    for (const id of [...this.seen.keys()]) {
      if (present.has(id)) continue;
      this.seen.delete(id);
      this.moving.delete(id);
    }
    for (const id of [...this.shownReplies.keys()]) {
      if (!present.has(id)) this.shownReplies.delete(id);
    }
    for (const id of choices.keys()) {
      if (present.has(id)) continue;
      choices.delete(id);
      choicesChanged = true;
    }
    if (choicesChanged) this.choices.set(choices);
    for (const [id, reading] of readings) {
      if (!present.has(id)) {
        readings.delete(id);
        readingsChanged = true;
      } else if (!reading.answered && !present.has(reading.replyId)) {
        // Its reply went before its first word: the reading ends as if answered.
        readings.set(id, { ...reading, answered: true });
        readingsChanged = true;
      }
    }
    for (const id of arrivals) {
      if (present.has(id)) continue;
      arrivals.delete(id);
      arrivalsChanged = true;
    }
    if (readingsChanged) this.readings.set(readings);
    if (arrivalsChanged) this.arrivals.set(arrivals);
    return asked;
  }

  /** Says `text` in the live region, as a new announcement even when the words are the same. */
  private announce(text: string): void {
    this.announcement.set([{ id: ++this.announcementCount, text }]);
  }

  /**
   * The reading of a question's pictures while reply `replyId` waits, or null for a question
   * without pictures, with `pictureMotion` `none` or under reduced motion.
   */
  private startReading(question: NeatChatMessage, replyId: string): Reading | null {
    const motion = untracked(this.pictureMotion);
    if (!question.pictures?.length || motion === 'none' || ɵreducedMotion()) return null;
    const scroll = this.scrollBox().nativeElement;
    return {
      id: ++this.readingCount,
      motion,
      flight: untracked(this.pictureFlight),
      answered: false,
      replyId,
      target: () => {
        for (const element of scroll.querySelectorAll<HTMLElement>('[data-message]')) {
          if (element.dataset['message'] === replyId) return element.querySelector('.orb');
        }
        return null;
      },
      pictures: new Set(question.pictures.map((picture) => picture.id)),
    };
  }
}

/**
 * Whether two sets of quick replies are the same to the visitor: the same labels and images in the
 * same order. Their values are the app's and are not compared, so a copy of the same replies keeps
 * its chosen reply.
 */
function sameReplies(a: readonly NeatQuickReply[], b: readonly NeatQuickReply[]): boolean {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((reply, i) => reply.label === b[i].label && reply.image === b[i].image))
  );
}

/** Parts of one announcement as sentences, each but the last ending in a stop for a pause. */
function sentences(parts: readonly string[]): string {
  return parts
    .map((part, i) => (i < parts.length - 1 && !/[.!?…]$/.test(part) ? `${part}.` : part))
    .join(' ');
}

/** Markdown's text without its marks, for an announcement. */
function plainText(markdown: string): string {
  return markdown
    .replace(/```[^\n]*\n?/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~#>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
