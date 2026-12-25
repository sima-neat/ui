/*
 * What the chat parts' specs share: a frame clock they step by hand, and taps on suggestions by
 * keys or by pointer, as a browser sends them. Internal, for specs only.
 */

/** A frame clock the spec steps: `frame(ms)` moves time on and runs the frames requested. */
export function steppedFrames() {
  let now = 1000;
  let next = 1;
  let queued = new Map<number, () => void>();
  return {
    now: () => now,
    request(callback: () => void) {
      queued.set(next, callback);
      return next++;
    },
    cancel(handle: number) {
      queued.delete(handle);
    },
    /** Moves time on by `ms` and runs the frames requested before. */
    frame(ms = 16) {
      now += ms;
      const due = queued;
      queued = new Map();
      for (const callback of due.values()) callback();
    },
    /** Whether a frame is waiting. */
    pending: () => queued.size > 0,
  };
}

/**
 * Focuses `target` as the keyboard does: Tab, pressed where the focus was, then the focus
 * (jsdom's :focus-visible).
 */
export function tabTo(target: HTMLElement): void {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  target.focus();
}

/**
 * Enter on the focused `target`, as a browser sends it: keydown, the click it makes, keyup.
 * jsdom takes any click for the mouse's and drops :focus-visible, which a browser keeps for a
 * key's click; the keyup gives it back.
 */
export function pressEnter(target: HTMLElement): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  target.click();
  target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
}

/** A suggestion tapped from the keyboard: Tab to it, then Enter. */
export function tapByKeys(fixture: { detectChanges(): void }, target: HTMLButtonElement): void {
  tabTo(target);
  pressEnter(target);
  expect(target.matches(':focus-visible')).toBe(true);
  fixture.detectChanges();
}

/** A suggestion tapped with a finger or a mouse, which focuses the button too (Chrome, Android). */
export function tapByPointer(fixture: { detectChanges(): void }, target: HTMLButtonElement): void {
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  target.focus();
  expect(target.matches(':focus-visible')).toBe(false);
  target.click();
  fixture.detectChanges();
}
