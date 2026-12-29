import type { NeatRoiPolygon } from '../overlays/overlay-settings';
import type { NeatVideoBox } from '../tile/video-tile';

/** A point of a region, normalized to the box it was drawn on. */
export type RoiPoint = NeatRoiPolygon['points'][number];

interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

function toScreen(point: RoiPoint, box: NeatVideoBox): ScreenPoint {
  return { x: point.x * box.width, y: point.y * box.height };
}

/** The distance from `p` to the segment `a`-`b`; to `a` when the segment has no length, as in a closed loop. */
function distanceToSegment(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Thins a freehand stroke with the Ramer-Douglas-Peucker algorithm: the result keeps both ends and
 * every point that lies more than `tolerancePx` screen pixels from the segment its neighbors leave.
 * The points are normalized to `box`; the tolerance is measured on screen, so a wide image is not skewed.
 */
export function simplifyStroke(
  points: readonly RoiPoint[],
  box: NeatVideoBox,
  tolerancePx: number,
): RoiPoint[] {
  if (points.length < 3) return [...points];
  const screen = points.map((point) => toScreen(point, box));
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const spans: [number, number][] = [[0, points.length - 1]];
  for (let span = spans.pop(); span !== undefined; span = spans.pop()) {
    const [first, last] = span;
    let farthest = -1;
    let farthestDistance = tolerancePx;
    for (let i = first + 1; i < last; i++) {
      const distance = distanceToSegment(screen[i], screen[first], screen[last]);
      if (distance > farthestDistance) {
        farthest = i;
        farthestDistance = distance;
      }
    }
    if (farthest < 0) continue;
    keep[farthest] = true;
    spans.push([first, farthest], [farthest, last]);
  }
  return points.filter((_, i) => keep[i]);
}

/** The area an outline encloses in square screen pixels (absolute shoelace sum); 0 for fewer than 3 points. */
export function enclosedAreaPx(points: readonly RoiPoint[], box: NeatVideoBox): number {
  if (points.length < 3) return 0;
  const screen = points.map((point) => toScreen(point, box));
  let twiceArea = 0;
  for (let i = 0; i < screen.length; i++) {
    const a = screen[i];
    const b = screen[(i + 1) % screen.length];
    twiceArea += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twiceArea) / 2;
}
