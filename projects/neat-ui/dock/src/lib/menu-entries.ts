import type { NeatDockEntry, NeatDockPanelTypes } from './dock-model';
import { checkPanel } from './panel-renderer';

/**
 * The entries a dock's Panels menu lists: each that `types` can show (`checkPanel`), and of
 * entries sharing an id the first, since an id names one panel. Where an entry is wrong it throws
 * (`neat-dock: …`) when `strict`, as the dock is in dev mode, so a mistake shows when the app sets
 * the entries rather than when the user chooses one; otherwise the entry is left out.
 */
export function menuEntriesOf(
  entries: readonly NeatDockEntry[],
  types: NeatDockPanelTypes,
  strict: boolean,
): NeatDockEntry[] {
  const ids = new Set<string>();
  return entries.filter((entry) => {
    if (ids.has(entry.id)) {
      if (strict) throw new Error(`neat-dock: two entries have the id "${entry.id}"`);
      return false;
    }
    ids.add(entry.id);
    return checkPanel(types, entry, strict);
  });
}
