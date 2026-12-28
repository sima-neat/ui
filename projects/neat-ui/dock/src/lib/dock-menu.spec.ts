import { Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DockviewApi } from 'dockview-core';
import { NeatDock } from './dock';
import { NeatDockMenu } from './dock-menu';
import type { NeatDockEntry, NeatDockNode, NeatDockPanelTypes } from './dock-model';

@Component({ selector: 'neat-test-alpha', template: 'Alpha content' })
class AlphaPanel {}

@Component({ selector: 'neat-test-beta', template: 'Beta content' })
class BetaPanel {}

/** A panel with a signal input, which only `setInput` can set. */
@Component({ selector: 'neat-test-camera', template: 'Camera {{ camera() }}' })
class CameraPanel {
  readonly camera = input.required<string>();
}

const TYPES: NeatDockPanelTypes = { alpha: AlphaPanel, beta: BetaPanel, camera: CameraPanel };

/** Entries whose labels differ from their tabs' titles, so a spec sees which the menu shows. */
const entry = (letter: string, type = 'alpha'): NeatDockEntry => ({
  id: letter.toLowerCase(),
  title: letter,
  type,
  label: `Panel ${letter}`,
});
const [A, B, C, D, E] = ['A', 'B', 'C', 'D', 'E'].map((letter) =>
  entry(letter, letter === 'B' ? 'beta' : 'alpha'),
);

/** A and B in one group on the left (A in front); C over D on the right. */
const LAYOUT: NeatDockNode = {
  row: [{ tabs: [A, B] }, { column: [{ tabs: [C] }, { tabs: [D] }] }],
};

@Component({
  imports: [NeatDock, NeatDockMenu],
  template: `
    <neat-dock
      #dock="neatDock"
      label="Live view"
      [panelTypes]="types"
      [defaultLayout]="layout"
      [entries]="entries()"
    />
    <neat-dock-menu [dock]="dock" />
  `,
})
class MenuHost {
  readonly types = TYPES;
  readonly layout = LAYOUT;
  readonly entries = signal<readonly NeatDockEntry[]>([A, B, C, D, E]);
}

/** The panel the popover renders at the end of the document. */
const panel = (): HTMLElement | null => document.querySelector('[role="dialog"]');
const items = (): HTMLButtonElement[] =>
  Array.from(panel()?.querySelectorAll<HTMLButtonElement>('button[neatPopoverItem]') ?? []);
/** An element's text as its accessible name reads it, the visually hidden part included. */
const nameOf = (element: Element): string => element.textContent?.replace(/\s+/g, ' ').trim() ?? '';
/** The panel's rows by name, each divider as "—". */
const rows = (): string[] =>
  Array.from(panel()!.children, (child) => (child.matches('hr') ? '—' : nameOf(child)));
const item = (name: string): HTMLButtonElement => items().find((each) => nameOf(each) === name)!;

async function render(entries?: readonly NeatDockEntry[]) {
  const fixture = TestBed.createComponent(MenuHost);
  if (entries) fixture.componentInstance.entries.set(entries);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const trigger = root.querySelector<HTMLButtonElement>('neat-dock-menu button')!;
  const dock = (): NeatDock =>
    fixture.debugElement.query((each) => each.name === 'neat-dock').injector.get(NeatDock);
  /** Runs pending timers and render hooks (focus moves after render; closing waits a frame). */
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    }
  };
  const openMenu = async () => {
    trigger.click();
    await settle();
  };
  const choose = async (name: string) => {
    await openMenu();
    item(name).click();
    await settle();
  };
  const tabs = (): HTMLElement[] => Array.from(root.querySelectorAll('[role="tab"]'));
  const tab = (title: string): HTMLElement | undefined =>
    tabs().find((each) => nameOf(each) === title);
  return { fixture, root, trigger, dock, settle, openMenu, choose, tabs, tab };
}

/** The dockview the dock drives, for what a spec does as the user would by dragging. */
const dockviewOf = (dock: NeatDock): DockviewApi => dock['api']!;
const selected = (tab: HTMLElement | undefined): boolean =>
  tab?.getAttribute('aria-selected') === 'true';
const checked = (row: HTMLElement): boolean =>
  row.querySelector('neat-icon[data-icon="check"]') !== null;

describe('NeatDockMenu', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.remove());
  });

  it('lists the entries with their state', async () => {
    const { openMenu } = await render();

    await openMenu();

    expect(panel()?.getAttribute('aria-label')).toBe('Panels');
    expect(items().map(nameOf)).toEqual([
      'Panel A, open',
      'Panel B, open',
      'Panel C, open',
      'Panel D, open',
      'Panel E',
      'Reset layout',
    ]);
    expect(items().slice(0, 5).map(checked)).toEqual([true, true, true, true, false]);
    // The menu's dividers: only the one before "Reset layout", since no open panel lacks an entry.
    expect(panel()!.querySelectorAll('hr[neatPopoverDivider]')).toHaveLength(1);
  });

  it('opens a closed entry and fronts an open one', async () => {
    const { choose, tab, tabs } = await render();

    await choose('Panel E');
    expect(panel()).toBeNull();
    expect(selected(tab('E'))).toBe(true);

    await choose('Panel B, open');
    expect(selected(tab('B'))).toBe(true);
    expect(selected(tab('A'))).toBe(false);
    expect(tabs().filter((each) => nameOf(each) === 'B')).toHaveLength(1);

    // Choosing an open entry again fronts it again: the menu never closes a panel.
    await choose('Panel B, open');
    expect(tabs().filter((each) => nameOf(each) === 'B')).toHaveLength(1);
    expect(selected(tab('B'))).toBe(true);
  });

  it('entries changing closes nothing', async () => {
    const { fixture, settle, openMenu, tab, dock } = await render();

    expect(dockviewOf(dock()).activePanel?.id).toBe('a');
    fixture.componentInstance.entries.set([A, B, D, E]);
    await settle();
    expect(
      dock()
        .openPanels()
        .map((each) => each.id),
    ).toEqual(['a', 'b', 'c', 'd']);
    expect(tab('C')).toBeDefined();

    await openMenu();
    expect(items().map(nameOf)).toEqual([
      'Panel A, open',
      'Panel B, open',
      'Panel D, open',
      'Panel E',
      'C, open',
      'Reset layout',
    ]);
    expect(checked(item('C, open'))).toBe(true);
    // C, below the entries, by its title, after a divider of its own.
    expect(rows()).toEqual([
      'Panel A, open',
      'Panel B, open',
      'Panel D, open',
      'Panel E',
      '—',
      'C, open',
      '—',
      'Reset layout',
    ]);
    item('C, open').click();
    await settle();
    expect(panel()).toBeNull();

    // C is alone in its group, so to front it is to make its group the active one.
    expect(dockviewOf(dock()).activePanel?.id).toBe('c');
    expect(selected(tab('C'))).toBe(true);
  });

  it('without entries, lists the open panels with no divider above them', async () => {
    const { openMenu } = await render([]);

    await openMenu();

    expect(rows()).toEqual(['A, open', 'B, open', 'C, open', 'D, open', '—', 'Reset layout']);
  });

  it('shows a panel that cannot be closed as open, and choosing it again only fronts it', async () => {
    const pinned: NeatDockEntry = { ...entry('P'), closable: false };
    const { choose, openMenu, tab, tabs, dock } = await render([pinned, A]);

    await choose('Panel P');
    await choose('Panel A, open');
    expect(selected(tab('P'))).toBe(false);

    await choose('Panel P, open');
    expect(selected(tab('P'))).toBe(true);
    expect(tabs().filter((each) => nameOf(each) === 'P')).toHaveLength(1);
    await openMenu();
    expect(checked(item('Panel P, open'))).toBe(true);
    expect(
      dock()
        .openPanels()
        .map((each) => each.id),
    ).toContain('p');
  });

  it('checks the entries, in dev mode, when the app sets them', async () => {
    const { fixture } = await render();
    // Angular's ErrorHandler logs the error as well as rejecting; asserted, not left in the output.
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    fixture.componentInstance.entries.set([A, { ...entry('R'), type: 'radar' }]);

    try {
      await expect(fixture.whenStable()).rejects.toThrow(
        'neat-dock: no panel type "radar" in panelTypes',
      );
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  it('closes the menu before it opens the panel', async () => {
    const { fixture, openMenu, settle, dock } = await render();
    const menu: NeatDockMenu = fixture.debugElement.query(
      (each) => each.name === 'neat-dock-menu',
    ).componentInstance;
    // Whether the menu was still open when the dock was asked to open the panel.
    let openWhenChosen: boolean | undefined;
    vi.spyOn(dock(), 'open').mockImplementation(() => {
      openWhenChosen = menu['open']();
    });

    await openMenu();
    item('Panel E').click();
    await settle();

    expect(openWhenChosen).toBe(false);
    expect(panel()).toBeNull();
  });

  it('entries with the same type and different inputs', async () => {
    const down: NeatDockEntry = {
      id: 'cam-down',
      title: 'Down',
      type: 'camera',
      label: 'Camera ▸ down',
      inputs: { camera: 'down' },
    };
    const front: NeatDockEntry = {
      id: 'cam-front',
      title: 'Front',
      type: 'camera',
      label: 'Camera ▸ front',
      inputs: { camera: 'front' },
    };
    const { choose, root, tab } = await render([down, front]);

    await choose('Camera ▸ down');
    await choose('Camera ▸ front');

    expect(tab('Down')).toBeDefined();
    expect(tab('Front')).toBeDefined();
    // Both are tabs of one group, which shows its front tab's component alone.
    expect(root.textContent).toContain('Camera front');
    await choose('Camera ▸ down, open');
    expect(root.textContent).toContain('Camera down');
  });

  it('Reset layout resets', async () => {
    const { fixture, choose, dock, root } = await render();
    const groups = (): string[][] =>
      Array.from(root.querySelectorAll('[role="tablist"]'), (list) =>
        Array.from(list.querySelectorAll('[role="tab"]'), nameOf),
      );
    const api = dockviewOf(dock());
    api.getPanel('b')!.api.moveTo({ group: api.getPanel('d')!.group, position: 'center' });
    dock().open(E);
    await fixture.whenStable();
    expect(groups()).not.toEqual([['A', 'B'], ['C'], ['D']]);

    await choose('Reset layout');

    expect(panel()).toBeNull();
    expect(groups()).toEqual([['A', 'B'], ['C'], ['D']]);
  });

  it('the trigger and items are keyboard-reachable', async () => {
    const { trigger, settle } = await render();

    expect(trigger.tagName).toBe('BUTTON');
    expect(nameOf(trigger)).toBe('Panels');
    expect(trigger.querySelector('neat-icon[data-icon="panels"]')).not.toBeNull();
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');

    trigger.focus();
    trigger.click();
    await settle();
    expect(document.activeElement).toBe(items()[0]);
    expect(items().every((row) => row.tagName === 'BUTTON' && !row.disabled)).toBe(true);

    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await settle();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
