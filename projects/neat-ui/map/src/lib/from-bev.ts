import type { NeatBevObject } from '@sima-palette/ui/bev';

import { localTransform, transformed } from './footprint';
import type { NeatMapObject, NeatMapPose, NeatMapTransform } from './model';

/*
 * From a vehicle's own frame to the map: what the bird's-eye view draws (meters, x forward and y to
 * the left, yaw radians counter-clockwise from forward) placed on the earth for a vehicle at a pose
 * (its position, and its compass bearing in degrees clockwise from north). Pure functions: the
 * app gives their result to the map's `frame` as it gives its own objects, and merges several
 * vehicles' itself; the map knows no vehicle of its own.
 */

/**
 * The transform from a vehicle's frame to the map, for a vehicle at `pose`: for an app that places
 * on the map more than its objects (a path it plans, a sensor's field of view), composing it with
 * its own transforms first where it needs (a sensor's place on the vehicle).
 *
 * It is the local east-north approximation the map places its objects' outlines by, under a
 * centimeter off within a few hundred meters of the vehicle, so for what the vehicle's sensors see,
 * not for a whole region. It moves positions only: the map's degrees of longitude are shorter
 * than its degrees of latitude, so it stretches a direction. A heading on the map is the pose's
 * bearing less the yaw in degrees, as `neatMapObjectsFromBev` turns its objects.
 *
 * ```ts
 * const [a, b, c, d, e, f] = neatMapTransformFromBev(pose);
 * const lon = a * x + c * y + e;
 * const lat = b * x + d * y + f;
 * ```
 */
export function neatMapTransformFromBev(pose: NeatMapPose): NeatMapTransform {
  return localTransform(pose);
}

/**
 * A vehicle's objects (the bird's-eye view's `NeatBevObject`, its detections or tracks in meters
 * around it) on the map, for a vehicle at `pose`: each at its place (`neatMapTransformFromBev`),
 * its heading the pose's bearing less its yaw in degrees, held to 0 to 360, with its id, label,
 * text, length and width as they are. Since the ids stay, a bird's-eye view and a map bound to one
 * `hovered` outline the same object. A pose or a value that is no finite number gives a position
 * or bearing that is none, which the map leaves out; nothing throws.
 */
export function neatMapObjectsFromBev(
  objects: readonly NeatBevObject[],
  pose: NeatMapPose,
): NeatMapObject[] {
  const transform = localTransform(pose);
  return objects.map(({ id, x, y, yaw, length, width, label, text }) => {
    const [lon, lat] = transformed(transform, x, y);
    return {
      ...(id === undefined ? {} : { id }),
      lon,
      lat,
      bearing: compass(pose.bearing - (yaw * 180) / Math.PI),
      length,
      width,
      label,
      ...(text === undefined ? {} : { text }),
    };
  });
}

/** Degrees held to 0 to 360, the way a compass reads them. */
const compass = (degrees: number): number => ((degrees % 360) + 360) % 360;
