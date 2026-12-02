import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NeatButton } from '../button/button';
import { NeatExpand } from './expand';
import buttonStyles from './expand-button.css' with { loader: 'text' };
import { NeatExpandButton } from './expand-button';

@Component({
  imports: [NeatButton, NeatExpand, NeatExpandButton],
  template: `
    <section id="outer" neatExpand #outer="neatExpand">
      <neat-expand-button id="outer-button" [label]="label()" />
      <div id="inner" neatExpand>
        <neat-expand-button id="inner-button" />
      </div>
    </section>
    <button id="reference" neatButton type="button" variant="secondary" size="small" iconOnly>
      Reference
    </button>
  `,
})
class ButtonHost {
  readonly label = signal('');
}

async function render() {
  const fixture = TestBed.createComponent(ButtonHost);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const element = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const button = (part: string) => element(`#${part} > button`) as HTMLButtonElement;
  const outer = fixture.debugElement.children[0].injector.get(NeatExpand);
  return { fixture, root, element, button, outer };
}

describe('NeatExpandButton', () => {
  afterEach(() => document.body.replaceChildren());

  it('is the small secondary icon button', async () => {
    const { element, button } = await render();
    expect(button('outer-button').className).toBe(element('#reference').className);
    expect(button('outer-button').type).toBe('button');
  });

  it('says Expand, after a label when it has one, and Close while expanded', async () => {
    const { fixture, button } = await render();
    const icon = () => button('outer-button').querySelector('neat-icon')!.getAttribute('data-icon');
    expect(button('outer-button').getAttribute('aria-label')).toBe('Expand');
    expect(icon()).toBe('expand-window');

    fixture.componentInstance.label.set('Camera 1');
    await fixture.whenStable();
    expect(button('outer-button').getAttribute('aria-label')).toBe('Expand Camera 1');

    button('outer-button').click();
    await fixture.whenStable();
    expect(button('outer-button').getAttribute('aria-label')).toBe('Close');
    expect(icon()).toBe('close');
  });

  it('opens and closes the NeatExpand around it, the nearest one', async () => {
    const { fixture, element, button, outer } = await render();
    button('inner-button').click();
    await fixture.whenStable();
    expect(element('#inner').hasAttribute('data-neat-expanded')).toBe(true);
    expect(outer.expanded()).toBe(false);

    button('outer-button').click();
    await fixture.whenStable();
    expect(outer.expanded()).toBe(true);
    button('outer-button').click();
    await fixture.whenStable();
    expect(outer.expanded()).toBe(false);
  });

  it('keeps the focus as it becomes Close, and has it back after closing', async () => {
    const { fixture, button } = await render();
    // A click that does not focus the button, as in Safari: the button takes the focus itself.
    (document.activeElement as HTMLElement | null)?.blur();
    button('outer-button').click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(button('outer-button'));
    button('outer-button').click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(button('outer-button'));
  });

  it('says on its host while its NeatExpand is expanded', async () => {
    const { fixture, element, outer } = await render();
    expect(element('#outer-button').hasAttribute('data-expanded')).toBe(false);
    outer.open();
    await fixture.whenStable();
    expect(element('#outer-button').hasAttribute('data-expanded')).toBe(true);
    expect(element('#inner-button').hasAttribute('data-expanded')).toBe(false);
  });

  describe('the one rule for when it shows', () => {
    const css = buttonStyles.replace(/\/\*[\s\S]*?\*\//g, '');
    /** The selectors of the rules whose declarations include `declaration`. */
    const selectorsWith = (declaration: string) =>
      [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, , body]) => body.includes(declaration))
        .flatMap(([, selector]) => selector.split(/,(?![^()]*\))/).map((part) => part.trim()));

    it('fades only: hidden, it still takes a click and the focus', () => {
      expect(selectorsWith('opacity: 0')).toEqual(['neat-expand-button']);
      expect(css).not.toMatch(/visibility|pointer-events|display: none/);
    });

    it('shows while the pointer is over its expandable host, not one around it', async () => {
      const { element } = await render();
      // jsdom has no pointer: a class stands in for `:hover`.
      const hovered = (selector: string) => selector.replaceAll(':hover', '.hovered');
      const shown = (part: string) =>
        selectorsWith('opacity: 1').some((selector) =>
          element(`#${part}`).matches(hovered(selector)),
        );
      expect(shown('outer-button')).toBe(false);

      element('#outer').classList.add('hovered');
      expect(shown('outer-button')).toBe(true);
      expect(shown('inner-button')).toBe(false);

      element('#inner').classList.add('hovered');
      expect(shown('inner-button')).toBe(true);
    });

    it('shows while expanded and while the button has the keyboard’s focus', () => {
      const selectors = selectorsWith('opacity: 1');
      expect(selectors).toContain('neat-expand-button[data-expanded]');
      expect(selectors).toContain('neat-expand-button:has(> button:focus-visible)');
    });
  });
});
