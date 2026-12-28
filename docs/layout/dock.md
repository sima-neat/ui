<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Dock

_Layout_ · [All topics](../README.md)

Panels in groups of tabs, side by side and one over another, which the user arranges:

```html
<neat-dock label="Live view" [panelTypes]="types" [defaultLayout]="layout" />
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/dock/panels.dark.webp">
<img src="../images/dock/panels.light.webp" alt="Dock: Panels" width="900">
</picture>

```ts
import { NeatDock, NeatDockMenu } from '@sima-palette/ui/dock';
```

## Examples

### Panels

Four panels in a default layout: the two cameras as tabs of one group, and the status over the log beside them. Each panel is a component of the app's, named by its panel type (`panelTypes`); the two cameras are one component with different inputs. The status cannot be closed (`closable: false`).

Drag a tab onto another group's tabs, or to an edge of a group or of the dock. Float and Maximize are at the end of each group's header.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/dock/panels.dark.webp">
<img src="../images/dock/panels.light.webp" alt="Dock: Panels" width="900">
</picture>

<details>
<summary>Code</summary>

`1-panels.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatDock, type NeatDockNode } from '@sima-palette/ui/dock';
import { DOWN, FRONT, LOG, PANEL_TYPES, STATUS } from './panels';

@Component({
  selector: 'app-panels',
  imports: [NeatDock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-panels.example.html',
  styleUrl: './dock.example.css',
})
export class Panels {
  protected readonly types = PANEL_TYPES;
  protected readonly layout: NeatDockNode = {
    row: [
      { tabs: [DOWN, FRONT] },
      { column: [{ tabs: [{ ...STATUS, closable: false }] }, { tabs: [LOG] }] },
    ],
    shares: [2, 1],
  };
}
```

`1-panels.example.html`

```html
<neat-dock label="Survey flight" [panelTypes]="types" [defaultLayout]="layout" />
```

`panels.ts`

```ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NeatDetails } from '@sima-palette/ui/details';
import type { NeatDockEntry, NeatDockPanel, NeatDockPanelTypes } from '@sima-palette/ui/dock';

/**
 * A camera's panel. An app's would show the camera's video; this one names the camera on the muted
 * fill. Which camera is a signal input, which the dock sets from the panel's `inputs`.
 */
@Component({
  selector: 'app-camera-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `<p class="picture">{{ camera() }} camera</p>`,
})
export class CameraPanel {
  /** The camera shown. */
  readonly camera = input.required<string>();
}

/** The flight's status: a few facts. */
@Component({
  selector: 'app-status-panel',
  imports: [NeatDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <dl neatDetails>
      <dt>Mission</dt>
      <dd>Survey 3</dd>
      <dt>Battery</dt>
      <dd>82 %</dd>
      <dt>Altitude</dt>
      <dd>40 m</dd>
    </dl>
  `,
})
export class StatusPanel {}

/** The flight's events, oldest first. */
@Component({
  selector: 'app-log-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <ol class="log">
      <li><time>12:00:04</time> Took off</li>
      <li><time>12:00:31</time> Reached 40 m</li>
      <li><time>12:01:12</time> Started the survey</li>
    </ol>
  `,
})
export class LogPanel {}

/** The examples' panel components, by panel type. */
export const PANEL_TYPES: NeatDockPanelTypes = {
  camera: CameraPanel,
  status: StatusPanel,
  log: LogPanel,
};

/** The examples' panels: two cameras of one panel type, with different inputs, and two more. */
export const DOWN: NeatDockPanel = {
  id: 'down',
  title: 'Down camera',
  type: 'camera',
  inputs: { camera: 'Down' },
};
export const FRONT: NeatDockPanel = {
  id: 'front',
  title: 'Front camera',
  type: 'camera',
  inputs: { camera: 'Front' },
};
export const STATUS: NeatDockPanel = { id: 'status', title: 'Status', type: 'status' };
export const LOG: NeatDockPanel = { id: 'log', title: 'Log', type: 'log' };

/** The panels the examples' Panels menu offers, each with its text there. */
export const ENTRIES: readonly NeatDockEntry[] = [
  { ...DOWN, label: 'Camera ▸ Down' },
  { ...FRONT, label: 'Camera ▸ Front' },
  { ...STATUS, label: 'Status' },
  { ...LOG, label: 'Log' },
];
```

`dock.example.css`

```css
/*
 * A dock fills its container, so the examples give it a height; on an app's page it fills the
 * page's body instead (`<neat-page padding="none" scroll="none">`).
 */
neat-dock {
  height: 24rem;
}

/* The Panels menu at the end of a row above the dock, where a page keeps its controls. */
.controls {
  display: flex;
  justify-content: flex-end;
  margin-block-end: var(--neat-space-2);
}
```

</details>

### Menu entries

The Panels menu (`neat-dock-menu`) lists the panels the app offers (`entries`), with a check mark beside each open one. Two entries are one camera panel type with different inputs: the down camera is open, the front camera is not.

Choose Camera ▸ Front to open it, or an open panel to bring it to the front. Reset layout brings back the default layout.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/dock/entries.dark.webp">
<img src="../images/dock/entries.light.webp" alt="Dock: Menu entries" width="900">
</picture>

<details>
<summary>Code</summary>

`2-entries.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatDock, NeatDockMenu, type NeatDockNode } from '@sima-palette/ui/dock';
import { DOWN, ENTRIES, PANEL_TYPES, STATUS } from './panels';

@Component({
  selector: 'app-menu-entries',
  imports: [NeatDock, NeatDockMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-entries.example.html',
  styleUrl: './dock.example.css',
})
export class MenuEntries {
  protected readonly types = PANEL_TYPES;
  protected readonly entries = ENTRIES;
  protected readonly layout: NeatDockNode = {
    row: [{ tabs: [DOWN] }, { tabs: [STATUS] }],
    shares: [2, 1],
  };
}
```

`2-entries.example.html`

```html
<div class="controls">
  <neat-dock-menu [dock]="dock" />
</div>
<neat-dock
  #dock="neatDock"
  label="Survey flight"
  [panelTypes]="types"
  [defaultLayout]="layout"
  [entries]="entries"
/>
```

`panels.ts`

```ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NeatDetails } from '@sima-palette/ui/details';
import type { NeatDockEntry, NeatDockPanel, NeatDockPanelTypes } from '@sima-palette/ui/dock';

/**
 * A camera's panel. An app's would show the camera's video; this one names the camera on the muted
 * fill. Which camera is a signal input, which the dock sets from the panel's `inputs`.
 */
@Component({
  selector: 'app-camera-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `<p class="picture">{{ camera() }} camera</p>`,
})
export class CameraPanel {
  /** The camera shown. */
  readonly camera = input.required<string>();
}

/** The flight's status: a few facts. */
@Component({
  selector: 'app-status-panel',
  imports: [NeatDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <dl neatDetails>
      <dt>Mission</dt>
      <dd>Survey 3</dd>
      <dt>Battery</dt>
      <dd>82 %</dd>
      <dt>Altitude</dt>
      <dd>40 m</dd>
    </dl>
  `,
})
export class StatusPanel {}

/** The flight's events, oldest first. */
@Component({
  selector: 'app-log-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <ol class="log">
      <li><time>12:00:04</time> Took off</li>
      <li><time>12:00:31</time> Reached 40 m</li>
      <li><time>12:01:12</time> Started the survey</li>
    </ol>
  `,
})
export class LogPanel {}

/** The examples' panel components, by panel type. */
export const PANEL_TYPES: NeatDockPanelTypes = {
  camera: CameraPanel,
  status: StatusPanel,
  log: LogPanel,
};

/** The examples' panels: two cameras of one panel type, with different inputs, and two more. */
export const DOWN: NeatDockPanel = {
  id: 'down',
  title: 'Down camera',
  type: 'camera',
  inputs: { camera: 'Down' },
};
export const FRONT: NeatDockPanel = {
  id: 'front',
  title: 'Front camera',
  type: 'camera',
  inputs: { camera: 'Front' },
};
export const STATUS: NeatDockPanel = { id: 'status', title: 'Status', type: 'status' };
export const LOG: NeatDockPanel = { id: 'log', title: 'Log', type: 'log' };

/** The panels the examples' Panels menu offers, each with its text there. */
export const ENTRIES: readonly NeatDockEntry[] = [
  { ...DOWN, label: 'Camera ▸ Down' },
  { ...FRONT, label: 'Camera ▸ Front' },
  { ...STATUS, label: 'Status' },
  { ...LOG, label: 'Log' },
];
```

`dock.example.css`

```css
/*
 * A dock fills its container, so the examples give it a height; on an app's page it fills the
 * page's body instead (`<neat-page padding="none" scroll="none">`).
 */
neat-dock {
  height: 24rem;
}

/* The Panels menu at the end of a row above the dock, where a page keeps its controls. */
.controls {
  display: flex;
  justify-content: flex-end;
  margin-block-end: var(--neat-space-2);
}
```

</details>

### Saved layout

A dock with a `storageKey` keeps its layout in the browser: rearrange the panels, open or close some, then reload the page, and the dock starts from the layout you left. Reset layout, in the Panels menu, brings back the default layout.

<details>
<summary>Code</summary>

`3-kept.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatDock, NeatDockMenu, type NeatDockNode } from '@sima-palette/ui/dock';
import { DOWN, ENTRIES, FRONT, LOG, PANEL_TYPES, STATUS } from './panels';

@Component({
  selector: 'app-saved-layout',
  imports: [NeatDock, NeatDockMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-kept.example.html',
  styleUrl: './dock.example.css',
})
export class SavedLayout {
  protected readonly types = PANEL_TYPES;
  protected readonly entries = ENTRIES;
  protected readonly layout: NeatDockNode = {
    row: [{ tabs: [DOWN, FRONT] }, { column: [{ tabs: [STATUS] }, { tabs: [LOG] }] }],
    shares: [2, 1],
  };
}
```

`3-kept.example.html`

```html
<div class="controls">
  <neat-dock-menu [dock]="dock" />
</div>
<neat-dock
  #dock="neatDock"
  label="Survey flight"
  storageKey="neat-ui-showcase:dock-layout"
  [panelTypes]="types"
  [defaultLayout]="layout"
  [entries]="entries"
/>
```

`panels.ts`

```ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NeatDetails } from '@sima-palette/ui/details';
import type { NeatDockEntry, NeatDockPanel, NeatDockPanelTypes } from '@sima-palette/ui/dock';

/**
 * A camera's panel. An app's would show the camera's video; this one names the camera on the muted
 * fill. Which camera is a signal input, which the dock sets from the panel's `inputs`.
 */
@Component({
  selector: 'app-camera-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `<p class="picture">{{ camera() }} camera</p>`,
})
export class CameraPanel {
  /** The camera shown. */
  readonly camera = input.required<string>();
}

/** The flight's status: a few facts. */
@Component({
  selector: 'app-status-panel',
  imports: [NeatDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <dl neatDetails>
      <dt>Mission</dt>
      <dd>Survey 3</dd>
      <dt>Battery</dt>
      <dd>82 %</dd>
      <dt>Altitude</dt>
      <dd>40 m</dd>
    </dl>
  `,
})
export class StatusPanel {}

/** The flight's events, oldest first. */
@Component({
  selector: 'app-log-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <ol class="log">
      <li><time>12:00:04</time> Took off</li>
      <li><time>12:00:31</time> Reached 40 m</li>
      <li><time>12:01:12</time> Started the survey</li>
    </ol>
  `,
})
export class LogPanel {}

/** The examples' panel components, by panel type. */
export const PANEL_TYPES: NeatDockPanelTypes = {
  camera: CameraPanel,
  status: StatusPanel,
  log: LogPanel,
};

/** The examples' panels: two cameras of one panel type, with different inputs, and two more. */
export const DOWN: NeatDockPanel = {
  id: 'down',
  title: 'Down camera',
  type: 'camera',
  inputs: { camera: 'Down' },
};
export const FRONT: NeatDockPanel = {
  id: 'front',
  title: 'Front camera',
  type: 'camera',
  inputs: { camera: 'Front' },
};
export const STATUS: NeatDockPanel = { id: 'status', title: 'Status', type: 'status' };
export const LOG: NeatDockPanel = { id: 'log', title: 'Log', type: 'log' };

/** The panels the examples' Panels menu offers, each with its text there. */
export const ENTRIES: readonly NeatDockEntry[] = [
  { ...DOWN, label: 'Camera ▸ Down' },
  { ...FRONT, label: 'Camera ▸ Front' },
  { ...STATUS, label: 'Status' },
  { ...LOG, label: 'Log' },
];
```

`dock.example.css`

```css
/*
 * A dock fills its container, so the examples give it a height; on an app's page it fills the
 * page's body instead (`<neat-page padding="none" scroll="none">`).
 */
neat-dock {
  height: 24rem;
}

/* The Panels menu at the end of a row above the dock, where a page keeps its controls. */
.controls {
  display: flex;
  justify-content: flex-end;
  margin-block-end: var(--neat-space-2);
}
```

</details>

## API

### `NeatDock`

Component from `@sima-palette/ui/dock`, selector `neat-dock`, exported as `neatDock`.

```ts
readonly types: NeatDockPanelTypes = { camera: CameraPanel, status: StatusPanel };
readonly layout: NeatDockNode = {
  row: [
    { tabs: [{ id: 'down', title: 'Down', type: 'camera', inputs: { camera: 'down' } }] },
    { tabs: [{ id: 'status', title: 'Status', type: 'status' }] },
  ],
  shares: [3, 1],
};
```

For a desktop page of several views the user arranges to the task at hand, as in an editor: a camera beside a map beside a log. Each panel is a component of the app's, named by its panel type in `panelTypes`, with its inputs set through `setInput`, so signal inputs take them. The dock starts from `defaultLayout`. A panel's box is its group's content area, which scrolls what overflows; a component that should fill it (a video, a map) sets `:host { display: block; height: 100% }`.

The user arranges the panels by dragging their tabs with the pointer: onto another group's tabs, or to an edge of a group or of the dock to split it. Panels do not move by keyboard yet; the tabs, their buttons and the Panels menu work from the keyboard. Each tab has its close button ("Close Camera"), and Delete or Backspace closes the focused tab. A panel with `closable: false` has no close button, Delete and Backspace leave it open, and `reset()` keeps it open, so the user cannot close it. Each group's header ends in two buttons: "Float" puts the group in a window over the dock, as large as it was in the grid where the dock holds that, and "Maximize" lets it fill the dock until "Restore". A floating group has only "Dock", which puts it back at the dock's right edge, not where it came from; it has no "Maximize". Pop-out windows (a group in a browser window of its own) are not offered. A group dragged by its header shows its front panel's title under the pointer, and how many more it holds ("Camera +2").

The dock is a desktop part: on a narrow screen (below 48rem) it does nothing different. Its look comes with the kit's stylesheet; an app imports no stylesheet of dockview's.

The app offers panels through `entries`, which the dock's Panels menu (`neat-dock-menu`, placed where the page keeps its controls) lists with "Reset layout". Several entries may share a panel type with different inputs ("Camera ▸ down", "Camera ▸ front"). The entries only fill the menu: the app may change them at any time, and no panel closes because its entry is gone. Once every panel is closed, the dock says so, and, where it has entries, that the Panels menu opens them again.

With a `storageKey`, the dock keeps its layout in the browser's `localStorage` under that key whenever it changes, and starts from it on the next visit; `reset()` brings back `defaultLayout`. A kept panel keeps its panel type, inputs and `closable`, so it comes back whether or not the app offers it at the moment. A kept panel of a panel type the app no longer has, or with an input its component no longer declares, is left out; a kept layout that cannot be read, or of which no panel is left, gives way to `defaultLayout`. What the dock cannot tell from outside, such as a new required input or a value that now means something else, is the app's to handle: a release that changes a panel type's inputs so that kept panels no longer fit changes `storageKey`, so the layouts kept before are not read. Where the browser keeps nothing (storage disabled or full), the dock works the same and starts from `defaultLayout` each time. Two docks need two keys.

The dock fills its container, which gives it its size: a page's body with `padding="none"` and `scroll="none"` (`<neat-page padding="none" scroll="none">`), or any box with a height of its own. It is a region named by `label`.

Each group's tabs control one tab panel, which shows the group's front panel and is named by its front tab, so a page or a test reaches a panel's content from its tab: through the tab's `aria-controls`, or as the tab panel named by the panel's title (Playwright's `getByRole('tabpanel', { name: 'Camera' })`). A panel behind another tab is taken out of the document until its tab comes to the front; its component lives on, and the panel comes back scrolled where it was, after a move or a float too.

In dev mode, a mistake in what the app gives the dock throws an error that starts with `neat-dock:`: a default layout with a panel id twice or `shares` that do not fit its children, a panel (in `defaultLayout`, `entries` or `open()`) of a panel type `panelTypes` lacks or with an input its component does not declare, two entries of one id. Outside dev mode the dock leaves the bad part out and shows the rest; `shares` that do not fit are shared equally.

**Inputs**

- **`panelTypes`** `NeatDockPanelTypes`, required

  The app's panel components, by panel type.

- **`defaultLayout`** `NeatDockNode`, required

  The layout the dock starts from, and that `reset()` brings back. A panel id named twice, a panel the dock cannot show or `shares` that do not fit throw in dev mode; otherwise the dock leaves the panel out, or shares equally.

- **`label`** `string`, required

  The dock region's accessible name ("Live view").

- **`entries`** `readonly NeatDockEntry[]`, default `[]`

  The panels the Panels menu (`neat-dock-menu`) offers, in the order it lists them. Changing them closes no panel. An entry the dock cannot show (a panel type it lacks, an input its component does not declare), or a second entry of one id, throws in dev mode; otherwise the menu leaves it out.

- **`storageKey`** `string`

  Where the dock keeps its layout in the browser (`localStorage`), read at its first render; without one, it keeps none. Change it in the release that changes a panel type's inputs so that kept panels no longer fit (a new required input, a value of another meaning): the layouts kept under the old key are then not read.

**Properties**

- **`openPanels`** `Signal<readonly NeatDockPanel[]>`

  The open panels, in the order they were opened.

**Methods**

- **`open`**

  ```ts
  open(panel: NeatDockPanel): void
  ```

  Opens the panel as a new tab of the active group (a new group if there is none), or brings it to the front if a panel of its id is open. A panel the dock cannot show (a panel type it lacks, an input its component does not declare) throws in dev mode, and is not opened otherwise. Asked before the dock's first render (from an `ngAfterViewInit`, say), it is done right after it, once the dock holds its first layout. Called from the app's effect, it neither makes the effect depend on the dock's state nor runs the dock's work inside it.

- **`reset`**

  ```ts
  reset(): void
  ```

  Replaces the layout with `defaultLayout`, keeping open the panels that cannot be closed (`closable: false`): one the default layout lacks opens again as `open()` opens it. Asked before the dock's first render, it is done right after it, in order with `open()`. Called from the app's effect, it neither makes the effect depend on the dock's state nor runs the dock's work inside it.

### `NeatDockMenu`

Component from `@sima-palette/ui/dock`, selector `neat-dock-menu`.

A dock's Panels menu: the panels the app offers, and "Reset layout".

```html
<neat-dock #dock="neatDock" label="Live view" [panelTypes]="types" [defaultLayout]="layout"
  [entries]="entries" />
<neat-dock-menu [dock]="dock" />
```

Put it where the page keeps its controls, such as its toolbar. It is the kit's small text button "Panels", which opens a `neat-popover` named "Panels" lined up with its end. The menu lists the dock's `entries` in their order, each by its `label`, with a check mark beside an entry whose panel is open (", open" in its accessible name). Choosing one opens its panel, or brings it to the front where it is open: the menu never closes a panel, and a panel that cannot be closed (`closable: false`) stays open once opened.

The dock keeps the panels open whatever the entries become: the app may change them at any time (when what it shows changes). An open panel without an entry is listed below the entries, by its tab's title and checked as the open entries are, so it can be found; choosing it brings it to the front. An entry the dock cannot show (a panel type it lacks, an input its component does not declare), or a second entry of one id, throws in dev mode and is left out otherwise. The last row, "Reset layout", calls the dock's `reset()`. Choosing any row closes the menu.

**Inputs**

- **`dock`** `NeatDock`, required

  The dock the menu acts on: `<neat-dock #dock="neatDock">`.

### `NeatDockPanel`

Interface from `@sima-palette/ui/dock`.

One panel of a dock: a component of the app's, shown as a tab of a group. Its `id` is stable and unique in the dock, since it names the panel in a layout: a panel opened again with the same id comes to the front instead of opening twice.

**Members**

- **`id`** `string`

  Names the panel in the dock and in its layout; unique in the dock.

- **`title`** `string`

  The tab's text.

- **`type`** `string`

  The panel type: a key of the dock's `panelTypes`, which names the component shown.

- **`inputs`** `Readonly<Record<string, NeatDockInputValue>>`, optional

  The component's inputs, by input name, set with `setInput`, so signal inputs (`input()`, `input.required()`) take them.

- **`closable`** `boolean`, optional

  Whether the user can close the panel; it can when this is absent. A panel with `closable: false` has no close button and cannot be closed by the user (Delete or Backspace on its tab does nothing either); it can still be moved, tabbed and floated.

### `NeatDockEntry`

Interface from `@sima-palette/ui/dock`.

A menu entry: a panel the dock's Panels menu offers, with its text there ("Camera ▸ down").

**Members**

- **`label`** `string`

  The menu's text for the panel.

### `NeatDockNode`

Type from `@sima-palette/ui/dock`.

A dock's default layout: rows and columns of groups, each group a list of tabs.

```ts
const layout: NeatDockNode = {
  row: [{ tabs: [camera, map] }, { column: [{ tabs: [status] }, { tabs: [log] }] }],
  shares: [3, 2],
};
```

A `row` places its children side by side, a `column` one over another. Their `shares` are the children's relative sizes, one positive number for each child (`[3, 2]`: 60 % and 40 %); without them the children share equally. A `tabs` is a group, its panels its tabs, the first in front.

```ts
type NeatDockNode = | { readonly row: readonly NeatDockNode[]; readonly shares?: readonly number[] }
  | { readonly column: readonly NeatDockNode[]; readonly shares?: readonly number[] }
  | { readonly tabs: readonly NeatDockPanel[] }
```

### `NeatDockPanelTypes`

Type from `@sima-palette/ui/dock`.

The app's panel components, by panel type: `{ camera: CameraPanel, status: StatusPanel }`. A panel names its component by the key ([`NeatDockPanel.type`](../layout/dock.md#neatdockpanel)). A component that should fill its panel's box sets `:host { display: block; height: 100% }`.

```ts
type NeatDockPanelTypes = Readonly<Record<string, Type<unknown>>>
```

### `NeatDockInputValue`

Type from `@sima-palette/ui/dock`.

A value a panel's input may take. The dock keeps a panel's inputs in its layout, which is plain JSON, so only a string, a number, a boolean or null fits.

```ts
type NeatDockInputValue = string | number | boolean | null
```
