import type { DockviewApi, DockviewIDisposable } from 'dockview-core';
import { closableOf } from './dock-layout';

/**
 * Keeps the panels that cannot be closed open on the keyboard: dockview's tablist closes the
 * panel of a focused tab on Delete or Backspace, and offers no way to refuse. A listener on the
 * dock's element, in the capture phase and so before the tablist's, stops those keys from
 * reaching it from the tab of such a panel. Every other key, and every other tab, goes on to
 * dockview. Returns what removes the listener.
 */
export function keepUnclosablePanelsOpen(
  element: HTMLElement,
  api: DockviewApi,
): DockviewIDisposable {
  const listener = (event: KeyboardEvent) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    const tab = event.target as HTMLElement;
    // dockview acts only on a key whose target is the tab itself, which names its panel.
    if (tab.getAttribute?.('role') !== 'tab') return;
    const panel = api.getPanel(tab.dataset['tabPanelId'] ?? '');
    if (panel && !closableOf(panel.params)) event.stopPropagation();
  };
  element.addEventListener('keydown', listener, true);
  return { dispose: () => element.removeEventListener('keydown', listener, true) };
}
