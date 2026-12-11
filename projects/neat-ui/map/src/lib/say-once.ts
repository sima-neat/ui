import { isDevMode } from '@angular/core';

/**
 * Says `words` in dev mode, as the map's word about data it draws as nothing, unless `said` (one
 * map's record, kept for its life) holds `key` already: a problem a live frame repeats is said
 * once, never thrown for.
 */
export function sayOnce(said: Set<string>, key: string, words: string): void {
  if (!isDevMode() || said.has(key)) return;
  said.add(key);
  console.warn(`neat-map: ${words}`);
}

/** The words for a label's color that does not resolve to numbers, which a grid and points need. */
export const unresolvedColor = (color: string): string =>
  `its label’s color (${color}) does not resolve to numbers`;
