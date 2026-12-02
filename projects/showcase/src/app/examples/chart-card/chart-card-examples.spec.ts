import { TestBed } from '@angular/core/testing';
import { SelectableCards } from './1-selectable-cards.example';
import { TimeFigures } from './2-time-figures.example';

async function render() {
  const fixture = TestBed.createComponent(SelectableCards);
  await fixture.whenStable();
  const host = fixture.nativeElement as HTMLElement;
  const card = (heading: string) =>
    Array.from(host.querySelectorAll<HTMLElement>('neat-chart-card')).find((c) =>
      c.querySelector('[data-slot="card-title"]')?.textContent?.includes(heading),
    )!;
  const chosen = () => host.querySelector('.chosen')?.textContent?.trim();
  const click = async (element: Element) => {
    (element as HTMLElement).click();
    await fixture.whenStable();
  };
  return { host, card, chosen, click };
}

describe('the chart card examples', () => {
  it('choose a card by its heading, marking it with aria-current', async () => {
    const { card, chosen, click } = await render();

    expect(chosen()).toBe('Chosen: cpu');
    await click(card('MLA temperature').querySelector('button')!);

    expect(chosen()).toBe('Chosen: mla');
    expect(card('MLA temperature').querySelector('button')?.getAttribute('aria-current')).toBe(
      'true',
    );
    expect(card('CPU usage').querySelector('button')?.hasAttribute('aria-current')).toBe(false);
  });

  it('choose a card by a click anywhere on it, its chart’s plot included', async () => {
    const { card, chosen, click } = await render();

    await click(card('Fan speed').querySelector('.caption')!);
    expect(chosen()).toBe('Chosen: fan');

    await click(card('MLA temperature').querySelector('neat-sparkline')!);
    expect(chosen()).toBe('Chosen: mla');

    await click(card('CPU usage').querySelector('[role="group"]')!);
    expect(chosen()).toBe('Chosen: cpu');
  });

  it('leave a card that is not selectable with a text heading that takes no click', async () => {
    const { card, chosen, click } = await render();
    const power = card('Board power');

    expect(power.querySelector('button')).toBeNull();
    await click(power);
    expect(chosen()).toBe('Chosen: cpu');
  });
});

describe('the chart card’s time figures', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** The count runs on animation frames, which fake timers step by hand. */
  async function settle(fixture: { detectChanges(): void }, ms: number): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  it('count in the first card’s value from Send, the unit from the card, and keep the time Arrive stops at', async () => {
    const fixture = TestBed.createComponent(TimeFigures);
    const host = fixture.nativeElement as HTMLElement;
    const [first, second] = Array.from(host.querySelectorAll('neat-chart-card'));
    const value = (card: Element) =>
      card.querySelector('.value')?.textContent?.replace(/\s+/g, ' ').trim();
    const button = (name: string) =>
      Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === name)!;
    await settle(fixture, 0);

    // Before Send: a dash, and no unit until there is a figure.
    expect(value(first)).toBe('–');
    expect(value(second)).toBe('0.84 s');

    button('Send').click();
    await settle(fixture, 1500);
    const figure = first.querySelector('.value neat-elapsed')!;
    expect(figure.hasAttribute('data-counting')).toBe(true);
    expect(value(first)).toMatch(/^1\.\d\d s$/);

    button('Arrive').click();
    await settle(fixture, 500);
    expect(figure.hasAttribute('data-counting')).toBe(false);
    const kept = value(first);
    await settle(fixture, 500);
    expect(value(first)).toBe(kept);
  });
});
