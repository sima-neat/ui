import type { Type } from '@angular/core';

/**
 * A value a panel's input may take. The dock keeps a panel's inputs in its layout, which is
 * plain JSON, so only a string, a number, a boolean or null fits.
 */
export type NeatDockInputValue = string | number | boolean | null;

/**
 * The app's panel components, by panel type: `{ camera: CameraPanel, status: StatusPanel }`. A
 * panel names its component by the key (`NeatDockPanel.type`). A component that should fill its
 * panel's box sets `:host { display: block; height: 100% }`.
 */
export type NeatDockPanelTypes = Readonly<Record<string, Type<unknown>>>;

/**
 * One panel of a dock: a component of the app's, shown as a tab of a group. Its `id` is stable
 * and unique in the dock, since it names the panel in a layout: a panel opened again with the same
 * id comes to the front instead of opening twice.
 */
export interface NeatDockPanel {
  /** Names the panel in the dock and in its layout; unique in the dock. */
  readonly id: string;
  /** The tab's text. */
  readonly title: string;
  /** The panel type: a key of the dock's `panelTypes`, which names the component shown. */
  readonly type: string;
  /**
   * The component's inputs, by input name, set with `setInput`, so signal inputs (`input()`,
   * `input.required()`) take them.
   */
  readonly inputs?: Readonly<Record<string, NeatDockInputValue>>;
  /**
   * Whether the user can close the panel; it can when this is absent. A panel with
   * `closable: false` has no close button and cannot be closed by the user (Delete or Backspace on
   * its tab does nothing either); it can still be moved, tabbed and floated.
   */
  readonly closable?: boolean;
}

/** A menu entry: a panel the dock's Panels menu offers, with its text there ("Camera ▸ down"). */
export interface NeatDockEntry extends NeatDockPanel {
  /** The menu's text for the panel. */
  readonly label: string;
}

/**
 * A dock's default layout: rows and columns of groups, each group a list of tabs.
 *
 * ```ts
 * const layout: NeatDockNode = {
 *   row: [{ tabs: [camera, map] }, { column: [{ tabs: [status] }, { tabs: [log] }] }],
 *   shares: [3, 2],
 * };
 * ```
 *
 * A `row` places its children side by side, a `column` one over another. Their `shares` are the
 * children's relative sizes, one positive number for each child (`[3, 2]`: 60 % and 40 %); without
 * them the children share equally. A `tabs` is a group, its panels its tabs, the first in front.
 */
export type NeatDockNode =
  | { readonly row: readonly NeatDockNode[]; readonly shares?: readonly number[] }
  | { readonly column: readonly NeatDockNode[]; readonly shares?: readonly number[] }
  | { readonly tabs: readonly NeatDockPanel[] };
