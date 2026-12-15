import { ROUTE_MARK, routeMarkImage } from './route-mark';

/** The alpha of the image's pixel at column `x`, row `y`. */
function alpha(image: ReturnType<typeof routeMarkImage>, x: number, y: number): number {
  return image.data[(y * image.width + x) * 4 + 3];
}

/** The rightmost column of row `y` that lies inside the chevron (alpha at the edge or over). */
function rightmostInside(image: ReturnType<typeof routeMarkImage>, y: number): number {
  for (let x = image.width - 1; x >= 0; x--) if (alpha(image, x, y) >= EDGE) return x;
  return -1;
}

/** The alpha MapLibre's SDF shader draws the edge at: 0.75 of 255. */
const EDGE = 192;

describe('routeMarkImage', () => {
  it('has a name of the kit’s', () => {
    expect(ROUTE_MARK).toBe('neat-route-mark');
  });

  it('is width × height RGBA bytes, twice as large at a pixel ratio of 2', () => {
    const one = routeMarkImage(1);
    const two = routeMarkImage(2);
    expect(one.data).toHaveLength(one.width * one.height * 4);
    expect(two.data).toHaveLength(two.width * two.height * 4);
    expect([two.width, two.height]).toEqual([one.width * 2, one.height * 2]);
  });

  it('is transparent at its corners and inside the edge on its axis', () => {
    const image = routeMarkImage(2);
    const [w, h] = [image.width - 1, image.height - 1];
    for (const [x, y] of [
      [0, 0],
      [w, 0],
      [0, h],
      [w, h],
    ])
      expect(alpha(image, x, y), `corner ${x},${y}`).toBe(0);
    expect(rightmostInside(image, Math.floor(image.height / 2))).toBeGreaterThan(image.width / 2);
  });

  it('points along +x, its arms reaching back from the tip', () => {
    const image = routeMarkImage(2);
    const middle = rightmostInside(image, Math.floor(image.height / 2));
    const upper = rightmostInside(image, Math.floor(image.height / 3));
    const lower = rightmostInside(image, Math.floor((image.height * 2) / 3));
    expect(upper).toBeGreaterThan(-1);
    expect(upper).toBeLessThan(middle);
    expect(lower).toBeLessThan(middle);
  });

  it('is a distance field: the alpha falls off over pixels outside the edge, not at once', () => {
    const image = routeMarkImage(2);
    const y = Math.floor(image.height / 2);
    const tip = rightmostInside(image, y);
    const outside = Array.from({ length: 6 }, (_, i) => alpha(image, tip + 1 + i, y));
    expect(outside[0]).toBeLessThan(EDGE);
    expect(outside[0]).toBeGreaterThan(0);
    for (let i = 1; i < outside.length; i++) expect(outside[i]).toBeLessThanOrEqual(outside[i - 1]);
    expect(new Set(outside.filter((a) => a > 0)).size).toBeGreaterThan(2);
  });

  it('is white, so its color is the layer’s alone', () => {
    const image = routeMarkImage(1);
    for (let i = 0; i < image.data.length; i += 4)
      expect([...image.data.subarray(i, i + 3)]).toEqual([255, 255, 255]);
  });
});
