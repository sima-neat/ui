import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  NEAT_MESSAGE_BOX_GLOWS,
  NeatMessageBox,
  type NeatMessageBoxActivity,
  type NeatMessageBoxGlow,
} from './message-box';
import type { NeatButtonSize } from '@sima-palette/ui';
import { NeatDialog } from '@sima-palette/ui/dialog';
import messageBoxStyles from './message-box.css' with { loader: 'text' };
import { CameraDialog } from './camera/camera-dialog';
import { CHAT_CLOCK } from './chat-clock';
import { COMET_PATH, COMET_SEGMENTS } from './glow/steady-comet';
import type { NeatListeningMotion } from './push-to-talk';
import type {
  NeatChatDraft,
  NeatChatPicture,
  NeatSuggestionsLayout,
  NeatSuggestion,
} from './types';
import { tabTo, tapByKeys, tapByPointer } from './chat.testing';
import { boxOf, recordingContext } from './voice/listening.testing';
import { fakeMicDeps, flush } from './voice/media.testing';
import { MIC_DEPS } from './voice/mic-deps';

@Component({
  imports: [NeatMessageBox],
  template: `<neat-message-box
    [activity]="activity()"
    [maxPictures]="maxPictures()"
    [glow]="glow()"
    [glowTurnMs]="glowTurnMs()"
    [(text)]="text"
    [(pictures)]="pictures"
    [talk]="talk()"
    [camera]="camera()"
    [disabled]="disabled()"
    [transcribing]="transcribing()"
    [listeningMotion]="listeningMotion()"
    [(recording)]="recording"
    (recorded)="recordings.push($event)"
    (send)="sent.push($event)"
    [speaking]="speaking()"
    (stop)="stops = stops + 1"
    (stopSpeaking)="silences = silences + 1"
    [suggestions]="suggestions()"
    [suggestionsLabel]="suggestionsLabel()"
    [suggestionsDisabled]="suggestionsDisabled()"
    [suggestionsLayout]="suggestionsLayout()"
    [suggestionsStay]="suggestionsStay()"
    [suggestionsSize]="suggestionsSize()"
    (suggestionChosen)="onChosen($event)"
  />`,
})
class Host {
  readonly activity = signal<NeatMessageBoxActivity>('idle');
  readonly speaking = signal(false);
  readonly maxPictures = signal(4);
  readonly glow = signal<NeatMessageBoxGlow>('comet');
  readonly glowTurnMs = signal(2400);
  readonly text = signal('');
  readonly pictures = signal<readonly NeatChatPicture[]>([]);
  readonly talk = signal(false);
  readonly camera = signal(false);
  readonly disabled = signal(false);
  readonly transcribing = signal(false);
  readonly listeningMotion = signal<NeatListeningMotion>('in-message-box');
  readonly recording = signal(false);
  readonly recordings: Blob[] = [];
  readonly sent: NeatChatDraft[] = [];
  stops = 0;
  silences = 0;
  readonly suggestions = signal<readonly NeatSuggestion[]>([]);
  readonly suggestionsLabel = signal<string | undefined>(undefined);
  readonly suggestionsDisabled = signal(false);
  readonly suggestionsLayout = signal<NeatSuggestionsLayout>('auto');
  readonly suggestionsStay = signal(false);
  readonly suggestionsSize = signal<NeatButtonSize>('small');
  readonly chosen: NeatSuggestion[] = [];
  /** The app answers a tap by taking the suggestions away, as one that sends them as questions. */
  readonly clearOnChoose = signal(false);

  onChosen(suggestion: NeatSuggestion): void {
    this.chosen.push(suggestion);
    if (this.clearOnChoose()) this.suggestions.set([]);
  }
}

function image(name: string): File {
  return new File(['x'], name, { type: 'image/png' });
}

/** A dialog service whose dialogs close at once with what the spec says the camera took. */
const photo: {
  next: NeatChatPicture | undefined;
  /** The dialog stays open until the spec closes it through its ref. */
  held?: boolean;
  ref?: { close: (value?: NeatChatPicture) => void };
} = { next: undefined };
const fakeDialogs = {
  open: vi.fn(() => {
    let close: (value: NeatChatPicture | undefined) => void = () => undefined;
    const closed = photo.held
      ? new Promise<NeatChatPicture | undefined>((done) => (close = done))
      : Promise.resolve(photo.next);
    const ref = { closed, close: vi.fn((value?: NeatChatPicture) => close(value)) };
    photo.ref = ref;
    return ref;
  }),
};

/** The box in its host, which `before` may set up before the first render. */
function render(before?: (host: Host) => void) {
  const mic = fakeMicDeps();
  fakeDialogs.open.mockClear();
  TestBed.configureTestingModule({
    providers: [
      { provide: MIC_DEPS, useValue: mic.deps },
      { provide: CHAT_CLOCK, useValue: mic.clock },
      { provide: NeatDialog, useValue: fakeDialogs },
    ],
  });
  const fixture = TestBed.createComponent(Host);
  before?.(fixture.componentInstance);
  fixture.detectChanges();
  const element = fixture.nativeElement.querySelector('neat-message-box') as HTMLElement;
  const host = fixture.componentInstance;
  const area = () => element.querySelector('textarea') as HTMLTextAreaElement;
  const type = (text: string) => {
    area().value = text;
    area().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const key = (init: KeyboardEventInit & { keyCode?: number }) => {
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...init });
    if (init.keyCode !== undefined)
      Object.defineProperty(event, 'keyCode', { value: init.keyCode });
    area().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };
  const drop = (files: File[]) => {
    const frame = element.querySelector('.frame') as HTMLElement;
    const event = new Event('drop', { cancelable: true }) as DragEvent;
    Object.defineProperty(event, 'dataTransfer', { value: { files, types: ['Files'] } });
    frame.dispatchEvent(event);
    fixture.detectChanges();
  };
  const sendButton = () => element.querySelector('button.send') as HTMLButtonElement;
  const talkButton = () =>
    element.querySelector('neat-push-to-talk button') as HTMLButtonElement | null;
  const press = (type: 'pointerdown' | 'pointerup') => {
    const event = new MouseEvent(type, { button: 0, bubbles: true, cancelable: true });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    talkButton()!.dispatchEvent(event);
    fixture.detectChanges();
  };
  const settle = async () => {
    await flush();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  /** Talk on, a recording granted and going. */
  const record = async (motion: NeatListeningMotion = 'radial') => {
    host.talk.set(true);
    host.listeningMotion.set(motion);
    fixture.detectChanges();
    press('pointerdown');
    mic.mediaDevices.grant();
    await settle();
  };
  return {
    fixture,
    element,
    host,
    area,
    type,
    key,
    drop,
    sendButton,
    mic,
    talkButton,
    press,
    settle,
    record,
  };
}

describe('NeatMessageBox', () => {
  let revoked: string[];

  beforeEach(() => {
    revoked = [];
    let next = 0;
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: () => `blob:picture-${next++}`,
      revokeObjectURL: (url: string) => revoked.push(url),
    });
    // jsdom has no canvas: the listening motions' canvases get no context, without its warning.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('Enter sends the draft and clears it', () => {
    const { host, type, key, area } = render();
    type('Hello board');
    const event = key({});
    expect(event.defaultPrevented).toBe(true);
    expect(host.sent).toEqual([{ text: 'Hello board', pictures: [] }]);
    expect(host.text()).toBe('');
    expect(area().value).toBe('');
  });

  it('Shift+Enter does not send', () => {
    const { host, type, key } = render();
    type('line one');
    const event = key({ shiftKey: true });
    expect(event.defaultPrevented).toBe(false);
    expect(host.sent).toEqual([]);
  });

  it('Enter while composing does not send', () => {
    const { host, type, key } = render();
    type('にほん');
    key({ isComposing: true });
    key({ keyCode: 229 });
    expect(host.sent).toEqual([]);
  });

  it('an empty draft is not sent and Send is aria-disabled', () => {
    const { host, type, key, sendButton, fixture } = render();
    type('   ');
    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    key({});
    sendButton().click();
    fixture.detectChanges();
    expect(host.sent).toEqual([]);
    type('x');
    expect(sendButton().getAttribute('aria-disabled')).toBeNull();
  });

  it('the Send button sends', () => {
    const { host, type, sendButton, fixture } = render();
    type('By button');
    sendButton().click();
    fixture.detectChanges();
    expect(host.sent).toEqual([{ text: 'By button', pictures: [] }]);
  });

  it('a draft of pictures alone is sent', () => {
    const { host, drop, key } = render();
    drop([image('shelf.png')]);
    key({});
    expect(host.sent).toHaveLength(1);
    expect(host.sent[0].text).toBe('');
    expect(host.sent[0].pictures.map((p) => p.name)).toEqual(['shelf.png']);
    expect(host.pictures()).toEqual([]);
    expect(revoked).toEqual([]);
  });

  it('while not idle, Send is Stop and emits stop, and Enter does not send', () => {
    const { host, fixture, element, type, key } = render();
    host.activity.set('streaming');
    fixture.detectChanges();
    type('Next question');
    key({});
    expect(host.sent).toEqual([]);
    const stop = element.querySelector('button.stop') as HTMLButtonElement;
    expect(stop.getAttribute('aria-label')).toBe('Stop');
    expect(element.querySelector('button.send')).toBeNull();
    stop.click();
    expect(host.stops).toBe(1);
  });

  it('while the app reads the reply aloud, Stop reading aloud beside Send ends only that', () => {
    const { host, fixture, element } = render();
    const quiet = () => element.querySelector<HTMLButtonElement>('button.quiet');
    expect(quiet()).toBeNull();
    host.speaking.set(true);
    fixture.detectChanges();
    expect(quiet()!.getAttribute('aria-label')).toBe('Stop reading aloud');
    expect(quiet()!.querySelector('neat-icon')!.getAttribute('data-icon')).toBe('voice-off');
    // The board is done: the box's own button is Send, and the reading has a button of its own.
    expect(element.querySelector('button.send')).not.toBeNull();
    expect(element.getAttribute('data-activity')).toBe('idle');
    quiet()!.focus();
    quiet()!.click();
    expect(host.silences).toBe(1);
    expect(host.stops).toBe(0);
    // The button goes with the reading; the focus waits on Send, not on the page.
    host.speaking.set(false);
    fixture.detectChanges();
    expect(quiet()).toBeNull();
    expect(document.activeElement).toBe(element.querySelector('button.send'));
  });

  it('a reading that ends by itself leaves the focus on Send, not on the page', () => {
    const { host, fixture, element } = render();
    document.body.append(fixture.nativeElement);
    host.speaking.set(true);
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('button.quiet')!.focus();
    host.speaking.set(false);
    fixture.detectChanges();
    expect(element.querySelector('button.quiet')).toBeNull();
    expect(document.activeElement).toBe(element.querySelector('button.send'));
    fixture.nativeElement.remove();
  });

  it('while a reply streams and is read aloud, Stop and Stop reading aloud stand side by side', () => {
    const { host, fixture, element } = render();
    host.activity.set('streaming');
    host.speaking.set(true);
    fixture.detectChanges();
    const buttons = [...element.querySelectorAll('.row button[aria-label^="Stop"]')];
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Stop reading aloud',
      'Stop',
    ]);
    (buttons[1] as HTMLButtonElement).click();
    expect(host.stops).toBe(1);
    expect(host.silences).toBe(0);
  });

  it("shows the text area's focus as its edge in the ring's color, as a text field does", () => {
    const frame =
      messageBoxStyles.match(/\.frame:has\(\.text:focus-visible\) \{([^}]*)\}/)?.[1] ?? '';
    expect(frame).toMatch(/background:\s*var\(--ring\)/);
    expect(frame).not.toMatch(/outline/);
    expect(messageBoxStyles).not.toMatch(/\.frame:has\(\.text:focus-visible\) \.inner/);
  });

  it('Send and Stop are one button, which keeps the focus as it changes', () => {
    const { host, fixture, element, type } = render();
    type('Hello');
    const button = element.querySelector('button.send') as HTMLButtonElement;
    button.focus();
    button.click();
    host.activity.set('waiting');
    fixture.detectChanges();
    expect(element.querySelector('button.stop')).toBe(button);
    expect(button.getAttribute('aria-label')).toBe('Stop');
    expect(document.activeElement).toBe(button);
    host.activity.set('idle');
    fixture.detectChanges();
    expect(element.querySelector('button.send')).toBe(button);
    expect(button.getAttribute('aria-label')).toBe('Send');
  });

  it('Picture and Camera keep their words as names and tooltips, which a narrow row hides', () => {
    const { host, fixture, element } = render();
    host.camera.set(true);
    fixture.detectChanges();
    for (const name of ['Picture', 'Camera']) {
      const button = [...element.querySelectorAll('.row button')].find(
        (each) => each.querySelector('.label')?.textContent?.trim() === name,
      );
      expect(button?.textContent?.trim()).toBe(name);
      expect(
        button?.getAttribute('neatTooltip') ?? button?.getAttribute('ng-reflect-neat-tooltip'),
      ).toBe(name);
    }
    // jsdom has no container queries: the rule is held as written. Below it, the words leave the
    // row (visually hidden, so still the names), and Send stays inside the box.
    const css = messageBoxStyles.replace(/\s+/g, ' ');
    expect(css).toContain('.row { container-type: inline-size;');
    expect(css).toMatch(
      /@container \(width < 22rem\) \{ \.label \{ position: absolute;[^}]*clip-path: inset\(50%\);/,
    );
  });

  it('a dropped image is added, a dropped text file is not', () => {
    const { host, drop, element } = render();
    drop([image('a.png'), new File(['x'], 'notes.txt', { type: 'text/plain' })]);
    expect(host.pictures().map((p) => p.name)).toEqual(['a.png']);
    expect(element.querySelector('img[alt="a.png"]')).not.toBeNull();
  });

  it('pictures from the Picture button are added', () => {
    const { host, element, fixture } = render();
    const input = element.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toBe('image/*');
    Object.defineProperty(input, 'files', { value: [image('b.png')], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.pictures().map((p) => p.name)).toEqual(['b.png']);
  });

  it('pictures over maxPictures are not added and the status says so', () => {
    const { host, drop, element, fixture } = render();
    host.maxPictures.set(2);
    fixture.detectChanges();
    drop([image('1.png'), image('2.png'), image('3.png')]);
    expect(host.pictures().map((p) => p.name)).toEqual(['1.png', '2.png']);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('Up to 2 pictures');
  });

  it('remove revokes and drops the picture', () => {
    const { host, drop, element, fixture } = render();
    drop([image('a.png'), image('b.png')]);
    const remove = element.querySelector('button[aria-label="Remove a.png"]') as HTMLButtonElement;
    remove.click();
    fixture.detectChanges();
    expect(host.pictures().map((p) => p.name)).toEqual(['b.png']);
    expect(revoked).toEqual(['blob:picture-0']);
  });

  it('data-activity follows activity', () => {
    const { host, fixture, element } = render();
    expect(element.getAttribute('data-activity')).toBe('idle');
    host.activity.set('waiting');
    fixture.detectChanges();
    expect(element.getAttribute('data-activity')).toBe('waiting');
    host.activity.set('streaming');
    fixture.detectChanges();
    expect(element.getAttribute('data-activity')).toBe('streaming');
  });

  it('lists the steady comet after the comet', () => {
    expect(NEAT_MESSAGE_BOX_GLOWS).toEqual(['comet', 'steady-comet', 'ring', 'aurora', 'sheen']);
  });

  describe('the steady comet', () => {
    /** Animations the box started, recorded: jsdom has no Web Animations API. */
    function recordAnimations() {
      const started: { on: Element; state: string }[] = [];
      HTMLElement.prototype.animate = function (this: HTMLElement) {
        const entry = { on: this, state: 'running' };
        started.push(entry);
        return {
          play: () => (entry.state = 'running'),
          pause: () => (entry.state = 'paused'),
          cancel: () => (entry.state = 'canceled'),
        } as unknown as Animation;
      } as HTMLElement['animate'];
      return started;
    }

    afterEach(() => {
      delete (HTMLElement.prototype as { animate?: unknown }).animate;
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('draws its tail as dashes along the edge, sharp and blurred, under the card', () => {
      const { host, fixture, element } = render();
      expect(element.querySelector('.comet')).toBeNull();
      host.glow.set('steady-comet');
      fixture.detectChanges();
      const layer = element.querySelector('.frame > .comet')!;
      expect(layer.getAttribute('aria-hidden')).toBe('true');
      const drawings = layer.querySelectorAll('svg');
      expect([...drawings].map((svg) => svg.getAttribute('class'))).toEqual(['edge', 'halo']);
      for (const svg of drawings) {
        const rects = [...svg.querySelectorAll('rect')];
        expect(rects).toHaveLength(COMET_SEGMENTS.length);
        expect(rects.map((rect) => rect.getAttribute('stroke-dasharray'))).toEqual(
          COMET_SEGMENTS.map((segment) => segment.dasharray),
        );
        expect(rects.every((rect) => rect.getAttribute('pathLength') === `${COMET_PATH}`)).toBe(
          true,
        );
      }
      // The comet's conic gradient is the comet's alone now.
      expect(messageBoxStyles).not.toMatch(/data-glow='steady-comet'\]\)\) \.frame::/);
    });

    it('runs its lap while the board works, pauses when it is done, and goes with the glow', () => {
      const started = recordAnimations();
      // jsdom lays nothing out: the box's layout size, which the comet measures.
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
      const { host, fixture, element } = render();
      host.glow.set('steady-comet');
      fixture.detectChanges();
      expect(started).toEqual([]);
      host.activity.set('waiting');
      fixture.detectChanges();
      expect(started.map((a) => a.on)).toEqual([element.querySelector('.comet')]);
      host.activity.set('streaming');
      fixture.detectChanges();
      expect(started).toHaveLength(1);
      expect(started[0].state).toBe('running');
      host.activity.set('idle');
      fixture.detectChanges();
      expect(started[0].state).toBe('paused');
      host.glow.set('comet');
      fixture.detectChanges();
      expect(started[0].state).toBe('canceled');
      expect(element.querySelector('.comet')).toBeNull();
    });

    it('stands still under reduced motion', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      const started = recordAnimations();
      const { host, fixture } = render();
      host.glow.set('steady-comet');
      host.activity.set('waiting');
      fixture.detectChanges();
      expect(started).toEqual([]);
    });
  });

  it('glows with the comet by default, and not with glow none', () => {
    const { host, fixture, element } = render();
    expect(element.getAttribute('data-glow')).toBe('comet');
    host.glow.set('none');
    fixture.detectChanges();
    expect(element.hasAttribute('data-glow')).toBe(false);
  });

  it('data-glow is the chosen glow for each of NEAT_MESSAGE_BOX_GLOWS', () => {
    const { host, fixture, element } = render();
    for (const glow of NEAT_MESSAGE_BOX_GLOWS) {
      host.glow.set(glow);
      fixture.detectChanges();
      expect(element.getAttribute('data-glow')).toBe(glow);
    }
  });

  it('glowTurnMs sets --neat-glow-turn in ms', () => {
    const { host, fixture, element } = render();
    expect(element.style.getPropertyValue('--neat-glow-turn')).toBe('2400ms');
    host.glowTurnMs.set(1800);
    fixture.detectChanges();
    expect(element.style.getPropertyValue('--neat-glow-turn')).toBe('1800ms');
  });

  it('the text area is named by label', () => {
    const { area } = render();
    expect(area().getAttribute('aria-label')).toBe('Message');
    expect(area().getAttribute('placeholder')).toBe('Ask something…');
  });

  describe('push-to-talk in the box', () => {
    it('talk shows push-to-talk before Send, and none without it', () => {
      const { element, host, fixture } = render();
      expect(element.querySelector('neat-push-to-talk')).toBeNull();
      host.talk.set(true);
      fixture.detectChanges();
      const talk = element.querySelector('neat-push-to-talk')!;
      expect(talk.hasAttribute('data-in-box')).toBe(true);
      const row = [...element.querySelector('.row')!.children];
      expect(row.indexOf(talk)).toBe(row.indexOf(element.querySelector('button.send')!) - 1);
    });

    it('a recording in the box is emitted as recorded', async () => {
      const t = render();
      await t.record();
      t.mic.advance(1000);
      t.press('pointerup');
      await t.settle();
      expect(t.host.recordings).toHaveLength(1);
    });

    it('a spoken question leaves the typed draft in the box', async () => {
      const t = render();
      t.type('typed');
      await t.record();
      t.mic.advance(1000);
      t.press('pointerup');
      await t.settle();
      expect(t.host.text()).toBe('typed');
      expect(t.host.sent).toEqual([]);
    });

    it('recording and transcribing reach its push-to-talk both ways', async () => {
      const t = render();
      t.host.talk.set(true);
      t.fixture.detectChanges();
      t.host.recording.set(true);
      t.fixture.detectChanges();
      expect(t.mic.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
      t.mic.mediaDevices.grant();
      await t.settle();
      t.mic.advance(1000);
      t.press('pointerdown');
      await t.settle();
      expect(t.host.recording()).toBe(false);
      t.host.transcribing.set(true);
      t.fixture.detectChanges();
      expect(t.element.querySelector('neat-push-to-talk')!.getAttribute('data-state')).toBe(
        'transcribing',
      );
    });

    it('in-message-box lays the waveform over the text area, which keeps its size and stays in the accessibility tree', async () => {
      const t = render();
      await t.record('in-message-box');
      const canvas = t.element.querySelector('canvas.listening')!;
      expect(canvas).not.toBeNull();
      expect(canvas.getAttribute('aria-hidden')).toBe('true');
      expect(t.area().classList).toContain('listening');
      expect(t.area().hidden).toBe(false);
      expect(t.area().getAttribute('aria-hidden')).toBeNull();
      // The ring round the button is push-to-talk's; the waveform is the box's.
      expect(t.element.querySelector('neat-push-to-talk .ring')).not.toBeNull();
      expect(
        t.element.querySelector('neat-push-to-talk .wave, neat-push-to-talk canvas'),
      ).toBeNull();
    });

    it('the waveform stays collapsed while transcribing and goes after', async () => {
      const t = render();
      await t.record('in-message-box');
      const canvas = t.element.querySelector('canvas') as HTMLCanvasElement;
      boxOf(canvas, 40, 30);
      recordingContext(canvas);
      t.mic.clock.frame(16);
      t.mic.advance(1000);
      t.press('pointerup');
      await t.settle();
      t.host.transcribing.set(true);
      t.fixture.detectChanges();
      t.mic.clock.frame(400);
      await t.settle();
      expect(t.element.querySelector('canvas.listening')).not.toBeNull();
      expect(t.mic.clock.pending()).toBe(false);
      t.host.transcribing.set(false);
      t.fixture.detectChanges();
      await t.settle();
      expect(t.element.querySelector('canvas.listening')).toBeNull();
      expect(t.area().classList).not.toContain('listening');
    });

    it('disabled while recording cancels', async () => {
      const t = render();
      await t.record();
      t.host.disabled.set(true);
      t.fixture.detectChanges();
      await t.settle();
      expect(t.mic.mediaDevices.streams[0].stopped()).toBe(true);
      expect(t.host.recording()).toBe(false);
      expect(t.host.recordings).toEqual([]);
    });
  });

  describe('the camera', () => {
    const cameraButton = (element: HTMLElement) =>
      [...element.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === 'Camera',
      );

    it('camera shows the Camera button, and none without it', () => {
      const { element, host, fixture } = render();
      expect(cameraButton(element)).toBeUndefined();
      host.camera.set(true);
      fixture.detectChanges();
      const camera = cameraButton(element)!;
      expect(camera.querySelector('neat-icon')!.getAttribute('data-icon')).toBe('camera');
      const row = [...element.querySelector('.row')!.children];
      const picture = row.find((child) => child.textContent?.trim() === 'Picture')!;
      expect(row.indexOf(camera)).toBeGreaterThan(row.indexOf(picture));
    });

    it("the dialog's picture joins the draft", async () => {
      const { element, host, fixture } = render();
      host.camera.set(true);
      host.pictures.set([{ id: 'a', src: 'blob:a', name: 'a.png' }]);
      fixture.detectChanges();
      photo.next = { id: 'p', src: 'blob:p', name: 'Photo from the camera' };
      cameraButton(element)!.click();
      expect(fakeDialogs.open).toHaveBeenCalledWith(CameraDialog, {
        title: 'Take a picture',
        inputs: {},
      });
      await fixture.whenStable();
      fixture.detectChanges();
      expect(host.pictures().map((picture) => picture.id)).toEqual(['a', 'p']);
      expect(element.querySelectorAll('.thumb')).toHaveLength(2);
    });

    it('the camera dialog closes, taking nothing, when the box is disabled while it is open', async () => {
      const { element, host, fixture } = render();
      host.camera.set(true);
      fixture.detectChanges();
      photo.held = true;
      cameraButton(element)!.click();
      const ref = photo.ref!;
      host.disabled.set(true);
      fixture.detectChanges();
      expect(ref.close).toHaveBeenCalledWith(undefined);
      // A picture that arrives anyway, as the dialog closes, stays out of a disabled box.
      ref.close({ id: 'late', src: 'blob:late', name: 'Photo from the camera' });
      await fixture.whenStable();
      expect(host.pictures()).toEqual([]);
      photo.held = false;
    });

    it('a canceled dialog adds nothing', async () => {
      const { element, host, fixture } = render();
      host.camera.set(true);
      fixture.detectChanges();
      photo.next = undefined;
      cameraButton(element)!.click();
      await fixture.whenStable();
      expect(host.pictures()).toEqual([]);
    });

    it('the Camera button waits while recording or when the draft is full', async () => {
      const t = render();
      t.host.camera.set(true);
      t.host.maxPictures.set(1);
      t.host.pictures.set([{ id: 'a', src: 'blob:a', name: 'a.png' }]);
      t.fixture.detectChanges();
      expect(cameraButton(t.element)!.getAttribute('aria-disabled')).toBe('true');
      cameraButton(t.element)!.click();
      t.fixture.detectChanges();
      expect(fakeDialogs.open).not.toHaveBeenCalled();
      expect(t.element.querySelector('.note')!.textContent).toBe('Up to 1 pictures');
      t.host.pictures.set([]);
      t.fixture.detectChanges();
      expect(cameraButton(t.element)!.getAttribute('aria-disabled')).toBeNull();
      await t.record();
      expect(cameraButton(t.element)!.getAttribute('aria-disabled')).toBe('true');
      cameraButton(t.element)!.click();
      expect(fakeDialogs.open).not.toHaveBeenCalled();
      t.host.disabled.set(true);
      t.fixture.detectChanges();
      await t.settle();
      expect(cameraButton(t.element)!.getAttribute('aria-disabled')).toBe('true');
    });
  });

  describe('suggestions', () => {
    const questions: NeatSuggestion<string>[] = [
      { label: 'Describe the truck in more detail', value: 'truck' },
      { label: 'How many cars are there?', value: 'count' },
      { label: 'Follow the blue truck', value: 'follow' },
    ];
    const group = (element: HTMLElement) => element.querySelector<HTMLElement>('neat-suggestions');
    const buttons = (element: HTMLElement) => [...group(element)!.querySelectorAll('button')];
    const button = (element: HTMLElement, label: string) =>
      buttons(element).find((b) => b.textContent!.trim() === label)!;
    const pressed = (element: HTMLElement) =>
      buttons(element)
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.textContent!.trim());
    const active = (element: HTMLElement) => buttons(element).every((b) => !b.disabled);
    const live = (element: HTMLElement) =>
      element.querySelector('[aria-live="polite"]')!.textContent!.trim();
    /** The box with suggestions, set after its first render, so they arrive as an app's do. */
    function withSuggestions(suggestions: readonly NeatSuggestion[] = questions) {
      const t = render();
      t.host.suggestions.set(suggestions);
      t.fixture.detectChanges();
      return t;
    }
    function inDocument(suggestions: readonly NeatSuggestion[] = questions) {
      const t = withSuggestions(suggestions);
      document.body.append(t.fixture.nativeElement);
      onTestFinished(() => t.fixture.nativeElement.remove());
      return t;
    }

    it('none draw nothing: no area, no empty group', () => {
      const { element } = render();
      expect(group(element)).toBeNull();
      expect(element.querySelector('.suggestions')).toBeNull();
      expect(element.querySelector('[role="group"]')).toBeNull();
    });

    it("show above the box's pictures and text, inside its frame, as a named group", () => {
      const { element, host, fixture } = withSuggestions();
      host.pictures.set([{ id: 'p', src: 'blob:p', name: 'Street' }]);
      fixture.detectChanges();
      const area = element.querySelector('.suggestions')!;
      expect(area.parentElement!.classList).toContain('inner');
      expect(area.nextElementSibling!.classList).toContain('thumbs');
      expect(group(element)!.getAttribute('role')).toBe('group');
      expect(group(element)!.getAttribute('aria-label')).toBe('Suggestions');
      expect(buttons(element).map((b) => b.textContent!.trim())).toEqual(
        questions.map((q) => q.label),
      );
      expect(element.querySelector('.suggestions-heading')).toBeNull();
    });

    it('show suggestionsLabel as their heading, which names the group', () => {
      const { element, host, fixture } = withSuggestions();
      host.suggestionsLabel.set('You could ask');
      fixture.detectChanges();
      const heading = element.querySelector('.suggestions-heading')!;
      expect(heading.textContent!.trim()).toBe('You could ask');
      expect(heading.nextElementSibling).toBe(group(element));
      expect(group(element)!.getAttribute('aria-label')).toBe('You could ask');
      // Said once, as the group's name, not again as text before it.
      expect(heading.getAttribute('aria-hidden')).toBe('true');
    });

    it('size their buttons by suggestionsSize, small by default', () => {
      const { element, host, fixture } = withSuggestions();
      expect(buttons(element).every((b) => b.classList.contains('min-h-8'))).toBe(true);
      host.suggestionsSize.set('touch');
      fixture.detectChanges();
      expect(buttons(element).every((b) => b.classList.contains('min-h-12'))).toBe(true);
    });

    it('lay out as suggestionsLayout says, a row in auto however long the questions', () => {
      const { element, host, fixture } = withSuggestions();
      expect(group(element)!.getAttribute('data-layout')).toBe('row');
      host.suggestionsLayout.set('column');
      fixture.detectChanges();
      expect(group(element)!.getAttribute('data-layout')).toBe('column');
    });

    it('a tap emits the suggestion as given, marks it chosen and ends the group', () => {
      const { element, host, fixture } = withSuggestions();
      button(element, 'Follow the blue truck').click();
      fixture.detectChanges();
      expect(host.chosen).toEqual([questions[2]]);
      expect(host.chosen[0]).toBe(questions[2]);
      expect(pressed(element)).toEqual(['Follow the blue truck']);
      expect(active(element)).toBe(false);
      button(element, 'How many cars are there?').click();
      fixture.detectChanges();
      expect(host.chosen).toHaveLength(1);
    });

    it('suggestionsStay keeps them active after a tap, nothing marked', () => {
      const { element, host, fixture } = withSuggestions();
      host.suggestionsStay.set(true);
      fixture.detectChanges();
      button(element, 'How many cars are there?').click();
      fixture.detectChanges();
      button(element, 'How many cars are there?').click();
      fixture.detectChanges();
      expect(host.chosen.map((c) => c.value)).toEqual(['count', 'count']);
      expect(buttons(element).some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
      expect(active(element)).toBe(true);
    });

    it('the chosen one is kept for the same array and forgotten for another, the same labels included', () => {
      const { element, host, fixture } = withSuggestions();
      const set = (suggestions: readonly NeatSuggestion[]) => {
        host.suggestions.set(suggestions);
        fixture.detectChanges();
      };
      button(element, 'How many cars are there?').click();
      fixture.detectChanges();
      // The same array, drawn again: still answered.
      set(questions);
      fixture.detectChanges();
      expect(pressed(element)).toEqual(['How many cars are there?']);
      expect(active(element)).toBe(false);
      // A new array with the same labels: a new question, afresh.
      set(questions.map((q) => ({ ...q })));
      expect(pressed(element)).toEqual([]);
      expect(active(element)).toBe(true);
      // Others, then the old ones again: afresh, the old choice does not come back.
      button(element, 'Follow the blue truck').click();
      fixture.detectChanges();
      set([{ label: 'Stop following', value: 'stop' }]);
      expect(pressed(element)).toEqual([]);
      expect(active(element)).toBe(true);
      set(questions);
      expect(pressed(element)).toEqual([]);
      expect(active(element)).toBe(true);
    });

    it('a new array given in the same tick as an empty one is a new question too', () => {
      const { element, host, fixture } = withSuggestions();
      button(element, 'Follow the blue truck').click();
      fixture.detectChanges();
      // The app clears them and asks again in one handler: the box sees only the new array.
      host.suggestions.set([]);
      host.suggestions.set([...questions]);
      fixture.detectChanges();
      expect(pressed(element)).toEqual([]);
      expect(active(element)).toBe(true);
    });

    it('suggestionsStay turned on after a choice clears the pressed look of an active group', () => {
      const { element, host, fixture } = withSuggestions();
      button(element, 'Follow the blue truck').click();
      fixture.detectChanges();
      host.suggestionsStay.set(true);
      fixture.detectChanges();
      expect(active(element)).toBe(true);
      expect(buttons(element).some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
      // And turned off again: the old choice does not come back.
      host.suggestionsStay.set(false);
      fixture.detectChanges();
      expect(active(element)).toBe(true);
      expect(pressed(element)).toEqual([]);
    });

    it('a suggestion given twice marks one button when chosen', () => {
      const { element, fixture } = withSuggestions([questions[0], questions[0], questions[1]]);
      buttons(element)[1].click();
      fixture.detectChanges();
      expect(buttons(element).map((b) => b.getAttribute('aria-pressed'))).toEqual([
        'true',
        'false',
        'false',
      ]);
    });

    it("suggestionsDisabled and the box's disabled stop taps and keep them in view", () => {
      const { element, host, fixture } = withSuggestions();
      host.suggestionsDisabled.set(true);
      fixture.detectChanges();
      expect(buttons(element)).toHaveLength(3);
      expect(active(element)).toBe(false);
      button(element, 'Follow the blue truck').click();
      expect(host.chosen).toEqual([]);
      host.suggestionsDisabled.set(false);
      host.disabled.set(true);
      fixture.detectChanges();
      expect(active(element)).toBe(false);
      host.disabled.set(false);
      fixture.detectChanges();
      expect(active(element)).toBe(true);
    });

    it('a glow or the board working neither moves them out of the card nor stops their taps', () => {
      // A guard on their place and state only; how the glows look round them is checked by eye.
      const { element, host, fixture } = withSuggestions();
      for (const glow of [...NEAT_MESSAGE_BOX_GLOWS, 'none'] as const) {
        for (const activity of ['waiting', 'streaming'] as const) {
          host.glow.set(glow);
          host.activity.set(activity);
          fixture.detectChanges();
          expect(element.querySelector('.inner > .suggestions'), glow).not.toBeNull();
          expect(active(element), `${glow} ${activity}`).toBe(true);
        }
      }
    });

    it('announces suggestions that appear taking taps once, by their number', () => {
      const { element, host, fixture } = withSuggestions();
      expect(live(element)).toBe('3 suggestions');
      const first = element.querySelector('[aria-live="polite"] > span');
      // Not again for the same array, nor for a tap that ends them.
      host.suggestions.set(questions);
      fixture.detectChanges();
      button(element, 'Follow the blue truck').click();
      fixture.detectChanges();
      expect(element.querySelector('[aria-live="polite"] > span')).toBe(first);
      // A new array, the same labels included, is a new question: said again, as a new element,
      // so the same words are heard again.
      host.suggestions.set(questions.map((q) => ({ ...q })));
      fixture.detectChanges();
      expect(live(element)).toBe('3 suggestions');
      expect(element.querySelector('[aria-live="polite"] > span')).not.toBe(first);
      host.suggestions.set([questions[0]]);
      fixture.detectChanges();
      expect(live(element)).toBe('1 suggestion');
    });

    it('names them by their heading in the announcement', () => {
      const t = render();
      t.host.suggestionsLabel.set('You could ask');
      t.host.suggestions.set(questions);
      t.fixture.detectChanges();
      expect(live(t.element)).toBe('You could ask: 3 suggestions');
    });

    it('announces them once when they start taking taps again, the box or they no longer disabled', () => {
      const { element, host, fixture } = render((host) => host.suggestions.set(questions));
      const said = () => element.querySelector('[aria-live="polite"] > span');
      host.suggestionsDisabled.set(true);
      host.suggestions.set([...questions]);
      fixture.detectChanges();
      expect(said()).toBeNull();
      host.suggestionsDisabled.set(false);
      fixture.detectChanges();
      expect(live(element)).toBe('3 suggestions');
      const first = said();
      // Once: not again while they stay active.
      host.text.set('Hello');
      fixture.detectChanges();
      expect(said()).toBe(first);
      // The box disabled and enabled again: said again.
      host.disabled.set(true);
      fixture.detectChanges();
      expect(said()).toBe(first);
      host.disabled.set(false);
      fixture.detectChanges();
      expect(said()).not.toBe(first);
      expect(live(element)).toBe('3 suggestions');
    });

    it("doesn't announce those it is first drawn with, nor those that come inactive", () => {
      const { element, host, fixture } = render((host) => host.suggestions.set(questions));
      expect(group(element)).not.toBeNull();
      expect(live(element)).toBe('');
      host.suggestionsDisabled.set(true);
      host.suggestions.set([questions[0]]);
      fixture.detectChanges();
      expect(live(element)).toBe('');
    });

    it('a tap by keys that ends them hands the focus on to where Tab goes next, the text', () => {
      const { element, fixture, area } = inDocument();
      tapByKeys(fixture, button(element, 'How many cars are there?'));
      expect(active(element)).toBe(false);
      expect(document.activeElement).toBe(area());
    });

    it('the focus moves on too when the app stops them while a key put it on one', () => {
      const { element, fixture, host, area } = inDocument();
      tabTo(button(element, 'Follow the blue truck'));
      host.suggestionsDisabled.set(true);
      fixture.detectChanges();
      expect(document.activeElement).toBe(area());
    });

    it('a tap by keys that the app answers by clearing them hands the focus on to the text', () => {
      const { element, fixture, host, area } = inDocument();
      host.clearOnChoose.set(true);
      tapByKeys(fixture, button(element, 'How many cars are there?'));
      expect(group(element)).toBeNull();
      expect(document.activeElement).toBe(area());
    });

    it('a new, shorter set without a button where the keyboard had the focus hands it on too', () => {
      const { element, fixture, host, area } = inDocument();
      tabTo(button(element, 'Follow the blue truck'));
      host.suggestions.set([{ label: 'Stop following', value: 'stop' }]);
      fixture.detectChanges();
      expect(buttons(element)).toHaveLength(1);
      expect(document.activeElement).toBe(area());
    });

    it('what followed them is passed over when it is no longer drawn by then, as Tab passes it', () => {
      const { element, fixture, host, area } = inDocument();
      tabTo(button(element, 'Follow the blue truck'));
      // Drawn while the old suggestions are, when the box notes what follows them, and hidden once
      // the new set is drawn (`display: none`, which jsdom does not compute: the browser's answer
      // stands for it).
      Object.defineProperty(area(), 'checkVisibility', {
        value: () => buttons(element).length === questions.length,
      });
      host.suggestions.set([{ label: 'Stop following', value: 'stop' }]);
      fixture.detectChanges();
      expect(buttons(element)).toHaveLength(1);
      const picture = element.querySelector('.row button')!;
      expect(picture.textContent).toContain('Picture');
      expect(document.activeElement).toBe(picture);
    });

    it('the box disabled while a key put the focus on one: it goes on to Picture, past the text', () => {
      const { element, fixture, host } = inDocument();
      tabTo(button(element, 'Follow the blue truck'));
      host.disabled.set(true);
      fixture.detectChanges();
      const picture = element.querySelector('.row button')!;
      expect(picture.textContent).toContain('Picture');
      expect(document.activeElement).toBe(picture);
    });

    it('a tap on suggestions that stay leaves the focus on the tapped one', () => {
      const { element, fixture, host } = inDocument();
      host.suggestionsStay.set(true);
      fixture.detectChanges();
      const target = button(element, 'Follow the blue truck');
      tapByKeys(fixture, target);
      expect(document.activeElement).toBe(target);
    });

    it("a tap by finger or mouse leaves the focus alone: the text would open a phone's keyboard", () => {
      const { element, fixture } = inDocument();
      const target = button(element, 'Follow the blue truck');
      tapByPointer(fixture, target);
      expect(active(element)).toBe(false);
      // jsdom keeps the focus on a disabled button, where a browser drops it to the page: either
      // way the box did not move it, to the text or anywhere else.
      expect(document.activeElement).toBe(target);
    });
  });
});
