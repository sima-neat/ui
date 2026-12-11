import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapLayer, type NeatMapPosition } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { OSTRING, OSTRING_TILES } from './ostring';
import { trafficFrames } from './traffic';
import { LOOP } from './tracks';

/** A circle of `radius` m around `center`, as longitude, latitude pairs. */
function circle(center: NeatMapPosition, radius: number, points = 48): Float64Array {
  const lonLat = new Float64Array(2 * points);
  const perLon = metersPerLonDegree(center.lat);
  for (let i = 0; i < points; i++) {
    const angle = (2 * Math.PI * i) / points;
    lonLat[2 * i] = center.lon + (radius * Math.sin(angle)) / perLon;
    lonLat[2 * i + 1] = center.lat + (radius * Math.cos(angle)) / METERS_PER_DEGREE;
  }
  return lonLat;
}

/** The route the loop's vehicles drive, as GeoJSON: one line string, its end at its start. */
const ROUTE: NeatMapLayer = {
  geojson: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { label: 'route' },
        geometry: {
          type: 'LineString',
          coordinates: Array.from({ length: LOOP.length / 2 + 1 }, (_, i) => {
            const at = (2 * i) % LOOP.length;
            return [LOOP[at], LOOP[at + 1]];
          }),
        },
      },
    ],
  },
};

/** A geofence 60 m round the roundabout, dashed. */
const GEOFENCE: NeatMapLayer = {
  lines: [{ label: 'geofence', closed: true, style: 'dashed', lonLat: circle(OSTRING, 60) }],
};

/**
 * What the app draws besides the frame, which changes rarely: `background` under the frame, and
 * `foreground` over it.
 *
 * Under the traffic is the route of the loop that some of the vehicles drive, given as GeoJSON, as
 * a routing service returns it: a feature's `label` property picks its color. Over the traffic is a
 * geofence round the roundabout, a dashed closed line. The background lies over the base map's
 * areas and roads and under its labels; the foreground lies over everything.
 *
 * Both take lines, polygons and points in their labels' colors, and GeoJSON. Give a new object when
 * one changes.
 */
@Component({
  selector: 'app-layers',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-layers.example.html',
  styleUrl: './map.example.css',
})
export class Layers {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly frame = trafficFrames();
  protected readonly route = ROUTE;
  protected readonly geofence = GEOFENCE;
}
