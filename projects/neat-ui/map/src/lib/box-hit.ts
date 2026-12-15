/*
 * Which object is under the pointer: on a tilted map each object's box projected to the screen as
 * the camera sees it (`hitBox`), on a flat one its footprint's corners (`hitFootprint`), its
 * outline the convex hull of its corners; and which route's line (`hitPolyline`), by its distance
 * to the line's segments on the screen. Pure maths, run on a pointer move, allocating nothing.
 */

/** The 8 corners projected, as x, y pairs in CSS px. */
const projected = new Float64Array(16);
/** The corners' indices, sorted by x, then y. */
const order = new Int8Array(8);
/** The hull's corners in order, the first again at the end; at most twice the corners. */
const hull = new Int8Array(17);

/**
 * The box (8 corners, as `boxCorners` gives them) under the point `x`, `y` (CSS px from the
 * canvas's top left): `clip` (column-major, as MapLibre's matrices) takes the scene's coordinates
 * to clip space, and `width` and `height` are the canvas's CSS size.
 *
 * A box is its corners' convex hull on the screen; a box with a corner behind the camera (w not
 * above 0) is left out, since its hull cannot be drawn. Of the boxes whose hull holds the point,
 * the nearest to the camera; else, of those whose hull lies within `tolerance` px of it, the
 * nearest to the camera, as the 2D hit test takes the topmost. Nearest is the smallest mean w of
 * the corners: in a perspective, a point's w is its distance along the camera's view, whatever the
 * near and far planes. Null for none.
 */
export function hitBox(
  clip: ArrayLike<number>,
  boxes: readonly Float64Array[],
  width: number,
  height: number,
  x: number,
  y: number,
  tolerance: number,
): number | null {
  let under = -1;
  let underDepth = Infinity;
  let near = -1;
  let nearDepth = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const depth = project(clip, boxes[i], width, height);
    // A box no nearer than the one under the point cannot win.
    if (Number.isNaN(depth) || depth >= underDepth) continue;
    const distance = hullDistance(convexHull(8), x, y);
    if (distance === 0) {
      under = i;
      underDepth = depth;
    } else if (distance <= tolerance && depth < nearDepth) {
      near = i;
      nearDepth = depth;
    }
  }
  if (under >= 0) return under;
  return near >= 0 ? near : null;
}

/**
 * The footprint under the point `x`, `y` (CSS px), each footprint its 4 corners already on the
 * screen (x, y pairs in CSS px): of those whose hull holds the point, the topmost, the last drawn;
 * else, of those within `tolerance` px of it, the topmost. Null for none, and for a footprint with a
 * corner that is no finite number.
 */
export function hitFootprint(
  footprints: readonly Float64Array[],
  count: number,
  x: number,
  y: number,
  tolerance: number,
): number | null {
  let near = -1;
  for (let i = count - 1; i >= 0; i--) {
    const corners = footprints[i];
    let finite = true;
    for (let k = 0; k < 8; k++) {
      projected[k] = corners[k];
      if (!Number.isFinite(corners[k])) finite = false;
    }
    if (!finite) continue;
    const distance = hullDistance(convexHull(4), x, y);
    if (distance === 0) return i;
    if (near < 0 && distance <= tolerance) near = i;
  }
  return near >= 0 ? near : null;
}

/**
 * Projects a box's corners into `projected` and gives their mean w, or NaN where a corner is not
 * in front of the camera.
 */
function project(
  clip: ArrayLike<number>,
  corners: Float64Array,
  width: number,
  height: number,
): number {
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const cx = corners[i * 3];
    const cy = corners[i * 3 + 1];
    const cz = corners[i * 3 + 2];
    const w = clip[3] * cx + clip[7] * cy + clip[11] * cz + clip[15];
    if (!(w > 0)) return Number.NaN;
    const ndcX = (clip[0] * cx + clip[4] * cy + clip[8] * cz + clip[12]) / w;
    const ndcY = (clip[1] * cx + clip[5] * cy + clip[9] * cz + clip[13]) / w;
    projected[i * 2] = ((ndcX + 1) / 2) * width;
    projected[i * 2 + 1] = ((1 - ndcY) / 2) * height;
    sum += w;
  }
  return sum / 8;
}

/**
 * The turn from corner `a` to corner `b` seen from the point `ox`, `oy`, by their cross product:
 * above 0 one way, below 0 the other.
 */
const cross = (ox: number, oy: number, a: number, b: number): number =>
  (projected[a * 2] - ox) * (projected[b * 2 + 1] - oy) -
  (projected[a * 2 + 1] - oy) * (projected[b * 2] - ox);

/** The turn from corner `a` to corner `b` seen from corner `o`. */
const turn = (o: number, a: number, b: number): number =>
  cross(projected[o * 2], projected[o * 2 + 1], a, b);

/**
 * The convex hull of the first `n` projected corners into `hull` (Andrew's monotone chain), every
 * turn the same way, the first corner again at the end; gives the number of its corners.
 */
function convexHull(n: number): number {
  for (let i = 0; i < n; i++) {
    let j = i - 1;
    while (j >= 0 && before(i, order[j])) {
      order[j + 1] = order[j];
      j--;
    }
    order[j + 1] = i;
  }
  let k = 0;
  for (let i = 0; i < n; i++) {
    while (k >= 2 && turn(hull[k - 2], hull[k - 1], order[i]) <= 0) k--;
    hull[k++] = order[i];
  }
  for (let i = n - 2, lower = k + 1; i >= 0; i--) {
    while (k >= lower && turn(hull[k - 2], hull[k - 1], order[i]) <= 0) k--;
    hull[k++] = order[i];
  }
  return k - 1;
}

/** Whether corner `a` comes before corner `b`: by x, then y. */
const before = (a: number, b: number): boolean =>
  projected[a * 2] < projected[b * 2] ||
  (projected[a * 2] === projected[b * 2] && projected[a * 2 + 1] < projected[b * 2 + 1]);

/** The distance in px from the point to the hull of `count` corners: 0 on or inside it. */
function hullDistance(count: number, x: number, y: number): number {
  let inside = count >= 3;
  let nearest = Infinity;
  for (let i = 0; i < count; i++) {
    const a = hull[i];
    const b = hull[i + 1];
    if (cross(x, y, a, b) < 0) inside = false;
    nearest = Math.min(nearest, segmentDistance(a, b, x, y));
  }
  return inside ? 0 : nearest;
}

/** The distance in px from the point to the segment between two projected corners. */
const segmentDistance = (a: number, b: number, x: number, y: number): number =>
  pointToSegment(
    projected[a * 2],
    projected[a * 2 + 1],
    projected[b * 2],
    projected[b * 2 + 1],
    x,
    y,
  );

/** The distance from the point `x`, `y` to the segment from `ax`, `ay` to `bx`, `by`. */
export function pointToSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  x: number,
  y: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const squared = dx * dx + dy * dy;
  const along =
    squared > 0 ? Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / squared, 0), 1) : 0;
  return Math.hypot(ax + along * dx - x, ay + along * dy - y);
}

/**
 * The line under the point `x`, `y` (CSS px), each line its points already on the screen (x, y
 * pairs in CSS px): the topmost, the last, of those that pass within `reach` px of it, past their
 * ends too, as a line with round ends is drawn. A segment with a point that is no finite number is
 * left out. Null for none.
 */
export function hitPolyline(
  lines: readonly Float64Array[],
  x: number,
  y: number,
  reach: number,
): number | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    for (let k = 0; k + 3 < line.length; k += 2) {
      const distance = pointToSegment(line[k], line[k + 1], line[k + 2], line[k + 3], x, y);
      if (distance <= reach) return i;
    }
  }
  return null;
}
