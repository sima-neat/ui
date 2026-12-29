import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { NeatButtonSize } from '@sima-palette/ui';
import { pressEnter, tabTo, tapByKeys, tapByPointer } from './chat.testing';
import { NeatSuggestions } from './suggestions';
import suggestionsStyles from './suggestions.css' with { loader: 'text' };
import type { NeatSuggestion, NeatSuggestionsLayout } from './types';

/** A value of the app's own type, which the kit must hand back untouched. */
interface Candidate {
  readonly track: number;
}

const NUMBERS: readonly NeatSuggestion<Candidate>[] = [
  { label: '1', value: { track: 11 } },
  { label: '2', value: { track: 12 } },
  { label: 'All of them', value: { track: 0 } },
];

@Component({
  imports: [NeatSuggestions],
  template: `<p>Which car?</p>
    <neat-suggestions
      [suggestions]="suggestions()"
      [layout]="layout()"
      [disabled]="disabled()"
      [chosen]="chosen()"
      [label]="label()"
      [size]="size()"
      (suggestionChosen)="tapped($event)"
    />
    <button type="button" class="after">After the group</button>`,
})
class Host {
  readonly suggestions = signal<readonly NeatSuggestion<Candidate>[]>(NUMBERS);
  readonly layout = signal<NeatSuggestionsLayout>('auto');
  readonly disabled = signal(false);
  readonly chosen = signal<NeatSuggestion<Candidate> | null>(null);
  readonly label = signal<string | undefined>(undefined);
  readonly size = signal<NeatButtonSize>('small');
  readonly taps: NeatSuggestion<Candidate>[] = [];
  /** The app takes one answer, as the one-answer example does: chosen, and the group disabled. */
  readonly oneAnswer = signal(false);

  tapped(suggestion: NeatSuggestion<Candidate>): void {
    this.taps.push(suggestion);
    if (!this.oneAnswer()) return;
    this.chosen.set(suggestion);
    this.disabled.set(true);
  }
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const host = fixture.componentInstance;
  const group = () => fixture.nativeElement.querySelector('neat-suggestions') as HTMLElement;
  const buttons = () => [...group().querySelectorAll('button')];
  const set = (change: () => void) => {
    change();
    fixture.detectChanges();
  };
  return { fixture, host, group, buttons, set };
}

/** A question of several words, as a model writes them. */
const LONG = 'Describe the truck in more detail, its load and where it is going';
/** One word wider than any place: an id. */
const UNBROKEN = 'Recording 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

/** A rule's declarations in the component's stylesheet, by its exact selector. */
const rule = (selector: string): string | undefined =>
  new RegExp(
    `(?:^|\\}\\n\\n|\\*/\\n)${selector.replace(/[[\]()]/g, '\\$&')}\\s*\\{([^}]*)\\}`,
    'm',
  ).exec(suggestionsStyles)?.[1];

describe('NeatSuggestions', () => {
  it('is a group named by its label, one small outlined button per suggestion', () => {
    const { group, buttons, set, host } = render();

    expect(group().getAttribute('role')).toBe('group');
    expect(group().getAttribute('aria-label')).toBe('Suggestions');
    expect(buttons().map((button) => [button.textContent?.trim(), button.type])).toEqual([
      ['1', 'button'],
      ['2', 'button'],
      ['All of them', 'button'],
    ]);
    // The kit's button, outlined and small: its border shows on a card in both themes, where the
    // secondary fill is the card's own color in dark.
    expect(buttons().every((button) => button.dataset['slot'] === 'button')).toBe(true);
    expect(buttons()[0].classList).toContain('border-border');
    expect(buttons()[0].classList).not.toContain('bg-secondary');
    // Small: its one-line height, as the least height of a label that wraps.
    expect(buttons()[0].classList).toContain('min-h-8');

    set(() => host.label.set('Which car'));
    expect(group().getAttribute('aria-label')).toBe('Which car');
    // An empty label is no name: the default one stands.
    set(() => host.label.set(''));
    expect(group().getAttribute('aria-label')).toBe('Suggestions');
  });

  it('takes the kit button’s sizes, small by default: touch for a 48 px target', () => {
    const { buttons, set, host } = render();
    expect(buttons().every((button) => button.classList.contains('min-h-8'))).toBe(true);

    set(() => host.size.set('touch'));
    for (const button of buttons()) {
      expect(button.classList).toContain('min-h-12');
      expect(button.classList).not.toContain('min-h-8');
    }
  });

  describe('a description', () => {
    const DESCRIBED: readonly NeatSuggestion<Candidate>[] = [
      { label: '1', value: { track: 1 }, description: 'the red sedan' },
      { label: '2', value: { track: 2 } },
    ];
    const describedBy = (button: HTMLButtonElement) =>
      (button.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => document.getElementById(id));

    function inDocument() {
      const rendered = render();
      document.body.append(rendered.fixture.nativeElement);
      onTestFinished(() => rendered.fixture.nativeElement.remove());
      return rendered;
    }

    it('describes its button, said after the label, which stays the name, and is never shown', () => {
      const { buttons, set, host } = inDocument();
      set(() => host.suggestions.set(DESCRIBED));

      const [first, second] = buttons();
      const [description] = describedBy(first);
      expect(description?.textContent?.trim()).toBe('the red sedan');
      expect(description?.hidden).toBe(true);
      // Outside the button, so its name is the label alone, as a voice command says it.
      expect(first.contains(description!)).toBe(false);
      expect(first.textContent?.trim()).toBe('1');
      // A suggestion without one has none.
      expect(second.hasAttribute('aria-describedby')).toBe(false);
    });

    it('describes a tile the same way, its image’s alternative text still the label', () => {
      const { buttons, set, host } = inDocument();
      set(() => {
        host.suggestions.set(DESCRIBED.map((s) => ({ ...s, image: 'data:image/png;base64,AAAA' })));
      });

      const tile = buttons()[0];
      expect(tile.querySelector('img')!.alt).toBe('1');
      expect(describedBy(tile)[0]?.textContent?.trim()).toBe('the red sedan');
      expect(tile.contains(describedBy(tile)[0]!)).toBe(false);
    });

    it('gives each group’s descriptions their own ids', () => {
      const one = inDocument();
      const two = inDocument();
      one.set(() => one.host.suggestions.set(DESCRIBED));
      two.set(() => two.host.suggestions.set(DESCRIBED));
      const ids = [one.buttons()[0], two.buttons()[0]].map((b) =>
        b.getAttribute('aria-describedby'),
      );
      expect(ids[0]).not.toBe(ids[1]);
    });
  });

  it('is no group while it has no suggestions: nothing to name', () => {
    const { group, buttons, set, host } = render();
    set(() => host.suggestions.set([]));

    expect(buttons()).toEqual([]);
    expect(group().hasAttribute('role')).toBe(false);
    expect(group().hasAttribute('aria-label')).toBe(false);

    set(() => host.suggestions.set(NUMBERS));
    expect(group().getAttribute('role')).toBe('group');
    expect(group().getAttribute('aria-label')).toBe('Suggestions');
  });

  it('styles only its own layout and parts, never the kit button’s geometry', () => {
    // The buttons' look comes from NeatButton's inputs (`wrap`, `stacked`), not from overrides.
    const rules = suggestionsStyles.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(rules).not.toMatch(/\.suggestion|button|block-size|padding-block|white-space/);
  });

  describe('layout', () => {
    it('is a row without images, however long its labels: auto never picks a column', () => {
      const { group, set, host } = render();
      expect(group().dataset['layout']).toBe('row');

      set(() =>
        host.suggestions.set([
          ...NUMBERS,
          { label: LONG, value: { track: 3 } },
          { label: UNBROKEN, value: { track: 4 } },
        ]),
      );
      expect(group().dataset['layout']).toBe('row');
    });

    it('is tiles once any suggestion has an image, however long its labels', () => {
      const { group, set, host } = render();
      set(() =>
        host.suggestions.set([
          { label: LONG, value: { track: 1 } },
          { label: '2', value: { track: 2 }, image: 'data:image/png;base64,AAAA' },
        ]),
      );
      expect(group().dataset['layout']).toBe('tiles');
    });

    it('is the one the app forces, whatever the suggestions', () => {
      const { group, buttons, set, host } = render();
      set(() => host.layout.set('column'));
      expect(group().dataset['layout']).toBe('column');

      set(() => host.layout.set('tiles'));
      expect(group().dataset['layout']).toBe('tiles');

      set(() => {
        host.suggestions.set([{ label: '1', value: { track: 1 }, image: 'one.png' }]);
        host.layout.set('row');
      });
      expect(group().dataset['layout']).toBe('row');
      // A row shows the labels alone: the images are the tiles'.
      expect(buttons()[0].querySelector('img')).toBeNull();
      expect(buttons()[0].textContent?.trim()).toBe('1');
    });
  });

  it('emits the tapped suggestion as the app gave it, its value of any type untouched', () => {
    const { buttons, host } = render();

    buttons()[2].click();
    buttons()[0].click();

    expect(host.taps).toEqual([NUMBERS[2], NUMBERS[0]]);
    expect(host.taps[0]).toBe(NUMBERS[2]);
    expect(host.taps[0].value).toBe(NUMBERS[2].value);
  });

  it('is reached by Tab while active, each suggestion a button Enter and Space press', () => {
    const { buttons, host } = render();
    for (const button of buttons()) {
      // A native button in the Tab order: a browser presses it with Enter and Space.
      expect(button.localName).toBe('button');
      expect(button.type).toBe('button');
      expect(button.disabled).toBe(false);
      expect(button.tabIndex).toBe(0);
    }
    // Nothing in the group takes the keys from the browser (which presses on Enter's keydown and
    // Space's keyup), and the click they make taps the suggestion. jsdom makes no click of a key.
    const [first, second] = buttons();
    for (const [target, key, type] of [
      [first, 'Enter', 'keydown'],
      [second, ' ', 'keydown'],
      [second, ' ', 'keyup'],
    ] as const) {
      const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      expect(event.defaultPrevented, `${type} ${key}`).toBe(false);
    }
    pressEnter(first);
    second.click();
    expect(host.taps).toEqual([NUMBERS[0], NUMBERS[1]]);
  });

  it('takes no tap while disabled, its buttons kept in view but out of the Tab order', () => {
    const { buttons, set, host } = render();
    set(() => host.disabled.set(true));

    expect(buttons()).toHaveLength(3);
    expect(buttons().every((button) => button.disabled)).toBe(true);
    buttons()[0].click();
    expect(host.taps).toEqual([]);

    set(() => host.disabled.set(false));
    buttons()[0].click();
    expect(host.taps).toEqual([NUMBERS[0]]);
  });

  describe('the chosen suggestion', () => {
    const pressed = (buttons: HTMLButtonElement[]) =>
      buttons.map((button) => button.getAttribute('aria-pressed'));

    it('marks none while nothing is chosen: plain buttons, not toggles', () => {
      const { buttons } = render();
      expect(pressed(buttons())).toEqual([null, null, null]);
    });

    it('shows as pressed, the others as not, with the kit’s pressed look', () => {
      const { buttons, set, host } = render();
      set(() => host.chosen.set(NUMBERS[1]));

      expect(pressed(buttons())).toEqual(['false', 'true', 'false']);
      expect(buttons()[1].classList).toContain('bg-foreground');
      expect(buttons()[0].classList).not.toContain('bg-foreground');
    });

    it('stays shown while the group is disabled', () => {
      const { buttons, set, host } = render();
      set(() => {
        host.chosen.set(NUMBERS[0]);
        host.disabled.set(true);
      });

      expect(buttons()[0].disabled).toBe(true);
      expect(pressed(buttons())).toEqual(['true', 'false', 'false']);
    });

    it('marks one button for a suggestion given twice, its first', () => {
      const { buttons, set, host } = render();
      set(() => {
        host.suggestions.set([NUMBERS[0], NUMBERS[0], NUMBERS[1]]);
        host.chosen.set(NUMBERS[0]);
      });
      expect(pressed(buttons())).toEqual(['true', 'false', 'false']);
    });

    it('is the very suggestion object: an equal copy, or one of another set, marks nothing', () => {
      const { buttons, set, host } = render();
      set(() => host.chosen.set({ ...NUMBERS[1] }));
      expect(pressed(buttons())).toEqual([null, null, null]);

      // The app replaced the suggestions: the old chosen one is not among them.
      set(() => {
        host.chosen.set(NUMBERS[1]);
        host.suggestions.set(NUMBERS.map((suggestion) => ({ ...suggestion })));
      });
      expect(pressed(buttons())).toEqual([null, null, null]);
    });
  });

  describe('tiles', () => {
    const MIXED: readonly NeatSuggestion<Candidate>[] = [
      { label: '1', value: { track: 1 }, image: 'data:image/png;base64,AAAA' },
      { label: '2', value: { track: 2 } },
    ];

    it('shows each image above its label, its alternative text the label', () => {
      const { buttons, set, host } = render();
      set(() => host.suggestions.set(MIXED));

      const tile = buttons()[0];
      const image = tile.querySelector('img')!;
      expect(image.getAttribute('src')).toBe('data:image/png;base64,AAAA');
      expect(image.alt).toBe('1');
      // The image comes first; the caption repeats its alternative text and is hidden from
      // assistive technology, so the button's name is the label once.
      expect(tile.firstElementChild).toBe(image);
      const caption = tile.querySelector('.caption')!;
      expect(caption.textContent?.trim()).toBe('1');
      expect(caption.getAttribute('aria-hidden')).toBe('true');
    });

    it('draws a placeholder for a suggestion without an image, its caption then the name', () => {
      const { buttons, set, host } = render();
      set(() => host.suggestions.set(MIXED));

      const tile = buttons()[1];
      expect(tile.querySelector('img')).toBeNull();
      const placeholder = tile.querySelector('.placeholder')!;
      expect(placeholder).not.toBeNull();
      expect(placeholder.getAttribute('aria-hidden')).toBe('true');
      expect(tile.firstElementChild).toBe(placeholder);
      const caption = tile.querySelector('.caption')!;
      expect(caption.textContent?.trim()).toBe('2');
      expect(caption.hasAttribute('aria-hidden')).toBe(false);
    });

    it('lays the tiles out as a grid, each image square, filled and at the tile’s top', () => {
      expect(rule(":host([data-layout='tiles'])")).toMatch(/display:\s*grid/);
      // Columns of at most 9rem and at most half the row, as many as fit, so a phone's narrow row
      // takes two tiles and no row stretches one across it; at least 7rem, or the whole row where
      // it is narrower. (jsdom lays nothing out: the widths are measured in a browser.)
      expect(rule(":host([data-layout='tiles'])")?.replace(/\s+/g, ' ')).toContain(
        'grid-template-columns: repeat( auto-fit, minmax(min(100%, 7rem), min(9rem, (100% - var(--neat-space-2)) / 2)) );',
      );
      // The row's width, whatever sizes the group: its columns are counted by it.
      expect(rule(":host([data-layout='tiles'])")).toMatch(/inline-size:\s*100%/);
      const image = rule('.image');
      expect(image).toMatch(/aspect-ratio:\s*1/);
      expect(image).toMatch(/object-fit:\s*cover/);
      // An empty slot, a tint over the tile's own fill, apart from it in every state and theme.
      expect(rule('.placeholder')).toMatch(
        /background:\s*color-mix\(in oklab, var\(--muted-foreground\) \d+%, transparent\)/,
      );
      // A neighbor's longer caption makes the row taller: the caption takes the rest, so the
      // images stay level at the top.
      expect(rule('.caption')).toMatch(/flex-grow:\s*1/);
    });

    it('draws each tile as a stacked kit button, its image edge to edge', () => {
      const { buttons, set, host } = render();
      expect(buttons()[0].classList).not.toContain('flex-col');

      set(() => host.suggestions.set(MIXED));
      for (const tile of buttons()) {
        expect([...tile.classList]).toEqual(
          expect.arrayContaining(['flex-col', 'justify-start', 'p-0', 'overflow-hidden']),
        );
      }
    });
  });

  describe('the keyboard’s focus', () => {
    function inDocument() {
      const rendered = render();
      document.body.append(rendered.fixture.nativeElement);
      onTestFinished(() => rendered.fixture.nativeElement.remove());
      rendered.set(() => rendered.host.oneAnswer.set(true));
      const after = rendered.fixture.nativeElement.querySelector('.after') as HTMLButtonElement;
      return { ...rendered, after };
    }

    it('goes on as Tab would when the app takes one answer by keys, not to the page', () => {
      const { buttons, fixture, after, host } = inDocument();
      tapByKeys(fixture, buttons()[1]);
      expect(host.taps).toEqual([NUMBERS[1]]);
      expect(buttons().every((button) => button.disabled)).toBe(true);
      expect(document.activeElement).toBe(after);
    });

    it('goes on too when the app disables the group while a key put the focus on it', () => {
      const { buttons, set, after, host } = inDocument();
      tabTo(buttons()[0]);
      set(() => host.disabled.set(true));
      expect(document.activeElement).toBe(after);
    });

    it('is left on the tapped button by a finger or a mouse', () => {
      const { buttons, fixture } = inDocument();
      const target = buttons()[1];
      tapByPointer(fixture, target);
      expect(target.disabled).toBe(true);
      // jsdom keeps the focus on a disabled button, where a browser drops it to the page: either
      // way the group did not move it.
      expect(document.activeElement).toBe(target);
    });
  });

  describe('a long label', () => {
    /** The classes of the kit button's `wrap`. */
    const WRAPS = ['h-auto', 'min-h-8', 'whitespace-normal', 'wrap-anywhere', 'max-w-full'];

    it('stays in the row and wraps inside its button, which grows and stays inside the group', () => {
      const { group, buttons, set, host } = render();
      set(() => host.suggestions.set([{ label: 'word '.repeat(40).trim(), value: { track: 1 } }]));

      expect(group().dataset['layout']).toBe('row');
      expect(buttons()[0].textContent?.trim()).toBe('word '.repeat(40).trim());
      expect([...buttons()[0].classList]).toEqual(expect.arrayContaining(WRAPS));
      expect(buttons()[0].classList).not.toContain('whitespace-nowrap');
    });

    it('in a column the app asks for, spans its width, the text at its start', () => {
      const { group, buttons, set, host } = render();
      set(() => {
        host.layout.set('column');
        host.suggestions.set([{ label: LONG, value: { track: 1 } }]);
      });

      expect(group().dataset['layout']).toBe('column');
      expect(rule(":host([data-layout='column'])")).toMatch(/flex-direction:\s*column/);
      expect([...buttons()[0].classList]).toEqual(
        expect.arrayContaining(['justify-start', 'text-start']),
      );
    });

    it('wraps in every layout, even inside a word: a row and a column the app forces', () => {
      const { buttons, set, host } = render();
      set(() => {
        host.layout.set('column');
        host.suggestions.set([{ label: UNBROKEN, value: { track: 1 } }]);
      });
      expect([...buttons()[0].classList]).toEqual(expect.arrayContaining(WRAPS));

      set(() => host.layout.set('row'));

      expect([...buttons()[0].classList]).toEqual(expect.arrayContaining(WRAPS));
      expect(rule(':host')).toMatch(/flex-wrap:\s*wrap/);
    });
  });
});
