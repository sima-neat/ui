/*
 * The image of a route's direction marks (`ROUTE_MARKS`): a chevron pointing along +x, the way
 * MapLibre turns an icon placed along a line, so it points the way the route is driven. It is a signed
 * distance field, as MapLibre's glyphs are, so the layer colors it (`icon-color`) and it stays
 * sharp at any `icon-size` and under a tilt; computed per pixel, with no canvas, so it is the same
 * in every browser and in jsdom.
 */
import { pointToSegment } from './box-hit';

/** The name the style knows the image by. */
export const ROUTE_MARK = 'neat-route-mark';

/** The image's side, CSS px at an `icon-size` of 1. */
const ROUTE_MARK_SIZE = 20;

/** The chevron's line, CSS px: from the upper arm's end to the tip and back to the lower arm's. */
const CHEVRON: readonly (readonly [number, number])[] = [
  [7, 5],
  [13, 10],
  [7, 15],
];

/** Half the chevron's stroke, CSS px. */
const HALF_STROKE = 1.75;

/**
 * The chevron's height with its stroke, CSS px: what `icon-size` scales against the route's width
 * (`route-layers.ts`).
 */
export const ROUTE_MARK_EXTENT = CHEVRON[2][1] - CHEVRON[0][1] + 2 * HALF_STROKE;

/**
 * How far the field reaches, CSS px, and where its edge lies in it, as MapLibre's glyphs encode
 * theirs (TinySDF's radius 8 and cutoff 0.25): alpha 0.75 at the edge, 1/8 of the range per px.
 */
const RADIUS = 8;
const CUTOFF = 0.25;

/**
 * The image at `pixelRatio` device px per CSS px, as `addImage` takes it: RGBA, white, its alpha
 * the field.
 */
export function routeMarkImage(pixelRatio: number): {
  width: number;
  height: number;
  data: Uint8Array;
} {
  const side = Math.round(ROUTE_MARK_SIZE * pixelRatio);
  const data = new Uint8Array(side * side * 4);
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const x = (column + 0.5) / pixelRatio;
      const y = (row + 0.5) / pixelRatio;
      const distance = distanceToChevron(x, y) - HALF_STROKE;
      const value = 255 - 255 * (distance / RADIUS + CUTOFF);
      const at = (row * side + column) * 4;
      data.fill(255, at, at + 3);
      data[at + 3] = Math.max(0, Math.min(255, Math.round(value)));
    }
  }
  return { width: side, height: side, data };
}

/** The distance from (x, y) to the chevron's line, CSS px. */
function distanceToChevron(x: number, y: number): number {
  let nearest = Infinity;
  for (let i = 1; i < CHEVRON.length; i++) {
    const [ax, ay] = CHEVRON[i - 1];
    const [bx, by] = CHEVRON[i];
    nearest = Math.min(nearest, pointToSegment(ax, ay, bx, by, x, y));
  }
  return nearest;
}
