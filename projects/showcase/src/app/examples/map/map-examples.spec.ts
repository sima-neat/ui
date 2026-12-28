import type { Type } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  NEAT_MAP_OPENFREEMAP,
  NEAT_MAP_SEDAN,
  NeatMap,
  type NeatMapFrame,
  type NeatMapObject,
  type NeatMapPosition,
} from '@sima-palette/ui/map';
import { NeatBev } from '@sima-palette/ui/bev';
import { Basic } from './1-basic.example';
import { Looks } from './2-looks.example';
import { Interactive } from './3-interactive.example';
import { OnlineTiles } from './4-openfreemap.example';
import { LiveObjects } from './5-live-objects.example';
import { Layers } from './6-layers.example';
import { Interaction } from './7-interaction.example';
import { Markers } from './8-markers.example';
import { Follow } from './9-follow.example';
import { DrivingIn3D } from './10-driving-in-3d.example';
import { OwnTilesWithExtras } from './11-own-tiles-with-extras.example';
import { Terrain } from './12-terrain.example';
import { VehicleFrame } from './13-vehicle-frame.example';
import { Routes } from './14-routes.example';
import { Pins } from './15-pins.example';
import { NavigationChevron } from './16-navigation-chevron.example';
import { BasePicture } from './17-picture.example';
import { roundAt } from './drive';
import {
  AREA_BOUNDS,
  AREA_CENTER,
  AREA_EXTRAS,
  AREA_PICTURE,
  AREA_TERRAIN,
  AREA_TILES,
} from './area';
import { HEADWAY, Traffic } from './traffic';
import { LOOP } from './tracks';

/** The example rendered, its first paint and the map's attempt to draw done. */
async function render<T>(example: Type<T>): Promise<ComponentFixture<T>> {
  const fixture = TestBed.createComponent(example);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function maps(fixture: ComponentFixture<unknown>): NeatMap[] {
  return fixture.debugElement
    .queryAll(By.directive(NeatMap))
    .map((map) => map.componentInstance as NeatMap);
}

function figures(fixture: ComponentFixture<unknown>): HTMLElement[] {
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('neat-map')];
}

describe('the map examples', () => {
  beforeEach(() => {
    // jsdom has no WebGL: null, as such a browser answers, without jsdom's "not implemented".
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => vi.restoreAllMocks());

  const examples: readonly Type<unknown>[] = [
    Basic,
    Looks,
    Interactive,
    OnlineTiles,
    LiveObjects,
    Layers,
    VehicleFrame,
    Interaction,
    Markers,
    Follow,
    DrivingIn3D,
    OwnTilesWithExtras,
    Terrain,
    Routes,
    Pins,
    NavigationChevron,
    BasePicture,
  ];
  for (const example of examples) {
    it(`${example.name} shows maps named by their labels, and says where it cannot draw`, async () => {
      const fixture = await render(example);
      const shown = figures(fixture);
      expect(shown.length).toBeGreaterThan(0);
      for (const figure of shown) {
        expect(figure.getAttribute('role')).toBe('figure');
        expect(figure.getAttribute('aria-label')).toBeTruthy();
        expect(figure.querySelector('.note')?.textContent?.trim()).toBe(
          'This browser cannot draw the map.',
        );
      }
    });
  }

  it('switches selection and visibility independently in the pins example', async () => {
    const fixture = await render(Pins);
    const [map] = maps(fixture);
    expect(map.pins().map(({ shape, style }) => [shape ?? 'pill', style ?? 'outlined'])).toEqual([
      ['pill', 'solid'],
      ['pill', 'outlined'],
      ['dot', 'outlined'],
    ]);
    map.pinActivated.emit('survey');
    await fixture.whenStable();
    expect(
      map
        .pins()
        .filter(({ selected }) => selected)
        .map(({ id }) => id),
    ).toEqual(['camera', 'survey']);
    const show = fixture.nativeElement.querySelector(
      '[aria-label="Show Survey site"]',
    ) as HTMLButtonElement;
    show.click();
    await fixture.whenStable();
    expect(map.pins().map(({ id }) => id)).toEqual(['camera', 'service']);
    show.click();
    await fixture.whenStable();
    expect(map.pins().find(({ id }) => id === 'survey')?.style).toBe('solid');
    map.pinActivated.emit('service');
    await fixture.whenStable();
    expect(map.pins().find(({ id }) => id === 'service')).toMatchObject({
      shape: 'dot',
      style: 'solid',
      selected: true,
    });
  });

  it('draws the showcase’s area from its own tiles', async () => {
    const fixture = await render(Basic);
    const [map] = maps(fixture);
    expect(map.tiles()).toBe(AREA_TILES);
    expect(map.center()).toEqual(AREA_CENTER);
    expect(map.label()).toBe('A street map');
  });

  it('shows the three looks and full colors with the major labels, each named by its look', async () => {
    const fixture = await render(Looks);
    expect(maps(fixture).map((map) => [map.basemap(), map.basemapLabels()])).toEqual([
      ['full', 'auto'],
      ['quiet', 'auto'],
      ['none', 'auto'],
      ['full', 'major'],
    ]);
    expect(figures(fixture).map((figure) => figure.getAttribute('aria-label'))).toEqual([
      'A city square, full',
      'A city square, quiet',
      'A city square, none',
      'A city square, full with major labels',
    ]);
  });

  it('marks two places, each with an id and a position within the tiles', async () => {
    const fixture = await render(Markers);
    const markers = maps(fixture)[0].markers();
    expect(markers.map((marker) => marker.id)).toEqual(['depot', 'charger']);
    for (const marker of markers) {
      expect(Math.abs(marker.lat - AREA_CENTER.lat)).toBeLessThan(0.002);
      expect(Math.abs(marker.lon - AREA_CENTER.lon)).toBeLessThan(0.002);
    }
  });

  it('lays a base picture of the showcase’s area under a track, with no base map and no tiles, crediting its sources', async () => {
    const fixture = await render(BasePicture);
    const [map] = maps(fixture);
    expect(map.pictures()).toEqual([AREA_PICTURE]);
    expect(map.pictures()[0].src).toBe('map/showcase-picture.webp');
    expect(map.basemap()).toBe('none');
    expect(map.tiles()).toBeNull();
    expect(map.panBounds()).toEqual(AREA_PICTURE.bounds);
    const [track] = map.frame()?.lines ?? [];
    expect(track).toMatchObject({ lonLat: LOOP, closed: true });
    // The loop lies on the picture, and the picture within the tiles it was drawn from.
    const { west, south, east, north } = AREA_PICTURE.bounds;
    for (let i = 0; i < LOOP.length; i += 2) {
      expect(LOOP[i]).toBeGreaterThan(west);
      expect(LOOP[i]).toBeLessThan(east);
      expect(LOOP[i + 1]).toBeGreaterThan(south);
      expect(LOOP[i + 1]).toBeLessThan(north);
    }
    expect(west).toBeGreaterThan(AREA_BOUNDS.west);
    expect(east).toBeLessThan(AREA_BOUNDS.east);
    expect(south).toBeGreaterThan(AREA_BOUNDS.south);
    expect(north).toBeLessThan(AREA_BOUNDS.north);
    // The map credits no tiles without a base map: the credits are the app's, as text.
    const attribution = figures(fixture)[0].querySelector('.attribution');
    expect([...(attribution?.children ?? [])].map((part) => part.textContent?.trim())).toEqual([
      '©\u00a0OpenStreetMap contributors',
      '©\u00a0OpenMapTiles',
    ]);
    expect(attribution?.querySelector('a')).toBeNull();
  });

  it('takes its tiles from OpenFreeMap and says so in the attribution', async () => {
    const fixture = await render(OnlineTiles);
    const [map] = maps(fixture);
    expect(map.tiles()).toBe(NEAT_MAP_OPENFREEMAP);
    expect(map.interactive()).toBe(true);
    const credits = figures(fixture)[0].querySelector('.attribution')?.textContent ?? '';
    expect(credits).toContain('OpenFreeMap');
  });

  describe('the interactive example', () => {
    let fixture: ComponentFixture<Interactive>;
    let map: NeatMap;
    let element: HTMLElement;

    /** The card's reading of each part of the view, by its term. */
    function reading(): Record<string, string> {
      const terms = [...element.querySelectorAll('.report dt')];
      return Object.fromEntries(
        terms.map((term) => [
          term.textContent?.trim() ?? '',
          term.nextElementSibling?.textContent?.trim() ?? '',
        ]),
      );
    }

    function press(name: string): void {
      const button = [...element.querySelectorAll('button')].find(
        (candidate) => candidate.textContent?.trim() === name,
      );
      expect(button, name).toBeDefined();
      button?.click();
      fixture.detectChanges();
    }

    beforeEach(async () => {
      fixture = await render(Interactive);
      [map] = maps(fixture);
      element = fixture.nativeElement as HTMLElement;
    });

    it('moves the map at the user’s hand', () => {
      expect(map.interactive()).toBe(true);
    });

    it('reads out the view the map starts with', () => {
      expect(reading()).toEqual({
        Center: '48.77385° N, 9.18742° E',
        Zoom: '17.00',
        Bearing: '0°',
        Pitch: '0°',
      });
    });

    it('reads out each move of the user’s, as the map writes its models', () => {
      // The map writes its models as the user moves it; the example's bindings carry them.
      map.center.set({ lat: 48.7751, lon: 9.1899 });
      map.zoom.set(18.25);
      map.bearing.set(330);
      map.pitch.set(42.4);
      fixture.detectChanges();
      expect(reading()).toEqual({
        Center: '48.77510° N, 9.18990° E',
        Zoom: '18.25',
        Bearing: '330°',
        Pitch: '42°',
      });
    });

    it('zooms in and out a step at a time, within the zoom extent', () => {
      press('Zoom in');
      expect(map.zoom()).toBe(18);
      press('Zoom in');
      press('Zoom in');
      expect(map.zoom()).toBe(19);
      for (let i = 0; i < 4; i++) press('Zoom out');
      expect(map.zoom()).toBe(16);
      expect(reading()['Zoom']).toBe('16.00');
    });

    it('zooms to the next whole zoom from one the user left between two', () => {
      map.zoom.set(17.6);
      fixture.detectChanges();
      press('Zoom in');
      expect(map.zoom()).toBe(18);
      map.zoom.set(17.6);
      fixture.detectChanges();
      press('Zoom out');
      expect(map.zoom()).toBe(17);
    });

    it('turns the map a quarter clockwise, and tilts it', () => {
      press('Turn 90°');
      expect(map.bearing()).toBe(90);
      press('Turn 90°');
      press('Turn 90°');
      press('Turn 90°');
      expect(map.bearing()).toBe(0);
      press('Tilt');
      expect(map.pitch()).toBe(60);
      expect(reading()['Pitch']).toBe('60°');
      press('Tilt');
      expect(map.pitch()).toBe(0);
    });

    it('goes back to the start from wherever the user left it', () => {
      map.center.set({ lat: 48.78, lon: 9.19 });
      map.zoom.set(16.5);
      map.bearing.set(120);
      map.pitch.set(30);
      fixture.detectChanges();
      press('Reset view');
      expect(map.center()).toEqual(AREA_CENTER);
      expect([map.zoom(), map.bearing(), map.pitch()]).toEqual([17, 0, 0]);
    });
  });
});

/**
 * Meters between two positions in the showcase's area, on a plane: close enough within a few km.
 * The spec keeps its own rather than take `metersBetween` from `geo.ts`, which the traffic and the
 * geofence are made with, so that it checks them independently.
 */
function meters(a: NeatMapPosition, b: NeatMapPosition): number {
  const perDegree = 111_195;
  const east = (b.lon - a.lon) * perDegree * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(east, (b.lat - a.lat) * perDegree);
}

function objectsOf(frame: NeatMapFrame | null): readonly NeatMapObject[] {
  return frame?.objects ?? [];
}

describe('the traffic of the map examples', () => {
  const traffic = new Traffic();

  it('is a function of time: the same moment draws the same frame, on every load', () => {
    expect(new Traffic().frameAt(7.3)).toEqual(traffic.frameAt(7.3));
    expect(traffic.frameAt(7.3)).not.toEqual(traffic.frameAt(7.4));
  });

  it('drives 8 vehicles, each known by its label and a number', () => {
    const objects = objectsOf(traffic.frameAt(0));
    expect(objects.length).toBe(8);
    expect(new Set(objects.map((object) => object.id)).size).toBe(8);
    expect(new Set(objects.map((object) => object.label))).toEqual(
      new Set(['car', 'bus', 'truck']),
    );
    for (const object of objects) {
      expect(String(object.id)).toMatch(new RegExp(`^${object.label} \\d+$`));
      expect(object.text).toMatch(/^\d+ km\/h$/);
    }
  });

  it('gives the buses and trucks their heights, and the cars none, so a car keeps its model’s', () => {
    for (const object of objectsOf(traffic.frameAt(0))) {
      if (object.label === 'car') expect(object.height).toBeUndefined();
      else expect(object.height).toBeGreaterThan(3);
    }
  });

  it('keeps every vehicle within the tiles', () => {
    const { west, south, east, north } = AREA_BOUNDS;
    for (let t = 0; t < 2 * HEADWAY; t += 0.5) {
      for (const { lat, lon } of objectsOf(traffic.frameAt(t))) {
        expect(lon).toBeGreaterThan(west);
        expect(lon).toBeLessThan(east);
        expect(lat).toBeGreaterThan(south);
        expect(lat).toBeLessThan(north);
      }
    }
  });

  it('keeps vehicles at least 12 m apart', () => {
    // The scene repeats every headway: one is all there is to see.
    let closest = Infinity;
    for (let t = 0; t < HEADWAY; t += 0.1) {
      const objects = objectsOf(traffic.frameAt(t));
      for (let i = 0; i < objects.length; i++) {
        for (let j = i + 1; j < objects.length; j++) {
          closest = Math.min(closest, meters(objects[i], objects[j]));
        }
      }
    }
    expect(closest).toBeGreaterThan(12);
  });

  it('drives car 1 round its loop without a jump, turning smoothly with the road', () => {
    const car = (t: number) => objectsOf(traffic.frameAt(t)).find((o) => o.id === 'car 1')!;
    const lap = 8 * HEADWAY;
    let before = car(0);
    for (let t = 0.05; t <= lap + 1; t += 0.05) {
      const now = car(t);
      expect(meters(before, now)).toBeLessThan(1);
      const turned = Math.abs(((now.bearing - before.bearing + 540) % 360) - 180);
      expect(turned).toBeLessThan(15);
      before = now;
    }
    // Round the whole loop and back where it started.
    expect(meters(car(lap), car(0))).toBeLessThan(0.01);
    expect(meters(car(0), { lon: LOOP[0], lat: LOOP[1] })).toBeLessThan(0.01);
  });

  it('heads each vehicle along its road', () => {
    // Car 1 starts where the loop does, heading north-east up its road.
    const car = objectsOf(traffic.frameAt(0)).find((o) => o.id === 'car 1')!;
    expect(car.bearing).toBeGreaterThan(40);
    expect(car.bearing).toBeLessThan(60);
  });
});

describe('the map examples with data', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('moves the live objects on while shown, and stops when gone', async () => {
    const fixture = TestBed.createComponent(LiveObjects);
    fixture.detectChanges();
    const [map] = maps(fixture);
    expect(map.basemap()).toBe('quiet');
    const first = map.frame();
    expect(objectsOf(first).length).toBe(8);
    await vi.advanceTimersByTimeAsync(200);
    fixture.detectChanges();
    expect(map.frame()).not.toBe(first);
    fixture.destroy();
    const after = map.frame();
    await vi.advanceTimersByTimeAsync(200);
    expect(map.frame()).toBe(after);
  });

  it('draws a route and a work zone under the traffic, from GeoJSON, and a geofence over it', async () => {
    const fixture = TestBed.createComponent(Layers);
    fixture.detectChanges();
    const [map] = maps(fixture);
    expect(objectsOf(map.frame()).length).toBe(8);

    const [route, zone] = map.background()?.geojson?.features ?? [];
    expect(route.properties?.['label']).toBe('route');
    expect(route.geometry?.type).toBe('LineString');
    const coordinates = route.geometry?.coordinates as [number, number][];
    expect(coordinates.length).toBe(LOOP.length / 2 + 1);
    expect(coordinates[0]).toEqual([LOOP[0], LOOP[1]]);
    expect(coordinates.at(-1)).toEqual(coordinates[0]);

    // The work zone: a polygon on the loop's road west of the middle of the map, a closed ring.
    expect(zone.properties?.['label']).toBe('work zone');
    expect(zone.geometry?.type).toBe('Polygon');
    const [ring] = zone.geometry?.coordinates as [number, number][][];
    expect(ring.length).toBeGreaterThanOrEqual(4);
    expect(ring.at(-1)).toEqual(ring[0]);
    for (const [lon, lat] of ring) {
      expect(lon).toBeLessThan(AREA_CENTER.lon);
      expect(meters(AREA_CENTER, { lon, lat })).toBeLessThan(150);
    }

    const [fence] = map.foreground()?.lines ?? [];
    expect(fence).toMatchObject({ label: 'geofence', closed: true, style: 'dashed' });
    for (let i = 0; i < fence.lonLat.length; i += 2) {
      const distance = meters(AREA_CENTER, { lon: fence.lonLat[i], lat: fence.lonLat[i + 1] });
      expect(distance).toBeCloseTo(60, 0);
    }
  });

  it('draws an occupancy grid south-east of the middle, one cells array in every frame', async () => {
    const fixture = TestBed.createComponent(Layers);
    fixture.detectChanges();
    const [map] = maps(fixture);
    const [grid] = map.frame()?.grids ?? [];
    expect(grid).toMatchObject({ label: 'occupancy', columns: 24, rows: 16 });
    expect(grid.cells.length).toBe(24 * 16);
    expect(Math.max(...grid.cells)).toBe(255);
    expect(grid.cells.filter((value) => value === 0).length).toBeGreaterThan(0);
    const { west, south, east, north } = grid.bounds;
    expect(west).toBeGreaterThan(AREA_CENTER.lon);
    const middle = { lon: (west + east) / 2, lat: (south + north) / 2 };
    expect(meters(AREA_CENTER, middle)).toBeCloseTo(Math.hypot(95, 50), 0);
    expect(meters({ lon: west, lat: south }, { lon: east, lat: south })).toBeCloseTo(48, 0);
    await vi.advanceTimersByTimeAsync(200);
    fixture.detectChanges();
    expect(map.frame()?.grids?.[0].cells).toBe(grid.cells);
    fixture.destroy();
  });

  describe('the routes example', () => {
    it('drives the van along its route, the route’s progress where the van is', async () => {
      const fixture = TestBed.createComponent(Routes);
      fixture.detectChanges();
      const [map] = maps(fixture);
      const [first] = map.routes();
      expect(first.waypoints?.map((w) => w.name)).toEqual([
        'Depot',
        'Bakery',
        'Pharmacy',
        'Garage',
      ]);
      await vi.advanceTimersByTimeAsync(3000);
      fixture.detectChanges();
      const [route] = map.routes();
      expect(route.lonLat).toBe(first.lonLat);
      expect(route.progress).toBeCloseTo(30, 0);
      const [van] = objectsOf(map.frame());
      expect(van).toMatchObject(roundAt(3).frame.objects![0]);
      fixture.destroy();
    });

    it('gives the same waypoints until the van passes one', () => {
      const at = (seconds: number) => roundAt(seconds).route.waypoints!;
      expect(at(1)).toBe(at(2));
      expect(at(1).map((w) => w.passed)).toEqual([true, false, false, false]);
      const later = [...Array(120).keys()].map(at).find((w) => w[1].passed)!;
      expect(later).not.toBe(at(1));
    });

    it('reads the last click in its card: a waypoint by its place and name, or the van', async () => {
      const fixture = await render(Routes);
      const [map] = maps(fixture);
      const element = fixture.nativeElement as HTMLElement;
      const lastClick = () => element.querySelector('.report dd')?.textContent?.trim();
      expect(lastClick()).toBe('None yet');
      const [route] = map.routes();
      const pick = { lat: 48.77, lon: 9.18, event: new MouseEvent('click') };
      map.activated.emit({ ...pick, object: null, id: null, route, waypoint: 1 });
      fixture.detectChanges();
      expect(lastClick()).toBe('The round route, stop 1, Bakery, at 48.77000° N, 9.18000° E');
      map.activated.emit({ ...pick, object: null, id: null, route, waypoint: 3 });
      fixture.detectChanges();
      expect(lastClick()).toMatch(/^The round route, its end, Garage, at /);
      map.activated.emit({ ...pick, object: null, id: null, route, waypoint: null });
      fixture.detectChanges();
      expect(lastClick()).toMatch(/^The round route, at /);
      const [van] = objectsOf(map.frame());
      map.activated.emit({ ...pick, object: van, id: 'van', route: null, waypoint: null });
      fixture.detectChanges();
      expect(lastClick()).toMatch(/^van, at /);
      fixture.destroy();
    });
  });

  describe('the interaction example', () => {
    let fixture: ComponentFixture<Interaction>;
    let map: NeatMap;
    let element: HTMLElement;

    /** The card's reading of each part, by its term. */
    function reading(): Record<string, string> {
      const terms = [...element.querySelectorAll('.report dt')];
      return Object.fromEntries(
        terms.map((term) => [
          term.textContent?.trim() ?? '',
          term.nextElementSibling?.textContent?.trim() ?? '',
        ]),
      );
    }

    /** The list's rows: each vehicle's id and distance, as its cells read. */
    function rows(): HTMLElement[] {
      return [...element.querySelectorAll<HTMLElement>('[role="option"]')];
    }

    function cells(row: HTMLElement): string[] {
      return [...row.children].map((cell) => cell.textContent?.trim() ?? '');
    }

    function selected(): HTMLElement[] {
      return rows().filter((row) => row.getAttribute('aria-selected') === 'true');
    }

    function listbox(): HTMLElement {
      return element.querySelector<HTMLElement>('[role="listbox"]')!;
    }

    beforeEach(async () => {
      fixture = await render(Interaction);
      [map] = maps(fixture);
      element = fixture.nativeElement as HTMLElement;
    });

    it('shows the traffic at one moment, so a tap stays on what it lands on', async () => {
      const frame = map.frame();
      await vi.advanceTimersByTimeAsync(500);
      expect(map.frame()).toBe(frame);
    });

    it('lists the vehicles near the middle, nearest first, each with its distance', () => {
      const listed = rows().map(cells);
      expect(listed.length).toBeGreaterThan(2);
      const near = objectsOf(map.frame()).filter((object) => meters(AREA_CENTER, object) <= 150);
      expect(listed.length).toBe(near.length);
      const distances = listed.map(([, distance]) => Number.parseFloat(distance));
      expect(distances).toEqual([...distances].sort((a, b) => a - b));
      expect(listed[0][1]).toMatch(/^\d+ m$/);
    });

    it('says nothing is hovered, clicked or pointed at before anything is', () => {
      expect(reading()).toEqual({
        Hovered: 'Nothing',
        'Last click': 'None yet',
        Pointer: 'Not over the map',
      });
    });

    it('outlines the vehicle of the row a click selects', () => {
      const row = rows()[0];
      const [id] = cells(row);
      row.click();
      fixture.detectChanges();
      expect(map.hovered()).toBe(id);
      expect(selected()).toEqual([row]);
      expect(reading()['Hovered']).toMatch(new RegExp(`^${id}, \\d+ m from the middle$`));
    });

    it('moves the outline from row to row with the keyboard, as the selection follows focus', () => {
      listbox().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      fixture.detectChanges();
      expect(map.hovered()).toBe(cells(rows()[0])[0]);
      listbox().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      fixture.detectChanges();
      expect(map.hovered()).toBe(cells(rows()[1])[0]);
      expect(selected()).toEqual([rows()[1]]);
    });

    it('selects the row of the vehicle the map hovers, and none once it hovers none', () => {
      const [id] = cells(rows()[1]);
      map.hovered.set(id);
      fixture.detectChanges();
      expect(selected().map((row) => cells(row)[0])).toEqual([id]);
      map.hovered.set(null);
      fixture.detectChanges();
      expect(selected()).toEqual([]);
    });

    it('reports the last click and where the pointer is', () => {
      const object = objectsOf(map.frame())[0];
      map.activated.emit({
        object,
        id: object.id ?? null,
        route: null,
        waypoint: null,
        lat: object.lat,
        lon: object.lon,
        event: new MouseEvent('click'),
      });
      map.pointerMove.emit({ lat: 48.7751, lon: 9.1899 });
      fixture.detectChanges();
      expect(reading()['Last click']).toBe(
        `${object.id}, at ${object.lat.toFixed(5)}° N, ${object.lon.toFixed(5)}° E`,
      );
      expect(reading()['Pointer']).toBe('48.77510° N, 9.18990° E');

      map.activated.emit({
        object: null,
        id: null,
        route: null,
        waypoint: null,
        lat: 48.77,
        lon: 9.18,
        event: new MouseEvent('click'),
      });
      map.pointerMove.emit(null);
      fixture.detectChanges();
      expect(reading()['Last click']).toBe('Nothing, at 48.77000° N, 9.18000° E');
      expect(reading()['Pointer']).toBe('Not over the map');
    });
  });

  it('draws the extras from the showcase’s own extras tiles, beside its base tiles', () => {
    const fixture = TestBed.createComponent(OwnTilesWithExtras);
    fixture.detectChanges();
    const [map] = maps(fixture);
    expect(map.tiles()).toBe(AREA_TILES);
    expect(map.extras()).toBe(AREA_EXTRAS);
    expect(map.zoom()).toBe(18);
    expect(map.basemap()).toBe('full');
    fixture.destroy();
  });

  it('shows the showcase’s terrain on a tilted map, over its base tiles and extras, its cars on the slope', () => {
    const fixture = TestBed.createComponent(Terrain);
    fixture.detectChanges();
    const [map] = maps(fixture);
    expect(map.tiles()).toBe(AREA_TILES);
    expect(map.extras()).toBe(AREA_EXTRAS);
    expect(map.terrain()).toEqual({ ...AREA_TERRAIN, exaggeration: 2, objects: 'slope' });
    expect(map.pitch()).toBe(72);
    expect(map.zoomExtent()).toEqual([15.5, 19]);
    expect(map.interactive()).toBe(true);
    fixture.destroy();
  });

  it('drives the loop’s traffic over the terrain, the cars as the sedan', async () => {
    const fixture = TestBed.createComponent(Terrain);
    fixture.detectChanges();
    const [map] = maps(fixture);
    expect(map.zoom()).toBe(15.5);
    expect(map.models()).toEqual({ car: NEAT_MAP_SEDAN });
    const first = map.frame();
    expect(objectsOf(first).length).toBe(8);
    await vi.advanceTimersByTimeAsync(200);
    fixture.detectChanges();
    expect(map.frame()).not.toBe(first);
    fixture.destroy();
  });

  it('drives behind car 1 on a tilted map, turning with it, through moving traffic', async () => {
    const fixture = TestBed.createComponent(DrivingIn3D);
    fixture.detectChanges();
    const [map] = maps(fixture);
    expect(map.pitch()).toBe(60);
    expect(map.zoom()).toBe(18);
    expect(map.basemap()).toBe('quiet');
    expect(map.models()).toEqual({ car: NEAT_MAP_SEDAN });
    expect(map.follow()).toBe('car 1');
    expect(map.followBearing()).toBe(true);
    const first = map.frame();
    expect(objectsOf(first).some((object) => object.id === 'car 1')).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    fixture.detectChanges();
    expect(map.frame()).not.toBe(first);
    fixture.destroy();
  });

  describe('the follow example', () => {
    let fixture: ComponentFixture<Follow>;
    let map: NeatMap;
    let element: HTMLElement;

    function button(name: string): HTMLButtonElement {
      const found = [...element.querySelectorAll('button')].find(
        (candidate) => candidate.textContent?.trim() === name,
      );
      expect(found, name).toBeDefined();
      return found!;
    }

    function press(name: string): void {
      button(name).click();
      fixture.detectChanges();
    }

    beforeEach(async () => {
      fixture = await render(Follow);
      [map] = maps(fixture);
      element = fixture.nativeElement as HTMLElement;
    });

    it('follows car 1 from the start, on a map the user moves', () => {
      expect(map.follow()).toBe('car 1');
      expect(map.interactive()).toBe(true);
      expect(button('Follow car 1').getAttribute('aria-pressed')).toBe('true');
    });

    it('leaves the outline to the pointer, the car it follows outlined by nothing of the app’s', () => {
      expect(map.hovered()).toBeNull();
      press('Follow car 1');
      press('Follow car 1');
      expect(map.hovered()).toBeNull();
    });

    it('lets go of car 1 and takes it again', () => {
      press('Follow car 1');
      expect(map.follow()).toBeNull();
      expect(button('Follow car 1').getAttribute('aria-pressed')).toBe('false');
      press('Follow car 1');
      expect(map.follow()).toBe('car 1');
    });

    it('shows what the camera does: tracking, paused by a drag, and back', () => {
      const state = () => element.querySelector('.state')?.textContent?.trim();
      expect(state()).toBe('Tracking');
      // The map sets `followState` on a drag; the example's binding carries it.
      map.followState.set('paused');
      fixture.detectChanges();
      expect(state()).toBe('Paused');
      expect(button('Follow car 1').getAttribute('aria-pressed')).toBe('true');
      map.followState.set('centered');
      fixture.detectChanges();
      expect(state()).toBe('Centered, not turning');
      press('Follow car 1');
      expect(state()).toBe('Not following');
    });

    it('turns the map with the car, and back to north up', () => {
      expect(map.followBearing()).toBe(false);
      press('Turn with it');
      expect(map.followBearing()).toBe(true);
      expect(button('Turn with it').getAttribute('aria-pressed')).toBe('true');
      map.bearing.set(73);
      fixture.detectChanges();
      press('Turn with it');
      expect(map.followBearing()).toBe(false);
      expect(map.bearing()).toBe(0);
    });

    it('frames all the traffic with Fit', () => {
      const fit = vi.spyOn(map, 'fit');
      press('Fit');
      expect(fit).toHaveBeenCalledOnce();
    });
  });

  describe('Vehicle frame', () => {
    it('puts the car’s detections and its camera’s view on the map at its pose, sharing the hover', async () => {
      const fixture = TestBed.createComponent(VehicleFrame);
      fixture.detectChanges();
      const [map] = maps(fixture);
      const bev = fixture.debugElement.query(By.directive(NeatBev)).componentInstance as NeatBev;
      const frame = map.frame()!;
      const car = frame.objects![0];
      expect(car.id).toBe('car 1');
      expect(frame.objects!.slice(1).map((object) => object.id)).toEqual(
        bev.frame()!.objects!.map((object) => object.id),
      );
      // The car ahead lies 14 m along the car's bearing on the map.
      const ahead = frame.objects!.find((object) => object.id === 'car ahead')!;
      const north = (ahead.lat - car.lat) * 111320;
      const east = (ahead.lon - car.lon) * 111320 * Math.cos((car.lat * Math.PI) / 180);
      const bearing = (Math.atan2(east, north) * 180) / Math.PI;
      expect(Math.hypot(east, north)).toBeCloseTo(Math.hypot(14, 0.3), 3);
      expect(((bearing - car.bearing + 540) % 360) - 180).toBeCloseTo(
        (-Math.atan2(0.3, 14) * 180) / Math.PI,
        3,
      );
      expect(frame.lines![0]).toMatchObject({ label: 'camera', fill: true });
      expect(frame.lines![0].lonLat).toHaveLength(6);
      expect(map.follow()).toBe('car 1');
      expect(map.followBearing()).toBe(true);
      bev.hovered.set('cyclist');
      fixture.detectChanges();
      expect(map.hovered()).toBe('cyclist');
      fixture.destroy();
    });
  });
});
