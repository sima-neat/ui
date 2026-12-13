/*
 * How a view that draws objects (the bird's-eye view, the map) knows an object across frames, for
 * its `hovered`, its `activated` and the map's `follow`: by its `id`, or by its index in the
 * frame's objects where it has none. One rule, so that both views read an app's ids alike.
 * Internal to the kit; the primary exports it `ɵ` for the entries.
 */

/**
 * The index of the object `id` names, or -1 for none: the first object whose `id` it is, else, for
 * a number, the object at that index if that object has no `id` of its own. An id that repeats
 * names the first object that has it.
 */
export function objectIndex(
  objects: readonly { readonly id?: string | number }[],
  id: string | number | null,
): number {
  if (id === null) return -1;
  const byId = objects.findIndex((object) => object.id === id);
  if (byId >= 0) return byId;
  return typeof id === 'number' && id in objects && objects[id].id === undefined ? id : -1;
}
