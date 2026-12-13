import { metersText } from './geometry';
import type { NeatBevObject } from './model';

/*
 * What the view's readout says of the object under the pointer that is the view's own: its
 * distance from the vehicle. The readout itself, its box and its placement beside the object, is
 * the kit's (`ɵReadoutBox`), which the map shares.
 */

/** The distance of `object`'s center from the vehicle, as the readout says it. */
export function distanceText(object: NeatBevObject): string {
  return metersText(Math.hypot(object.x, object.y));
}
