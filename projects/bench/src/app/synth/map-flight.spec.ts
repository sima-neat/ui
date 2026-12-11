import { MAP_FLIGHT, MAP_TILES, OSTRING } from './map-flight';

describe('MAP_FLIGHT', () => {
  it('is a path of twenty seconds', () => {
    expect(MAP_FLIGHT.durationMs).toBe(20_000);
  });

  it('starts and ends at the same view, on its start (a loop)', () => {
    const start = MAP_FLIGHT.viewAt(0);
    expect(start).toEqual({ center: OSTRING, zoom: 16, bearing: 0, pitch: 0 });
    const end = MAP_FLIGHT.viewAt(20_000);
    expect(end.center.lat).toBeCloseTo(start.center.lat, 9);
    expect(end.center.lon).toBeCloseTo(start.center.lon, 9);
    expect(end.zoom).toBe(start.zoom);
    expect(end.bearing).toBe(360);
    expect(end.pitch).toBeCloseTo(0, 9);
  });

  it('is half turned and fully tilted in the middle', () => {
    const middle = MAP_FLIGHT.viewAt(10_000);
    expect(middle.bearing).toBe(180);
    expect(middle.pitch).toBeCloseTo(60, 9);
  });

  it('pans at zoom 16 to 17 first, then zooms from 14 to 18', () => {
    for (let ms = 0; ms <= 5000; ms += 250) {
      const { zoom } = MAP_FLIGHT.viewAt(ms);
      expect(zoom).toBeGreaterThanOrEqual(16);
      expect(zoom).toBeLessThanOrEqual(17);
    }
    const zooms = Array.from({ length: 81 }, (_, i) => MAP_FLIGHT.viewAt(i * 250).zoom);
    expect(Math.min(...zooms)).toBe(14);
    expect(Math.max(...zooms)).toBe(18);
  });

  it('moves the center while it pans', () => {
    const a = MAP_FLIGHT.viewAt(1000).center;
    const b = MAP_FLIGHT.viewAt(2000).center;
    expect(a).not.toEqual(b);
  });

  it('turns a time past its end back into the path', () => {
    expect(MAP_FLIGHT.viewAt(25_000)).toEqual(MAP_FLIGHT.viewAt(5000));
  });

  it('flies over the tiles the bench serves', () => {
    expect(MAP_TILES).toBe('map/karlsruhe-ostring.pmtiles');
  });
});
