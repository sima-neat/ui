import {
  type GroupviewPanelState,
  Orientation,
  type SerializedDockview,
  type SerializedGridObject,
} from 'dockview-core';
import { isDevMode } from '@angular/core';
import type { NeatDockInputValue, NeatDockNode, NeatDockPanel } from './dock-model';

/**
 * What a panel carries inside dockview (its `params`): its panel type, its inputs and whether it
 * can be closed, each as the app gave it, so that dockview's layout JSON holds all a panel needs
 * to be shown again.
 */
export interface PanelParams {
  readonly type: string;
  readonly inputs?: Readonly<Record<string, NeatDockInputValue>>;
  readonly closable?: boolean;
}

/** A panel's options for dockview's `addPanel`, and its state in dockview's layout JSON. */
export function panelOptions(panel: NeatDockPanel) {
  const { id, title, type, inputs, closable } = panel;
  const params: PanelParams = {
    type,
    ...(inputs ? { inputs } : {}),
    ...(closable === undefined ? {} : { closable }),
  };
  return { id, title, component: type, params };
}

/**
 * A panel's `params` as the dock writes them, read from dockview, or undefined where they are not
 * (an older or hand-edited saved layout): a `type` that is not a string, `inputs` that are not
 * values by name, or a `closable` that is not a boolean.
 */
export function paramsOf(params: unknown): PanelParams | undefined {
  if (!isRecord(params)) return undefined;
  const { type, inputs, closable } = params;
  if (typeof type !== 'string') return undefined;
  if (inputs !== undefined && !(isRecord(inputs) && Object.values(inputs).every(isInputValue))) {
    return undefined;
  }
  if (closable !== undefined && typeof closable !== 'boolean') return undefined;
  return {
    type,
    ...(inputs ? { inputs: inputs as Record<string, NeatDockInputValue> } : {}),
    ...(closable === undefined ? {} : { closable }),
  };
}

/** Whether `value` is a plain JSON object: not null, and not an array. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInputValue(value: unknown): value is NeatDockInputValue {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value);
}

/**
 * The panel a dockview panel shows, read back from its `params`; undefined where the params are
 * not the dock's (`paramsOf`).
 */
export function panelOf(panel: {
  readonly id: string;
  readonly title?: string;
  readonly params?: unknown;
}): NeatDockPanel | undefined {
  const params = paramsOf(panel.params);
  return params && { id: panel.id, title: panel.title ?? panel.id, ...params };
}

/** Whether the user may close a panel, from its `params`: unless the app said it may not. */
export function closableOf(params: unknown): boolean {
  return paramsOf(params)?.closable !== false;
}

/**
 * The size, in pixels, a layout is built and laid out at along a side the dock has no size on yet
 * (in jsdom, or while hidden): dockview scales the layout to the dock's size once it has one, so
 * only the proportions matter.
 */
export const NOMINAL_SIZE = 1000;

type GroupState =
  SerializedDockview['grid']['root'] extends SerializedGridObject<infer T> ? T : never;

/** A row or a column, as dockview's grid takes it: children side by side along `orientation`. */
interface Split {
  readonly orientation: Orientation;
  readonly children: readonly NeatDockNode[];
  /** Each child's share, one positive number for each. */
  readonly shares: readonly number[];
}

/**
 * The split a row or a column is. Its `shares` must be one positive number for each child: where
 * they are not, the split throws in dev mode (`strict`), and its children share equally otherwise.
 */
function splitOf(node: Exclude<NeatDockNode, { tabs: unknown }>, strict: boolean): Split {
  const [kind, orientation, children] =
    'row' in node
      ? (['row', Orientation.HORIZONTAL, node.row] as const)
      : (['column', Orientation.VERTICAL, node.column] as const);
  const equal = children.map(() => 1);
  const { shares = equal } = node;
  if (shares.length === children.length && shares.every((share) => share > 0 && share < Infinity)) {
    return { orientation, children, shares };
  }
  if (strict) {
    throw new Error(
      `neat-dock: a ${kind}'s shares must be one positive number for each of its ` +
        `${children.length} children, not [${shares.join(', ')}]`,
    );
  }
  return { orientation, children, shares: equal };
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
function parts(split: Split, strict: boolean): Part[] {
  const total = split.shares.reduce((sum, share) => sum + share, 0);
  return split.children.flatMap((child, index): Part[] => {
    const fraction = split.shares[index] / total;
    if ('tabs' in child) return [{ fraction, tabs: child.tabs }];
    const inner = splitOf(child, strict);
    if (inner.orientation !== split.orientation) return [{ fraction, split: inner }];
    return parts(inner, strict).map((part) => ({ ...part, fraction: part.fraction * fraction }));
  });
}

/**
 * The layout JSON dockview's `fromJSON` takes for a `NeatDockNode`, laid out at `width` by
 * `height` (the dock's size, or a nominal one where it has none). Each group's first panel is in
 * front, and the first group is the active one. What is wrong in the layout (shares that are not
 * one positive number for each child, a panel id named twice) throws in dev mode (`strict`);
 * otherwise those children share equally, and a panel whose id is taken already is left out.
 */
export function dockviewLayout(
  root: NeatDockNode,
  width: number,
  height: number,
  strict = isDevMode(),
): SerializedDockview {
  const panels: Record<string, GroupviewPanelState> = {};
  let groups = 0;

  const group = (
    tabs: readonly NeatDockPanel[],
    size: number,
  ): SerializedGridObject<GroupState> => {
    const views: string[] = [];
    for (const panel of tabs) {
      const { id, title, component, params } = panelOptions(panel);
      if (Object.hasOwn(panels, id)) {
        if (strict) throw new Error(`neat-dock: the default layout has the panel id "${id}" twice`);
        continue;
      }
      panels[id] = { id, title, contentComponent: component, params: { ...params } };
      views.push(id);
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
    data: parts(split, strict).map((part) =>
      'tabs' in part
        ? group(part.tabs, part.fraction * length)
        : branch(part.split, part.fraction * length, size),
    ),
  });

  // dockview's grid is a split at its root: a lone group is a row of one.
  const top: Split =
    'tabs' in root
      ? { orientation: Orientation.HORIZONTAL, children: [root], shares: [1] }
      : splitOf(root, strict);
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
