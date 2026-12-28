import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NeatButton } from '@sima-palette/ui';
import { DockHeaderActions } from './header-actions';

@Component({
  selector: 'neat-test-header-actions-host',
  imports: [DockHeaderActions, NeatButton],
  template: `
    <neat-dock-header-actions
      [floating]="floating()"
      [maximized]="maximized()"
      (floatToggled)="floatToggles = floatToggles + 1"
      (maximizeToggled)="maximizeToggles = maximizeToggles + 1"
    />
    <button id="reference" neatButton type="button" variant="text" size="small" iconOnly>
      Reference
    </button>
  `,
})
class HeaderActionsHost {
  readonly floating = signal(false);
  readonly maximized = signal(false);
  floatToggles = 0;
  maximizeToggles = 0;
}

async function render() {
  const fixture = TestBed.createComponent(HeaderActionsHost);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(root.querySelectorAll('neat-dock-header-actions button'));
  const names = (): (string | null)[] =>
    buttons().map((button) => button.getAttribute('aria-label'));
  const icons = (): (string | null)[] =>
    buttons().map((button) => button.querySelector('neat-icon')!.getAttribute('data-icon'));
  const button = (name: string): HTMLButtonElement =>
    buttons().find((each) => each.getAttribute('aria-label') === name)!;
  return { fixture, root, host: fixture.componentInstance, buttons, names, icons, button };
}

describe('DockHeaderActions', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.remove());
  });

  it('header buttons are named buttons', async () => {
    const { root, buttons, names } = await render();

    expect(names()).toEqual(['Float', 'Maximize']);
    for (const button of buttons()) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.type).toBe('button');
      expect(button.disabled).toBe(false);
      expect(button.tabIndex).toBe(0);
      expect(button.className).toBe(root.querySelector('#reference')!.className);
    }
  });

  it('shows each name as its tooltip', async () => {
    const { fixture, button } = await render();
    /** Runs the tooltip's timers (show and hide use a zero delay) and change detection. */
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const tooltip = () => document.querySelector('[role="tooltip"]:not([data-state="closed"])');

    for (const name of ['Float', 'Maximize']) {
      button(name).dispatchEvent(new FocusEvent('focus'));
      await settle();
      expect(tooltip()?.textContent?.trim()).toBe(name);
      button(name).dispatchEvent(new FocusEvent('blur'));
      await settle();
    }
  });

  it('draws float and expand-window, and dock and restore while they apply', async () => {
    const { fixture, host, icons } = await render();
    expect(icons()).toEqual(['float', 'expand-window']);

    host.maximized.set(true);
    await fixture.whenStable();
    expect(icons()).toEqual(['float', 'restore']);

    host.maximized.set(false);
    host.floating.set(true);
    await fixture.whenStable();
    expect(icons()).toEqual(['dock']);
  });

  it('reads Dock while floating, and offers no Maximize there', async () => {
    const { fixture, host, names } = await render();

    host.floating.set(true);
    await fixture.whenStable();

    expect(names()).toEqual(['Dock']);
  });

  it('reads Restore while maximized', async () => {
    const { fixture, host, names } = await render();

    host.maximized.set(true);
    await fixture.whenStable();

    expect(names()).toEqual(['Float', 'Restore']);
  });

  it('tells the dock which button was pressed', async () => {
    const { host, button } = await render();

    button('Float').click();
    button('Maximize').click();
    button('Maximize').click();

    expect(host.floatToggles).toBe(1);
    expect(host.maximizeToggles).toBe(2);
  });
});
