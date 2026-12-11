import { MAP_LOAD, MapLoad } from './map-load';

const inArea = (lon: number, lat: number): boolean =>
  lon >= MAP_LOAD.area.west &&
  lon <= MAP_LOAD.area.east &&
  lat >= MAP_LOAD.area.south &&
  lat <= MAP_LOAD.area.north;

describe('MapLoad', () => {
  it('holds the budget: 100 objects with ids and 30,000 points as longitude, latitude pairs', () => {
    const frame = new MapLoad().frameAt(0);
    expect(frame.objects).toHaveLength(MAP_LOAD.objects);
    expect(new Set(frame.objects!.map((object) => object.id)).size).toBe(MAP_LOAD.objects);
    expect(frame.points?.[0].lonLat).toBeInstanceOf(Float64Array);
    expect(frame.points?.[0].lonLat.length).toBe(MAP_LOAD.points * 2);
  });

  it('takes its size from the query’s numbers', () => {
    const frame = new MapLoad(1, { objects: 3, points: 5 }).frameAt(0);
    expect(frame.objects).toHaveLength(3);
    expect(frame.points?.[0].lonLat.length).toBe(10);
    expect(new MapLoad(1, { objects: 0, points: 0 }).frameAt(0).points?.[0].lonLat.length).toBe(0);
  });

  it('draws the same load for the same seed, and another for another', () => {
    expect(new MapLoad(7).frameAt(1.5).objects).toEqual(new MapLoad(7).frameAt(1.5).objects);
    expect(new MapLoad(8).frameAt(1.5).objects).not.toEqual(new MapLoad(7).frameAt(1.5).objects);
  });

  it('keeps the objects and the points in the flight’s area', () => {
    const load = new MapLoad();
    for (const seconds of [0, 3.7, 60, 1000]) {
      const frame = load.frameAt(seconds);
      for (const { lon, lat } of frame.objects!) expect(inArea(lon, lat)).toBe(true);
      const { lonLat } = frame.points![0];
      for (let i = 0; i < lonLat.length; i += 2)
        expect(inArea(lonLat[i], lonLat[i + 1])).toBe(true);
    }
  });

  it('moves the objects on, smoothly, with a new frame and the one point buffer', () => {
    const load = new MapLoad();
    const first = load.frameAt(0);
    const later = load.frameAt(0.05);
    expect(later).not.toBe(first);
    expect(later.objects![0].lon).not.toBe(first.objects![0].lon);
    // A step of 50 ms is a few meters at most, far below the area's size.
    for (const [i, object] of later.objects!.entries()) {
      expect(Math.abs(object.lon - first.objects![i].lon)).toBeLessThan(0.0002);
      expect(Math.abs(object.lat - first.objects![i].lat)).toBeLessThan(0.0002);
    }
    expect(later.points![0].lonLat).toBe(first.points![0].lonLat);
  });
});
