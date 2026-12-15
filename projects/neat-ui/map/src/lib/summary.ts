import type { NeatMapBounds, NeatMapObject, NeatMapRoute } from './model';
import { distinctRoutes, waypointFeatures } from './routes';

/*
 * What the map says to a screen reader about the app's data: how many objects of each label stand
 * in the view ("3 car, 1 bus in view"), counted by their centers in the rectangle around what shows
 * (on a turned or tilted map, more than shows), then how many routes it draws and their stops ("; 2
 * routes, 3 stops"), alternatives and a second route of an id left out, wherever they are. Labels are named as the app gives
 * them, in the order they first appear, so the words stay put while the counts change. The
 * bird's-eye view's summary, with the view in place of its plot.
 */

/** How often the summary may change, at most, so a live map does not chatter. */
export const SUMMARY_MS = 1000;

/** The summary of `objects` in the view `shown`, and of `routes`. */
export function summaryText(
  objects: readonly NeatMapObject[] | undefined,
  shown: NeatMapBounds,
  routes: readonly NeatMapRoute[] = [],
): string {
  const counts = new Map<string, number>();
  for (const object of objects ?? []) {
    if (!inView(shown, object.lat, object.lon)) continue;
    counts.set(object.label, (counts.get(object.label) ?? 0) + 1);
  }
  const parts = [...counts].map(([label, count]) => `${count} ${label}`);
  const view = counts.size === 0 ? 'Nothing in view' : `${parts.join(', ')} in view`;
  const drawn = distinctRoutes(routes).filter((route) => !route.alternative);
  if (drawn.length === 0) return view;
  const stops = drawn
    .flatMap(waypointFeatures)
    .filter((waypoint) => waypoint.properties.kind === 'stop').length;
  const counted = [count(drawn.length, 'route'), ...(stops > 0 ? [count(stops, 'stop')] : [])];
  return `${view}; ${counted.join(', ')}`;
}

/** `n` and `noun`, the noun in the plural but for one. */
const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;

/**
 * Whether `lat`, `lon` lies in `shown`, its edges included. A side of the view may run past ±180
 * (across the antimeridian), so the longitude is taken a whole turn at a time to the first that is
 * not west of the view.
 */
function inView({ west, south, east, north }: NeatMapBounds, lat: number, lon: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < south || lat > north) return false;
  if (east - west >= 360) return true;
  const turned = west + ((((lon - west) % 360) + 360) % 360);
  return turned <= east;
}
