import type { Type } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NEAT_MAP_OPENFREEMAP, NeatMap } from '@sima-palette/ui/map';
import { Basic } from './1-basic.example';
import { Looks } from './2-looks.example';
import { Interactive } from './3-interactive.example';
import { OnlineTiles } from './4-openfreemap.example';
import { Markers } from './8-markers.example';
import { OSTRING, OSTRING_TILES } from './ostring';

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

  const examples: readonly Type<unknown>[] = [Basic, Looks, Interactive, OnlineTiles, Markers];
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

  it('draws the Ostring from the showcase’s own tiles', async () => {
    const fixture = await render(Basic);
    const [map] = maps(fixture);
    expect(map.tiles()).toBe(OSTRING_TILES);
    expect(map.center()).toEqual(OSTRING);
    expect(map.label()).toBe('The Ostring in Karlsruhe');
  });

  it('shows the three looks, each named by its look', async () => {
    const fixture = await render(Looks);
    expect(maps(fixture).map((map) => map.basemap())).toEqual(['full', 'quiet', 'none']);
    expect(figures(fixture).map((figure) => figure.getAttribute('aria-label'))).toEqual([
      'The Ostring, full',
      'The Ostring, quiet',
      'The Ostring, none',
    ]);
  });

  it('marks two places, each with an id and a position within the tiles', async () => {
    const fixture = await render(Markers);
    const markers = maps(fixture)[0].markers();
    expect(markers.map((marker) => marker.id)).toEqual(['depot', 'charger']);
    for (const marker of markers) {
      expect(Math.abs(marker.lat - OSTRING.lat)).toBeLessThan(0.002);
      expect(Math.abs(marker.lon - OSTRING.lon)).toBeLessThan(0.002);
    }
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
        Center: '49.00327° N, 8.42432° E',
        Zoom: '17.00',
        Bearing: '0°',
        Pitch: '0°',
      });
    });

    it('reads out each move of the user’s, as the map writes its models', () => {
      // The map writes its models as the user moves it; the example's bindings carry them.
      map.center.set({ lat: 49.0051, lon: 8.4199 });
      map.zoom.set(18.25);
      map.bearing.set(330);
      map.pitch.set(42.4);
      fixture.detectChanges();
      expect(reading()).toEqual({
        Center: '49.00510° N, 8.41990° E',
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
      map.center.set({ lat: 49.01, lon: 8.43 });
      map.zoom.set(16.5);
      map.bearing.set(120);
      map.pitch.set(30);
      fixture.detectChanges();
      press('Reset view');
      expect(map.center()).toEqual(OSTRING);
      expect([map.zoom(), map.bearing(), map.pitch()]).toEqual([17, 0, 0]);
    });
  });
});
