import {
  afterNextRender,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  input,
  isDevMode,
  signal,
  untracked,
} from '@angular/core';
import {
  createDockview,
  type DockviewApi,
  type DockviewIDisposable,
  type DockviewTheme,
  type SerializedDockview,
} from 'dockview-core';
import {
  dockviewLayout,
  NOMINAL_SIZE,
  type PanelParams,
  panelOf,
  panelOptions,
} from './dock-layout';
import type { NeatDockEntry, NeatDockNode, NeatDockPanel, NeatDockPanelTypes } from './dock-model';
import { GroupGhostRenderer } from './group-ghost';
import { HeaderActionsRenderer } from './header-actions';
import { layoutStore } from './layout-store';
import { menuEntriesOf } from './menu-entries';
import { checkPanel, contentOf, type PanelHost, PanelRenderer } from './panel-renderer';
import { TabRenderer } from './tab';
import { keepUnclosablePanelsOpen } from './unclosable-keys';
import { WatermarkRenderer } from './watermark';

/**
 * How dockview draws the dock. Its look is the kit stylesheet's `dock-dom.css`, which sets
 * dockview's variables from the theme's tokens on `className`; dockview takes the gap between
 * groups in pixels, 8 being `--neat-space-2`. A dragged panel's drop target covers the whole
 * group it would join, its header included, and the dock's own edges take drops too.
 */
const THEME: DockviewTheme = {
  name: 'neat',
  className: 'neat-dock-theme',
  gap: 8,
  dndOverlayMounting: 'absolute',
  dndPanelOverlay: 'group',
};

/**
 * Panels in groups of tabs, side by side and one over another, which the user arranges:
 *
 * ```html
 * <neat-dock label="Live view" [panelTypes]="types" [defaultLayout]="layout" />
 * ```
 *
 * ```ts
 * readonly types: NeatDockPanelTypes = { camera: CameraPanel, status: StatusPanel };
 * readonly layout: NeatDockNode = {
 *   row: [
 *     { tabs: [{ id: 'down', title: 'Down', type: 'camera', inputs: { camera: 'down' } }] },
 *     { tabs: [{ id: 'status', title: 'Status', type: 'status' }] },
 *   ],
 *   shares: [3, 1],
 * };
 * ```
 *
 * For a desktop page of several views the user arranges to the task at hand, as in an editor: a
 * camera beside a map beside a log. Each panel is a component of the app's, named by its panel
 * type in `panelTypes`, with its inputs set through `setInput`, so signal inputs take them. The
 * dock starts from `defaultLayout`. A panel's box is its group's content area, which scrolls what
 * overflows; a component that should fill it (a video, a map) sets `:host { display: block;
 * height: 100% }`.
 *
 * The user arranges the panels by dragging their tabs with the pointer: onto another group's tabs,
 * or to an edge of a group or of the dock to split it. Panels do not move by keyboard yet; the
 * tabs, their buttons and the Panels menu work from the keyboard. Each tab has its close button
 * ("Close Camera"), and Delete or Backspace closes the focused tab. A panel with `closable: false`
 * has no close button, Delete and Backspace leave it open, and `reset()` keeps it open, so the user
 * cannot close it. Each group's header ends in two buttons: "Float" puts the group in a window over
 * the dock, as large as it was in the grid where the dock holds that, and "Maximize" lets it fill
 * the dock until "Restore". A floating group has only "Dock", which puts it back at the dock's right
 * edge, not where it came from; it has no "Maximize". Pop-out windows (a group in a browser window
 * of its own) are not offered.
 * A group dragged by its header shows its front panel's title under the pointer, and how many
 * more it holds ("Camera +2").
 *
 * The dock is a desktop part: on a narrow screen (below 48rem) it does nothing different. Its look
 * comes with the kit's stylesheet; an app imports no stylesheet of dockview's.
 *
 * The app offers panels through `entries`, which the dock's Panels menu (`neat-dock-menu`, placed
 * where the page keeps its controls) lists with "Reset layout". Several entries may share a panel
 * type with different inputs ("Camera ▸ down", "Camera ▸ front"). The entries only fill the menu:
 * the app may change them at any time, and no panel closes because its entry is gone.
 * Once every panel is closed, the dock says so, and, where it has entries, that the Panels menu
 * opens them again.
 *
 * With a `storageKey`, the dock keeps its layout in the browser's `localStorage` under that key
 * whenever it changes, and starts from it on the next visit; `reset()` brings back
 * `defaultLayout`. A kept panel keeps its panel type, inputs and `closable`, so it comes back
 * whether or not the app offers it at the moment. A kept panel of a panel type the app no longer
 * has, or with an input its component no longer declares, is left out; a kept layout that cannot
 * be read, or of which no panel is left, gives way to `defaultLayout`. What the dock cannot tell
 * from outside, such as a new required input or a value that now means something else, is the
 * app's to handle: a release that changes a panel type's inputs so that kept panels no longer fit
 * changes `storageKey`, so the layouts kept before are not read. Where the browser keeps nothing
 * (storage disabled or full), the dock works the same and starts from `defaultLayout` each time.
 * Two docks need two keys.
 *
 * The dock fills its container, which gives it its size: a page's body with `padding="none"` and
 * `scroll="none"` (`<neat-page padding="none" scroll="none">`), or any box with a height of its
 * own. It is a region named by `label`.
 *
 * Each group's tabs control one tab panel, which shows the group's front panel and is named by
 * its front tab, so a page or a test reaches a panel's content from its tab: through the tab's
 * `aria-controls`, or as the tab panel named by the panel's title (Playwright's
 * `getByRole('tabpanel', { name: 'Camera' })`). A panel behind another tab is taken out of the
 * document until its tab comes to the front; its component lives on, and the panel comes back
 * scrolled where it was, after a move or a float too.
 *
 * In dev mode, a mistake in what the app gives the dock throws an error that starts with
 * `neat-dock:`: a default layout with a panel id twice or `shares` that do not fit its children,
 * a panel (in `defaultLayout`, `entries` or `open()`) of a panel type `panelTypes` lacks or with an
 * input its component does not declare, two entries of one id. Outside dev mode the dock leaves
 * the bad part out and shows the rest; `shares` that do not fit are shared equally.
 */
@Component({
  selector: 'neat-dock',
  exportAs: 'neatDock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  styleUrl: './dock.css',
  host: { role: 'region', '[attr.aria-label]': 'label()' },
})
export class NeatDock {
  /** The app's panel components, by panel type. */
  readonly panelTypes = input.required<NeatDockPanelTypes>();
  /**
   * The layout the dock starts from, and that `reset()` brings back. A panel id named twice, a
   * panel the dock cannot show or `shares` that do not fit throw in dev mode; otherwise the dock
   * leaves the panel out, or shares equally.
   */
  readonly defaultLayout = input.required<NeatDockNode>();
  /** The dock region's accessible name ("Live view"). */
  readonly label = input.required<string>();
  /**
   * The panels the Panels menu (`neat-dock-menu`) offers, in the order it lists them. Changing
   * them closes no panel. An entry the dock cannot show (a panel type it lacks, an input its
   * component does not declare), or a second entry of one id, throws in dev mode; otherwise the
   * menu leaves it out.
   */
  readonly entries = input<readonly NeatDockEntry[]>([]);
  /**
   * Where the dock keeps its layout in the browser (`localStorage`), read at its first render;
   * without one, it keeps none. Change it in the release that changes a panel type's inputs so
   * that kept panels no longer fit (a new required input, a value of another meaning): the
   * layouts kept under the old key are then not read.
   */
  readonly storageKey = input<string>();

  /**
   * @internal The entries the Panels menu lists (`menuEntriesOf`): an entry the dock cannot show,
   * or a second of one id, throws in dev mode and is left out otherwise. Apps never read it.
   */
  readonly menuEntries = computed(() =>
    menuEntriesOf(this.entries(), this.panelTypes(), isDevMode()),
  );

  private readonly opened = signal<readonly NeatDockPanel[]>([]);
  /** The open panels, in the order they were opened. */
  readonly openPanels = this.opened.asReadonly();
  /**
   * What the dock's empty state says: whether every panel is closed (not only those of the grid),
   * and whether the Panels menu offers panels, which it then points to.
   */
  private readonly emptiness = computed(() => ({
    closed: this.opened().length === 0,
    offered: this.menuEntries().length > 0,
  }));

  private api?: DockviewApi;
  /** What `open()` and `reset()` were asked before the dock's first render, done after it. */
  private pending: (() => void)[] = [];
  /** The dock's guard on the keys that close a tab, for the panels that cannot be closed. */
  private keys?: DockviewIDisposable;

  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const host: PanelHost = {
      document: inject(DOCUMENT),
      types: this.panelTypes,
      environmentInjector: inject(EnvironmentInjector),
      elementInjector: inject(Injector),
      appRef: inject(ApplicationRef),
    };
    // The entries are checked when the app sets them, not only when the menu lists them; in dev
    // mode the default layout is too, not only when the dock loads it (a saved layout may stand in
    // for it until Reset layout).
    effect(() => this.menuEntries());
    if (isDevMode()) effect(() => this.defaultDockviewLayout(0, 0));
    afterNextRender(() => {
      const api = createDockview(element, {
        theme: THEME,
        // A floating group stays whole inside the dock ("viewport" is dockview's container), and
        // moves by the empty part of its header: the window is the group, with no bar of its own.
        floatingGroupBounds: 'boundedWithinViewport',
        floatingGroupDragHandle: 'tabbar',
        createComponent: () => new PanelRenderer(host),
        // Every tab is the kit's: dockview asks for a tab component only when one is named.
        defaultTabComponent: 'neat',
        createTabComponent: () => new TabRenderer(host),
        createRightHeaderActionComponent: (group) => new HeaderActionsRenderer(host, group),
        // The picture under the pointer while a group is dragged by its header.
        createGroupDragGhostComponent: () => new GroupGhostRenderer(host),
        // What the dock shows with every panel closed.
        createWatermarkComponent: () => new WatermarkRenderer(host, this.emptiness),
      });
      // dockview lays a dock out at its element's size; one that has none yet (inside a hidden
      // container) it leaves unlaid, its groups each at their smallest, and a layout saved then
      // would lose its proportions. It is laid out at the nominal size instead, which dockview
      // scales to the dock's own once it has one.
      if (element.clientWidth === 0 || element.clientHeight === 0) {
        api.layout(NOMINAL_SIZE, NOMINAL_SIZE);
      }
      api.onDidAddPanel((added) => {
        // A panel of a saved layout whose params are not the dock's is removed right after.
        const panel = panelOf(added);
        if (panel) this.opened.update((open) => [...open, panel]);
      });
      api.onDidRemovePanel((panel) =>
        this.opened.update((open) => open.filter((each) => each.id !== panel.id)),
      );
      this.api = api;
      this.keys = keepUnclosablePanelsOpen(element, api);
      const key = this.storageKey();
      const store = key === undefined ? undefined : layoutStore(key);
      if (!store?.saved || !this.restore(api, store.saved)) this.reset();
      // dockview reports to a listener only the changes after it subscribed, so the layout just
      // loaded is not saved again.
      if (store) api.onDidLayoutChange(() => store.save(api.toJSON()));
      for (const action of this.pending.splice(0)) action();
    });
    inject(DestroyRef).onDestroy(() => {
      this.keys?.dispose();
      this.api?.dispose();
    });
  }

  /**
   * Opens the panel as a new tab of the active group (a new group if there is none), or brings it
   * to the front if a panel of its id is open. A panel the dock cannot show (a panel type it lacks,
   * an input its component does not declare) throws in dev mode, and is not opened otherwise.
   * Asked before the dock's first render (from an `ngAfterViewInit`, say), it is done right after
   * it, once the dock holds its first layout. Called from the app's effect, it neither makes the
   * effect depend on the dock's state nor runs the dock's work inside it.
   */
  open(panel: NeatDockPanel): void {
    untracked(() => {
      const api = this.api;
      if (!api) {
        if (this.checkPanel(panel)) this.pending.push(() => this.open(panel));
        return;
      }
      const open = api.getPanel(panel.id);
      if (open) open.api.setActive();
      else if (this.checkPanel(panel)) api.addPanel(panelOptions(panel));
    });
  }

  /**
   * Replaces the layout with `defaultLayout`, keeping open the panels that cannot be closed
   * (`closable: false`): one the default layout lacks opens again as `open()` opens it. Asked
   * before the dock's first render, it is done right after it, in order with `open()`. Called
   * from the app's effect, it neither makes the effect depend on the dock's state nor runs the
   * dock's work inside it.
   */
  reset(): void {
    untracked(() => {
      const api = this.api;
      if (!api) {
        this.pending.push(() => this.reset());
        return;
      }
      const layout = this.defaultDockviewLayout(api.width, api.height);
      const types = this.panelTypes();
      // One whose panel type is gone, or has changed its inputs, since it was opened stays closed.
      const unclosable = this.opened().filter(
        (panel) => panel.closable === false && contentOf(types, panel),
      );
      this.load(api, layout);
      for (const panel of unclosable) if (!api.getPanel(panel.id)) this.open(panel);
    });
  }

  /**
   * `defaultLayout` as dockview's layout JSON at `width` by `height`, its panels checked
   * (`checkPanel`): what is wrong in it throws in dev mode (`dockviewLayout`, `checkPanel`).
   */
  private defaultDockviewLayout(width: number, height: number): SerializedDockview {
    const layout = dockviewLayout(this.defaultLayout(), width, height);
    // `dockviewLayout` wrote these params from the app's panels.
    for (const { params } of Object.values(layout.panels)) this.checkPanel(params as PanelParams);
    return layout;
  }

  /**
   * Loads a saved layout; false, for the default to replace it, where dockview cannot load it or
   * none of its panels is shown. An empty layout, as the user may leave it, loads.
   */
  private restore(api: DockviewApi, layout: SerializedDockview): boolean {
    try {
      this.load(api, layout);
      return api.panels.length > 0 || Object.keys(layout.panels).length === 0;
    } catch {
      // dockview could not load it; the default replaces whatever it left.
      return false;
    }
  }

  /**
   * Loads `layout` into dockview, then removes the panels nothing shows (`contentOf`): a saved
   * panel of a type the app no longer has, or whose params are not the dock's.
   */
  private load(api: DockviewApi, layout: SerializedDockview): void {
    api.fromJSON(layout);
    const types = this.panelTypes();
    const stray = api.panels.filter((panel) => !contentOf(types, panel.params));
    for (const panel of stray) api.removePanel(panel);
  }

  /**
   * Whether the dock can show a panel the app gives it (`checkPanel`): where not, it throws in dev
   * mode; otherwise the dock leaves the panel out.
   */
  private checkPanel(panel: PanelParams): boolean {
    return checkPanel(this.panelTypes(), panel, isDevMode());
  }
}
