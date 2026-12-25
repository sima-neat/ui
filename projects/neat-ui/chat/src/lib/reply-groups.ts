/*
 * What the chat parts that show quick replies share: the transcript under its messages and the
 * message box above its text. When two sets of replies are the same, how their coming is said, and
 * where the keyboard's focus goes when a group stops taking taps. Internal to the chat parts.
 */
import { InteractivityChecker } from '@angular/cdk/a11y';
import { DOCUMENT } from '@angular/common';
import { afterRenderEffect, effect, inject } from '@angular/core';
import { ɵtabbableAfter } from '@sima-palette/ui';
import type { NeatQuickReply } from './types';

/**
 * Whether two sets of quick replies are the same to the visitor: the same labels and images in the
 * same order. Their values are the app's and are not compared, so a copy of the same replies keeps
 * its chosen reply.
 */
export function sameReplies(a: readonly NeatQuickReply[], b: readonly NeatQuickReply[]): boolean {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((reply, i) => reply.label === b[i].label && reply.image === b[i].image))
  );
}

/** What the live region says of `count` quick replies that came: "3 suggestions". */
export function suggestionsSaid(count: number): string {
  return `${count} suggestion${count === 1 ? '' : 's'}`;
}

/**
 * Keeps the keyboard's focus when the quick replies under `host` stop taking taps (a reply chosen,
 * the app's say) or go (the app clears them, or a new set has no button where the focus was): a
 * disabled button drops the focus to the page's body, and a removed one takes it with it. The
 * focus goes on where Tab would go from the button: past a disabled group, or, for a button that
 * went, to what followed its group before it went; else to `fallback`. Only a keyboard's focus
 * (`:focus-visible`, as the browser judges it): a finger or a mouse that tapped a reply did not
 * come to type, and the message box focused after a tap would open a phone's keyboard, the typing
 * the reply was there to save.
 *
 * `groups` is read before the replies are drawn and after, so it is to change whenever their
 * groups may stop taking taps or go. `fallback`, a container of the replies, is also where the
 * host may have put a dropped focus itself; it is focused without a scroll, since the focus stays
 * inside it. Called in a component's constructor, where effects can be made.
 */
export function keepReplyFocus(
  host: HTMLElement,
  groups: () => unknown,
  fallback: () => HTMLElement | null = () => null,
): void {
  const document = inject(DOCUMENT);
  const interactivity = inject(InteractivityChecker);
  const tabbable = (element: HTMLElement) =>
    interactivity.isTabbable(element) && !interactivity.isDisabled(element);
  // Before the replies are drawn: did the keyboard put the focus on one, and what follows its
  // group, in case the button goes? A component's effect runs before its template, so the button
  // is still there and still takes taps.
  let focusedReply: HTMLButtonElement | null = null;
  let afterGroup: HTMLElement | null = null;
  effect(() => {
    groups();
    const active = document.activeElement;
    const group = active instanceof HTMLButtonElement ? active.closest('neat-quick-replies') : null;
    const keyboard = group !== null && host.contains(group) && active!.matches(':focus-visible');
    focusedReply = keyboard ? (active as HTMLButtonElement) : null;
    afterGroup = keyboard ? ɵtabbableAfter(document, interactivity, lastDescendant(group)) : null;
  });
  afterRenderEffect({
    write: () => {
      groups();
      const reply = focusedReply;
      const after = afterGroup;
      focusedReply = afterGroup = null;
      if (!reply || (reply.isConnected && !reply.disabled)) return;
      const container = fallback();
      const now = document.activeElement;
      // Left alone where the focus has gone on by itself.
      if (now !== reply && now !== document.body && now !== container) return;
      let next: HTMLElement | null = null;
      if (reply.isConnected) next = ɵtabbableAfter(document, interactivity, reply);
      // What followed the group may have changed with it (a box disabled with its text).
      else if (after?.isConnected) {
        next = tabbable(after) ? after : ɵtabbableAfter(document, interactivity, after);
      }
      // Scrolled into view, as Tab would scroll it: a keyboard user should see where they are.
      if (next) next.focus();
      else container?.focus({ preventScroll: true });
    },
  });
}

/** The last node in `node`'s subtree, so that what follows it in the page follows the subtree. */
function lastDescendant(node: Node): Node {
  let last = node;
  while (last.lastChild) last = last.lastChild;
  return last;
}
