import type { NeatMapBounds, NeatMapObject, NeatMapRoute, NeatMapWaypoint } from './model';
import { summaryText } from './summary';

const at = (lat: number, lon: number, label: string): NeatMapObject => ({
  lat,
  lon,
  length: 4,
  width: 2,
  bearing: 0,
  label,
});

const DEPOT: NeatMapBounds = { west: 9.1, south: 48.7, east: 9.3, north: 48.9 };

describe('summaryText', () => {
  it('counts each label in view, in the order the labels first appear', () => {
    const objects = [
      at(48.8, 9.2, 'car'),
      at(48.75, 9.15, 'bus'),
      at(48.85, 9.25, 'car'),
      at(48.8, 9.2, 'car'),
    ];
    expect(summaryText(objects, DEPOT)).toBe('3 car, 1 bus in view');
  });

  it('leaves out what lies outside the view, counting its edges in', () => {
    const objects = [at(48.8, 9.2, 'car'), at(49.5, 9.2, 'truck'), at(48.9, 9.1, 'bus')];
    expect(summaryText(objects, DEPOT)).toBe('1 car, 1 bus in view');
  });

  it('says so when there is nothing in view', () => {
    expect(summaryText([], DEPOT)).toBe('Nothing in view');
    expect(summaryText(undefined, DEPOT)).toBe('Nothing in view');
    expect(summaryText([at(10, 10, 'car')], DEPOT)).toBe('Nothing in view');
  });

  it('counts across the antimeridian, where a side of the view runs past ±180', () => {
    const fiji: NeatMapBounds = { west: 179.5, south: -17, east: 180.5, north: -16 };
    const objects = [at(-16.5, 179.9, 'boat'), at(-16.5, -179.8, 'boat'), at(-16.5, 170, 'boat')];
    expect(summaryText(objects, fiji)).toBe('2 boat in view');
    const west: NeatMapBounds = { west: -180.5, south: -17, east: -179.5, north: -16 };
    expect(summaryText(objects, west)).toBe('2 boat in view');
  });

  it('counts everything at its latitude in a view wider than the world', () => {
    const world: NeatMapBounds = { west: -400, south: -60, east: 400, north: 60 };
    expect(summaryText([at(0, 179, 'ship'), at(0, -179, 'ship'), at(70, 0, 'ship')], world)).toBe(
      '2 ship in view',
    );
  });

  it('counts no object whose position is no finite number', () => {
    expect(summaryText([at(Number.NaN, 9.2, 'car'), at(48.8, Infinity, 'car')], DEPOT)).toBe(
      'Nothing in view',
    );
  });
});

describe('summaryText of the routes', () => {
  const stop: NeatMapWaypoint = { lat: 48.8, lon: 9.2 };
  const route = (
    id: string,
    waypoints: number,
    over: Partial<NeatMapRoute> = {},
  ): NeatMapRoute => ({
    id,
    lonLat: new Float64Array([9.2, 48.8, 9.21, 48.8]),
    waypoints: Array.from({ length: waypoints }, () => stop),
    ...over,
  });

  it('counts the routes and their stops, the waypoints between start and end, after the objects', () => {
    const routes = [route('a', 4), route('b', 2), route('alt', 5, { alternative: true })];
    expect(summaryText([at(48.8, 9.2, 'car')], DEPOT, routes)).toBe(
      '1 car in view; 2 routes, 2 stops',
    );
  });

  it('says one route and one stop in the singular, and no stops when there are none', () => {
    expect(summaryText([], DEPOT, [route('a', 3)])).toBe('1 route, 1 stop');
    expect(summaryText([], DEPOT, [route('a', 1)])).toBe('1 route');
  });

  it('counts pins and the navigation chevron in view with the route', () => {
    const pin = { ...stop, id: 'camera', label: 'Camera' };
    expect(
      summaryText([], DEPOT, [route('a', 3)], {
        pins: [pin, pin, { ...pin, id: 'distant', lat: 20 }],
        navigationChevron: { ...stop, bearing: 90 },
      }),
    ).toBe('1 pin, 1 navigation chevron in view; 1 route, 1 stop');
  });

  it('says nothing of alternatives alone, nor of no routes', () => {
    const alt = route('alt', 3, { alternative: true });
    expect(summaryText([], DEPOT, [alt])).toBe('Nothing in view');
    expect(summaryText([], DEPOT, [])).toBe('Nothing in view');
  });

  it('counts a route as the map draws it, leaving out a second with an id already given', () => {
    const routes = [route('a', 3), route('a', 4), route('alt', 3, { alternative: true })];
    expect(summaryText([], DEPOT, routes)).toBe('1 route, 1 stop');
  });

  it('counts no stop whose position is no finite number', () => {
    const odd = route('a', 0, { waypoints: [stop, { lat: NaN, lon: 9.2 }, stop, stop] });
    expect(summaryText([], DEPOT, [odd])).toBe('1 route, 1 stop');
  });
});
