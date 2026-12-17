import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatMap, type NeatMapPick } from '@sima-palette/ui/map';
import { AREA_TILES } from './area';
import { ROUND_CENTER, roundFrames } from './drive';
import { degreesText } from './geo';

/**
 * A route drawn as a navigation app draws it: `routes` takes the path the app's planner made, and
 * the map draws it as a cased line over the roads, under the street names, with direction marks
 * along it. The kit computes no route.
 *
 * A van drives a delivery round along most of the loop round a block. Its `progress`, the meters
 * it has come, sets the driven part apart in gray, given anew with each frame of the van; the map
 * then moves only where the gray ends. The waypoints are a start, numbered stops and an end, each
 * with its name; the app marks a waypoint `passed` once the van is by it.
 *
 * Click the route, a waypoint or the van: `activated` names the route and the waypoint, or the
 * object, which wins over a route under it. The card reads the last click.
 *
 * @animated
 */
@Component({
  selector: 'app-routes',
  imports: [NeatCard, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './14-routes.example.html',
  styleUrl: './map.example.css',
})
export class Routes {
  protected readonly tiles = AREA_TILES;
  protected readonly center = ROUND_CENTER;
  private readonly round = roundFrames();
  protected readonly routes = computed(() => [this.round().route]);
  protected readonly frame = computed(() => this.round().frame);
  protected readonly picked = signal<NeatMapPick | null>(null);

  protected readonly pickedText = computed(() => {
    const pick = this.picked();
    if (!pick) return 'None yet';
    return `${pickWords(pick)}, at ${degreesText(pick)}`;
  });
}

/** What a click hit, in words: the object, a route's waypoint by its place, or its line. */
function pickWords({ object, id, route, waypoint }: NeatMapPick): string {
  if (object) return String(id);
  if (!route) return 'Nothing';
  const waypoints = route.waypoints ?? [];
  if (waypoint === null) return `The ${route.id} route`;
  const name = waypoints[waypoint]?.name;
  const place =
    waypoint === waypoints.length - 1
      ? 'its end'
      : waypoint === 0
        ? 'its start'
        : `stop ${waypoint}`;
  return `The ${route.id} route, ${place}${name ? `, ${name}` : ''}`;
}
