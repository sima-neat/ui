import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import {
  NeatMap,
  type NeatMapFrame,
  type NeatMapGrid,
  type NeatMapLayer,
  type NeatMapPosition,
} from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { AREA_CENTER, AREA_TILES } from './area';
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

/**
 * A made-up occupancy grid on the open ground of a park south-east of the middle of the map: 24 ×
 * 16 cells of 2 m, two
 * obstacles occupied (255), the cells around them uncertain (96), the rest clear (0).
 */
function occupancy(): NeatMapGrid {
  const columns = 24;
  const rows = 16;
  const size = 2;
  /** The obstacles' cells: their first and last column and row. */
  const obstacles = [
    { columns: [4, 9], rows: [4, 7] },
    { columns: [14, 20], rows: [10, 11] },
  ];
  const cells = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      // How many cells it lies outside the nearest obstacle, 0 inside one.
      const away = Math.min(
        ...obstacles.map((o) =>
          Math.max(
            o.columns[0] - column,
            column - o.columns[1],
            o.rows[0] - row,
            row - o.rows[1],
            0,
          ),
        ),
      );
      cells[row * columns + column] = away === 0 ? 255 : away === 1 ? 96 : 0;
    }
  }
  // Its middle 95 m east of the middle of the map and 50 m south.
  const lon = AREA_CENTER.lon + 95 / metersPerLonDegree(AREA_CENTER.lat);
  const lat = AREA_CENTER.lat - 50 / METERS_PER_DEGREE;
  const halfLon = (columns * size) / 2 / metersPerLonDegree(AREA_CENTER.lat);
  const halfLat = (rows * size) / 2 / METERS_PER_DEGREE;
  return {
    label: 'occupancy',
    cells,
    columns,
    rows,
    bounds: {
      west: lon - halfLon,
      south: lat - halfLat,
      east: lon + halfLon,
      north: lat + halfLat,
    },
  };
}

/** The grid, made once: the frames share its cells, so the map draws its image once. */
const OCCUPANCY = occupancy();

/**
 * What a routing service returns, as GeoJSON: the route the loop's vehicles drive, one line string
 * with its end at its start, and a work zone on one of its roads, a polygon.
 */
const PLAN: NeatMapLayer = {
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
      {
        type: 'Feature',
        properties: { label: 'work zone' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [9.186029, 48.774004],
              [9.185727, 48.774187],
              [9.185681, 48.774154],
              [9.185983, 48.773971],
              [9.186029, 48.774004],
            ],
          ],
        },
      },
    ],
  },
};

/** A geofence 60 m round the middle of the map, dashed. */
const GEOFENCE: NeatMapLayer = {
  lines: [{ label: 'geofence', closed: true, style: 'dashed', lonLat: circle(AREA_CENTER, 60) }],
};

/**
 * What the app draws besides the frame, which changes rarely: `background` under the frame, and
 * `foreground` over it.
 *
 * Under the traffic are the route of the loop the vehicles drive and a work zone on one of its
 * roads, given as GeoJSON, as a routing service returns them: a feature's `label`
 * property picks its color. The zone is a polygon, filled as an area, a light tint without an
 * outline. Over the traffic is a geofence round the middle of the map, a dashed closed line. The
 * background lies over the base map's areas and roads and under its labels; the foreground lies
 * over everything.
 *
 * Both take lines, polygons and points in their labels' colors, and GeoJSON. Give a new object when
 * one changes.
 *
 * The frame holds a grid too, as a sensor's occupancy grid: cells over a rectangle in a park, a
 * pixel each, as opaque as its value in its label's color, a cell of 0 clear. Every
 * frame gives the same `cells` array, so the map makes the grid's image once; give a new array for
 * new cells.
 */
@Component({
  selector: 'app-layers',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-layers.example.html',
  styleUrl: './map.example.css',
})
export class Layers {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  private readonly traffic = trafficFrames();
  protected readonly frame = computed((): NeatMapFrame => ({
    ...this.traffic(),
    grids: [OCCUPANCY],
  }));
  protected readonly plan = PLAN;
  protected readonly geofence = GEOFENCE;
}
