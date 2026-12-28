import { Component, DestroyRef, Directive, inject, input, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DockviewApi } from 'dockview-core';
import { NeatDock } from './dock';
import domSheet from './dock-dom.css' with { loader: 'text' };
import type { NeatDockNode, NeatDockPanel, NeatDockPanelTypes } from './dock-model';

/** The panel components the dock made and destroyed. */
let made: RecordedPanel[] = [];
let destroyed: RecordedPanel[] = [];

/** A panel component that records its life, so a spec sees what the dock made and destroyed. */
@Directive()
abstract class RecordedPanel {
  abstract readonly name: string;

  constructor() {
    made.push(this);
    inject(DestroyRef).onDestroy(() => destroyed.push(this));
  }
}

/** The names of panel components, in name order. */
const names = (panels: readonly RecordedPanel[]): string[] =>
  panels.map((panel) => panel.name).sort();

@Component({ selector: 'neat-test-alpha', template: 'Alpha content' })
class AlphaPanel extends RecordedPanel {
  readonly name = 'Alpha';
}

@Component({ selector: 'neat-test-beta', template: 'Beta content' })
class BetaPanel extends RecordedPanel {
  readonly name = 'Beta';
}

@Component({ selector: 'neat-test-gamma', template: 'Gamma content' })
class GammaPanel extends RecordedPanel {
  readonly name = 'Gamma';
}

@Component({ selector: 'neat-test-delta', template: 'Delta content' })
class DeltaPanel extends RecordedPanel {
  readonly name = 'Delta';
}

/** A panel with a signal input, which only `setInput` can set. */
@Component({ selector: 'neat-test-camera', template: 'Camera {{ camera() }}' })
class CameraPanel extends RecordedPanel {
  readonly name = 'Camera';
  readonly camera = input.required<string>();
}

const TYPES: NeatDockPanelTypes = {
  alpha: AlphaPanel,
  beta: BetaPanel,
  gamma: GammaPanel,
  delta: DeltaPanel,
  camera: CameraPanel,
};

const A: NeatDockPanel = { id: 'a', title: 'A', type: 'alpha' };
const B: NeatDockPanel = { id: 'b', title: 'B', type: 'beta' };
const C: NeatDockPanel = { id: 'c', title: 'C', type: 'gamma' };
const D: NeatDockPanel = { id: 'd', title: 'D', type: 'delta' };
const E: NeatDockPanel = { id: 'e', title: 'E', type: 'alpha' };

/** A and B in one group on the left; C over D on the right. */
const LAYOUT: NeatDockNode = {
  row: [{ tabs: [A, B] }, { column: [{ tabs: [C] }, { tabs: [D] }] }],
};

@Component({
  imports: [NeatDock],
  template: `<neat-dock label="Live view" [panelTypes]="types" [defaultLayout]="layout()" />`,
})
class DockHost {
  readonly types = TYPES;
  readonly layout = signal<NeatDockNode>(LAYOUT);
  readonly dock = viewChild.required(NeatDock);
}

async function render(layout: NeatDockNode = LAYOUT) {
  const fixture = TestBed.createComponent(DockHost);
  fixture.componentInstance.layout.set(layout);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const tabs = (): HTMLElement[] => Array.from(root.querySelectorAll('[role="tab"]'));
  const tab = (title: string): HTMLElement => tabs().find((each) => titleOf(each) === title)!;
  return {
    fixture,
    root,
    dock: fixture.componentInstance.dock(),
    host: root.querySelector('neat-dock') as HTMLElement,
    tabs,
    tab,
  };
}

const titleOf = (tab: HTMLElement): string => tab.textContent?.trim() ?? '';

/** The dockview the dock drives, for what a spec does as the user would by dragging. */
const dockviewOf = (dock: NeatDock): DockviewApi => dock['api']!;

/** The header button of the group that holds `tab`, by its name. */
const headerButton = (tab: HTMLElement, name: string): HTMLButtonElement | null =>
  tab.closest('.dv-groupview')!.querySelector(`button[aria-label="${name}"]`);
const selected = (tab: HTMLElement): boolean => tab.getAttribute('aria-selected') === 'true';

describe('NeatDock', () => {
  beforeEach(() => {
    made = [];
    destroyed = [];
  });

  it("renders the default layout's groups and tabs", async () => {
    const { root, tabs, tab } = await render();

    expect(tabs().map(titleOf)).toEqual(['A', 'B', 'C', 'D']);
    expect(root.querySelectorAll('[role="tablist"]')).toHaveLength(3);
    expect(['A', 'B', 'C', 'D'].map((title) => selected(tab(title)))).toEqual([
      true,
      false,
      true,
      true,
    ]);
    expect(root.textContent).toContain('Alpha content');
    expect(root.textContent).not.toContain('Beta content');
    expect(root.textContent).toContain('Gamma content');
    expect(root.textContent).toContain('Delta content');
  });

  it("sets a panel's signal inputs with setInput", async () => {
    const { root } = await render({
      tabs: [{ id: 'down', title: 'Down', type: 'camera', inputs: { camera: 'down' } }],
    });

    expect(root.textContent).toContain('Camera down');
  });

  it('names the dock region', async () => {
    const { host } = await render();

    expect(host.getAttribute('role')).toBe('region');
    expect(host.getAttribute('aria-label')).toBe('Live view');
  });

  it('open() adds a panel once', async () => {
    const { fixture, dock, tabs, tab } = await render();

    dock.open(E);
    await fixture.whenStable();
    expect(tabs()).toHaveLength(5);
    expect(selected(tab('E'))).toBe(true);

    dock.open(A);
    await fixture.whenStable();
    expect(tabs()).toHaveLength(5);
    expect(selected(tab('A'))).toBe(true);
    expect(selected(tab('E'))).toBe(false);

    dock.open(E);
    await fixture.whenStable();
    expect(tabs()).toHaveLength(5);
    expect(selected(tab('E'))).toBe(true);
    expect(dock.openPanels().map((panel) => panel.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('open() puts a new panel into the active group', async () => {
    const { fixture, dock, tab } = await render();
    const groupOf = (title: string) => tab(title).closest('[role="tablist"]');

    dock.open(C);
    dock.open(E);
    await fixture.whenStable();

    expect(groupOf('E')).toBe(groupOf('C'));
    expect(groupOf('E')).not.toBe(groupOf('A'));
    expect(selected(tab('E'))).toBe(true);
  });

  it('open() makes a group for a panel when the dock has none', async () => {
    const { fixture, dock, root, tabs } = await render({ row: [] });
    expect(root.querySelectorAll('[role="tablist"]')).toHaveLength(0);

    dock.open(E);
    await fixture.whenStable();

    expect(root.querySelectorAll('[role="tablist"]')).toHaveLength(1);
    expect(tabs().map(titleOf)).toEqual(['E']);
  });

  it('openPanels() gives each panel back as the app gave it', async () => {
    const camera: NeatDockPanel = {
      id: 'down',
      title: 'Down',
      type: 'camera',
      inputs: { camera: 'down' },
    };
    const { dock } = await render({ tabs: [A, camera] });

    expect(dock.openPanels()).toStrictEqual([A, camera]);
  });

  it('destroying the dock destroys its panels', async () => {
    const { fixture } = await render();
    expect(names(made)).toEqual(['Alpha', 'Beta', 'Delta', 'Gamma']);
    expect(destroyed).toEqual([]);

    fixture.destroy();

    expect(names(destroyed)).toEqual(['Alpha', 'Beta', 'Delta', 'Gamma']);
  });

  it('float moves a group into a floating window and Dock moves it back', async () => {
    const { fixture, dock, tab } = await render();
    const api = dockviewOf(dock);
    const location = () => api.getPanel('b')!.group.api.location.type;

    headerButton(tab('B'), 'Float')!.click();
    await fixture.whenStable();

    expect(location()).toBe('floating');
    expect(headerButton(tab('B'), 'Float')).toBeNull();
    headerButton(tab('B'), 'Dock')!.click();
    await fixture.whenStable();

    expect(location()).toBe('grid');
    expect(headerButton(tab('B'), 'Dock')).toBeNull();
    expect(headerButton(tab('B'), 'Float')).not.toBeNull();
  });

  it('maximize and restore', async () => {
    const { fixture, dock, tab } = await render();
    const maximized = () => dockviewOf(dock).getPanel('c')!.group.api.isMaximized();

    headerButton(tab('C'), 'Maximize')!.click();
    await fixture.whenStable();

    expect(maximized()).toBe(true);
    expect(headerButton(tab('C'), 'Maximize')).toBeNull();
    headerButton(tab('C'), 'Restore')!.click();
    await fixture.whenStable();

    expect(maximized()).toBe(false);
    expect(headerButton(tab('C'), 'Maximize')).not.toBeNull();
  });

  it('a panel keeps its component across a move and a float', async () => {
    const camera: NeatDockPanel = {
      id: 'down',
      title: 'Down',
      type: 'camera',
      inputs: { camera: 'down' },
    };
    const { fixture, dock, root } = await render({ row: [{ tabs: [A] }, { tabs: [camera] }] });
    const api = dockviewOf(dock);
    const [component] = made.filter((panel) => panel instanceof CameraPanel) as CameraPanel[];

    api.getPanel('down')!.group.api.moveTo({ position: 'left' });
    await fixture.whenStable();
    api.addFloatingGroup(api.getPanel('down')!.group);
    await fixture.whenStable();

    expect(api.getPanel('down')!.group.api.location.type).toBe('floating');
    expect(made.filter((panel) => panel instanceof CameraPanel)).toEqual([component]);
    expect(destroyed).toEqual([]);
    expect(component.camera()).toBe('down');
    expect(root.textContent).toContain('Camera down');
  });

  it("a tab's close button is the kit's and closes the panel", async () => {
    const { fixture, dock, root, tabs } = await render();
    const close = root.querySelector<HTMLButtonElement>('button[aria-label="Close A"]')!;

    expect(close.querySelector('neat-icon')!.getAttribute('data-icon')).toBe('close');
    expect(close.closest('[role="tab"]')).toBe(root.querySelector('[role="tab"]'));
    expect(close.tabIndex).toBe(-1);
    close.click();
    await fixture.whenStable();

    expect(tabs().map(titleOf)).toEqual(['B', 'C', 'D']);
    expect(dock.openPanels().map((panel) => panel.id)).toEqual(['b', 'c', 'd']);
    expect(names(destroyed)).toEqual(['Alpha']);
  });

  it('Delete on a focused tab closes its panel', async () => {
    const { fixture, dock, tab, tabs } = await render();

    tab('B').focus();
    tab('B').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    await fixture.whenStable();

    expect(tabs().map(titleOf)).toEqual(['A', 'C', 'D']);
    expect(dock.openPanels().map((panel) => panel.id)).toEqual(['a', 'c', 'd']);
    expect(names(destroyed)).toEqual(['Beta']);
  });

  it("shows no part of dockview's default tab", async () => {
    const { root, tabs } = await render();

    expect(tabs()).toHaveLength(4);
    expect(root.querySelector('.dv-default-tab')).toBeNull();
    expect(root.querySelector('svg.dv-svg')).toBeNull();
  });

  it("a tab follows its panel's title", async () => {
    const { fixture, dock, root, tabs } = await render();

    dockviewOf(dock).getPanel('a')!.api.setTitle('Alpha');
    await fixture.whenStable();

    expect(tabs().map(titleOf)).toEqual(['Alpha', 'B', 'C', 'D']);
    expect(root.querySelector('button[aria-label="Close Alpha"]')).not.toBeNull();
  });

  it("leaves a press on a tab's title to dockview, which drags and selects tabs", async () => {
    const { fixture, tab } = await render();
    const title = tab('B').querySelector('neat-dock-tab')!.firstElementChild as HTMLElement;
    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });

    title.dispatchEvent(press);
    // dockview selects a pressed tab on the next frame, once the press is not a drag.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await fixture.whenStable();

    expect(press.defaultPrevented).toBe(false);
    expect(tab('B').draggable).toBe(true);
    expect(selected(tab('B'))).toBe(true);
  });

  it("a press on an inactive tab's close button does not select it first", async () => {
    const { tab } = await render();
    const close = tab('B').querySelector<HTMLButtonElement>('button[aria-label="Close B"]')!;
    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });

    close.dispatchEvent(press);

    expect(press.defaultPrevented).toBe(true);
    expect(selected(tab('B'))).toBe(false);
  });

  describe('a panel that cannot be closed', () => {
    const F: NeatDockPanel = { id: 'f', title: 'F', type: 'delta', closable: false };
    const layout: NeatDockNode = { row: [{ tabs: [A, F] }, { tabs: [C] }] };

    it('has no close button', async () => {
      const { root } = await render(layout);

      expect(root.querySelector('button[aria-label="Close F"]')).toBeNull();
      expect(root.querySelector('button[aria-label="Close A"]')).not.toBeNull();
    });

    it('stays open on Delete or Backspace on its tab, where a panel without the flag closes', async () => {
      const { fixture, dock, tab } = await render(layout);
      const press = (title: string, key: string) => {
        tab(title).focus();
        tab(title).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      };

      press('F', 'Delete');
      press('F', 'Backspace');
      await fixture.whenStable();
      expect(dock.openPanels().map((panel) => panel.id)).toEqual(['a', 'f', 'c']);

      press('A', 'Delete');
      await fixture.whenStable();
      expect(dock.openPanels().map((panel) => panel.id)).toEqual(['f', 'c']);
      expect(names(destroyed)).toEqual(['Alpha']);
    });

    it('stays so across a move and a float', async () => {
      const { fixture, dock, root, tab } = await render(layout);
      const api = dockviewOf(dock);

      api.getPanel('f')!.api.moveTo({ group: api.getPanel('c')!.group, position: 'center' });
      await fixture.whenStable();
      api.addFloatingGroup(api.getPanel('f')!.group);
      await fixture.whenStable();

      tab('F').focus();
      tab('F').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      await fixture.whenStable();

      expect(api.getPanel('f')!.group.api.location.type).toBe('floating');
      expect(root.querySelector('button[aria-label="Close F"]')).toBeNull();
      expect(root.querySelector('button[aria-label="Close C"]')).not.toBeNull();
      expect(dock.openPanels().find((panel) => panel.id === 'f')).toStrictEqual(F);
    });

    it('comes back from openPanels() as the app gave it', async () => {
      const { dock } = await render(layout);

      expect(dock.openPanels()).toStrictEqual([A, F, C]);
    });
  });
});

describe('dock-dom.css', () => {
  /** Each rule's selectors, comments left out, the media queries' rules included. */
  const selectors = (): string[] =>
    [...domSheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)]
      .flatMap((rule) => rule[1].split(','))
      .map((selector) => selector.trim());

  it('styles dockview only inside a dock', () => {
    expect(selectors().length).toBeGreaterThan(0);
    for (const selector of selectors()) expect(selector).toMatch(/^neat-dock /);
  });

  it('never overrides with !important', () => {
    expect(domSheet).not.toContain('!important');
  });
});
