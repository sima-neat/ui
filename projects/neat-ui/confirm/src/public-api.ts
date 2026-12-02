/*
 * Public API surface of @sima-palette/ui/confirm: the confirm dialog. A secondary entry point, so
 * an app's main bundle carries it only if a page it loads imports it. It imports the primary entry
 * point (`@sima-palette/ui`) by package name; the primary never imports it. Every export added here
 * is a promise to consumers.
 */
export type { NeatConfirmOptions } from './lib/confirm';
export { NeatConfirm } from './lib/confirm';
