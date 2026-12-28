import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NeatExpand } from '@sima-palette/ui';
import {
  NEAT_CLOUD_BOX,
  NeatMarkdown,
  type NeatCloudBox,
  type NeatSpeakingMotion,
  type NeatSpeech,
  type NeatTextMotion,
} from '@sima-palette/ui/markdown';
import { steppedFrames, tabTo, pressEnter, tapByKeys, tapByPointer } from './chat.testing';
import { CHAT_CLOCK } from './chat-clock';
import { HeardArrival } from './heard';
import { type NeatPictureMotion, PictureReading } from './picture-reading';
import { NeatChatErrorActions, NeatChatMessageFooter, NeatChatTranscript } from './transcript';
import { TRANSCRIPT_CLASSES } from './transcript-classes';
import type { NeatChatMessage, NeatSuggestion, NeatSuggestionPick } from './types';
import transcriptStyles from './transcript.css' with { loader: 'text' };

@Component({
  imports: [NeatChatTranscript, NeatChatMessageFooter, NeatChatErrorActions],
  template: `
    <neat-chat-transcript
      [messages]="messages()"
      [textMotion]="textMotion()"
      [cloudWords]="cloudWords()"
      [cloudBox]="cloudBox()"
      [pictureMotion]="pictureMotion()"
      [pictureFlight]="pictureFlight()"
      [speakingMotion]="speakingMotion()"
      [pictureScale]="pictureScale()"
      [emptyHint]="emptyHint()"
      [suggestionsActive]="suggestionsActive()"
      (suggestionChosen)="chosen.push($event)"
    >
      <ng-template neatChatMessageFooter let-message>
        <span class="footer">footer of {{ message.id }}</span>
      </ng-template>
      <ng-template neatChatErrorActions let-message>
        <button type="button" class="new-chat">New chat after {{ message.id }}</button>
      </ng-template>
    </neat-chat-transcript>
    @if (boxAfter()) {
      <textarea class="box-after" aria-label="Message"></textarea>
    }
  `,
})
class Host {
  readonly messages = signal<NeatChatMessage[]>([]);
  readonly textMotion = signal<NeatTextMotion>('plain');
  readonly cloudWords = signal(12);
  readonly cloudBox = signal<NeatCloudBox>(NEAT_CLOUD_BOX);
  readonly pictureMotion = signal<NeatPictureMotion>('coming-into-focus');
  readonly pictureFlight = signal(false);
  readonly speakingMotion = signal<NeatSpeakingMotion>('sentence');
  readonly pictureScale = signal(1);
  readonly emptyHint = signal('Type or speak to start a conversation.');
  readonly suggestionsActive = signal<
    ((message: NeatChatMessage) => boolean | undefined) | undefined
  >(undefined);
  /** What comes after the transcript in the Tab order, as a message box would. */
  readonly boxAfter = signal(true);
  readonly chosen: NeatSuggestionPick[] = [];
}

function render(messages: NeatChatMessage[], motion: NeatTextMotion = 'plain') {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.textMotion.set(motion);
  fixture.componentInstance.messages.set(messages);
  fixture.detectChanges();
  const element = fixture.nativeElement.querySelector('neat-chat-transcript') as HTMLElement;
  const set = (next: NeatChatMessage[]) => {
    fixture.componentInstance.messages.set(next);
    fixture.detectChanges();
  };
  return { fixture, element, set };
}

/** The transcript's scrolling log, given sizes jsdom does not lay out: 1000 high in 400, at the end. */
function scrollable(element: HTMLElement): HTMLElement {
  const log = element.querySelector('[role="log"]') as HTMLElement;
  let top = 600;
  Object.defineProperties(log, {
    scrollHeight: { configurable: true, get: () => 1000 },
    clientHeight: { configurable: true, get: () => 400 },
    scrollTop: {
      configurable: true,
      get: () => top,
      set: (value: number) => (top = Math.min(value, 600)),
    },
  });
  log.scrollTo = ((options: ScrollToOptions) => {
    log.scrollTop = options.top ?? top;
    log.dispatchEvent(new Event('scroll'));
  }) as typeof log.scrollTo;
  // The follow rule read the box before the sizes existed: a scroll at the end lets it start there.
  log.dispatchEvent(new Event('scroll'));
  return log;
}

/** Gives the transcript a box jsdom does not lay out, so an expanded picture has a region to cover. */
function laidOut(element: HTMLElement): void {
  element.getBoundingClientRect = () => new DOMRect(10, 20, 400, 300);
}

const question: NeatChatMessage = {
  id: 'q1',
  role: 'user',
  text: "What's on this shelf?",
  pictures: [{ id: 'p1', src: 'blob:shelf', name: 'shelf.jpg' }],
};

describe('NeatChatTranscript', () => {
  it("says there are no messages yet, with the app's hint, until the first one", () => {
    const { element, set } = render([]);
    const empty = () => element.querySelector('[role="log"] .empty');
    expect(empty()!.querySelector('neat-icon')!.getAttribute('data-icon')).toBe('no-messages');
    expect(empty()!.querySelector('neat-icon')!.getAttribute('aria-hidden')).toBe('true');
    expect(empty()!.querySelector('.empty-title')!.textContent!.trim()).toBe('No messages yet');
    expect(empty()!.querySelector('.empty-hint')!.textContent!.trim()).toBe(
      'Type or speak to start a conversation.',
    );
    set([question]);
    expect(empty()).toBeNull();
    set([]);
    expect(empty()).not.toBeNull();
  });

  it("renders the user's message as a bubble with its pictures", () => {
    const { element } = render([question]);
    const bubble = element.querySelector('[data-role="user"]')!;
    expect(bubble.textContent).toContain("What's on this shelf?");
    const img = bubble.querySelector('img[alt="shelf.jpg"]') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('blob:shelf');
  });

  describe("on Spartan's message and bubble", () => {
    const reply: NeatChatMessage = { id: 'a1', role: 'assistant', text: 'Pasta.', state: 'done' };
    const classesOf = (element: Element) => [...element.classList];
    const parts = (message: Element) => {
      const content = message.querySelector(':scope > [data-slot="message-content"]')!;
      const bubble = content.querySelector(':scope > [data-slot="bubble"]')!;
      return {
        content,
        bubble,
        inside: bubble.querySelector(':scope > [data-slot="bubble-content"]')!,
      };
    };

    it("each message is helm's message, the question at the end and the reply at the start, with no avatar", () => {
      const { element } = render([question, reply]);
      const asked = element.querySelector('[data-message="q1"]')!;
      const answered = element.querySelector('[data-message="a1"]')!;
      for (const [message, align] of [
        [asked, 'end'],
        [answered, 'start'],
      ] as const) {
        expect(message.getAttribute('data-slot')).toBe('message');
        expect(message.getAttribute('data-align')).toBe(align);
        expect(classesOf(message)).toEqual(
          expect.arrayContaining(TRANSCRIPT_CLASSES.message.split(' ')),
        );
        expect(classesOf(parts(message).content)).toEqual(
          expect.arrayContaining(TRANSCRIPT_CLASSES.messageContent.split(' ')),
        );
      }
      expect(element.querySelector('[data-slot="message-avatar"]')).toBeNull();
    });

    it("the question is helm's tinted bubble at the end, its pictures and its text inside", () => {
      const { element } = render([question]);
      const { bubble, inside } = parts(element.querySelector('[data-message="q1"]')!);
      expect(bubble.getAttribute('data-variant')).toBe('tinted');
      expect(bubble.getAttribute('data-align')).toBe('end');
      expect(classesOf(bubble)).toEqual(
        expect.arrayContaining(TRANSCRIPT_CLASSES.questionBubble.split(' ')),
      );
      expect(classesOf(inside)).toEqual(
        expect.arrayContaining(TRANSCRIPT_CLASSES.questionContent.split(' ')),
      );
      expect(inside.querySelector('.picture-frame img[alt="shelf.jpg"]')).not.toBeNull();
      expect(inside.querySelector('.question')!.textContent).toBe("What's on this shelf?");
    });

    it("the reply is helm's ghost bubble across the width, in each of its states", () => {
      const states: NeatChatMessage[] = [
        reply,
        { ...reply, text: '', state: 'waiting' },
        { ...reply, text: 'Pas', state: 'streaming' },
        { ...reply, state: 'stopped' },
        { ...reply, state: 'error', error: 'Lost the connection' },
      ];
      for (const state of states) {
        const { element } = render([question, state]);
        const { bubble, inside } = parts(element.querySelector('[data-message="a1"]')!);
        expect(bubble.getAttribute('data-variant'), state.state).toBe('ghost');
        expect(classesOf(bubble)).toEqual(
          expect.arrayContaining(TRANSCRIPT_CLASSES.replyBubble.split(' ')),
        );
        expect(classesOf(inside)).toEqual(
          expect.arrayContaining(TRANSCRIPT_CLASSES.replyContent.split(' ')),
        );
        expect(
          inside.querySelector('neat-markdown, neat-chat-orb, neat-callout'),
          state.state,
        ).not.toBeNull();
      }
    });

    it("the app's footer is helm's message footer, after the bubble in the message's content", () => {
      const { element } = render([question, reply]);
      for (const id of ['q1', 'a1']) {
        const { content } = parts(element.querySelector(`[data-message="${id}"]`)!);
        const footer = content.querySelector(':scope > [data-slot="message-footer"]')!;
        expect(footer.textContent).toBe(`footer of ${id}`);
        expect(classesOf(footer)).toEqual(
          expect.arrayContaining(TRANSCRIPT_CLASSES.footer.split(' ')),
        );
        expect(footer.previousElementSibling!.getAttribute('data-slot')).toBe('bubble');
      }
    });
  });

  it('sizes the pictures in a 20 × 14 rem box times pictureScale', () => {
    const { fixture, element } = render([question]);
    expect(element.style.getPropertyValue('--neat-picture-scale')).toBe('1');
    fixture.componentInstance.pictureScale.set(1.5);
    fixture.detectChanges();
    expect(element.style.getPropertyValue('--neat-picture-scale')).toBe('1.5');
    const picture = transcriptStyles.match(/\n\.picture \{([^}]*)\}/)?.[1] ?? '';
    expect(picture).toMatch(/max-width: min\(\s*calc\(20rem \* var\(--neat-picture-scale, 1\)\),/);
    expect(picture).toMatch(/max-height: calc\(14rem \* var\(--neat-picture-scale, 1\)\)/);
  });

  it("sizes each picture's frame to its picture, so a reading laid over it covers the picture alone", () => {
    // No percentage the frame's own size depends on: the cap is in the message row's units.
    const picture = transcriptStyles.match(/\n\.picture \{([^}]*)\}/)?.[1] ?? '';
    expect(picture).not.toMatch(/\d%/);
    expect(picture).toMatch(/cqw/);
    const message = transcriptStyles.match(/\n\.message \{([^}]*)\}/)?.[1] ?? '';
    expect(message).toMatch(/container-type: inline-size/);
    // Nor does a row of pictures stretch a frame to the tallest picture beside it.
    const pictures = transcriptStyles.match(/\n\.pictures \{([^}]*)\}/)?.[1] ?? '';
    expect(pictures).toMatch(/align-items: flex-start/);
  });

  it("each picture's frame is a NeatExpand over the transcript, and Close or Escape puts it back", () => {
    const { fixture, element } = render([question]);
    laidOut(element);
    document.body.append(fixture.nativeElement);
    const frame = element.querySelector<HTMLElement>('.picture-frame')!;
    const expand = frame.querySelector<HTMLButtonElement>('.expand > button')!;
    expect(expand.getAttribute('aria-label')).toBe('Expand shelf.jpg');
    const directive = fixture.debugElement.query(By.css('.picture-frame')).injector.get(NeatExpand);
    // Over the transcript's own element, not the window.
    expect(directive.region()).toBe(element);
    // Close shows only while expanded.
    expect(frame.querySelector('button[aria-label="Close"]')).toBeNull();
    expand.focus();
    expand.click();
    fixture.detectChanges();
    expect(directive.expanded()).toBe(true);
    const close = frame.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!;
    expect(close).not.toBeNull();
    close.click();
    fixture.detectChanges();
    expect(directive.expanded()).toBe(false);
    expect(frame.querySelector('button[aria-label="Close"]')).toBeNull();
    expect(document.activeElement).toBe(expand);
    expand.click();
    fixture.detectChanges();
    frame.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(directive.expanded()).toBe(false);
    expect(document.activeElement).toBe(expand);
    fixture.nativeElement.remove();
  });

  it('an expanded picture leaves the log live, and the picture motions show nothing over it', () => {
    const { fixture, element } = render([question]);
    laidOut(element);
    document.body.append(fixture.nativeElement);
    const log = element.querySelector<HTMLElement>('[role="log"]')!;
    const expand = element.querySelector<HTMLButtonElement>('.picture-frame .expand > button')!;
    expand.click();
    fixture.detectChanges();
    // NeatExpand keeps Tab inside the frame, so nothing needs to be inert.
    expect(log.hasAttribute('inert')).toBe(false);
    expect(element.querySelector('.picture-frame')!.hasAttribute('data-neat-expanded')).toBe(true);
    expect(transcriptStyles).not.toMatch(/\.viewer/);
    fixture.nativeElement.remove();
  });

  it('the focus goes to the log when an expanded picture goes with its message', () => {
    const { fixture, element, set } = render([question]);
    laidOut(element);
    document.body.append(fixture.nativeElement);
    element.querySelector<HTMLButtonElement>('.picture-frame .expand > button')!.click();
    fixture.detectChanges();
    const close = element.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!;
    close.focus();
    expect(document.activeElement).toBe(close);
    set([]);
    expect(document.activeElement).toBe(element.querySelector('[role="log"]'));
    fixture.nativeElement.remove();
  });

  it('an expanded picture goes with its message, as in a new chat', () => {
    const { fixture, element, set } = render([question]);
    laidOut(element);
    document.body.append(fixture.nativeElement);
    element.querySelector<HTMLButtonElement>('.picture-frame .expand > button')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.picture-frame[data-neat-expanded]')).not.toBeNull();
    set([]);
    expect(element.querySelector('.picture-frame')).toBeNull();
    expect(document.querySelector('[data-neat-expanded]')).toBeNull();
    fixture.nativeElement.remove();
  });

  it("keeps the user's text as written, not as Markdown", () => {
    const { element } = render([{ id: 'q', role: 'user', text: 'a **b**\nc' }]);
    const bubble = element.querySelector('[data-role="user"]')!;
    expect(bubble.querySelector('strong')).toBeNull();
    expect(bubble.textContent).toContain('a **b**\nc');
  });

  it("renders the assistant's text as neat-markdown, streaming while streaming", () => {
    const { element, set } = render([
      question,
      { id: 'a1', role: 'assistant', text: 'Three **jars**', state: 'streaming' },
    ]);
    const reply = element.querySelector('[data-role="assistant"] neat-markdown')!;
    expect(reply.querySelector('strong')?.textContent).toBe('jars');
    expect(reply.hasAttribute('data-streaming')).toBe(true);
    set([question, { id: 'a1', role: 'assistant', text: 'Three **jars**', state: 'done' }]);
    expect(reply.hasAttribute('data-streaming')).toBe(false);
  });

  it('shows the orb and clock while a reply waits, and the hidden "Waiting for the reply"', () => {
    const { element, set } = render([
      question,
      { id: 'a1', role: 'assistant', text: '', state: 'waiting' },
    ]);
    const reply = element.querySelector('[data-role="assistant"]')!;
    expect(reply.querySelector('neat-markdown')).toBeNull();
    expect(reply.querySelector('neat-chat-orb')?.getAttribute('aria-hidden')).toBe('true');
    expect(reply.querySelector('.sr-only')?.textContent).toBe('Waiting for the reply');
    set([question, { id: 'a1', role: 'assistant', text: 'Three', state: 'streaming' }]);
    expect(reply.querySelector('neat-chat-orb')).toBeNull();
  });

  describe('text motion', () => {
    const waiting: NeatChatMessage = { id: 'a1', role: 'assistant', text: '', state: 'waiting' };
    const streaming = (text: string): NeatChatMessage => ({
      id: 'a1',
      role: 'assistant',
      text,
      state: 'streaming',
    });
    const markdown = (element: HTMLElement) =>
      element.querySelector('[data-role="assistant"] neat-markdown') as HTMLElement;

    it('forwards textMotion to a reply seen waiting', () => {
      const { element, set } = render([question, waiting], 'focus');
      set([question, streaming('Three')]);
      expect(markdown(element).getAttribute('data-motion')).toBe('focus');
      expect(markdown(element).querySelector('span.piece')?.textContent).toBe('Three');
    });

    it('a reply first seen streaming shows plain, then moves from its next piece', () => {
      const { element, set } = render([question, streaming('Three jars')], 'focus');
      expect(markdown(element).hasAttribute('data-motion')).toBe(false);
      expect(markdown(element).querySelector('span.piece')).toBeNull();
      set([question, streaming('Three jars of')]);
      expect(markdown(element).getAttribute('data-motion')).toBe('focus');
      const pieces = [...markdown(element).querySelectorAll('span.piece')];
      expect(pieces.map((piece) => piece.textContent)).toEqual([' of']);
    });

    it('textMotion changed mid-reply reaches the reply', () => {
      const { element, set, fixture } = render([question, waiting], 'focus');
      set([question, streaming('Three')]);
      fixture.componentInstance.textMotion.set('token-flash');
      set([question, streaming('Three jars')]);
      expect(markdown(element).getAttribute('data-motion')).toBe('token-flash');
      const pieces = [...markdown(element).querySelectorAll('span.piece')];
      expect(pieces.map((piece) => piece.textContent)).toEqual([' jars']);
    });

    it('keeps the motion once the reply is done', () => {
      const { element, set } = render([question, waiting], 'focus');
      set([question, streaming('Three')]);
      set([question, { ...streaming('Three'), state: 'done' }]);
      set([
        question,
        { ...streaming('Three'), state: 'done' },
        { id: 'q2', role: 'user', text: 'More?' },
      ]);
      expect(markdown(element).getAttribute('data-motion')).toBe('focus');
    });

    it('forwards cloudWords', () => {
      const { element, set, fixture } = render([question, waiting], 'word-cloud');
      fixture.componentInstance.cloudWords.set(5);
      set([question, streaming('Three')]);
      expect(markdown(element).querySelectorAll('.cloud-word')).toHaveLength(5);
    });

    it('forwards cloudBox', () => {
      const { element, set, fixture } = render([question, waiting], 'word-cloud');
      fixture.componentInstance.cloudBox.set({ width: 'full', height: 120, x: 0, y: 40 });
      set([question, streaming('Three')]);
      expect(markdown(element).style.getPropertyValue('--neat-cloud-room')).toBe('100px');
    });
  });

  describe('picture motion', () => {
    const waiting: NeatChatMessage = { id: 'a1', role: 'assistant', text: '', state: 'waiting' };
    const readings = (fixture: ReturnType<typeof render>['fixture']) =>
      fixture.debugElement
        .queryAll(By.directive(PictureReading))
        .map((reading) => reading.componentInstance as PictureReading);

    afterEach(() => vi.unstubAllGlobals());

    it("reads a question's pictures while its reply waits, and stops on the first word", () => {
      const { fixture, element, set } = render([question]);
      expect(readings(fixture)).toHaveLength(0);
      set([question, waiting]);
      const [reading] = readings(fixture);
      expect(reading).toBeDefined();
      expect(reading.motion()).toBe('coming-into-focus');
      expect(reading.src()).toBe('blob:shelf');
      expect(reading.answered()).toBe(false);
      // It sits over the picture, in the picture's frame.
      const frame = element.querySelector('[data-role="user"] .picture-frame')!;
      expect(frame.querySelector('img.picture')).not.toBeNull();
      expect(frame.querySelector('neat-chat-picture-reading')).not.toBeNull();
      // Its patches fly to the reply's orb.
      expect(reading.target()()).toBe(element.querySelector('[data-role="assistant"] .orb'));
      set([question, { ...waiting, text: 'Three', state: 'streaming' }]);
      expect(readings(fixture)[0].answered()).toBe(true);
      reading.done.emit();
      fixture.detectChanges();
      expect(readings(fixture)).toHaveLength(0);
      expect(frame.querySelector('img.picture')).not.toBeNull();
    });

    it('a reading runs no frames under an expanded picture, and starts again when it closes', () => {
      const { fixture, element, set } = render([question]);
      laidOut(element);
      document.body.append(fixture.nativeElement);
      set([question, waiting]);
      const frame = element.querySelector<HTMLElement>('.picture-frame')!;
      expect(readings(fixture)).toHaveLength(1);
      element.querySelector<HTMLButtonElement>('.picture-frame .expand > button')!.click();
      fixture.detectChanges();
      // Left out of the template, so its frame loop is destroyed (see "stops its frames when
      // destroyed" in the picture reading's spec) instead of reading a hidden picture.
      expect(readings(fixture)).toHaveLength(0);
      frame.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
      fixture.detectChanges();
      expect(readings(fixture)).toHaveLength(1);
      fixture.nativeElement.remove();
    });

    it('a new reading of the same question replaces the old one', () => {
      const { fixture, set } = render([question]);
      set([question, waiting]);
      const [first] = readings(fixture);
      set([question, { ...waiting, state: 'error', error: 'Lost' }]);
      fixture.componentInstance.pictureMotion.set('viewfinder');
      set([question, { ...waiting, id: 'a2' }]);
      const [second] = readings(fixture);
      expect(second).not.toBe(first);
      expect(second.motion()).toBe('viewfinder');
      expect(second.answered()).toBe(false);
    });

    it("pictureFlight sends a reading's patches into the orb, from the next reading on", () => {
      const { fixture, set } = render([question]);
      set([question, waiting]);
      expect(readings(fixture)[0].flight()).toBe(false);
      fixture.componentInstance.pictureFlight.set(true);
      set([question, { ...waiting, id: 'a2' }]);
      expect(readings(fixture)[0].flight()).toBe(true);
    });

    it('finishes the reading when its waiting reply goes', () => {
      const { fixture, set } = render([question]);
      set([question, waiting]);
      expect(readings(fixture)[0].answered()).toBe(false);
      set([question]);
      expect(readings(fixture)[0].answered()).toBe(true);
    });

    it('a picture under its reading stays in the accessibility tree', () => {
      const rule =
        transcriptStyles.match(
          /neat-chat-picture-reading\[data-motion='coming-into-focus'\][^{]*\{([^}]*)\}/,
        )?.[1] ?? '';
      expect(rule).toMatch(/opacity:\s*0/);
      expect(rule).not.toMatch(/visibility:\s*hidden|display:\s*none/);
    });

    it('drops the reading when its question goes', () => {
      const { fixture, set } = render([question]);
      set([question, waiting]);
      expect(readings(fixture)).toHaveLength(1);
      set([waiting]);
      set([question, waiting]);
      expect(readings(fixture)).toHaveLength(0);
    });

    it('pictureMotion none, or reduced motion, reads nothing', () => {
      const none = render([question]);
      none.fixture.componentInstance.pictureMotion.set('none');
      none.set([question, waiting]);
      expect(readings(none.fixture)).toHaveLength(0);

      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      const reduced = render([question]);
      reduced.set([question, waiting]);
      expect(readings(reduced.fixture)).toHaveLength(0);
    });

    it('a question without pictures has no reading', () => {
      const plain: NeatChatMessage = { id: 'q1', role: 'user', text: 'Hello?' };
      const { fixture, set } = render([plain]);
      set([plain, waiting]);
      expect(readings(fixture)).toHaveLength(0);
    });
  });

  it('says Stopped after a stopped reply', () => {
    const { element } = render([{ id: 'a1', role: 'assistant', text: 'Half a', state: 'stopped' }]);
    const reply = element.querySelector('[data-role="assistant"]')!;
    expect(reply.textContent).toContain('Half a');
    expect(reply.querySelector('.stopped')?.textContent?.trim()).toBe('Stopped');
  });

  it("shows an error in a danger callout with the app's actions", () => {
    const { element } = render([
      {
        id: 'a1',
        role: 'assistant',
        text: '',
        state: 'error',
        error: 'The conversation is too long for the model.',
      },
    ]);
    const callout = element.querySelector('[data-role="assistant"] neat-callout')!;
    expect(callout.textContent).toContain('The conversation is too long for the model.');
    expect(callout.querySelector('button.new-chat')?.textContent).toBe('New chat after a1');
  });

  it('renders the footer template under a message, given the message', () => {
    const { element } = render([question]);
    const bubble = element.querySelector('[data-message="q1"]')!;
    expect(bubble.querySelector('.footer')?.textContent).toBe('footer of q1');
  });

  it('announces a finished reply once, not while streaming', () => {
    const { element, set } = render([question]);
    const live = element.querySelector('[aria-live="polite"]')!;
    let text = '';
    for (let i = 0; i < 10; i++) {
      text += `word${i} `;
      set([question, { id: 'a1', role: 'assistant', text, state: 'streaming' }]);
      expect(live.textContent?.trim()).toBe('');
    }
    set([question, { id: 'a1', role: 'assistant', text: `${text}**done**`, state: 'done' }]);
    expect(live.textContent?.trim()).toBe(`Reply finished: ${text}done`);
    set([
      question,
      { id: 'a1', role: 'assistant', text: `${text}**done**`, state: 'done' },
      { id: 'q2', role: 'user', text: 'More?' },
    ]);
    expect(live.textContent?.trim()).toBe(`Reply finished: ${text}done`);
  });

  it('does not announce a reply that was done from the start', () => {
    const { element } = render([{ id: 'a1', role: 'assistant', text: 'Old reply' }]);
    expect(element.querySelector('[aria-live="polite"]')!.textContent?.trim()).toBe('');
  });

  it('the log is not live, and a tab stop to scroll by keys', () => {
    const { element } = render([question]);
    const log = element.querySelector('[role="log"]')!;
    expect(log.getAttribute('aria-live')).toBe('off');
    expect(log.getAttribute('aria-label')).toBe('Conversation');
    expect(log.getAttribute('tabindex')).toBe('0');
  });

  it('announces a failed reply', () => {
    const { element, set } = render([
      question,
      { id: 'a1', role: 'assistant', text: '', state: 'waiting' },
    ]);
    set([
      question,
      { id: 'a1', role: 'assistant', text: '', state: 'error', error: 'The board went away.' },
    ]);
    expect(element.querySelector('[aria-live="polite"]')!.textContent?.trim()).toBe(
      'Reply failed: The board went away.',
    );
  });

  it('Latest leaves the focus on the conversation', async () => {
    const { element, fixture } = render([question]);
    await fixture.whenStable();
    const log = scrollable(element);
    log.scrollTop = 500;
    log.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    const latest = element.querySelector('button.latest') as HTMLButtonElement;
    latest.focus();
    latest.click();
    fixture.detectChanges();
    expect(element.querySelector('button.latest')).toBeNull();
    expect(document.activeElement).toBe(log);
  });

  it('follows again when the visitor sends a question', async () => {
    const { element, fixture, set } = render([question]);
    await fixture.whenStable();
    const log = scrollable(element);
    log.scrollTop = 500;
    log.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(element.querySelector('button.latest')).not.toBeNull();
    set([question, { id: 'q2', role: 'user', text: 'And now?' }]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('button.latest')).toBeNull();
    expect(log.scrollTop).toBe(600);
  });

  describe('heard questions', () => {
    const heard: NeatChatMessage = {
      id: 'h1',
      role: 'user',
      text: 'What is on this shelf?',
      heard: true,
    };
    const typed: NeatChatMessage = { id: 't1', role: 'user', text: 'Typed question' };
    const arrivals = (fixture: { debugElement: import('@angular/core').DebugElement }) =>
      fixture.debugElement.queryAll(By.directive(HeardArrival));

    /** A transcript that rendered once, its clock stepped by the spec. */
    function later(messages: NeatChatMessage[] = []) {
      const clock = steppedFrames();
      TestBed.configureTestingModule({ providers: [{ provide: CHAT_CLOCK, useValue: clock }] });
      const t = render(messages);
      return { ...t, clock };
    }

    afterEach(() => vi.unstubAllGlobals());

    it('a heard question seen after the first render arrives deciphered', () => {
      const t = later();
      t.set([heard]);
      const found = arrivals(t.fixture);
      expect(found).toHaveLength(1);
      expect(found[0].componentInstance.text()).toBe(heard.text);
      expect(t.element.querySelectorAll('.question neat-chat-heard span.c').length).toBe(
        heard.text.length,
      );
      expect(t.element.querySelector('.question')!.textContent!.trim()).toBe(heard.text);
    });

    it('the arrival ends at its done, and the question is plain text again', () => {
      const t = later();
      t.set([heard]);
      for (let i = 0; i < 100 && arrivals(t.fixture).length; i++) {
        t.clock.frame(30);
        t.fixture.detectChanges();
      }
      expect(arrivals(t.fixture)).toHaveLength(0);
      expect(t.element.querySelector('.question')!.textContent).toBe(heard.text);
    });

    it('a restored heard question and a typed question show plain', () => {
      const restored = later([heard]);
      expect(arrivals(restored.fixture)).toHaveLength(0);
      TestBed.resetTestingModule();
      const t = later();
      t.set([typed]);
      expect(arrivals(t.fixture)).toHaveLength(0);
    });

    it('reduced motion shows the heard question plain', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      const reduced = later();
      reduced.set([heard]);
      expect(arrivals(reduced.fixture)).toHaveLength(0);
    });

    it('the arrival ends when its question goes', () => {
      const t = later();
      t.set([heard]);
      expect(arrivals(t.fixture)).toHaveLength(1);
      t.set([]);
      expect(arrivals(t.fixture)).toHaveLength(0);
      expect(t.clock.pending()).toBe(false);
    });
  });

  describe('read aloud', () => {
    const speech: NeatSpeech = {
      from: 0,
      to: 12,
      startedAt: 0,
      audio: { samples: new Float32Array(1600), sampleRate: 16_000 },
    };
    const reply: NeatChatMessage = {
      id: 'r1',
      role: 'assistant',
      text: 'Three jars. Of pasta.',
      speech,
    };
    const strips = (element: HTMLElement) => element.querySelectorAll('canvas.speech-strip');

    beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('forwards speech and speakingMotion to the reply', () => {
      const t = render([question, reply]);
      t.fixture.componentInstance.speakingMotion.set('equalizer');
      t.fixture.detectChanges();
      const markdown = t.fixture.debugElement.query(By.directive(NeatMarkdown))
        .componentInstance as NeatMarkdown;
      expect(markdown.speech()).toBe(speech);
      expect(markdown.speakingMotion()).toBe('equalizer');
    });

    it('waveform shows the strip under the reply while it has speech, and not under reduced motion', () => {
      const t = render([question, reply]);
      expect(strips(t.element)).toHaveLength(0);
      t.fixture.componentInstance.speakingMotion.set('waveform');
      t.fixture.detectChanges();
      const strip = strips(t.element);
      expect(strip).toHaveLength(1);
      expect(strip[0].getAttribute('aria-hidden')).toBe('true');
      expect(strip[0].closest('[data-message]')!.getAttribute('data-message')).toBe('r1');
      TestBed.resetTestingModule();
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      const reduced = render([question, reply]);
      reduced.fixture.componentInstance.speakingMotion.set('waveform');
      reduced.fixture.detectChanges();
      expect(strips(reduced.element)).toHaveLength(0);
    });

    it('the strip leaves with the speech and with its reply', async () => {
      const t = render([question, reply]);
      t.fixture.componentInstance.speakingMotion.set('waveform');
      t.fixture.detectChanges();
      expect(strips(t.element)).toHaveLength(1);
      t.set([question, { ...reply, speech: undefined }]);
      await t.fixture.whenStable();
      expect(strips(t.element)).toHaveLength(0);
      t.set([question, reply]);
      expect(strips(t.element)).toHaveLength(1);
      t.set([question]);
      await t.fixture.whenStable();
      expect(strips(t.element)).toHaveLength(0);
    });
  });

  describe('suggestions', () => {
    const cars: NeatSuggestion<number>[] = [
      { label: '1', value: 11 },
      { label: '2', value: 12 },
      { label: '3', value: 13 },
      { label: '4', value: 14 },
    ];
    const asking: NeatChatMessage = {
      id: 'b1',
      role: 'assistant',
      text: 'I see 4 cars. Which one?',
      suggestions: cars,
    };
    const answer: NeatChatMessage = { id: 'q2', role: 'user', text: '2' };
    const live = (element: HTMLElement) =>
      element.querySelector('[aria-live="polite"]')!.textContent!.trim();
    const groupOf = (element: HTMLElement, id: string) =>
      element.querySelector<HTMLElement>(`[data-message="${id}"] neat-suggestions`);
    const buttonsOf = (element: HTMLElement, id: string) => [
      ...groupOf(element, id)!.querySelectorAll('button'),
    ];
    const button = (element: HTMLElement, id: string, label: string) =>
      buttonsOf(element, id).find((b) => b.textContent!.trim() === label)!;
    const pressed = (element: HTMLElement, id: string) =>
      buttonsOf(element, id)
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.textContent!.trim());
    const active = (element: HTMLElement, id: string) =>
      buttonsOf(element, id).every((b) => !b.disabled);
    /** A copy of every message and suggestion, as a store that rebuilds its state hands over. */
    const copies = (messages: NeatChatMessage[]) =>
      messages.map((message) => ({
        ...message,
        suggestions: message.suggestions?.map((suggestion) => ({ ...suggestion })),
      }));
    function inDocument(messages: NeatChatMessage[]) {
      const rendered = render(messages);
      document.body.append(rendered.fixture.nativeElement);
      onTestFinished(() => rendered.fixture.nativeElement.remove());
      return rendered;
    }
    it("draws a message's suggestions under it, after the app's footer, once it is done or stopped", () => {
      for (const state of [undefined, 'done', 'stopped'] as const) {
        const { element } = render([question, { ...asking, state }]);
        const group = groupOf(element, 'b1')!;
        expect(group, state).not.toBeNull();
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Suggestions');
        expect(buttonsOf(element, 'b1').map((b) => b.textContent!.trim())).toEqual([
          '1',
          '2',
          '3',
          '4',
        ]);
        // In the message's content, after the footer, so an app's footer keeps its place.
        expect(group.parentElement!.getAttribute('data-slot')).toBe('message-content');
        expect(group.previousElementSibling!.getAttribute('data-slot')).toBe('message-footer');
        expect(group.getAttribute('data-slot')).toBe('message-suggestions');
      }
      for (const state of ['waiting', 'streaming', 'error'] as const) {
        const { element } = render([question, { ...asking, state, error: 'Lost' }]);
        expect(groupOf(element, 'b1'), state).toBeNull();
      }
      expect(groupOf(render([question, { ...asking, suggestions: [] }]).element, 'b1')).toBeNull();
    });

    it("lays them out by the message's suggestionsLayout and names them by its suggestionsLabel", () => {
      const { element } = render([question, asking]);
      expect(groupOf(element, 'b1')!.getAttribute('data-layout')).toBe('row');
      const which = {
        ...asking,
        suggestionsLayout: 'column',
        suggestionsLabel: 'Which car',
      } as const;
      const group = groupOf(render([question, which]).element, 'b1')!;
      expect(group.getAttribute('data-layout')).toBe('column');
      expect(group.getAttribute('aria-label')).toBe('Which car');
      // An empty label is no name: the default one stays.
      const unnamed = { ...asking, suggestionsLabel: '' };
      expect(groupOf(render([question, unnamed]).element, 'b1')!.getAttribute('aria-label')).toBe(
        'Suggestions',
      );
    });

    it("sizes their buttons by the message's suggestionsSize, small by default", () => {
      const small = render([question, asking]).element;
      expect(buttonsOf(small, 'b1').every((b) => b.classList.contains('min-h-8'))).toBe(true);
      const touch = render([question, { ...asking, suggestionsSize: 'touch' }]).element;
      expect(buttonsOf(touch, 'b1').every((b) => b.classList.contains('min-h-12'))).toBe(true);
    });

    it('shows them once a streaming reply is done', () => {
      const { element, set } = render([question, { ...asking, state: 'streaming' }]);
      expect(groupOf(element, 'b1')).toBeNull();
      set([question, asking]);
      expect(groupOf(element, 'b1')).not.toBeNull();
      expect(active(element, 'b1')).toBe(true);
    });

    it('a tap reports the message and the suggestion as given, marks it chosen and ends the group', () => {
      const { fixture, element } = render([question, asking]);
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      const host = fixture.componentInstance;
      expect(host.chosen).toHaveLength(1);
      expect(host.chosen[0].message).toBe(fixture.componentInstance.messages()[1]);
      expect(host.chosen[0].suggestion).toBe(cars[1]);
      expect(pressed(element, 'b1')).toEqual(['2']);
      expect(active(element, 'b1')).toBe(false);
      // An inactive group takes no more taps.
      button(element, 'b1', '3').click();
      fixture.detectChanges();
      expect(host.chosen).toHaveLength(1);
    });

    it('suggestionsStay keeps the group active after a tap, nothing marked', () => {
      const { fixture, element } = render([question, { ...asking, suggestionsStay: true }]);
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      expect(fixture.componentInstance.chosen.map((c) => c.suggestion.label)).toEqual(['2', '2']);
      expect(pressed(element, 'b1')).toEqual([]);
      expect(buttonsOf(element, 'b1').some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
      expect(active(element, 'b1')).toBe(true);
    });

    it('a later message makes them inactive, whoever wrote it, with or without suggestionsStay', () => {
      for (const later of [answer, { id: 'b2', role: 'assistant', text: 'Lost it.' } as const]) {
        for (const suggestionsStay of [false, true]) {
          const { element, set } = render([question, { ...asking, suggestionsStay }]);
          expect(active(element, 'b1')).toBe(true);
          set([question, { ...asking, suggestionsStay }, later]);
          expect(active(element, 'b1'), `${later.id} ${suggestionsStay}`).toBe(false);
          expect(pressed(element, 'b1')).toEqual([]);
        }
      }
    });

    it('the chosen suggestion survives new copies of the messages', () => {
      const { fixture, element, set } = render([question, asking]);
      button(element, 'b1', '3').click();
      fixture.detectChanges();
      set(copies([question, asking]));
      expect(pressed(element, 'b1')).toEqual(['3']);
      expect(active(element, 'b1')).toBe(false);
      // And the app's answer that follows it, as the tap's question.
      set(copies([question, asking, answer]));
      expect(pressed(element, 'b1')).toEqual(['3']);
    });

    it("suggestions replaced by others start the group afresh, and the old choice doesn't return", () => {
      const others: NeatSuggestion[] = [
        { label: 'Left', value: 'l' },
        { label: 'Right', value: 'r' },
      ];
      const { fixture, element, set } = render([question, asking]);
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      set([question, { ...asking, suggestions: others }]);
      expect(pressed(element, 'b1')).toEqual([]);
      expect(active(element, 'b1')).toBe(true);
      set([question, asking]);
      expect(pressed(element, 'b1')).toEqual([]);
      expect(active(element, 'b1')).toBe(true);
      // An image that changes is another suggestion too.
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      set([
        question,
        { ...asking, suggestions: cars.map((car) => ({ ...car, image: 'blob:car' })) },
      ]);
      expect(active(element, 'b1')).toBe(true);
      expect(groupOf(element, 'b1')!.querySelector('[aria-pressed="true"]')).toBeNull();
    });

    it('a reply asked again comes back with its suggestions active, the old choice forgotten', () => {
      const { fixture, element, set } = render([question, asking]);
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      expect(active(element, 'b1')).toBe(false);
      // Regenerated: the same message, waiting and streaming again, then done with the same
      // suggestions.
      set([question, { ...asking, text: '', state: 'waiting' }]);
      expect(groupOf(element, 'b1')).toBeNull();
      set([question, { ...asking, text: 'I see', state: 'streaming' }]);
      set([question, asking]);
      expect(pressed(element, 'b1')).toEqual([]);
      expect(active(element, 'b1')).toBe(true);
      expect(live(element)).toBe('Reply finished: I see 4 cars. Which one? 4 suggestions');
    });

    it('suggestionsStay turned on after a choice clears the pressed look of an active group', () => {
      const { fixture, element, set } = render([question, asking]);
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      set([question, { ...asking, suggestionsStay: true }]);
      expect(active(element, 'b1')).toBe(true);
      expect(buttonsOf(element, 'b1').some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
      // And turned off again: the old choice does not come back.
      set([question, asking]);
      expect(pressed(element, 'b1')).toEqual([]);
      expect(active(element, 'b1')).toBe(true);
    });

    it('a suggestion given twice marks one button when chosen', () => {
      const twice = { ...asking, suggestions: [cars[0], cars[0], cars[1]] };
      const { fixture, element } = render([question, twice]);
      buttonsOf(element, 'b1')[1].click();
      fixture.detectChanges();
      expect(buttonsOf(element, 'b1').map((b) => b.getAttribute('aria-pressed'))).toEqual([
        'true',
        'false',
        'false',
      ]);
    });

    it('draws suggestions under a visitor’s message too, on its side', () => {
      const offered = { ...answer, suggestions: [cars[0]], suggestionsLabel: 'Send again' };
      const { element } = render([question, offered]);
      const group = groupOf(element, 'q2')!;
      expect(group.getAttribute('aria-label')).toBe('Send again');
      expect(group.getAttribute('data-slot')).toBe('message-suggestions');
      expect(group.parentElement!.getAttribute('data-slot')).toBe('message-content');
      expect(active(element, 'q2')).toBe(true);
    });

    it('lines tiles under a visitor’s message up at its end, as the question is', () => {
      const pictured = cars.map((car) => ({ ...car, image: 'blob:car' }));
      const { element } = render([{ ...answer, suggestions: pictured }]);
      const group = groupOf(element, 'q2')!;
      // The tiles' group spans the row to count its columns, so the transcript lines the tiles up
      // at the end; the rule's selector matches the message and the group as drawn. (jsdom lays
      // nothing out: where the tiles land is measured in a browser.)
      const selector = ".message[data-align='end'] neat-suggestions[data-layout='tiles']";
      expect(group.matches(selector)).toBe(true);
      const rule = new RegExp(`${selector.replace(/[.[\]()]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(
        transcriptStyles,
      )?.[1];
      expect(rule).toMatch(/justify-content:\s*end/);
      // A reply's tiles stay at the start.
      const reply = render([question, { ...asking, suggestions: pictured }]).element;
      expect(groupOf(reply, 'b1')!.matches(selector)).toBe(false);
    });

    it('a message that goes takes its choice with it', () => {
      const { fixture, element, set } = render([question, asking]);
      button(element, 'b1', '2').click();
      fixture.detectChanges();
      set([question]);
      set([question, asking]);
      expect(pressed(element, 'b1')).toEqual([]);
      expect(active(element, 'b1')).toBe(true);
    });

    it("suggestionsActive overrules the transcript's rule, true or false, and undefined leaves it", () => {
      const open = signal<string | null>(null);
      const { fixture, element, set } = render([question, asking, answer]);
      fixture.componentInstance.suggestionsActive.set((message) =>
        message.id === open() ? true : message.id === 'b2' ? false : undefined,
      );
      fixture.detectChanges();
      // Undefined: the rule, a later message ends b1.
      expect(active(element, 'b1')).toBe(false);
      // True, read from a signal the transcript follows: active although a message came after.
      open.set('b1');
      fixture.detectChanges();
      expect(active(element, 'b1')).toBe(true);
      // ... and after a tap that would end it.
      button(element, 'b1', '1').click();
      fixture.detectChanges();
      expect(pressed(element, 'b1')).toEqual(['1']);
      expect(active(element, 'b1')).toBe(true);
      // False: inactive although it is the last message.
      set([question, asking, answer, { ...asking, id: 'b2' }]);
      expect(active(element, 'b2')).toBe(false);
      fixture.componentInstance.suggestionsActive.set(undefined);
      fixture.detectChanges();
      expect(active(element, 'b1')).toBe(false);
      expect(active(element, 'b2')).toBe(true);
    });

    it('announces suggestions that appear once, by their number, with a reply that finishes', () => {
      const { element, set } = render([question, { ...asking, state: 'streaming' }]);
      set([question, asking]);
      expect(live(element)).toBe('Reply finished: I see 4 cars. Which one? 4 suggestions');
      // Not again for a copy of the same message, nor for its suggestions going inactive.
      set(copies([question, asking]));
      set([question, asking, answer]);
      expect(live(element)).toBe('Reply finished: I see 4 cars. Which one? 4 suggestions');
    });

    it('announces a group the app turns active again, once, with the messages unchanged', () => {
      const open = signal(false);
      const { fixture, element } = render([question, asking, answer]);
      fixture.componentInstance.suggestionsActive.set((message) =>
        message.id === 'b1' ? open() : undefined,
      );
      fixture.detectChanges();
      expect(live(element)).toBe('');
      open.set(true);
      fixture.detectChanges();
      expect(live(element)).toBe('4 suggestions');
      const said = element.querySelector('[aria-live="polite"] > span');
      // Not again while it stays active, a tap included, nor when it goes inactive.
      button(element, 'b1', '1').click();
      fixture.detectChanges();
      open.set(false);
      fixture.detectChanges();
      expect(element.querySelector('[aria-live="polite"] > span')).toBe(said);
      // Turned active once more: said again.
      open.set(true);
      fixture.detectChanges();
      expect(element.querySelector('[aria-live="polite"] > span')).not.toBe(said);
      expect(live(element)).toBe('4 suggestions');
    });

    it('announces the suggestions of a message that comes done, again for the same number next time', () => {
      const { element, set } = render([question]);
      set([question, { ...asking, text: 'Which car' }]);
      expect(live(element)).toBe('4 suggestions');
      const first = element.querySelector('[aria-live="polite"] > span');
      set([question, asking, answer, { ...asking, id: 'b2' }]);
      // The same words as a new element, so a screen reader says them again.
      expect(live(element)).toBe('4 suggestions');
      expect(element.querySelector('[aria-live="polite"] > span')).not.toBe(first);
      set([
        question,
        asking,
        answer,
        { ...asking, id: 'b2' },
        { ...asking, id: 'b3', suggestions: [cars[0]] },
      ]);
      expect(live(element)).toBe('1 suggestion');
    });

    it('names the group in the announcement when the message gives it a label', () => {
      const { element, set } = render([question]);
      set([question, { ...asking, suggestionsLabel: 'Which car' }]);
      expect(live(element)).toBe('Which car: 4 suggestions');
    });

    it('announces every group that starts taking taps in the same render', () => {
      const open = signal(false);
      const older = { ...asking, id: 'b0', suggestionsLabel: 'Which car' };
      const { fixture, element } = render([older, question, asking, answer]);
      fixture.componentInstance.suggestionsActive.set((message) =>
        message.id === 'b0' || message.id === 'b1' ? open() : undefined,
      );
      fixture.detectChanges();
      open.set(true);
      fixture.detectChanges();
      expect(live(element)).toBe('Which car: 4 suggestions. 4 suggestions');
    });

    it('announces a group again once the later messages that ended it are gone', () => {
      const { element, set } = render([question]);
      set([question, asking]);
      const first = element.querySelector('[aria-live="polite"] > span');
      set([question, asking, answer]);
      expect(active(element, 'b1')).toBe(false);
      expect(element.querySelector('[aria-live="polite"] > span')).toBe(first);
      // The app takes the answer back: the question takes taps again, and says so.
      set([question, asking]);
      expect(active(element, 'b1')).toBe(true);
      expect(element.querySelector('[aria-live="polite"] > span')).not.toBe(first);
      expect(live(element)).toBe('4 suggestions');
    });

    it('a conversation loaded after a first render without messages announces the suggestions taking taps, nothing else', () => {
      const { element, set } = render([]);
      set([question, { ...asking, id: 'b0' }, answer, { ...asking, state: 'done' }]);
      // Only the last message's group takes taps; no reply finished while the page watched.
      expect(live(element)).toBe('4 suggestions');
    });

    it("doesn't announce the suggestions of a restored conversation, nor suggestions that come inactive", () => {
      const { element, set } = render([question, asking]);
      expect(live(element)).toBe('');
      set([question, asking, { ...asking, id: 'b2' }, answer]);
      expect(live(element)).toBe('');
    });

    it('a tap by keys that ends the group hands the focus on to where Tab goes next, the message box', () => {
      const { fixture, element } = inDocument([question, asking]);
      tapByKeys(fixture, button(element, 'b1', '2'));
      expect(active(element, 'b1')).toBe(false);
      expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.box-after'));
    });

    it('with nothing after it, the focus goes to the log', () => {
      const { fixture, element } = inDocument([question, asking]);
      fixture.componentInstance.boxAfter.set(false);
      fixture.detectChanges();
      tapByKeys(fixture, button(element, 'b1', '2'));
      expect(document.activeElement).toBe(element.querySelector('[role="log"]'));
    });

    it('the focus moves on too when the app answers the tap with the next messages', () => {
      const { fixture, element, set } = inDocument([question, asking]);
      const target = button(element, 'b1', '2');
      tabTo(target);
      pressEnter(target);
      set([question, asking, answer, { id: 'b2', role: 'assistant', text: '', state: 'waiting' }]);
      expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.box-after'));
    });

    it('a later message moves the focus off a suggestion it ends', () => {
      const { fixture, element, set } = inDocument([question, asking]);
      tabTo(button(element, 'b1', '3'));
      set([question, asking, { id: 'b2', role: 'assistant', text: 'Never mind.' }]);
      expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.box-after'));
    });

    it('suggestions the app takes away hand on a keyboard focus that was on one, as ended ones do', () => {
      const { fixture, element, set } = inDocument([question, asking]);
      tapByKeys(fixture, button(element, 'b1', '2'));
      set([question, { ...asking, suggestions: undefined }]);
      expect(groupOf(element, 'b1')).toBeNull();
      expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.box-after'));
      // And while the keyboard rests on one, before a tap: a shorter set has no button there.
      set([question, asking]);
      tabTo(button(element, 'b1', '3'));
      set([question, { ...asking, suggestions: [cars[0]] }]);
      expect(buttonsOf(element, 'b1')).toHaveLength(1);
      expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.box-after'));
    });

    it('a tap on suggestions that stay leaves the focus on the tapped suggestion', () => {
      const { fixture, element } = inDocument([question, { ...asking, suggestionsStay: true }]);
      const target = button(element, 'b1', '2');
      tapByKeys(fixture, target);
      expect(document.activeElement).toBe(target);
    });

    it("a tap by finger or mouse leaves the focus alone: the message box would open a phone's keyboard", () => {
      const { fixture, element, set } = inDocument([question, asking]);
      const target = button(element, 'b1', '2');
      tapByPointer(fixture, target);
      expect(active(element, 'b1')).toBe(false);
      // jsdom keeps the focus on a disabled button, where a browser drops it to the page: either
      // way the transcript did not move it, to the box or to the log.
      expect(document.activeElement).toBe(target);
      // Nor when the app answers the tap with the next messages.
      set([question, asking, answer]);
      expect(document.activeElement).toBe(target);
    });
  });
});
