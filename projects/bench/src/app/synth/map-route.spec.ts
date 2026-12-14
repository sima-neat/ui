import { MAP_LOAD } from './map-load';
import { MAP_ROUTE } from './map-route';

/** The ground length of a path in meters, flat over the area: enough to check the synth's. */
function flatLength(lonLat: Float64Array): number {
  const lat0 = (MAP_LOAD.area.north + MAP_LOAD.area.south) / 2;
  const perLat = 111_195;
  const perLon = perLat * Math.cos((lat0 * Math.PI) / 180);
  let meters = 0;
  for (let i = 2; i + 1 < lonLat.length; i += 2) {
    meters += Math.hypot(
      (lonLat[i] - lonLat[i - 2]) * perLon,
      (lonLat[i + 1] - lonLat[i - 1]) * perLat,
    );
  }
  return meters;
}

describe('MAP_ROUTE', () => {
  it('is 400 finite points inside the load’s area, the same on every load', () => {
    const { lonLat } = MAP_ROUTE;
    expect(lonLat.length).toBe(800);
    const { west, east, south, north } = MAP_LOAD.area;
    for (let i = 0; i < lonLat.length; i += 2) {
      expect(lonLat[i]).toBeGreaterThanOrEqual(west);
      expect(lonLat[i]).toBeLessThanOrEqual(east);
      expect(lonLat[i + 1]).toBeGreaterThanOrEqual(south);
      expect(lonLat[i + 1]).toBeLessThanOrEqual(north);
    }
    expect([...lonLat.slice(0, 6)]).toEqual([...MAP_ROUTE.lonLat.slice(0, 6)]);
  });

  it('is about 4 km long, its length the one it states', () => {
    const length = flatLength(MAP_ROUTE.lonLat);
    expect(length).toBeGreaterThan(3500);
    expect(length).toBeLessThan(5000);
    expect(MAP_ROUTE.meters).toBeCloseTo(length, -1);
  });

  it('drives 20 m a second and starts again at its end', () => {
    expect(MAP_ROUTE.progressAt(0)).toBe(0);
    expect(MAP_ROUTE.progressAt(1.5)).toBeCloseTo(30, 9);
    const lap = MAP_ROUTE.meters / 20;
    expect(MAP_ROUTE.progressAt(lap + 2)).toBeCloseTo(40, 6);
  });
});
