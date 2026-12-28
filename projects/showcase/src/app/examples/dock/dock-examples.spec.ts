import { type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Panels } from './1-panels.example';
import { MenuEntries } from './2-entries.example';
import { SavedLayout } from './3-kept.example';

const KEY = 'neat-ui-showcase:dock-layout';

/** The menu's panel, which the popover renders at the end of the document. */
const menu = (): HTMLElement | null => document.querySelector('[role="dialog"]');
/** An element's text as its accessible name reads it, the visually hidden part included. */
const nameOf = (element: Element): string => element.textContent?.replace(/\s+/g, ' ').trim() ?? '';

async function render(example: Type<unknown>) {
  const fixture = TestBed.createComponent(example);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  /** Runs pending timers and render hooks: the menu's focus moves after render. */
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    }
  };
  return {
    fixture,
    root,
    settle,
    /** The groups, each as its tabs' titles. */
    groups: (): string[][] =>
      Array.from(root.querySelectorAll('[role="tablist"]'), (list) =>
        Array.from(list.querySelectorAll('[role="tab"]'), nameOf),
      ),
    close: (title: string) =>
      root.querySelector<HTMLButtonElement>(`button[aria-label="Close ${title}"]`),
    /** Opens the Panels menu and gives its rows' names. */
    openMenu: async (): Promise<string[]> => {
      root.querySelector<HTMLButtonElement>('neat-dock-menu button')!.click();
      await settle();
      return Array.from(menu()!.querySelectorAll('button'), nameOf);
    },
    choose: async (name: string) => {
      const rows = Array.from(menu()!.querySelectorAll<HTMLButtonElement>('button'));
      rows.find((row) => nameOf(row) === name)!.click();
      await settle();
    },
  };
}

describe('the dock examples', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => {
    localStorage.clear();
    document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.remove());
  });

  it('panels: four panels in three groups, the cameras by their input, the status kept open', async () => {
    const { root, groups, close } = await render(Panels);

    expect(groups()).toEqual([['Down camera', 'Front camera'], ['Status'], ['Log']]);
    expect(nameOf(root.querySelector('app-camera-panel')!)).toBe('Down camera');
    expect(close('Down camera')).not.toBeNull();
    expect(close('Status')).toBeNull();
  });

  it('menu entries: the menu checks the open panels and opens the front camera', async () => {
    const { groups, openMenu, choose } = await render(MenuEntries);

    expect(await openMenu()).toEqual([
      'Camera ▸ Down, open',
      'Camera ▸ Front',
      'Status, open',
      'Log',
      'Reset layout',
    ]);
    await choose('Camera ▸ Front');

    expect(groups().flat()).toContain('Front camera');
  });

  it('saved layout: a closed panel stays closed on the next visit, until Reset layout', async () => {
    const first = await render(SavedLayout);
    first.close('Log')!.click();
    await first.fixture.whenStable();
    expect(localStorage.getItem(KEY)).not.toBeNull();
    first.fixture.destroy();

    const next = await render(SavedLayout);
    expect(next.groups()).toEqual([['Down camera', 'Front camera'], ['Status']]);

    await next.openMenu();
    await next.choose('Reset layout');
    expect(next.groups()).toEqual([['Down camera', 'Front camera'], ['Status'], ['Log']]);
  });
});
