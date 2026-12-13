import { footprint } from './footprint';
import { MAX_LATITUDE } from './mercator';
import type { NeatMapObject } from './model';

const car = (over: Partial<NeatMapObject> = {}): NeatMapObject => ({
  lat: 49,
  lon: 8,
  length: 4,
  width: 2,
  bearing: 0,
  label: 'car',
  ...over,
});
const METERS = 111320;

describe('footprint', () => {
  it('is a closed ring of 5 points', () => {
    const { ring } = footprint(car());
    expect(ring.length).toBe(5);
    expect(ring[4]).toEqual(ring[0]);
  });

  it('puts the front edge 2 m north at bearing 0', () => {
    const { heading } = footprint(car());
    expect(heading[0][0]).toBeCloseTo(8, 12);
    expect(heading[0][1]).toBeCloseTo(49, 12);
    expect((heading[1][1] - 49) * METERS).toBeCloseTo(2, 2);
    expect(heading[1][0]).toBeCloseTo(8, 9);
  });

  it('puts the front edge 2 m east at bearing 90', () => {
    const { heading } = footprint(car({ bearing: 90 }));
    const east = (heading[1][0] - 8) * METERS * Math.cos((49 * Math.PI) / 180);
    expect(east).toBeCloseTo(2, 2);
    expect(heading[1][1]).toBeCloseTo(49, 9);
  });

  it('has the given length and width', () => {
    const { ring } = footprint(car());
    const northM = (a: number, b: number) => Math.abs(ring[a][1] - ring[b][1]) * METERS;
    const eastM = (a: number, b: number) =>
      Math.abs(ring[a][0] - ring[b][0]) * METERS * Math.cos((49 * Math.PI) / 180);
    expect(northM(0, 3)).toBeCloseTo(4, 2);
    expect(eastM(0, 1)).toBeCloseTo(2, 2);
  });

  it('stays continuous on the antimeridian', () => {
    const { ring, heading } = footprint(car({ lon: 179.999, lat: 0, bearing: 90, length: 10 }));
    for (const [lon] of [...ring, ...heading]) expect(Math.abs(lon - 179.999)).toBeLessThan(0.001);
    expect(Math.max(...ring.map(([lon]) => lon))).toBeGreaterThan(179.999);
  });

  it('stays continuous on the antimeridian near the Mercator limit', () => {
    const { ring, heading } = footprint(car({ lon: 179.999, lat: 85, bearing: 90, length: 10 }));
    // A meter east is about 0.0001° at 85°, so the 5 m to the front edge stays within 0.003°: no
    // corner jumps to -180.
    for (const [lon] of [...ring, ...heading]) expect(Math.abs(lon - 179.999)).toBeLessThan(0.003);
    expect(Math.max(...ring.map(([lon]) => lon))).toBeGreaterThan(179.999);
  });

  it('gives finite coordinates near a pole and holds latitude to the Mercator limit', () => {
    for (const lat of [85, 89.9, 90, -90]) {
      const { ring, heading } = footprint(car({ lat, bearing: 30, length: 10 }));
      for (const [lon, la] of [...ring, ...heading]) {
        expect(Number.isFinite(lon)).toBe(true);
        expect(Math.abs(la)).toBeLessThanOrEqual(MAX_LATITUDE);
      }
    }
  });
});
