/*
 * What jsdom lacks of the browsers the kit runs in, filled in once before every spec of the
 * workspace (`setupFiles` of each test target in angular.json), so no spec stubs it again.
 *
 * ResizeObserver: an observer that never reports, since jsdom lays nothing out. A part that waits
 * for its first size then stays as it is before one, as in a browser before layout. A spec whose
 * part needs a size stands in its own observer with `vi.stubGlobal('ResizeObserver', …)`, which
 * replaces this one for that spec, and `vi.unstubAllGlobals()` brings this one back.
 *
 * document.elementFromPoint: finds nothing, since nothing is laid out. A spec that needs a hit
 * stubs it with `vi.spyOn(document, 'elementFromPoint')`.
 */

class NoResizeObserver implements ResizeObserver {
  observe = (): void => undefined;
  unobserve = (): void => undefined;
  disconnect = (): void => undefined;
}

globalThis.ResizeObserver ??= NoResizeObserver;
document.elementFromPoint ??= (): Element | null => null;
