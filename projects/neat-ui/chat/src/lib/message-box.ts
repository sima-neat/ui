import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NeatButton, type NeatButtonSize, NeatIcon, NeatTooltip } from '@sima-palette/ui';
import { NeatDialog, type NeatDialogRef } from '@sima-palette/ui/dialog';
import { CameraDialog } from './camera/camera-dialog';
import { pictureFromFile, revokePicture } from './pictures';
import { type NeatListeningMotion, NeatPushToTalk } from './push-to-talk';
import { ChatLiveRegion } from './live-region';
import { NeatSuggestions } from './suggestions';
import { keepSuggestionFocus, suggestionsSaid } from './suggestion-groups';
import type {
  NeatChatDraft,
  NeatChatPicture,
  NeatSuggestion,
  NeatSuggestionsLayout,
} from './types';
import { runSteadyComet } from './glow/run-steady-comet';
import { COMET_PATH, COMET_SEGMENTS } from './glow/steady-comet';
import { runListeningEngine } from './voice/listening';

/**
 * What the board is doing with the last question: `idle` (nothing), `waiting` (sent, no word yet)
 * or `streaming` (the reply arrives).
 */
export type NeatMessageBoxActivity = 'idle' | 'waiting' | 'streaming';

/**
 * How the box shows that the board works on a reply:
 *
 * - `comet`, the default: a bright head with a colored tail running round its edge;
 * - `steady-comet`: the comet, its head running along the edge at one speed in pixels, at one
 *   brightness, from the question to the end of the reply;
 * - `ring`: the series colors turning round the whole edge in a soft halo;
 * - `aurora`: the series colors along the edge, with their light drifting below the box;
 * - `sheen`: the series colors along the edge, and a band of light crossing the box;
 * - `none`: no glow.
 *
 * Each but the steady comet breathes or turns while the board reads the question and runs faster
 * while the reply arrives; under reduced motion each shows its colors still.
 */
export type NeatMessageBoxGlow = 'comet' | 'steady-comet' | 'ring' | 'aurora' | 'sheen' | 'none';

/** Every glow of the message box, the default first, for a picker. */
export const NEAT_MESSAGE_BOX_GLOWS: readonly NeatMessageBoxGlow[] = [
  'comet',
  'steady-comet',
  'ring',
  'aurora',
  'sheen',
];

/** Numbers each message box, for the ids its parts have. */
let nextBox = 0;

/** The browser grows a text area with its content by itself (`field-sizing`), or not. */
const SIZES_ITSELF = typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content');

/**
 * Where the visitor writes a question, adds pictures to it, sends it, or stops the reply.
 *
 * ```html
 * <neat-message-box
 *   [activity]="conversation.activity()"
 *   (send)="conversation.ask($event)"
 *   (stop)="conversation.stop()"
 * />
 * ```
 *
 * The text area grows with what is written, up to eight lines, then scrolls. Enter sends,
 * Shift+Enter starts a new line, and Enter while an input method composes (Japanese, say) only
 * composes. A draft is its text and its pictures; one with neither cannot be sent, and Send says so
 * (`aria-disabled`). Sent, the box is empty again.
 *
 * **While the board works** (`activity` other than `idle`) Send is Stop, which emits `stop`, and
 * Enter sends nothing. **While the app reads a reply aloud** (`speaking`), a Stop reading aloud
 * button stands before it, which emits `stopSpeaking`: two buttons, each with its own icon, so
 * ending the voice never stops the reply by surprise. The `glow` shows the board working too
 * (`NeatMessageBoxGlow`): the comet runs round the edge while the board reads the question
 * (`waiting`) and once every `glowTurnMs` × 0.6 while the reply arrives (`streaming`); the steady
 * comet runs at one speed and one brightness from the question to the end of the reply; the ring,
 * the aurora and the sheen breathe while it waits and turn, drift or sweep once every
 * `glowTurnMs` while it streams, each the look and pace of the mockup it was chosen from. The
 * glow is the board's, so reading aloud shows none.
 *
 * **Pictures** come from the Picture button (the system's file chooser) or a drop of image files
 * on the box, up to `maxPictures`, each a thumbnail with a button that removes it. Files that are
 * no images are left out. The pictures' object URLs are the box's until it sends them; then they
 * are the app's (see `pictureFromFile`).
 *
 * **Push-to-talk** (`talk`) sits beside Send: the visitor holds it, or taps it twice, to ask by
 * voice (`NeatPushToTalk`). The box emits the recording as `recorded` for the app to turn into a
 * question, and forwards `recording` (both ways), `transcribing` and `listeningMotion` to it;
 * `disabled` disables it too. A spoken question does not take the typed draft, which stays in the
 * box. With the `in-message-box` listening motion, the voice shows as a waveform where the text
 * was, the text area see-through beneath it (it keeps its size and stays in the accessibility
 * tree); on release the bars collapse and stay so while `transcribing`. Under reduced motion
 * push-to-talk says that it records and for how long instead. Recording does not change the glow,
 * which is the board's.
 *
 * **The camera** (`camera`): a Camera button after Picture opens a dialog with the host's camera's
 * live preview and Take, which adds the frame to the draft as a picture ("Photo from the camera").
 * The button waits (`aria-disabled`) while the draft is full, while push-to-talk records and while
 * the box is disabled. The camera stops as the dialog closes; a problem ("Camera blocked", "No
 * camera") is said in the dialog. The camera exists only in a secure context (HTTPS or localhost).
 *
 * In a box narrower than its fullest row of buttons needs (about 22rem), Picture and Camera show
 * their icons alone, their words kept as their names and tooltips, so Send stays inside the box.
 *
 * **Suggestions** (`suggestions`, `NeatSuggestion`): questions to ask or anything else to tap
 * instead of typing, such as starters when a chat begins, shown above the pictures and the text,
 * inside the box's edge, as a `neat-suggestions` group laid out by `suggestionsLayout` and sized
 * by `suggestionsSize`, under a heading when `suggestionsLabel` gives one. The box reports a tap
 * (`suggestionChosen`); the app decides what it does (send the label as a question, or anything
 * else) and when the suggestions go. By default they take one answer: the tap marks the
 * suggestion chosen and the group stops taking taps; with `suggestionsStay` it stays active and
 * marks nothing (a "Show more"). `suggestionsDisabled` and the box's `disabled` stop taps too;
 * while the board works they keep taking them, since what a tap does is the app's. The chosen one
 * is kept while the app gives the same array and forgotten when it gives another, even one with
 * the same labels: a new array is a new question. So to ask again, give the suggestions as a new
 * array (`[...questions]`); the same array given again, as a constant is, is still answered. A
 * group that stops taking taps or goes while the keyboard's focus is on it hands the focus on to
 * where Tab goes next (the text, usually, also when the app clears the suggestions in answer to the
 * tap); a finger's or a mouse's tap leaves the focus alone, so a phone opens no keyboard. Whether
 * the focus came from the keyboard is the browser's judgment (`:focus-visible`): a screen reader's
 * browse mode and voice control tap as a pointer does. Suggestions are announced once by their
 * number, after their heading when they have one ("You could ask: 3 suggestions"), when they come
 * taking taps and when they start taking taps again (`disabled` or `suggestionsDisabled` turned
 * off), not those the box is first drawn with. None draw nothing.
 *
 * `text` and `pictures` are models, so an app can keep or restore a draft.
 */
@Component({
  selector: 'neat-message-box',
  imports: [NeatButton, NeatIcon, NeatTooltip, NeatPushToTalk, NeatSuggestions, ChatLiveRegion],
  host: {
    '[attr.data-activity]': 'activity()',
    '[attr.data-glow]': "glow() === 'none' ? null : glow()",
    '[style.--neat-glow-turn]': "glowTurnMs() + 'ms'",
  },
  templateUrl: './message-box.html',
  styleUrl: './message-box.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeatMessageBox {
  /** What the board is doing with the last question; Send is Stop while it is not `idle`. */
  readonly activity = input<NeatMessageBoxActivity>('idle');
  /**
   * The glow round the box while the board works (`NeatMessageBoxGlow`): `comet`, the default,
   * `steady-comet`, `ring`, `aurora`, `sheen` or `none`. It moves until the first word and, but the
   * steady comet, faster while the reply arrives, at its own pace, not the reply's. Still under
   * reduced motion.
   */
  readonly glow = input<NeatMessageBoxGlow>('comet');
  /** How long the glow takes once round the box while the reply arrives, in ms. */
  readonly glowTurnMs = input(2400);
  /** The text area's hint while it is empty. */
  readonly placeholder = input('Ask something…');
  /** The text area's name for assistive technology. */
  readonly label = input('Message');
  /** No writing, no pictures and no sending. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** How many pictures a draft may hold. */
  readonly maxPictures = input(4);
  /** The draft's text. */
  readonly text = model('');
  /** The draft's pictures. */
  readonly pictures = model<readonly NeatChatPicture[]>([]);
  /** Shows a Camera button after Picture, which takes a photo with the host's camera. */
  readonly camera = input(false, { transform: booleanAttribute });
  /** Shows push-to-talk beside Send, for asking by voice. */
  readonly talk = input(false, { transform: booleanAttribute });
  /** Push-to-talk asks for the microphone or records; set it to start or stop, as its own. */
  readonly recording = model(false);
  /** The app's speech-to-text is working on the last recording. */
  readonly transcribing = input(false, { transform: booleanAttribute });
  /**
   * How the voice shows while push-to-talk records (`NeatListeningMotion`): `in-message-box`, the
   * default, a waveform where the text was, or push-to-talk's own others.
   */
  readonly listeningMotion = input<NeatListeningMotion>('in-message-box');
  /** A recording made in the box, for the app to turn into a question. */
  readonly recorded = output<Blob>();
  /** A draft was sent: its text (trimmed) and its pictures, which are the app's from now on. */
  readonly send = output<NeatChatDraft>();
  /** Stop was pressed while the board worked. */
  readonly stop = output<void>();
  /** The app reads the reply aloud: Stop reading aloud shows before Send. */
  readonly speaking = input(false, { transform: booleanAttribute });
  /** Stop reading aloud was pressed. */
  readonly stopSpeaking = output<void>();
  /**
   * Suggestions above the text, one button each (`NeatSuggestion`); none, the default, draw none.
   * A new array is a new question, its suggestions taking taps again; the same array given again
   * keeps its chosen one.
   */
  readonly suggestions = input<readonly NeatSuggestion[]>([]);
  /** The suggestions' heading, such as "You could ask", which names their group; none by default. */
  readonly suggestionsLabel = input<string>();
  /** The suggestions take no tap: they stay in view, dimmed and out of the Tab order. */
  readonly suggestionsDisabled = input(false, { transform: booleanAttribute });
  /** How the suggestions are laid out (`NeatSuggestionsLayout`); `auto`, the default, by them. */
  readonly suggestionsLayout = input<NeatSuggestionsLayout>('auto');
  /**
   * The size of the suggestions' buttons (`NeatButtonSize`): `small`, the default, keeps the box
   * compact; `touch` makes each a 48 px target, for a kiosk or a phone.
   */
  readonly suggestionsSize = input<NeatButtonSize>('small');
  /** The suggestions stay active after a tap, nothing marked as chosen, as for a "Show more". */
  readonly suggestionsStay = input(false, { transform: booleanAttribute });
  /** A suggestion was tapped: the suggestion itself, as it is in `suggestions`. */
  readonly suggestionChosen = output<NeatSuggestion>();

  protected readonly id = `neat-message-box-${nextBox++}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly talker = viewChild(NeatPushToTalk);
  private readonly area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');
  private readonly comet = viewChild<ElementRef<HTMLElement>>('comet');
  private readonly act = viewChild.required<ElementRef<HTMLButtonElement>>('act');
  private readonly quietButton = viewChild<ElementRef<HTMLButtonElement>>('quietButton');
  /** The steady comet's dashes, drawn twice: on the edge and blurred. */
  protected readonly cometSegments = COMET_SEGMENTS;
  /** The edge's length in path units, which the dashes are measured in. */
  protected readonly cometPath = COMET_PATH;
  private readonly dialogs = inject(NeatDialog);
  /** Whether the draft has room for another picture. */
  protected readonly full = computed(() => this.pictures().length >= this.maxPictures());
  /** The Camera button waits while the draft is full, push-to-talk records or the box is off. */
  protected readonly cameraWaits = computed(
    () => this.disabled() || this.recording() || this.full(),
  );
  /** Whether the waveform over the text area is drawn (while recording, and after it collapses). */
  protected readonly wave = runListeningEngine(
    computed(() => (this.listeningMotion() === 'in-message-box' ? 'box-wave' : null)),
    computed(() => this.talker()?.listening() ?? false),
    () => this.talker()?.level() ?? null,
    this.transcribing,
  );
  protected readonly dragging = signal(false);
  /**
   * The place of the suggestion chosen among the suggestions, or null. Forgotten when the app gives
   * another array, the same labels included (a new question), and when `suggestionsStay` changes.
   */
  private readonly chosenSuggestion = linkedSignal<unknown, number | null>({
    source: () => [this.suggestions(), this.suggestionsStay()],
    computation: () => null,
  });
  /**
   * The suggestions as the box draws them, with the chosen one and whether they take a tap: a new
   * value for every change to any of them, which the keyboard's focus follows.
   */
  protected readonly suggestionGroup = computed(() => {
    const suggestions = this.suggestions();
    const index = this.chosenSuggestion();
    const chosen = index === null ? null : (suggestions[index] ?? null);
    return {
      suggestions,
      chosen,
      active: !this.disabled() && !this.suggestionsDisabled() && chosen === null,
    };
  });
  private readonly liveRegion = viewChild.required(ChatLiveRegion);

  /** The camera dialog while it is open. */
  private readonly cameraDialog = signal<NeatDialogRef<NeatChatPicture> | null>(null);

  constructor() {
    runSteadyComet(
      computed(() => this.comet()?.nativeElement),
      computed(() => this.activity() === 'waiting' || this.activity() === 'streaming'),
    );
    // A reading that ends while Stop reading aloud has the focus: the focus waits on Send, as for a
    // press, rather than drop to the page with the button. A component's effect runs before its
    // template, so the button is still there to ask.
    effect(() => {
      if (this.speaking()) return;
      untracked(() => {
        const quiet = this.quietButton()?.nativeElement;
        if (quiet && quiet.ownerDocument.activeElement === quiet) this.act().nativeElement.focus();
      });
    });
    // Suggestions are said once, by their number, when they come taking taps (a new array) and
    // when they start taking taps again (the box or they no longer disabled); those the box is
    // first drawn with are the page's, as the transcript's first conversation is.
    let shown: { suggestions: readonly NeatSuggestion[]; active: boolean } | null = null;
    effect(() => {
      const group = this.suggestionGroup();
      const before = shown;
      shown = group;
      if (!before || !group.active || !group.suggestions.length) return;
      if (before.active && before.suggestions === group.suggestions) return;
      untracked(() => {
        this.liveRegion().say(suggestionsSaid(group.suggestions.length, this.suggestionsLabel()));
      });
    });
    keepSuggestionFocus(this.host, this.suggestionGroup);
    // A box disabled while its camera dialog is open closes the dialog, taking nothing.
    effect(() => {
      const dialog = this.cameraDialog();
      if (dialog && this.disabled()) untracked(() => dialog.close(undefined));
    });
  }

  protected readonly note = signal('');
  protected readonly idle = computed(() => this.activity() === 'idle');
  protected readonly sendable = computed(
    () =>
      !this.disabled() && this.idle() && (this.text().trim() !== '' || this.pictures().length > 0),
  );

  /** Ends the reading; the focus waits on Send, since this button goes with the reading. */
  protected quiet(): void {
    this.act().nativeElement.focus();
    this.stopSpeaking.emit();
  }

  protected openCamera(): void {
    if (this.full()) this.note.set(`Up to ${this.maxPictures()} pictures`);
    if (this.cameraWaits()) return;
    const dialog = this.dialogs.open<CameraDialog, NeatChatPicture>(CameraDialog, {
      title: 'Take a picture',
      inputs: {},
    });
    this.cameraDialog.set(dialog);
    void dialog.closed.then((picture) => {
      if (this.cameraDialog() === dialog) this.cameraDialog.set(null);
      if (!picture) return;
      // A box disabled meanwhile takes no picture.
      if (this.disabled()) return revokePicture(picture);
      if (this.full()) {
        revokePicture(picture);
        this.note.set(`Up to ${this.maxPictures()} pictures`);
        return;
      }
      this.pictures.update((pictures) => [...pictures, picture]);
    });
  }

  /** A suggestion was tapped: marks it chosen (its first place) unless they stay; reports it. */
  protected chooseSuggestion(suggestion: NeatSuggestion): void {
    if (!this.suggestionsStay()) {
      this.chosenSuggestion.set(this.suggestions().indexOf(suggestion));
    }
    this.suggestionChosen.emit(suggestion);
  }

  protected onRecorded(recording: Blob): void {
    this.recorded.emit(recording);
  }

  protected onInput(area: HTMLTextAreaElement): void {
    this.text.set(area.value);
    if (!SIZES_ITSELF) {
      area.style.height = 'auto';
      area.style.height = `${area.scrollHeight}px`;
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey) return;
    // An input method's Enter picks a candidate; 229 is what older browsers report for it.
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    this.sendDraft();
  }

  protected sendDraft(): void {
    if (!this.sendable()) return;
    this.send.emit({ text: this.text().trim(), pictures: this.pictures() });
    this.text.set('');
    this.pictures.set([]);
    this.note.set('');
  }

  protected onFiles(input: HTMLInputElement): void {
    this.add(input.files);
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    if (this.disabled() || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    this.dragging.set(false);
    if (this.disabled() || !event.dataTransfer) return;
    event.preventDefault();
    this.add(event.dataTransfer.files);
  }

  protected remove(picture: NeatChatPicture): void {
    revokePicture(picture);
    this.pictures.update((pictures) => pictures.filter((p) => p.id !== picture.id));
    this.note.set('');
  }

  private add(files: FileList | readonly File[] | null): void {
    const images = [...(files ?? [])].filter((file) => file.type.startsWith('image/'));
    const room = Math.max(0, this.maxPictures() - this.pictures().length);
    if (images.length > room) this.note.set(`Up to ${this.maxPictures()} pictures`);
    if (room === 0 || images.length === 0) return;
    const added = images.slice(0, room).map(pictureFromFile);
    this.pictures.update((pictures) => [...pictures, ...added]);
  }
}
