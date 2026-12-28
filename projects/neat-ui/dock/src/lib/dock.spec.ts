import {
  type AfterViewInit,
  Component,
  DestroyRef,
  Directive,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import type { DockviewApi, SerializedDockview } from 'dockview-core';
import { NeatDock } from './dock';
import { panelOptions } from './dock-layout';
import domSheet from './dock-dom.css' with { loader: 'text' };
import type { NeatDockEntry, NeatDockNode, NeatDockPanel, NeatDockPanelTypes } from './dock-model';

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

/** A panel that watches something of its own with an effect, as many app components do. */
@Component({ selector: 'neat-test-watching', template: 'Watching' })
class WatchingPanel extends RecordedPanel {
  readonly name = 'Watching';

  constructor() {
    super();
    effect(() => undefined);
  }
}

const TYPES: NeatDockPanelTypes = {
  watching: WatchingPanel,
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
  template: `
    <neat-dock
      label="Live view"
      [panelTypes]="types()"
      [defaultLayout]="layout()"
      [storageKey]="key()"
      [entries]="entries()"
    />
  `,
})
class DockHost {
  readonly types = signal<NeatDockPanelTypes>(TYPES);
  readonly layout = signal<NeatDockNode>(LAYOUT);
  readonly key = signal<string | undefined>(undefined);
  readonly entries = signal<readonly NeatDockEntry[]>([]);
  readonly dock = viewChild.required(NeatDock);
}

/**
 * An app that opens a panel, then resets the layout, in its `ngAfterViewInit`: before the dock's
 * first render, which comes after.
 */
@Component({
  imports: [NeatDock],
  template: `<neat-dock label="Live view" [panelTypes]="types" [defaultLayout]="layout" />`,
})
class EarlyHost implements AfterViewInit {
  readonly types = TYPES;
  readonly layout: NeatDockNode = { tabs: [A] };
  readonly calls = signal<readonly ('open' | 'reset')[]>(['open']);
  readonly dock = viewChild.required(NeatDock);

  ngAfterViewInit(): void {
    for (const call of this.calls()) {
      if (call === 'open') this.dock().open(E);
      else this.dock().reset();
    }
  }
}

/** An app that opens a panel or resets the dock from an effect of its own, when `ask` says. */
@Component({
  imports: [NeatDock],
  template: `<neat-dock label="Live view" [panelTypes]="types" [defaultLayout]="layout" />`,
})
class EffectHost {
  readonly types = TYPES;
  readonly layout: NeatDockNode = { row: [] };
  readonly ask = signal<NeatDockPanel | 'reset' | undefined>(undefined);
  readonly dock = viewChild.required(NeatDock);

  constructor() {
    effect(() => {
      const ask = this.ask();
      if (ask === 'reset') this.dock().reset();
      else if (ask) this.dock().open(ask);
    });
  }
}

/** Where the dock keeps its layout, and its panel types: by default no key, and `TYPES`. */
interface Options {
  readonly key?: string;
  readonly types?: NeatDockPanelTypes;
}

async function render(layout: NeatDockNode = LAYOUT, { key, types = TYPES }: Options = {}) {
  const fixture = TestBed.createComponent(DockHost);
  fixture.componentInstance.layout.set(layout);
  fixture.componentInstance.key.set(key);
  fixture.componentInstance.types.set(types);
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
    /** The groups, each as its tabs' titles. */
    groups: (): string[][] =>
      Array.from(root.querySelectorAll('[role="tablist"]'), (list) =>
        Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'), titleOf),
      ),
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

  describe('Float', () => {
    /** The box of the dock's one floating group. */
    const floatingBox = (api: DockviewApi) => api.toJSON().floatingGroups?.[0]?.position;

    it('floats a group at the size it had in the grid, 100 px from the dock’s top-left corner', async () => {
      const { fixture, dock, tab } = await render();
      const api = dockviewOf(dock);
      api.layout(1200, 800);
      const group = api.getPanel('c')!.group.api;
      const docked = { width: group.width, height: group.height };
      expect(docked, 'the top right group, smaller than the dock').toStrictEqual({
        width: 596,
        height: 396,
      });

      headerButton(tab('C'), 'Float')!.click();
      await fixture.whenStable();

      expect(floatingBox(api)).toStrictEqual({ left: 100, top: 100, ...docked });
    });

    it('keeps a group as large as the dock inside it, at its top-left corner', async () => {
      const { fixture, dock, tab } = await render({ tabs: [A, B] });
      const api = dockviewOf(dock);
      api.layout(1000, 600);

      headerButton(tab('A'), 'Float')!.click();
      await fixture.whenStable();

      expect(floatingBox(api)).toStrictEqual({ left: 0, top: 0, width: 1000, height: 600 });
    });

    it('floats a maximized group at its size in the grid, not the whole dock', async () => {
      const { fixture, dock, tab } = await render();
      const api = dockviewOf(dock);
      api.layout(1200, 800);
      const group = api.getPanel('c')!.group.api;
      const docked = { width: group.width, height: group.height };
      headerButton(tab('C'), 'Maximize')!.click();
      await fixture.whenStable();

      headerButton(tab('C'), 'Float')!.click();
      await fixture.whenStable();

      expect(floatingBox(api)).toStrictEqual({ left: 100, top: 100, ...docked });
    });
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

  /*
   * A browser forgets where an element was scrolled to whenever it, or an element around it, is put
   * into the document, even when it is only moved, and shows it from the top (Chromium and Firefox
   * alike). jsdom keeps no scroll position at all, so the specs stand in a position on the panel's
   * box that is forgotten each time dockview inserts the box or an element around it.
   */
  describe('a panel behind another tab', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    /** The box of the panel whose content says `text`, which scrolls what overflows. */
    function scrollableBox(root: HTMLElement, text: string) {
      const box = Array.from(root.querySelectorAll<HTMLElement>('.neat-dock-panel')).find((each) =>
        each.textContent?.includes(text),
      )!;
      const position = { top: 0, left: 0 };
      Object.defineProperty(box, 'scrollTop', {
        get: () => position.top,
        set: (value: number) => (position.top = value),
      });
      Object.defineProperty(box, 'scrollLeft', {
        get: () => position.left,
        set: (value: number) => (position.left = value),
      });
      const forgetIfAround = (node: Node) => {
        if (node.contains(box)) Object.assign(position, { top: 0, left: 0 });
      };
      const { appendChild, insertBefore } = Node.prototype;
      vi.spyOn(Node.prototype, 'appendChild').mockImplementation(function <T extends Node>(
        this: Node,
        child: T,
      ): T {
        appendChild.call(this, child);
        forgetIfAround(child);
        return child;
      });
      vi.spyOn(Node.prototype, 'insertBefore').mockImplementation(function <T extends Node>(
        this: Node,
        child: T,
        before: Node | null,
      ): T {
        insertBefore.call(this, child, before);
        forgetIfAround(child);
        return child;
      });
      return {
        box,
        position,
        /** The user scrolls the box. */
        scroll(top: number, left: number) {
          Object.assign(position, { top, left });
          box.dispatchEvent(new Event('scroll'));
        },
      };
    }

    it('keeps its scroll position until its tab is in front again', async () => {
      const { fixture, dock, root } = await render();
      const api = dockviewOf(dock);
      const alpha = scrollableBox(root, 'Alpha content');
      alpha.scroll(240, 30);

      api.getPanel('b')!.api.setActive();
      await fixture.whenStable();
      expect(alpha.box.isConnected, 'out of the document behind B').toBe(false);
      api.getPanel('a')!.api.setActive();
      await fixture.whenStable();

      expect(alpha.box.isConnected).toBe(true);
      expect(alpha.position).toStrictEqual({ top: 240, left: 30 });
    });

    it('keeps it across a move to another group and a float', async () => {
      // dockview lays a floating window out once its ResizeObserver first reports the window's
      // size, as a browser's does when the window is in the document: a stand-in reports it.
      const observed: { report: () => void }[] = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private readonly callback: ResizeObserverCallback) {}
          observe = (target: Element) =>
            observed.push({
              report: () =>
                this.callback(
                  [{ target, contentRect: { width: 300, height: 200 } } as ResizeObserverEntry],
                  this as unknown as ResizeObserver,
                ),
            });
          unobserve = () => undefined;
          disconnect = () => undefined;
        },
      );
      const { fixture, dock, root } = await render();
      const api = dockviewOf(dock);
      const alpha = scrollableBox(root, 'Alpha content');
      alpha.scroll(240, 0);

      api.getPanel('a')!.api.moveTo({ group: api.getPanel('c')!.group });
      await fixture.whenStable();
      expect(alpha.position, 'after the move').toStrictEqual({ top: 240, left: 0 });
      const before = observed.length;
      api.addFloatingGroup(api.getPanel('a')!.group);
      for (const { report } of observed.slice(before)) report();
      // dockview lays out in the next animation frame.
      await new Promise((frame) => requestAnimationFrame(frame));
      await fixture.whenStable();

      expect(alpha.box.isConnected).toBe(true);
      expect(alpha.position, 'after the float').toStrictEqual({ top: 240, left: 0 });
    });
  });

  describe('from a tab to its panel', () => {
    /** The element a tab's `aria-controls` names. */
    const controlled = (tab: HTMLElement): HTMLElement | null =>
      document.getElementById(tab.getAttribute('aria-controls') ?? '');

    /** Each front tab controls the tabpanel that holds its panel's content, named by the tab. */
    function expectFrontTabsControlTheirPanels(tabs: HTMLElement[], contents: string[]): void {
      const front = tabs.filter(selected);
      expect(front.map((tab) => controlled(tab)?.textContent?.trim())).toEqual(contents);
      for (const tab of front) {
        const panel = controlled(tab)!;
        expect(panel.getAttribute('role')).toBe('tabpanel');
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
        expect(
          tab.getAttribute('aria-label'),
          'the tab, and so its tabpanel, is named by the title',
        ).toBe(titleOf(tab));
      }
    }

    it('goes through the tab’s aria-controls to a tabpanel named by the tab', async () => {
      const { tabs } = await render();

      expectFrontTabsControlTheirPanels(tabs(), [
        'Alpha content',
        'Gamma content',
        'Delta content',
      ]);
    });

    it('follows the tab brought to the front', async () => {
      const { fixture, dock, tabs, tab } = await render();

      dockviewOf(dock).getPanel('b')!.api.setActive();
      await fixture.whenStable();

      expect(selected(tab('B'))).toBe(true);
      expectFrontTabsControlTheirPanels(tabs(), ['Beta content', 'Gamma content', 'Delta content']);
    });

    it('holds after a move, a float and a panel opened into a new group', async () => {
      const { fixture, dock, tabs } = await render();
      const api = dockviewOf(dock);

      api.getPanel('c')!.api.moveTo({ group: api.getPanel('a')!.group });
      api.addFloatingGroup(api.getPanel('d')!.group);
      await fixture.whenStable();
      api.addPanel({ ...panelOptions(E), position: { direction: 'right' } });
      await fixture.whenStable();

      // The floating window comes after the grid.
      expectFrontTabsControlTheirPanels(tabs(), [
        'Gamma content',
        'Alpha content',
        'Delta content',
      ]);
    });

    it('names each tab and tabpanel by an id no other dock on the page has', async () => {
      const first = await render();
      const second = await render();

      const ids = [first.root, second.root].flatMap((root) =>
        Array.from(root.querySelectorAll('[role="tab"], [role="tabpanel"]'), (each) => each.id),
      );
      expect(ids.every((id) => id !== '')).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
    });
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

  describe('before its first render', () => {
    it('opens a panel asked for, once the dock is there', async () => {
      const fixture = TestBed.createComponent(EarlyHost);
      await fixture.whenStable();

      const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');
      expect(Array.from(tabs, titleOf)).toEqual(['A', 'E']);
      expect(fixture.componentInstance.dock().openPanels()).toStrictEqual([A, E]);
    });

    it('does what it was asked in order', async () => {
      const fixture = TestBed.createComponent(EarlyHost);
      fixture.componentInstance.calls.set(['open', 'reset']);
      await fixture.whenStable();

      const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');
      expect(Array.from(tabs, titleOf)).toEqual(['A']);
    });
  });

  describe('dragging a group', () => {
    /** Starts a drag on `handle` as the browser would, and gives back the drag image it set. */
    function dragImage(handle: Element): HTMLElement | undefined {
      let image: HTMLElement | undefined;
      const start = new Event('dragstart', { bubbles: true, cancelable: true });
      Object.defineProperty(start, 'dataTransfer', {
        value: {
          items: [],
          effectAllowed: 'all',
          setData: () => undefined,
          // A copy as the browser takes it: dockview removes the element right after.
          setDragImage: (element: HTMLElement) => (image = element.cloneNode(true) as HTMLElement),
        },
      });
      handle.dispatchEvent(start);
      return image;
    }

    it("shows the kit's picture of it: its front panel's title and how many more it holds", async () => {
      const { dock, fixture, tab } = await render();
      dockviewOf(dock).getPanel('b')!.api.setActive();
      await fixture.whenStable();

      const image = dragImage(
        tab('A').closest('.dv-groupview')!.querySelector('.dv-void-container')!,
      );

      const ghost = image?.querySelector('neat-dock-group-ghost');
      expect(ghost).not.toBeNull();
      expect(ghost!.querySelector('.title')!.textContent!.trim()).toBe('B');
      expect(ghost!.querySelector('.more')!.textContent!.trim()).toBe('+1');
      expect(image!.textContent).not.toContain('Multiple Panels');
    });

    it('shows no count for a group of one panel', async () => {
      const { tab } = await render();

      const image = dragImage(
        tab('C').closest('.dv-groupview')!.querySelector('.dv-void-container')!,
      );

      expect(image?.querySelector('neat-dock-group-ghost .title')?.textContent?.trim()).toBe('C');
      expect(image?.querySelector('.more')).toBeNull();
    });
  });

  describe('with every panel closed', () => {
    const heading = (root: HTMLElement) =>
      root.querySelector('neat-dock neat-empty [role="heading"]')?.textContent?.trim();

    it('says so, and where to open one when the dock offers panels', async () => {
      const { dock, fixture, root } = await render({ tabs: [A] });
      expect(heading(root)).toBeUndefined();

      dockviewOf(dock).getPanel('a')!.api.close();
      await fixture.whenStable();
      expect(heading(root)).toBe('All panels are closed');
      expect(root.querySelector('neat-dock neat-empty')!.textContent).not.toContain('Panels.');

      fixture.componentInstance.entries.set([{ ...A, label: 'A' }]);
      await fixture.whenStable();
      expect(root.querySelector('neat-dock neat-empty')!.textContent).toContain(
        'Open one from Panels.',
      );

      dock.open(A);
      await fixture.whenStable();
      expect(heading(root)).toBeUndefined();
    });

    it('says nothing while a floating window holds the open panels', async () => {
      const { dock, fixture, root } = await render({ row: [{ tabs: [A] }, { tabs: [C] }] });
      const api = dockviewOf(dock);
      api.addFloatingGroup(api.getPanel('c')!.group);
      await fixture.whenStable();

      api.getPanel('a')!.api.close();
      await fixture.whenStable();
      expect(heading(root)).toBeUndefined();

      api.getPanel('c')!.api.close();
      await fixture.whenStable();
      expect(heading(root)).toBe('All panels are closed');
    });

    it('says nothing in a group of its own that holds no panel', async () => {
      const { dock, fixture, root } = await render();

      dockviewOf(dock).addGroup({ direction: 'right' });
      await fixture.whenStable();

      expect(root.querySelectorAll('.dv-groupview')).toHaveLength(4);
      expect(heading(root)).toBeUndefined();
    });
  });

  describe('called from an effect of the app', () => {
    async function ask(fixture: ComponentFixture<EffectHost>, what: NeatDockPanel | 'reset') {
      fixture.componentInstance.ask.set(what);
      await fixture.whenStable();
    }

    it('opens and resets an empty dock without an error', async () => {
      const fixture = TestBed.createComponent(EffectHost);
      await fixture.whenStable();

      await ask(fixture, 'reset');
      await ask(fixture, E);
      await ask(fixture, 'reset');
      await ask(fixture, C);

      const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');
      expect(Array.from(tabs, titleOf)).toEqual(['C']);
    });

    it('opens a panel whose component has an effect of its own', async () => {
      const fixture = TestBed.createComponent(EffectHost);
      await fixture.whenStable();

      await ask(fixture, { id: 'w', title: 'W', type: 'watching' });

      expect(names(made)).toEqual(['Watching']);
    });

    it("does not make the app's effect depend on what the dock holds", async () => {
      const fixture = TestBed.createComponent(EffectHost);
      await fixture.whenStable();
      await ask(fixture, E);
      const { dock } = fixture.componentInstance;

      // reset() reads the open panels; were that read the effect's, closing E would run it again
      // and open E once more.
      dockviewOf(dock()).getPanel('e')!.api.close();
      await fixture.whenStable();
      await ask(fixture, 'reset');
      dock().open(A);
      await fixture.whenStable();

      expect(
        dock()
          .openPanels()
          .map((panel) => panel.id),
      ).toEqual(['a']);
    });
  });

  describe('when a group changes size', () => {
    afterEach(() => vi.unstubAllGlobals());

    /**
     * Gives jsdom, which lays nothing out, the geometry of a strip `width` px wide with each tab
     * 100 px wide side by side, and a scroll position it keeps; gives back the strip.
     */
    function lay(tabs: HTMLElement[], width: number): HTMLElement {
      const strip = tabs[0].parentElement!;
      tabs.forEach((tab, index) => {
        Object.defineProperty(tab, 'offsetLeft', { configurable: true, value: index * 100 });
        Object.defineProperty(tab, 'offsetWidth', { configurable: true, value: 100 });
      });
      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: width });
      Object.defineProperty(strip, 'scrollLeft', { configurable: true, writable: true, value: 0 });
      return strip;
    }

    it('scrolls the front tab back into its strip', async () => {
      const { dock, fixture, tab } = await render({ tabs: [A, B, C, D] });
      dockviewOf(dock).getPanel('d')!.api.setActive();
      await fixture.whenStable();
      const strip = lay([tab('A'), tab('B'), tab('C'), tab('D')], 150);

      dockviewOf(dock).layout(400, 300);

      // D spans 300 to 400: the nearest position that shows it whole.
      expect(strip.scrollLeft).toBe(250);
    });

    it('scrolls it back when its strip narrows afterwards, as for the overflow button', async () => {
      // A stand-in observer whose reports the spec makes; dockview's own are stood in for too.
      const observers: { callback: ResizeObserverCallback; targets: Element[] }[] = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          targets: Element[] = [];
          constructor(readonly callback: ResizeObserverCallback) {
            observers.push(this);
          }
          observe = (target: Element) => this.targets.push(target);
          unobserve = () => undefined;
          disconnect = () => (this.targets = []);
        },
      );
      const { dock, fixture, tab } = await render({ tabs: [A, B, C, D] });
      dockviewOf(dock).getPanel('d')!.api.setActive();
      await fixture.whenStable();
      const strip = lay([tab('A'), tab('B'), tab('C'), tab('D')], 400);
      dockviewOf(dock).layout(400, 300);
      expect(strip.scrollLeft).toBe(0);

      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 150 });
      for (const observer of observers.filter(({ targets }) => targets.includes(strip))) {
        observer.callback([], observer as unknown as ResizeObserver);
      }

      expect(strip.scrollLeft).toBe(250);
    });

    it("shows the front tab's start in a strip narrower than the tab", async () => {
      const { dock, fixture, tab } = await render({ tabs: [A, B, C, D] });
      dockviewOf(dock).getPanel('d')!.api.setActive();
      await fixture.whenStable();
      const strip = lay([tab('A'), tab('B'), tab('C'), tab('D')], 60);

      dockviewOf(dock).layout(400, 300);

      expect(strip.scrollLeft).toBe(300);
    });

    it('leaves the strip where it is when the front tab shows already', async () => {
      const { dock, tab } = await render({ tabs: [A, B, C, D] });
      const strip = lay([tab('A'), tab('B'), tab('C'), tab('D')], 150);

      dockviewOf(dock).layout(400, 300);

      expect(strip.scrollLeft).toBe(0);
    });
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

    it('stays open across reset(), where a panel without the flag closes', async () => {
      const G: NeatDockPanel = { id: 'g', title: 'G', type: 'gamma', closable: false };
      const H: NeatDockPanel = { id: 'h', title: 'H', type: 'camera', inputs: { camera: 'rear' } };
      const { fixture, dock, groups } = await render(layout);

      dock.open(G);
      dock.open(H);
      await fixture.whenStable();
      dock.reset();
      await fixture.whenStable();

      expect(groups()).toEqual([['A', 'F', 'G'], ['C']]);
      expect(dock.openPanels()).toStrictEqual([A, F, C, G]);
    });

    it('is left closed by reset() once its panel type is gone, and the others reopen', async () => {
      const gone: NeatDockPanel = { id: 'x', title: 'X', type: 'camera', closable: false };
      const G: NeatDockPanel = { id: 'g', title: 'G', type: 'gamma', closable: false };
      const { fixture, dock, groups } = await render(layout);
      dock.open({ ...gone, inputs: { camera: 'down' } });
      dock.open(G);
      await fixture.whenStable();
      const types = Object.entries(TYPES).filter(([type]) => type !== 'camera');
      fixture.componentInstance.types.set(Object.fromEntries(types));
      await fixture.whenStable();

      dock.reset();
      await fixture.whenStable();

      expect(groups()).toEqual([['A', 'F', 'G'], ['C']]);
      expect(dock.openPanels()).toStrictEqual([A, F, C, G]);
    });
  });

  /**
   * Sets the host's default layout and expects the dock to reject it in dev mode with `message`
   * (Angular's ErrorHandler logs it as well; asserted, not left in the output).
   */
  async function expectDefaultRejected(
    fixture: ComponentFixture<DockHost>,
    layout: NeatDockNode,
    message: string,
  ) {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      fixture.componentInstance.layout.set(layout);
      await expect(fixture.whenStable()).rejects.toThrow(message);
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  }

  it('throws, in dev mode, for a panel type the dock does not have', async () => {
    const { fixture, dock, tabs } = await render();
    const stray: NeatDockPanel = { id: 's', title: 'S', type: 'stray' };

    const message = 'neat-dock: no panel type "stray" in panelTypes';

    expect(() => dock.open(stray)).toThrow(message);
    await expectDefaultRejected(fixture, { tabs: [A, stray] }, message);
    expect(() => dock.reset()).toThrow(message);
    expect(tabs().map(titleOf)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('throws, in dev mode, for an input its panel type does not declare', async () => {
    const { fixture, dock, tabs } = await render();
    const lens: NeatDockPanel = { id: 'l', title: 'L', type: 'camera', inputs: { lens: 'wide' } };
    const message = 'neat-dock: the panel type "camera" has no input "lens"';

    expect(() => dock.open(lens)).toThrow(message);
    await expectDefaultRejected(fixture, { tabs: [A, lens] }, message);
    expect(() => dock.reset()).toThrow(message);
    expect(tabs().map(titleOf)).toEqual(['A', 'B', 'C', 'D']);
  });

  describe('the layout kept per browser', () => {
    const KEY = 'test.dock';
    const O: NeatDockPanel = { id: 'o', title: 'O', type: 'old' };
    const saved = (key = KEY) => JSON.parse(localStorage.getItem(key)!);

    beforeEach(() => localStorage.clear());
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      localStorage.clear();
    });

    /** Moves panel `id` into the group of panel `into`, as a drag onto its tabs would. */
    async function move(
      { fixture, dock }: Awaited<ReturnType<typeof render>>,
      id: string,
      into: string,
    ) {
      const api = dockviewOf(dock);
      api.getPanel(id)!.api.moveTo({ group: api.getPanel(into)!.group, position: 'center' });
      await fixture.whenStable();
    }

    it('keeps the layout across a reload', async () => {
      const first = await render(LAYOUT, { key: KEY });
      await move(first, 'b', 'c');
      first.fixture.destroy();

      const { groups } = await render(LAYOUT, { key: KEY });

      expect(groups()).toEqual([['A'], ['C', 'B'], ['D']]);
    });

    it('keeps the proportions of a layout changed before the dock has a size', async () => {
      // jsdom lays nothing out: the dock has no size, as inside a hidden container.
      const first = await render(
        { row: [{ tabs: [A] }, { tabs: [C] }], shares: [3, 1] },
        { key: KEY },
      );
      first.dock.open(B);
      await first.fixture.whenStable();

      const { grid } = saved().layout;
      const [left, right] = grid.root.data.map((child: { size: number }) => child.size);
      expect(grid.width).toBeGreaterThan(0);
      expect(grid.height).toBeGreaterThan(0);
      expect(left / (left + right)).toBeCloseTo(0.75, 2);
    });

    it('checks the default layout in dev mode though a saved layout stands in for it', async () => {
      const first = await render(LAYOUT, { key: KEY });
      await move(first, 'b', 'c');
      first.fixture.destroy();

      const reset = vi.spyOn(NeatDock.prototype, 'reset');
      const fixture = TestBed.createComponent(DockHost);
      fixture.componentInstance.key.set(KEY);

      await expectDefaultRejected(
        fixture,
        { tabs: [A, { id: 's', title: 'S', type: 'stray' }] },
        'neat-dock: no panel type "stray" in panelTypes',
      );
      // The check is the dock's when the layout is set: `reset()`, which a saved layout spares, did
      // not run.
      expect(reset).not.toHaveBeenCalled();
    });

    it('reset restores the default and keeps it', async () => {
      const first = await render(LAYOUT, { key: KEY });
      await move(first, 'b', 'c');

      first.dock.reset();
      await first.fixture.whenStable();

      expect(first.groups()).toEqual([['A', 'B'], ['C'], ['D']]);
      const { version, layout } = saved();
      expect(version).toBe(1);
      expect(Object.keys(layout.panels).sort()).toEqual(['a', 'b', 'c', 'd']);
      first.fixture.destroy();

      const { groups } = await render(LAYOUT, { key: KEY });
      expect(groups()).toEqual([['A', 'B'], ['C'], ['D']]);
    });

    it('drops panels whose type is gone', async () => {
      const layout: NeatDockNode = {
        row: [{ tabs: [A, B, O] }, { column: [{ tabs: [C] }, { tabs: [D] }] }],
      };
      const first = await render(layout, { key: KEY, types: { ...TYPES, old: DeltaPanel } });
      await move(first, 'b', 'c');
      first.fixture.destroy();
      const error = vi.spyOn(console, 'error');

      const { dock, groups } = await render(LAYOUT, { key: KEY });

      expect(groups()).toEqual([['A'], ['C', 'B'], ['D']]);
      expect(dock.openPanels().map((panel) => panel.id)).toEqual(['a', 'c', 'b', 'd']);
      expect(error).not.toHaveBeenCalled();
    });

    it('drops saved panels whose params the dock did not write', async () => {
      const first = await render(
        { row: [{ tabs: [A, B] }, { tabs: [C, D] }, { tabs: [E] }] },
        {
          key: KEY,
        },
      );
      await move(first, 'a', 'e');
      first.fixture.destroy();
      const stored = saved();
      const params = (id: string, value: unknown) => (stored.layout.panels[id].params = value);
      params('b', { type: 7 });
      params('c', { type: 'gamma', inputs: { camera: { name: 'down' } } });
      params('d', { type: 'delta', closable: 'no' });
      params('e', { type: 'constructor' });
      localStorage.setItem(KEY, JSON.stringify(stored));
      const error = vi.spyOn(console, 'error');
      made = [];

      const { dock, groups } = await render(LAYOUT, { key: KEY });

      expect(groups()).toEqual([['A']]);
      expect(dock.openPanels().map((panel) => panel.id)).toEqual(['a']);
      expect(names(made)).toEqual(['Alpha']);
      expect(error).not.toHaveBeenCalled();
    });

    it('falls back to the default where none of the saved panels is left', async () => {
      const first = await render({ tabs: [O] }, { key: KEY, types: { ...TYPES, old: DeltaPanel } });
      dockviewOf(first.dock).getPanel('o')!.api.setTitle('Old');
      await first.fixture.whenStable();
      first.fixture.destroy();
      expect(Object.keys(saved().layout.panels)).toEqual(['o']);

      const { groups } = await render(LAYOUT, { key: KEY });

      expect(groups()).toEqual([['A', 'B'], ['C'], ['D']]);
    });

    it('restores a layout the user left empty', async () => {
      const first = await render({ tabs: [A] }, { key: KEY });
      first.root.querySelector<HTMLButtonElement>('button[aria-label="Close A"]')!.click();
      await first.fixture.whenStable();
      first.fixture.destroy();

      const { groups } = await render(LAYOUT, { key: KEY });

      expect(groups()).toEqual([]);
    });

    it('falls back to the default for an unreadable layout', async () => {
      for (const text of ['{', '{"version":2,"layout":{}}', '{"version":1,"layout":42}']) {
        localStorage.setItem(KEY, text);

        const dock = await render(LAYOUT, { key: KEY });

        expect(dock.groups(), text).toEqual([['A', 'B'], ['C'], ['D']]);
        await move(dock, 'b', 'c');
        expect(saved().version, text).toBe(1);
        dock.fixture.destroy();
      }
    });

    describe('with pop-out groups, which the dock never opens', () => {
      /** The saved layout with a pop-out window holding panel P, a fourth panel of the spec's. */
      const withPopout = (layout: SerializedDockview): SerializedDockview => ({
        ...layout,
        panels: {
          ...layout.panels,
          p: { id: 'p', title: 'P', contentComponent: 'alpha', params: { type: 'alpha' } },
        },
        popoutGroups: [
          {
            data: { id: '99', views: ['p'], activeView: 'p' },
            gridReferenceGroup: '1',
            url: '/popout.html',
            position: { top: 0, left: 0, width: 400, height: 300 },
          },
        ],
      });

      /** Renders a dock from `layout` as saved, and waits out dockview's delay for pop-outs. */
      async function restored(layout: SerializedDockview) {
        localStorage.setItem(KEY, JSON.stringify({ version: 1, layout }));
        const dock = await render(LAYOUT, { key: KEY });
        await new Promise((resolve) => setTimeout(resolve, 300));
        await dock.fixture.whenStable();
        return dock;
      }

      it('restores the grid and opens no window', async () => {
        const first = await render(LAYOUT, { key: KEY });
        await move(first, 'b', 'c');
        first.fixture.destroy();
        const open = vi.fn(() => null);
        vi.spyOn(window, 'open').mockImplementation(open);
        const error = vi.spyOn(console, 'error');
        const warn = vi.spyOn(console, 'warn');

        const { dock, groups } = await restored(withPopout(saved().layout));

        expect(groups()).toEqual([['A'], ['C', 'B'], ['D']]);
        expect(dock.openPanels().map((panel) => panel.id)).toEqual(['a', 'c', 'b', 'd']);
        expect(open).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
      });

      it('falls back to the default where only a pop-out held panels', async () => {
        const first = await render({ row: [] }, { key: KEY });
        first.dock.open(E);
        await first.fixture.whenStable();
        first.root.querySelector<HTMLButtonElement>('button[aria-label="Close E"]')!.click();
        await first.fixture.whenStable();
        first.fixture.destroy();
        const open = vi.fn(() => null);
        vi.spyOn(window, 'open').mockImplementation(open);

        const { groups } = await restored(withPopout(saved().layout));

        expect(groups()).toEqual([['A', 'B'], ['C'], ['D']]);
        expect(open).not.toHaveBeenCalled();
      });
    });

    it('falls back to the default for a layout dockview cannot load', async () => {
      const broken: SerializedDockview = {
        grid: {
          root: { type: 'branch', data: [{ type: 'leaf', data: { views: ['a'] } }] },
          width: 100,
          height: 100,
          orientation: 'HORIZONTAL',
        },
        panels: { a: { id: 'a', contentComponent: 'alpha', params: { type: 'alpha' } } },
      } as unknown as SerializedDockview;
      localStorage.setItem(KEY, JSON.stringify({ version: 1, layout: broken }));
      // dockview reports the layout it cannot load before it throws; the dock then shows the default.
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      const { groups } = await render(LAYOUT, { key: KEY });

      expect(error).toHaveBeenCalledWith(
        'dockview: failed to deserialize layout. Reverting changes',
        expect.any(Error),
      );
      expect(groups()).toEqual([['A', 'B'], ['C'], ['D']]);
    });

    it('works without storage', async () => {
      vi.stubGlobal('localStorage', {
        getItem: () => {
          throw new DOMException('denied', 'SecurityError');
        },
        setItem: () => {
          throw new DOMException('full', 'QuotaExceededError');
        },
      });

      const dock = await render(LAYOUT, { key: KEY });
      expect(dock.groups()).toEqual([['A', 'B'], ['C'], ['D']]);
      await move(dock, 'b', 'c');

      expect(dock.groups()).toEqual([['A'], ['C', 'B'], ['D']]);
    });

    it('keeps nothing without a key', async () => {
      const dock = await render();
      await move(dock, 'b', 'c');
      dock.dock.reset();
      await dock.fixture.whenStable();

      expect(localStorage.length).toBe(0);
    });

    it('two docks keep their own layouts', async () => {
      const a = await render(LAYOUT, { key: 'a' });
      const b = await render(LAYOUT, { key: 'b' });

      await move(a, 'b', 'c');
      expect(saved('b')).toBeNull();
      const kept = localStorage.getItem('a');
      await move(b, 'a', 'd');

      expect(localStorage.getItem('a')).toBe(kept);
      expect(Object.keys(saved('a').layout.panels).sort()).toEqual(['a', 'b', 'c', 'd']);
      a.fixture.destroy();
      b.fixture.destroy();
      expect((await render(LAYOUT, { key: 'a' })).groups()).toEqual([['A'], ['C', 'B'], ['D']]);
      expect((await render(LAYOUT, { key: 'b' })).groups()).toEqual([['B'], ['C'], ['D', 'A']]);
    });

    it('drops saved panels with an input their component does not declare', async () => {
      const front: NeatDockPanel = {
        id: 'front',
        title: 'Front',
        type: 'camera',
        inputs: { camera: 'front' },
      };
      const first = await render({ tabs: [A] }, { key: KEY });
      first.dock.open(front);
      await first.fixture.whenStable();
      first.fixture.destroy();
      // As an older release of the app saved it, before the input was renamed to `camera`.
      const stored = saved();
      stored.layout.panels.front.params.inputs = { source: 'front' };
      localStorage.setItem(KEY, JSON.stringify(stored));
      const error = vi.spyOn(console, 'error');
      made = [];

      const { dock, groups } = await render({ tabs: [A] }, { key: KEY });

      expect(groups()).toEqual([['A']]);
      expect(dock.openPanels()).toStrictEqual([A]);
      expect(names(made)).toEqual(['Alpha']);
      expect(error).not.toHaveBeenCalled();
    });

    it('restored panels get their inputs', async () => {
      const front: NeatDockPanel = {
        id: 'front',
        title: 'Front',
        type: 'camera',
        inputs: { camera: 'front' },
      };
      const first = await render({ tabs: [A] }, { key: KEY });
      first.dock.open(front);
      await first.fixture.whenStable();
      first.fixture.destroy();
      made = [];

      const { dock, root } = await render({ tabs: [A] }, { key: KEY });

      const [camera] = made.filter((panel) => panel instanceof CameraPanel) as CameraPanel[];
      expect(camera.camera()).toBe('front');
      expect(root.textContent).toContain('Camera front');
      expect(dock.openPanels()).toStrictEqual([A, front]);
    });
  });
});

describe('dock-dom.css', () => {
  /** Each rule's selector and declarations, comments left out, the media queries' rules included. */
  const rules = (): { selector: string; body: string }[] =>
    [...domSheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
      ([, selector, body]) => ({ selector: selector.trim(), body }),
    );
  /** Each rule's selectors. */
  const selectors = (): string[] =>
    rules().flatMap(({ selector }) => selector.split(',').map((each) => each.trim()));

  it('styles dockview only inside a dock', () => {
    expect(selectors().length).toBeGreaterThan(0);
    for (const selector of selectors()) expect(selector).toMatch(/^neat-dock /);
  });

  it('keeps part of every header empty, to move its group by however many tabs it has', () => {
    // dockview moves a group, and a floating window, by the empty part of its header (its void
    // container), which tabs that fill the header would leave no room for.
    const rule = rules().find(
      ({ selector }) => selector === 'neat-dock .dv-tabs-and-actions-container .dv-void-container',
    );
    // The rule is there under this selector: a renamed one fails here, not on its declarations.
    expect(rule).toBeDefined();
    expect(rule!.body).toMatch(/min-width:\s*var\(--neat-space-\d+\)/);
  });

  it('never overrides with !important', () => {
    expect(domSheet).not.toContain('!important');
  });
});
