import { neatStoredSignal } from '@sima-palette/ui';
import type { SerializedDockview } from 'dockview-core';

/** The version of the format a dock keeps its layout in. A layout of another is not read. */
const VERSION = 1;

/** A dock's layout as it keeps it: dockview's layout JSON, with the format's version. */
export interface SavedLayout {
  readonly version: typeof VERSION;
  readonly layout: SerializedDockview;
}

/**
 * The saved layout in what `localStorage` holds, or undefined where it holds none of this
 * version. Only the format is checked here: what is inside `layout` is dockview's to read, and
 * the dock falls back to its default where dockview cannot. Pop-out groups are left out, panels
 * and all: the dock never opens a window of its own, and only a hand-edited layout has them.
 */
export function savedLayoutOf(stored: unknown): SavedLayout | undefined {
  if (typeof stored !== 'object' || stored === null) return undefined;
  const { version, layout } = stored as Record<string, unknown>;
  if (version !== VERSION) return undefined;
  if (typeof layout !== 'object' || layout === null || Array.isArray(layout)) return undefined;
  const docked: SerializedDockview = { ...(layout as SerializedDockview) };
  delete docked.popoutGroups;
  return { version, layout: docked };
}

/** Where a dock keeps its layout. */
export interface LayoutStore {
  /** The layout kept when the store was made; undefined where none is, or it cannot be read. */
  readonly saved: SerializedDockview | undefined;
  /** Keeps `layout` in place of the one kept; nothing where storage refuses. */
  save(layout: SerializedDockview): void;
}

/**
 * The layout a dock keeps in `localStorage[key]`, as `{ "version": 1, "layout": … }`. Storage
 * that is missing, refuses or is full never throws: the dock then keeps nothing.
 */
export function layoutStore(key: string): LayoutStore {
  const stored = neatStoredSignal<SavedLayout | undefined>(key, undefined, savedLayoutOf);
  return {
    saved: stored()?.layout,
    save: (layout) => stored.set({ version: VERSION, layout }),
  };
}
