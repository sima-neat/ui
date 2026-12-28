/*
 * Public API surface of @sima-palette/ui/dock: panels in groups of tabs, which the user arranges
 * as in an editor. A secondary entry point, so an app's main bundle carries it, and dockview-core
 * with it, only if a page it loads imports it. It imports nothing of the kit's other entry points,
 * and the primary never imports it. Every export added here is a promise to consumers.
 */
export type {
  NeatDockEntry,
  NeatDockInputValue,
  NeatDockNode,
  NeatDockPanel,
  NeatDockPanelTypes,
} from './lib/dock-model';
export { NeatDock } from './lib/dock';
