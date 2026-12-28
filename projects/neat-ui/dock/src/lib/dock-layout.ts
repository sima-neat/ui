import {
  type GroupviewPanelState,
  Orientation,
  type SerializedDockview,
  type SerializedGridObject,
} from 'dockview-core';
import type { NeatDockInputValue, NeatDockNode, NeatDockPanel } from './dock-model';

/**
 * What a panel carries inside dockview (its `params`): its panel type and its inputs, so that
 * dockview's layout JSON holds all a panel needs to be shown again.
 */
export interface PanelParams {
  readonly type: string;
  readonly inputs: Readonly<Record<string, NeatDockInputValue>>;
}

/** A panel's options for dockview's `addPanel`, and its state in dockview's layout JSON. */
export function panelOptions(panel: NeatDockPanel) {
  const params: PanelParams = { type: panel.type, inputs: panel.inputs ?? {} };
  return { id: panel.id, title: panel.title, component: panel.type, params };
}

/** The panel a dockview panel shows, read back from its `params`. */
export function panelOf(panel: {
  readonly id: string;
  readonly title?: string;
  readonly params?: object;
}): NeatDockPanel {
  const { type, inputs } = panel.params as PanelParams;
  return { id: panel.id, title: panel.title ?? panel.id, type, inputs };
}

/**
 * The size, in pixels, a layout is built at along a side the dock has no size on yet (in jsdom,
 * or while hidden): dockview scales the layout to the dock's size once it has one, so only the
 * proportions matter.
 */
const NOMINAL_SIZE = 1000;

type GroupState =
  SerializedDockview['grid']['root'] extends SerializedGridObject<infer T> ? T : never;

/** A row or a column, as dockview's grid takes it: children side by side along `orientation`. */
interface Split {
  readonly orientation: Orientation;
  readonly children: readonly NeatDockNode[];
  readonly shares?: readonly number[];
}

function splitOf(node: Exclude<NeatDockNode, { tabs: unknown }>): Split {
  return 'row' in node
    ? { orientation: Orientation.HORIZONTAL, children: node.row, shares: node.shares }
    : { orientation: Orientation.VERTICAL, children: node.column, shares: node.shares };
}

/** A split's child as dockview's grid takes it: a group, or a split of the other orientation. */
type Part =
  | { readonly fraction: number; readonly tabs: readonly NeatDockPanel[] }
  | { readonly fraction: number; readonly split: Split };

/**
 * A split's children with the fraction of its length each takes. A child split of the same
 * orientation (a row in a row) is spliced in with its own children, since dockview's grid
 * alternates rows and columns from one level to the next.
 */
function parts(split: Split): Part[] {
  const shares = split.children.map((_, index) => split.shares?.[index] ?? 1);
  const total = shares.reduce((sum, share) => sum + share, 0);
  return split.children.flatMap((child, index): Part[] => {
    const fraction = shares[index] / total;
    if ('tabs' in child) return [{ fraction, tabs: child.tabs }];
    const inner = splitOf(child);
    if (inner.orientation !== split.orientation) return [{ fraction, split: inner }];
    return parts(inner).map((part) => ({ ...part, fraction: part.fraction * fraction }));
  });
}

/**
 * The layout JSON dockview's `fromJSON` takes for a `NeatDockNode`, laid out at `width` by
 * `height` (the dock's size, or a nominal one where it has none). Each group's first panel is in
 * front, and the first group is the active one.
 */
export function dockviewLayout(
  root: NeatDockNode,
  width: number,
  height: number,
): SerializedDockview {
  const panels: Record<string, GroupviewPanelState> = {};
  let groups = 0;

  const group = (
    tabs: readonly NeatDockPanel[],
    size: number,
  ): SerializedGridObject<GroupState> => {
    const views = tabs.map((panel) => panel.id);
    for (const panel of tabs) {
      const { id, title, component, params } = panelOptions(panel);
      panels[id] = { id, title, contentComponent: component, params: { ...params } };
    }
    return { type: 'leaf', size, data: { id: String(++groups), views, activeView: views[0] } };
  };

  /** `size` is the split's extent across its orientation, `length` along it. */
  const branch = (
    split: Split,
    size: number,
    length: number,
  ): SerializedGridObject<GroupState> => ({
    type: 'branch',
    size,
    data: parts(split).map((part) =>
      'tabs' in part
        ? group(part.tabs, part.fraction * length)
        : branch(part.split, part.fraction * length, size),
    ),
  });

  // dockview's grid is a split at its root: a lone group is a row of one.
  const top: Split =
    'tabs' in root ? { orientation: Orientation.HORIZONTAL, children: [root] } : splitOf(root);
  const w = width || NOMINAL_SIZE;
  const h = height || NOMINAL_SIZE;
  const [length, across] = top.orientation === Orientation.HORIZONTAL ? [w, h] : [h, w];
  const grid = {
    root: branch(top, across, length),
    width: w,
    height: h,
    orientation: top.orientation,
  };
  return { grid, panels, activeGroup: groups ? '1' : undefined };
}
