/*
 * Public API surface of @sima-palette/ui/details: the key/value list of an aside. A secondary
 * entry point, so an app's main bundle carries it only if a page it loads imports it. It imports
 * the primary entry point (`@sima-palette/ui`) by package name; the primary never imports it. Every
 * export added here is a promise to consumers.
 */
export { NeatDetails } from './lib/details';
