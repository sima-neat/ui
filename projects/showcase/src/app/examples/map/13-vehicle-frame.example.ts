import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  NeatBev,
  type NeatBevFrame,
  type NeatBevObject,
  type NeatBevObjectId,
} from '@sima-palette/ui/bev';
import {
  NeatMap,
  neatMapObjectsFromBev,
  neatMapTransformFromBev,
  type NeatMapFrame,
  type NeatMapObject,
  type NeatMapPose,
} from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_TILES } from './area';
import { trafficFrames } from './traffic';

/** The car whose sensors see. */
const CAR = 'car 1';

/** What it detects around it, in its own frame: meters, x forward and y to the left. */
const DETECTED: readonly NeatBevObject[] = [
  { id: 'car ahead', label: 'car', x: 14, y: 0.3, yaw: 0, length: 4.5, width: 1.9, text: '0.94' },
  { id: 'van behind', label: 'car', x: -11, y: -0.2, yaw: 0, length: 5.2, width: 2, text: '0.88' },
  {
    id: 'cyclist',
    label: 'bicycle',
    x: 6,
    y: -3.4,
    yaw: 0.1,
    length: 1.8,
    width: 0.6,
    text: '0.81',
  },
  {
    id: 'pedestrian',
    label: 'person',
    x: 9,
    y: 6,
    yaw: -Math.PI / 2,
    length: 0.6,
    width: 0.6,
    text: '0.77',
  },
];

/** Its front camera's field of view, 30 m deep, as a polygon in its own frame. */
const FIELD_OF_VIEW = Float32Array.of(0, 0, 30, 15, 30, -15);

/**
 * A vehicle's detections on the map. The bird's-eye view draws them in the vehicle's own frame,
 * as its sensors give them. The map draws them where they are on the earth, through
 * `neatMapObjectsFromBev` at the vehicle's pose (its position and compass bearing, here from the
 * loop's traffic, in a demo from GPS or localization). Their ids stay, so the two bound to one
 * `hovered` outline the same object: hover one in either.
 *
 * The map's own frame holds the car too. The map follows it and turns with it, forward up as in
 * the view. Anything else in the vehicle's frame goes through `neatMapTransformFromBev`, an affine
 * transform an app applies itself, as the camera's field of view does here. The map is for where
 * things are; a point cloud or an occupancy grid belongs in a view of its own.
 */
@Component({
  selector: 'app-vehicle-frame',
  imports: [NeatBev, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './13-vehicle-frame.example.html',
  styleUrl: './vehicle-frame.example.css',
})
export class VehicleFrame {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  private readonly traffic = trafficFrames();

  /** The car as the traffic has it on the map. */
  private readonly car = computed(
    () => this.traffic().objects!.find((object) => object.id === CAR) as NeatMapObject,
  );
  /** Where the car is and which way it faces: what its localization would say. */
  private readonly pose = computed<NeatMapPose>(() => {
    const { lat, lon, bearing } = this.car();
    return { lat, lon, bearing };
  });

  protected readonly seen: NeatBevFrame = {
    objects: DETECTED,
    lines: [{ label: 'camera', xy: FIELD_OF_VIEW, fill: true }],
  };

  protected readonly onMap = computed<NeatMapFrame>(() => {
    const pose = this.pose();
    const [a, b, c, d, e, f] = neatMapTransformFromBev(pose);
    const lonLat = new Float64Array(FIELD_OF_VIEW.length);
    for (let i = 0; i < FIELD_OF_VIEW.length; i += 2) {
      const [x, y] = [FIELD_OF_VIEW[i], FIELD_OF_VIEW[i + 1]];
      lonLat[i] = a * x + c * y + e;
      lonLat[i + 1] = b * x + d * y + f;
    }
    return {
      objects: [this.car(), ...neatMapObjectsFromBev(DETECTED, pose)],
      lines: [{ label: 'camera', lonLat, fill: true }],
    };
  });

  /** The object under the pointer in either, by its id. */
  protected readonly hovered = signal<NeatBevObjectId | null>(null);
}
