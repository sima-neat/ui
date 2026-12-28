/*
 * What the chat parts that show suggestions share: the group itself, the transcript under its
 * messages and the message box above its text. When two sets of suggestions are the same, how their
 * coming is said, and where the keyboard's focus goes when a group stops taking taps. Internal to
 * the chat parts.
 */
import { InteractivityChecker } from '@angular/cdk/a11y';
import { DOCUMENT } from '@angular/common';
import { afterRenderEffect, effect, inject } from '@angular/core';
import { ɵtabbable, ɵtabbableAfter } from '@sima-palette/ui';
import type { NeatSuggestion } from './types';

/**
 * Whether two sets of suggestions are the same to the visitor: the same labels and images in the
 * same order. Their values are the app's and are not compared, so a copy of a message keeps the
 * suggestion chosen under it.
 */
export function sameSuggestions(
  a: readonly NeatSuggestion[],
  b: readonly NeatSuggestion[],
): boolean {
  return (
    a === b ||
    (a.length === b.length &&
      a.every(
        (suggestion, i) => suggestion.label === b[i].label && suggestion.image === b[i].image,
      ))
  );
}

/**
 * What the live region says of `count` suggestions that came, after the group's name when the app
 * gave one: "Which car: 4 suggestions", or "3 suggestions".
 */
export function suggestionsSaid(count: number, label?: string): string {
  const said = `${count} suggestion${count === 1 ? '' : 's'}`;
  return label ? `${label}: ${said}` : said;
}

/**
 * Keeps the keyboard's focus when the suggestions under `host` (a group, or a part that draws
 * groups) stop taking taps (a suggestion chosen, the app's say) or go (the app clears them, or a
 * new set has no button where the focus was): a disabled button drops the focus to the page's
 * body, and a removed one takes it with it.
 * The focus goes on where Tab would go from the button: past a disabled group, or, for a button
 * that went, to what followed its group before it went; else to `fallback`. Only a keyboard's
 * focus (`:focus-visible`, as the browser judges it): a finger or a mouse that tapped a suggestion
 * did not come to type, and the message box focused after a tap would open a phone's keyboard, the
 * typing the suggestion was there to save. A screen reader's browse mode and voice control tap as
 * a pointer does, by the browser's judgment, and keep their own place. A group and a part around
 * it may both keep the focus: the first to run moves it, and the other finds it moved on and
 * leaves it.
 *
 * `groups` is read before the suggestions are drawn and after, so it is to change whenever their
 * groups may stop taking taps or go. `fallback`, a container of the suggestions, is also where the
 * host may have put a dropped focus itself; it is focused without a scroll, since the focus stays
 * inside it. Called in a component's constructor, where effects can be made.
 */
export function keepSuggestionFocus(
  host: HTMLElement,
  groups: () => unknown,
  fallback: () => HTMLElement | null = () => null,
): void {
  const document = inject(DOCUMENT);
  const interactivity = inject(InteractivityChecker);
  // Before the suggestions are drawn: did the keyboard put the focus on one, and what follows its
  // group, in case the button goes? A component's effect runs before its template, so the button
  // is still there and still takes taps.
  let focusedSuggestion: HTMLButtonElement | null = null;
  let afterGroup: HTMLElement | null = null;
  effect(() => {
    groups();
    const active = document.activeElement;
    const group = active instanceof HTMLButtonElement ? active.closest('neat-suggestions') : null;
    const keyboard = group !== null && host.contains(group) && active!.matches(':focus-visible');
    focusedSuggestion = keyboard ? (active as HTMLButtonElement) : null;
    afterGroup = keyboard ? ɵtabbableAfter(document, interactivity, lastDescendant(group)) : null;
  });
  afterRenderEffect({
    write: () => {
      groups();
      const suggestion = focusedSuggestion;
      const after = afterGroup;
      focusedSuggestion = afterGroup = null;
      if (!suggestion || (suggestion.isConnected && !suggestion.disabled)) return;
      const container = fallback();
      const now = document.activeElement;
      // Left alone where the focus has gone on by itself.
      if (now !== suggestion && now !== document.body && now !== container) return;
      let next: HTMLElement | null = null;
      if (suggestion.isConnected) next = ɵtabbableAfter(document, interactivity, suggestion);
      // What followed the group may have changed with it (a box disabled with its text).
      else if (after?.isConnected) {
        next = ɵtabbable(interactivity, after)
          ? after
          : ɵtabbableAfter(document, interactivity, after);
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
