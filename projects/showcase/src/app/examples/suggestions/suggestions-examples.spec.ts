import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { UnderAMessage } from './1-under-a-message.example';
import { PicturesUnderAMessage } from './2-pictures-under-a-message.example';
import { AboveTheMessageBox } from './3-above-the-message-box.example';
import { Layouts } from './4-layouts.example';
import { OneAnswer } from './5-one-answer.example';

async function render<T>(component: new () => T): Promise<ComponentFixture<T>> {
  const fixture = TestBed.createComponent(component);
  await fixture.whenStable();
  return fixture;
}

const buttonsOf = (root: Element): HTMLButtonElement[] => [...root.querySelectorAll('button')];

/** The button named `name`: by its text, or by its picture's alternative text. */
const button = (root: Element, name: string): HTMLButtonElement =>
  buttonsOf(root).find(
    (b) => b.textContent?.trim() === name || b.querySelector(`img[alt="${name}"]`),
  )!;

describe('the suggestions examples', () => {
  // jsdom has no canvas: the chat's motions' canvases get no context, without its warning.
  beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
  afterEach(() => vi.restoreAllMocks());

  it('the text example answers a tap and ends the group, the tapped suggestion marked', async () => {
    const fixture = await render(UnderAMessage);
    const host = fixture.nativeElement as HTMLElement;
    const group = host.querySelector('neat-suggestions')!;
    expect(group.getAttribute('data-layout')).toBe('row');
    expect(group.getAttribute('aria-label')).toBe('Which car');
    expect(buttonsOf(group).map((b) => b.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
      '4',
      'All of them',
    ]);
    button(group, '3').click();
    await fixture.whenStable();
    expect(host.querySelector('[data-message="following"]')?.textContent).toContain(
      'Following car 3.',
    );
    expect(buttonsOf(group).every((b) => b.disabled)).toBe(true);
    expect(button(group, '3').getAttribute('aria-pressed')).toBe('true');
  });

  it('the pictures example shows a tile per car, its number its alternative text', async () => {
    const fixture = await render(PicturesUnderAMessage);
    const host = fixture.nativeElement as HTMLElement;
    const group = host.querySelector('neat-suggestions')!;
    expect(group.getAttribute('data-layout')).toBe('tiles');
    expect(group.getAttribute('aria-label')).toBe('Which car');
    const images = [...group.querySelectorAll('img')];
    expect(images.map((image) => image.alt)).toEqual(['1', '2', '3', '4']);
    // Each car's name, said after its number, from a description outside the button.
    const described = buttonsOf(group).map((b) =>
      host.querySelector(`[id="${b.getAttribute('aria-describedby')}"]`)?.textContent?.trim(),
    );
    expect(described).toEqual([
      'the red sedan',
      'the blue hatchback',
      'the white van',
      'the dark pickup truck',
    ]);
    expect(images.map((image) => image.getAttribute('src'))).toEqual(
      [1, 2, 3, 4].map((n) => `examples/car-${n}.svg`),
    );
    button(group, '3').click();
    await fixture.whenStable();
    expect(host.querySelector('[data-message="following"]')?.textContent).toContain(
      'Following the white van.',
    );
  });

  it('the message box example sends a tapped suggestion as a question and takes them away', async () => {
    const fixture = await render(AboveTheMessageBox);
    const host = fixture.nativeElement as HTMLElement;
    const box = host.querySelector('neat-message-box')!;
    expect(box.textContent).toContain('You could ask');
    const group = box.querySelector('neat-suggestions')!;
    expect(group.getAttribute('data-layout')).toBe('row');
    button(group, 'How many cars are there?').click();
    await fixture.whenStable();
    const log = host.querySelector('[role="log"]')!.textContent;
    expect(log).toContain('How many cars are there?');
    expect(log).toContain('Four cars: two in each lane.');
    expect(box.querySelector('neat-suggestions')).toBeNull();
  });

  it('the message box example answers a typed question too', async () => {
    const fixture = await render(AboveTheMessageBox);
    const host = fixture.nativeElement as HTMLElement;
    const area = host.querySelector('textarea')!;
    area.value = 'Is it raining?';
    area.dispatchEvent(new Event('input'));
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await fixture.whenStable();
    expect(host.querySelector('[role="log"]')!.textContent).toContain('answers its suggestions');
    expect(host.querySelector('neat-message-box neat-suggestions')).toBeNull();
  });

  it('the layouts example lays out a row, tiles with a placeholder and the column it asks for', async () => {
    const fixture = await render(Layouts);
    const groups = [...(fixture.nativeElement as HTMLElement).querySelectorAll('neat-suggestions')];
    expect(groups.map((group) => group.getAttribute('data-layout'))).toEqual([
      'row',
      'tiles',
      'column',
    ]);
    expect(
      button(
        groups[0],
        'Recording 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      ),
    ).toBeDefined();
    expect(groups[1].querySelectorAll('img')).toHaveLength(2);
    expect(groups[1].querySelectorAll('.placeholder')).toHaveLength(1);
  });

  it('the one answer example keeps the tapped suggestion until Ask again', async () => {
    const fixture = await render(OneAnswer);
    const host = fixture.nativeElement as HTMLElement;
    const group = host.querySelector('neat-suggestions')!;
    button(group, '2').click();
    await fixture.whenStable();
    expect(host.textContent).toContain('Following car 2 (track 12).');
    expect(buttonsOf(group).every((b) => b.disabled)).toBe(true);
    expect(button(group, '2').getAttribute('aria-pressed')).toBe('true');
    button(host, 'Ask again').click();
    await fixture.whenStable();
    expect(buttonsOf(group).some((b) => b.disabled)).toBe(false);
    expect(button(group, '2').hasAttribute('aria-pressed')).toBe(false);
  });
});
