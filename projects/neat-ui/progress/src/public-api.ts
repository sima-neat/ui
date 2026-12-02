/*
 * Public API surface of @sima-palette/ui/progress: the progress bar. A secondary entry point, so an
 * app's main bundle carries it only if a page it loads imports it. It imports the primary entry
 * point (`@sima-palette/ui`) by package name; the primary never imports it. Every export added here
 * is a promise to consumers.
 */
export { NeatProgress } from './lib/progress';
