/** How big a synthetic load is, in the objects and points the pages feed a view. */
export interface LoadSize {
  readonly objects: number;
  readonly points: number;
}

/** A page's query, as the router gives it. */
export interface LoadQuery {
  get(name: string): string | null;
}

/**
 * The load's size from a page's query (`objects`, `points`): a count that is a whole number from 0
 * up is taken, anything else, or nothing, is the default's.
 */
export function loadSizeOf(query: LoadQuery, defaults: LoadSize): LoadSize {
  const count = (name: keyof LoadSize): number => {
    const value = Number(query.get(name) ?? Number.NaN);
    return Number.isInteger(value) && value >= 0 ? value : defaults[name];
  };
  return { objects: count('objects'), points: count('points') };
}
