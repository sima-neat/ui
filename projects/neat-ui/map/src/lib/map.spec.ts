import {
  Component,
  computed,
  Directive,
  effect,
  input,
  signal,
  untracked,
  type WritableSignal,
} from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ThemeService } from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import type { StyleSpecification } from 'maplibre-gl';
import type { MockInstance } from 'vitest';
import { colorProbe } from '../../../src/lib/theme/theme-colors';
import domSheet from './maplibre-dom.css' with { loader: 'text' };
import { NeatMap } from './map';
import { NeatMapMarkerTemplate } from './marker-template';
import { dataExtent } from './extent';
import { MAP_ENGINE } from './map-engine-token';
import { MapEngine, type MapEngineOptions, type MapObject } from './map-engine';
import { sourceId } from './data-layers';
import { ObjectsLayer } from './objects-layer';
import { isLabel, MAP_TOKENS, type MapColorToken, QUIET_SHARE } from './map-style';
import {
  FAKE_MAPLIBRE_VERSION,
  FAKE_PIXELS_PER_DEGREE,
  FAKE_SCREEN_CENTER,
  FakeGeoJSONSource,
  FakeImageSource,
  type FakeMap,
  type FakeModule,
  fakeMaplibre,
} from './maplibre.testing';
import type {
  NeatMapBasemap,
  NeatMapBasemapLabels,
  NeatMapBuildings,
  NeatMapFollowControl,
  NeatMapFollowState,
  NeatMapNorthControl,
  NeatMapBounds,
  NeatMapFrame,
  NeatMapLayer,
  NeatMapMarker,
  NeatMapModels,
  NeatMapObject,
  NeatMapObjectId,
  NeatMapPick,
  NeatMapPicture,
  NeatMapPictureFailure,
  NeatMapPin,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapTerrain,
  NeatMapWheel,
} from './model';
import { WAYPOINT_LAYERS } from './route-layers';
import { RouteLinesLayer } from './route-lines-layer';
import { NEAT_MAP_SEDAN } from './kit-models';
import { NEAT_MAP_OPENFREEMAP } from './tiles';
import { FakeImageData } from './image-data.testing';

interface Center {
  lat: number;
  lon: number;
}
type ViewModel = 'center' | 'zoom' | 'bearing' | 'pitch';

/**
 * A directive on the map, which takes the map's own `pictures` binding: its effect runs in the
 * same pass of change detection as the map's, after them and before the render hooks, and hands
 * `seen` the pictures it sees, as an app's own effect would see them. (A map's failure emitted
 * inside its effect is told by the time this one runs, which a spec holds.)
 */
@Directive({ selector: '[neatPictureProbe]' })
class PictureProbe {
  readonly pictures = input.required<readonly NeatMapPicture[]>();
  readonly seen = input.required<(pictures: readonly NeatMapPicture[]) => void>({
    alias: 'neatPictureProbe',
  });

  constructor() {
    effect(() => {
      const pictures = this.pictures();
      untracked(() => this.seen()(pictures));
    });
  }
}

/** An address the URL parser refuses, and the parser's words for it. */
const MALFORMED = 'http://[';
function parserWords(): string {
  try {
    new URL(MALFORMED, document.baseURI);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error(`${MALFORMED} resolves`);
}
/** What the map says in dev mode of `MALFORMED` given as `input`. */
const saidMalformed = (input: string) =>
  `neat-map: ${input} ("${MALFORMED}") is no address the browser can resolve ` +
  `(${parserWords()}), so it counts as not given`;

@Component({
  imports: [NeatMap, NeatMapMarkerTemplate, PictureProbe],
  template: `<neat-map
    [tiles]="tiles()"
    [extras]="extras()"
    [terrain]="terrain()"
    [pictures]="pictures()"
    [buildings]="buildings()"
    [basemap]="basemap()"
    [basemapLabels]="basemapLabels()"
    [interactive]="interactive()"
    [wheel]="wheel()"
    [northControl]="northControl()"
    [zoomExtent]="zoomExtent()"
    [panBounds]="panBounds()"
    [attribution]="attribution()"
    [frame]="frame()"
    [routes]="routes()"
    [background]="background()"
    [foreground]="foreground()"
    [styles]="styles()"
    [assets]="assets()"
    [models]="models()"
    [label]="label()"
    [center]="center()"
    (centerChange)="wrote('center', $event)"
    [zoom]="zoom()"
    (zoomChange)="wrote('zoom', $event)"
    [bearing]="bearing()"
    (bearingChange)="wrote('bearing', $event)"
    [pitch]="pitch()"
    (pitchChange)="wrote('pitch', $event)"
    [(hovered)]="hovered"
    (activated)="picks.push($event)"
    (pointerMove)="points.push($event)"
    [markers]="markers()"
    [pins]="pins()"
    (pinActivated)="pinPicks.push($event)"
    (pinHovered)="pinHovers.push($event)"
    (pictureFailed)="pictureFailures.push($event)"
    [neatPictureProbe]="probe"
    [(follow)]="follow"
    [followBearing]="followBearing()"
    [(followState)]="followState"
    [followControl]="followControl()"
  >
    <ng-template neatMapMarker let-marker>
      <button type="button" class="stop" (click)="pressed.push(marker.id)">
        {{ marker.data }} at {{ marker.lat }}
      </button>
    </ng-template>
  </neat-map>`,
})
class Host {
  readonly tiles = signal<string | null>('map/area.pmtiles');
  readonly extras = signal<string | null>(null);
  readonly terrain = signal<NeatMapTerrain | null>(null);
  readonly pictures = signal<readonly NeatMapPicture[]>([]);
  readonly buildings = signal<NeatMapBuildings>('solid');
  readonly basemap = signal<NeatMapBasemap>('full');
  readonly basemapLabels = signal<NeatMapBasemapLabels>('auto');
  readonly interactive = signal(false);
  readonly wheel = signal<NeatMapWheel>('ctrl');
  readonly northControl = signal<NeatMapNorthControl>('auto');
  readonly zoomExtent = signal<readonly [number, number]>([0, 19]);
  readonly panBounds = signal<NeatMapBounds | null>(null);
  readonly attribution = signal<readonly string[]>([]);
  readonly frame = signal<NeatMapFrame | null>(null);
  readonly routes = signal<readonly NeatMapRoute[]>([]);
  readonly background = signal<NeatMapLayer | null>(null);
  readonly foreground = signal<NeatMapLayer | null>(null);
  readonly styles = signal<readonly NeatOverlayClassStyle[]>([]);
  readonly assets = signal('neat-map/');
  readonly models = signal<NeatMapModels>({});
  readonly label = signal('Stuttgart');
  readonly center = signal<Center>({ lat: 48.78, lon: 9.18 });
  readonly zoom = signal(14);
  readonly bearing = signal(0);
  readonly pitch = signal(0);
  readonly hovered = signal<NeatMapObjectId | null>(null);
  readonly markers = signal<readonly NeatMapMarker[]>([]);
  readonly pins = signal<readonly NeatMapPin[]>([]);
  readonly pinPicks: (string | number)[] = [];
  readonly pinHovers: (string | number | null)[] = [];
  readonly follow = signal<NeatMapObjectId | null>(null);
  readonly followBearing = signal(false);
  readonly followState = signal<NeatMapFollowState>('tracking');
  readonly followControl = signal<NeatMapFollowControl>('auto');
  /** The ids of the markers whose button was clicked. */
  readonly pressed: (string | number)[] = [];
  readonly picks: NeatMapPick[] = [];
  readonly pictureFailures: NeatMapPictureFailure[] = [];
  /** How many picture failures had been told each time the probe's effect ran. */
  readonly probed: number[] = [];
  /** A list of pictures the probe swaps for another as it sees it, as an app's effect mends one. */
  mend: {
    readonly from: readonly NeatMapPicture[];
    readonly to: readonly NeatMapPicture[];
  } | null = null;
  readonly probe = (pictures: readonly NeatMapPicture[]): void => {
    this.probed.push(this.pictureFailures.length);
    if (pictures === this.mend?.from) this.pictures.set(this.mend.to);
  };
  readonly points: (NeatMapPosition | null)[] = [];
  /** Each model's writes, in order. */
  readonly writes: [ViewModel, unknown][] = [];

  wrote(name: ViewModel, value: unknown): void {
    this.writes.push([name, value]);
    (this[name] as WritableSignal<unknown>).set(value);
  }
}

/** A 2D context that resolves `#rrggbb` to its pixel, as a browser's does; jsdom has no canvas. */
class HexContext {
  private style = '#000000';
  private pixel = [0, 0, 0];
  get fillStyle(): string {
    return this.style;
  }
  set fillStyle(css: string) {
    if (/^#[0-9a-f]{6}$/i.test(css)) this.style = css;
  }
  clearRect(): void {
    this.pixel = [0, 0, 0];
  }
  fillRect(): void {
    this.pixel = [1, 3, 5].map((i) => parseInt(this.style.slice(i, i + 2), 16));
  }
  getImageData(): { data: Uint8ClampedArray } {
    return { data: new Uint8ClampedArray([...this.pixel, 255]) };
  }
}

const NAMES = Object.keys(MAP_TOKENS) as MapColorToken[];

const car: NeatMapObject = {
  lat: 48.78,
  lon: 9.18,
  length: 4,
  width: 2,
  bearing: 0,
  label: 'car',
};
/** `#rrggbb` as `rgb()` in whole bytes, as the page resolves it for MapLibre. */
const rgbOfHex = (hex: string): string =>
  `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')})`;
const route: NeatMapLayer = {
  lines: [{ label: 'route', lonLat: new Float64Array([9.18, 48.78, 9.19, 48.79]) }],
};
const FRAME_SOURCES = (['areas', 'lines'] as const).map((kind) => sourceId('frame', kind));

/** The map's tokens on `neat-map`: each its own blue in light, the same plus one in dark. */
function tokenSheet(): HTMLStyleElement {
  const rule = (selector: string, offset: number) =>
    `${selector} { ${NAMES.map((name, i) => `--${name}: #0000${(i + offset).toString(16).padStart(2, '0')};`).join(' ')} }`;
  const sheet = document.createElement('style');
  sheet.textContent = `${rule('neat-map', 16)}\n${rule('.neat-dark neat-map', 64)}`;
  document.head.append(sheet);
  return sheet;
}

describe('NeatMap', () => {
  let module: FakeModule;
  /** The objects handed to their layer, each time. */
  let objectsGiven: MockInstance<ObjectsLayer['setObjects']>;
  /** The objects' layer's outline, each time it was told. */
  let highlights: MockInstance<ObjectsLayer['setHighlight']>;
  let frames: FrameRequestCallback[];
  let sheet: HTMLStyleElement;
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let element: HTMLElement;

  const map = (): FakeMap => module.maps[0];
  const styles = (): StyleSpecification[] =>
    map()
      .argsOf('setStyle')
      .map(([style]) => style as StyleSpecification);
  const jumps = () => map().argsOf('jumpTo');
  const runFrames = () => frames.splice(0).forEach((frame) => frame(0));
  const settle = (): Promise<void> => fixture.whenStable();
  const neatMap = (): NeatMap => fixture.debugElement.children[0].componentInstance as NeatMap;
  const source = (id: string) => map().getSource(id) as FakeGeoJSONSource;
  /**
   * How often each of the frame's sources was set: areas, lines, objects. A frame of
   * objects alone leaves the first two empty, which are then not set.
   */
  /**
   * How often the frame's sources were set (areas, lines) and its objects handed to their layer. A
   * frame of objects alone leaves the first two empty, which are then not set.
   */
  const frameSets = () => [
    ...FRAME_SOURCES.map((id) => source(id).setDataCalls.length),
    objectsGiven.mock.calls.length,
  ];
  /** The colors of the features `id` holds. */
  const colorsIn = (id: string) =>
    (source(id).data as { features: { properties: { color: string } }[] }).features.map(
      (feature) => feature.properties.color,
    );
  /** The colors of the objects last handed to their layer, as `rgb()` in whole bytes. */
  const objectColors = () =>
    (objectsGiven.mock.calls.at(-1)?.[0] ?? []).map(
      ({ rgb }) => `rgb(${rgb.map((c) => Math.round(c * 255)).join(' ')})`,
    );
  const summary = () => element.querySelector('p.sr-only')?.textContent;
  const background = (style: StyleSpecification) =>
    (style.layers[0].paint as Record<string, string>)['background-color'];

  async function create(engine?: (options: MapEngineOptions) => MapEngine): Promise<void> {
    if (engine) TestBed.overrideProvider(MAP_ENGINE, { useValue: engine });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await settle();
    element = fixture.nativeElement.querySelector('neat-map');
  }

  beforeEach(() => {
    objectsGiven = vi.spyOn(ObjectsLayer.prototype, 'setObjects');
    highlights = vi.spyOn(ObjectsLayer.prototype, 'setHighlight');
    module = fakeMaplibre();
    frames = [];
    colorProbe.context = new HexContext() as unknown as CanvasRenderingContext2D;
    sheet = tokenSheet();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });

  afterEach(() => {
    fixture?.destroy();
    sheet.remove();
    colorProbe.context = undefined;
    TestBed.inject(ThemeService).setScheme('light', { persist: false });
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('zooms on every wheel turn and shows its north button while turned, unless asked otherwise', () => {
    const bare = TestBed.createComponent(NeatMap);
    expect(bare.componentInstance.wheel()).toBe('capture');
    expect(bare.componentInstance.northControl()).toBe('auto');
    bare.destroy();
  });

  describe('with an engine', () => {
    // A tilt loads three.js; here it never arrives, so no spec loads it, and the objects stay flat.
    const noThree = () => new Promise<never>(() => undefined);
    beforeEach(() =>
      create((options) => new MapEngine({ ...options, loadThree: noThree }, module)),
    );

    it('is a figure named by its label, its one tab stop the map, only while interactive', async () => {
      expect(element.getAttribute('role')).toBe('figure');
      expect(element.getAttribute('aria-label')).toBe('Stuttgart');
      expect(element.hasAttribute('tabindex')).toBe(false);
      const canvas = element.querySelector('.maplibregl-canvas')!;
      expect(canvas.getAttribute('tabindex')).toBe('-1');
      host.interactive.set(true);
      await settle();
      expect(canvas.getAttribute('tabindex')).toBe('0');
      expect(element.hasAttribute('tabindex')).toBe(false);
    });

    it('names its tab stop by the label, which follows it', async () => {
      host.interactive.set(true);
      await settle();
      const canvas = element.querySelector('.maplibregl-canvas')!;
      expect(canvas.getAttribute('aria-label')).toBe('Stuttgart');
      host.label.set('The depot');
      await settle();
      expect(canvas.getAttribute('aria-label')).toBe('The depot');
      expect(element.getAttribute('aria-label')).toBe('The depot');
    });

    it('marks itself interactive for the grab cursor, which MapLibre’s own class cannot say', async () => {
      // MapLibre marks its canvas container interactive once, when it is made, and never unmarks it.
      expect(element.querySelector('.maplibregl-interactive')).not.toBeNull();
      expect(element.hasAttribute('data-interactive')).toBe(false);
      host.interactive.set(true);
      await settle();
      expect(element.hasAttribute('data-interactive')).toBe(true);
      host.interactive.set(false);
      await settle();
      expect(element.hasAttribute('data-interactive')).toBe(false);
    });

    it('shows the grab cursor only on an interactive map', () => {
      const rules = domSheet.replace(/\/\*[\s\S]*?\*\//g, '');
      const cursors = [...rules.matchAll(/([^{}]+)\{[^}]*cursor:/g)].map((rule) => rule[1].trim());
      expect(cursors.length).toBeGreaterThan(0);
      for (const selector of cursors) {
        expect(selector).toMatch(/^neat-map\[data-interactive\]/);
        expect(selector).not.toContain('maplibregl-interactive');
      }
    });

    it('places MapLibre’s markers from the map’s top left and gives them no look of the kit’s', () => {
      const rules = domSheet.replace(/\/\*[\s\S]*?\*\//g, '');
      const marker = /neat-map \.maplibregl-marker\s*\{([^}]*)\}/.exec(rules)![1];
      const properties = [...marker.matchAll(/([\w-]+)\s*:/g)].map((match) => match[1]);
      expect(properties.sort()).toEqual(['left', 'position', 'top', 'will-change']);
      expect(rules.match(/maplibregl-marker/g)).toHaveLength(1);
    });

    it('creates the map in its own element, with the view, the limits and the wheel', () => {
      const container = map().options['container'] as HTMLElement;
      expect(element.contains(container)).toBe(true);
      expect(map().options).toMatchObject({
        center: [9.18, 48.78],
        zoom: 14,
        bearing: 0,
        pitch: 0,
        minZoom: 0,
        maxZoom: 19,
        cooperativeGestures: true,
      });
      expect(map().dragPan.isEnabled()).toBe(false);
    });

    it('sets the style once, in the colors of the tokens, from the tile source', () => {
      expect(styles()).toHaveLength(1);
      const [style] = styles();
      expect(background(style)).toBe('rgb(0 0 16)');
      expect(style.sources['openmaptiles']).toMatchObject({
        type: 'vector',
        url: `pmtiles://${new URL('map/area.pmtiles', document.baseURI).href}`,
      });
    });

    it('sets the style again exactly once per scheme switch, in the new colors', async () => {
      const theme = TestBed.inject(ThemeService);
      theme.setScheme('dark', { persist: false });
      await settle();
      expect(styles()).toHaveLength(2);
      expect(background(styles()[1])).toBe('rgb(0 0 64)');
      theme.setScheme('light', { persist: false });
      await settle();
      expect(styles()).toHaveLength(3);
      expect(background(styles()[2])).toBe('rgb(0 0 16)');
    });

    it('does not set the style for an input that does not change it', async () => {
      host.interactive.set(true);
      host.wheel.set('capture');
      host.zoom.set(10);
      host.attribution.set(['Survey office']);
      host.panBounds.set({ west: 9, south: 48, east: 10, north: 49 });
      await settle();
      expect(styles()).toHaveLength(1);
    });

    it('hands MapLibre the quiet look in colors mixed toward the land by QUIET_SHARE', async () => {
      host.basemap.set('quiet');
      await settle();
      const quiet = styles().at(-1)!;
      const paint = (id: string) =>
        quiet.layers.find((l) => l.id === id)?.paint as Record<string, unknown>;
      // Each token is its own blue, 16 and up in light (`tokenSheet`): land 16, the rest mixed.
      const blue = (name: MapColorToken) => 16 + NAMES.indexOf(name);
      const half = (name: MapColorToken) =>
        Math.round(blue(name) + (blue('neat-map-land') - blue(name)) * QUIET_SHARE);
      expect(background(quiet)).toBe('rgb(0 0 16)');
      const casing = quiet.layers.find((l) => l.id.endsWith('-casing'))!;
      expect(paint(casing.id)['line-color']).toBe(`rgb(0 0 ${half('neat-map-road-casing')})`);
      expect(paint(casing.id)).not.toHaveProperty('line-opacity');
      const label = quiet.layers.find(isLabel)!;
      expect(JSON.stringify(label.paint)).toContain(`rgb(0 0 ${blue('neat-map-label-halo')})`);
    });

    it('sets a new style for a new look, a new tile source and a new assets folder', async () => {
      host.basemap.set('quiet');
      await settle();
      expect(styles()).toHaveLength(2);
      host.basemap.set('none');
      await settle();
      expect(styles()[2].sources).not.toHaveProperty('openmaptiles');
      host.basemap.set('full');
      host.tiles.set(NEAT_MAP_OPENFREEMAP);
      await settle();
      expect(styles()).toHaveLength(4);
      expect(styles()[3].sources['openmaptiles']).toMatchObject({ url: NEAT_MAP_OPENFREEMAP });
      host.assets.set('https://cdn.example/map/');
      await settle();
      expect(styles()[4].glyphs).toBe('https://cdn.example/map/glyphs/{fontstack}/{range}.pbf');
    });

    it('needs no tiles without a base map: it fetches no tile and credits none', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      host.basemap.set('none');
      await settle();
      const count = styles().length;
      host.tiles.set(null);
      await settle();
      // A map without a base map never reads its tiles, so its style is the same.
      expect(styles()).toHaveLength(count);
      expect(map().getSource('openmaptiles')).toBeUndefined();
      expect(element.querySelector('.attribution')).toBeNull();
      host.attribution.set(['Imagery: Survey office']);
      await settle();
      expect(element.querySelector('.attribution')?.textContent?.trim()).toBe(
        'Imagery: Survey office',
      );
      expect(warn).not.toHaveBeenCalled();
    });

    it('draws as none in full and quiet without tiles, credits as none does, and says so once in dev mode', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      host.basemap.set('none');
      await settle();
      const none = styles().at(-1)!;
      const count = styles().length;
      host.basemap.set('full');
      host.tiles.set(null);
      await settle();
      // The same style as `none`'s, so none is set anew.
      expect(styles()).toHaveLength(count);
      expect(map().getSource('openmaptiles')).toBeUndefined();
      expect(element.querySelector('.attribution')).toBeNull();
      host.basemap.set('quiet');
      await settle();
      expect(styles().at(-1)).toBe(none);
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toBe(
        'neat-map: basemap "full" draws no base map, as tiles is missing: it draws as "none" does',
      );
      host.tiles.set('map/area.pmtiles');
      await settle();
      expect(styles().at(-1)!.sources['openmaptiles']).toMatchObject({
        url: expect.stringMatching(/area\.pmtiles$/),
      });
      expect(element.querySelectorAll('.attribution > *')).toHaveLength(2);
    });

    it('sets a new style for new base map labels, its colors still the look’s', async () => {
      const symbols = (style: StyleSpecification) => style.layers.filter(isLabel).map((l) => l.id);
      const colorsOf = (style: StyleSpecification) =>
        style.layers.filter((l) => !isLabel(l)).map((l) => JSON.stringify(l.paint));
      const full = styles().at(-1)!;
      expect(symbols(full)).toContain('poi-name');
      host.basemapLabels.set('major');
      await settle();
      expect(styles()).toHaveLength(2);
      const major = styles()[1];
      expect(symbols(major)).not.toContain('poi-name');
      expect(symbols(major)).not.toContain('place-small');
      expect(colorsOf(major)).toEqual(colorsOf(full));
      host.basemapLabels.set('none');
      await settle();
      expect(symbols(styles()[2])).toEqual([]);
      host.basemap.set('quiet');
      host.basemapLabels.set('all');
      await settle();
      const quietAll = styles().at(-1)!;
      expect(symbols(quietAll)).toEqual(symbols(full));
      host.basemapLabels.set('auto');
      await settle();
      expect(colorsOf(quietAll)).toEqual(colorsOf(styles().at(-1)!));
      expect(colorsOf(quietAll)).not.toEqual(colorsOf(full));
    });

    describe('the terrain', () => {
      const credit = () =>
        [...element.querySelectorAll('.attribution a')].find((a) =>
          a.textContent?.includes('Mapterhorn'),
        );

      it('is off by default: no source, no hillshade, no engine call, no credit', async () => {
        const style = styles()[0];
        expect(style.sources).not.toHaveProperty('terrain');
        expect(style.sources).not.toHaveProperty('hillshade');
        expect(style.layers.map((l) => l.id)).not.toContain('hillshade');
        expect(style).not.toHaveProperty('terrain');
        expect(map().argsOf('setTerrain')).toEqual([]);
        expect(credit()).toBeUndefined();
      });

      it('adds the elevation source, tells the engine its exaggeration and credits Mapterhorn', async () => {
        map().loadStyle();
        host.pitch.set(30);
        await settle();
        host.terrain.set({ tiles: 'map/dem.pmtiles', exaggeration: 2 });
        await settle();
        const style = styles().at(-1)!;
        expect(style.sources['terrain']).toMatchObject({
          type: 'raster-dem',
          encoding: 'terrarium',
          tileSize: 512,
          url: `pmtiles://${new URL('map/dem.pmtiles', document.baseURI).href}`,
        });
        expect(style.sources['hillshade']).toEqual(style.sources['terrain']);
        expect(style.layers.map((l) => l.id)).toContain('hillshade');
        expect(map().getTerrain()).toEqual({ source: 'terrain', exaggeration: 2 });
        expect(credit()?.textContent?.trim()).toBe('Terrain:\u00a0Mapterhorn');
        expect(credit()?.getAttribute('href')).toBe('https://mapterhorn.com/attribution');
        // One of the corner's credits, as the others are, not inside another one.
        const items = [...element.querySelectorAll('.attribution > *')];
        expect(items.filter((item) => item.contains(credit()!))).toHaveLength(1);
        host.terrain.set(null);
        await settle();
        expect(styles().at(-1)!.sources).not.toHaveProperty('terrain');
        expect(styles().at(-1)!.sources).not.toHaveProperty('hillshade');
        expect(map().getTerrain()).toBeNull();
        expect(credit()).toBeUndefined();
      });

      it('tells the engine whether the objects stand tilted to the slope, level by default', async () => {
        const onSlope = vi.spyOn(MapEngine.prototype, 'setObjectsOnSlope');
        host.terrain.set({ tiles: 'map/dem.pmtiles' });
        await settle();
        expect(onSlope).toHaveBeenLastCalledWith(false);
        host.terrain.set({ tiles: 'map/dem.pmtiles', objects: 'slope' });
        await settle();
        expect(onSlope).toHaveBeenLastCalledWith(true);
        host.terrain.set(null);
        await settle();
        expect(onSlope).toHaveBeenLastCalledWith(false);
      });

      it('counts an exaggeration that is no number as 1, and resolves relative tiles on the document', async () => {
        vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
        host.pitch.set(30);
        host.terrain.set({ tiles: 'dem.json', exaggeration: NaN });
        await settle();
        map().loadStyle();
        expect(styles().at(-1)!.sources['terrain']).toMatchObject({ url: 'https://h/ui/dem.json' });
        expect(map().getTerrain()).toEqual({ source: 'terrain', exaggeration: 1 });
      });
    });

    it('draws the extras from their own tiles, a .pmtiles file through the kit’s protocol', async () => {
      expect(styles()[0].sources).not.toHaveProperty('extras');
      host.extras.set('map/area-extras.pmtiles');
      await settle();
      expect(styles()[1].sources['extras']).toMatchObject({
        type: 'vector',
        url: `pmtiles://${new URL('map/area-extras.pmtiles', document.baseURI).href}`,
      });
      expect(styles()[1].layers.map((l) => l.id)).toContain('extras-tree');
      host.extras.set(null);
      await settle();
      expect(styles()[2].sources).not.toHaveProperty('extras');
    });

    describe('a malformed address', () => {
      let warn: MockInstance<typeof console.warn>;
      const words = () => warn.mock.calls.map(([said]) => said);
      beforeEach(() => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      });

      it('in tiles counts as no tiles: the map draws as none, credits no tiles and says so once', async () => {
        host.basemap.set('none');
        await settle();
        const none = styles().at(-1)!;
        host.basemap.set('full');
        host.tiles.set(MALFORMED);
        await settle();
        host.basemap.set('quiet');
        host.tiles.set(MALFORMED);
        await settle();
        expect(styles().at(-1)).toEqual(none);
        expect(styles().at(-1)!.sources).not.toHaveProperty('openmaptiles');
        expect(element.querySelector('.attribution')).toBeNull();
        expect(words()).toEqual([
          saidMalformed('tiles'),
          'neat-map: basemap "full" draws no base map, as tiles is missing: it draws as "none" does',
        ]);
      });

      it('in extras counts as no extras, said once', async () => {
        host.extras.set(MALFORMED);
        await settle();
        host.basemap.set('quiet');
        await settle();
        expect(styles().at(-1)!.sources).not.toHaveProperty('extras');
        expect(styles().at(-1)!.sources).toHaveProperty('openmaptiles');
        expect(words()).toEqual([saidMalformed('extras')]);
      });

      it('in the terrain’s tiles counts as no terrain: none drawn, none credited, said once', async () => {
        map().loadStyle();
        host.pitch.set(30);
        host.terrain.set({ tiles: MALFORMED, exaggeration: 2 });
        await settle();
        host.terrain.set({ tiles: MALFORMED });
        await settle();
        expect(styles().at(-1)!.sources).not.toHaveProperty('terrain');
        expect(styles().at(-1)!.sources).not.toHaveProperty('hillshade');
        expect(map().argsOf('setTerrain')).toEqual([]);
        expect(element.querySelector('.attribution')?.textContent).not.toContain('Mapterhorn');
        expect(words()).toEqual([saidMalformed('terrain.tiles')]);
      });

      it('in assets counts as not given: the glyphs come from the default folder, said once', async () => {
        host.assets.set(MALFORMED);
        await settle();
        host.basemap.set('quiet');
        await settle();
        const folder = new URL('neat-map/', document.baseURI).href;
        expect(styles().at(-1)!.glyphs).toBe(`${folder}glyphs/{fontstack}/{range}.pbf`);
        expect(words()).toEqual([saidMalformed('assets')]);
      });
    });

    it('stands the buildings solid by default, and see-through as the app says', async () => {
      const opacity = (i: number) =>
        (
          styles()[i].layers.find((l) => l.id === 'building-3d') as {
            paint: Record<string, unknown>;
          }
        ).paint['fill-extrusion-opacity'];
      expect(opacity(0)).toBe(1);
      host.buildings.set('see-through');
      await settle();
      expect(opacity(1)).toBe(0.8);
    });

    it('writes each view model once for a user move, and moves the camera no more', async () => {
      map().userMove({ lng: 9.2, lat: 48.8, zoom: 15.5, bearing: -30, pitch: 40 });
      runFrames();
      await settle();
      expect(host.writes).toEqual([
        ['center', { lat: 48.8, lon: 9.2 }],
        ['zoom', 15.5],
        ['bearing', 330],
        ['pitch', 40],
      ]);
      expect(jumps()).toHaveLength(0);
    });

    it('moves the camera no more for a user move on a map turned west of north', async () => {
      map().userMove({ bearing: -33.7 });
      runFrames();
      await settle();
      expect(host.writes).toEqual([['bearing', host.bearing()]]);
      expect(host.bearing()).toBeCloseTo(326.3, 10);
      expect(jumps()).toHaveLength(0);
    });

    it('writes only the view models a user move changed', async () => {
      map().userMove({ lng: 9.18, lat: 48.78, zoom: 16, bearing: 0, pitch: 0 });
      runFrames();
      await settle();
      expect(host.writes).toEqual([['zoom', 16]]);
    });

    it('moves the camera once for an app write, and not for one equal to the view shown', async () => {
      host.zoom.set(12);
      await settle();
      expect(jumps()).toEqual([[{ center: [9.18, 48.78], zoom: 12, bearing: 0, pitch: 0 }]]);
      host.center.set({ lat: 48.78, lon: 9.18 });
      host.bearing.set(360);
      await settle();
      expect(jumps()).toHaveLength(1);
      expect(host.writes).toEqual([]);
    });

    it('takes back its own view from a user-move frame without writing or moving again', async () => {
      // A user move is waiting for its frame when the app moves the camera: the frame then reads
      // the app's own view back.
      map().userMove({ zoom: 14.2 });
      host.zoom.set(11);
      await settle();
      expect(jumps()).toHaveLength(1);
      runFrames();
      await settle();
      expect(host.writes).toEqual([]);
      expect(jumps()).toHaveLength(1);
    });

    it('follows the user while the app writes the view, with no loop', async () => {
      host.zoom.set(12);
      await settle();
      map().userMove({ lng: 9.3, lat: 48.9, zoom: 13 });
      runFrames();
      await settle();
      expect(host.writes).toEqual([
        ['center', { lat: 48.9, lon: 9.3 }],
        ['zoom', 13],
      ]);
      expect(jumps()).toHaveLength(1);
      host.zoom.set(13);
      await settle();
      expect(jumps()).toHaveLength(1);
    });

    it('moves nothing and says nothing for a zoom that is no number', async () => {
      const warn = vi.spyOn(console, 'warn');
      const error = vi.spyOn(console, 'error');
      host.zoom.set(Number.NaN);
      await settle();
      expect(jumps()).toHaveLength(0);
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      expect(host.zoom()).toBeNaN();
    });

    it('holds a view the camera cannot take to what it can, leaving the models as written', async () => {
      host.zoom.set(30);
      host.center.set({ lat: 89, lon: 9.18 });
      host.pitch.set(90);
      await settle();
      expect(jumps()).toEqual([[{ center: [9.18, 85.051129], zoom: 19, bearing: 0, pitch: 85 }]]);
      expect(host.zoom()).toBe(30);
      expect(host.center()).toEqual({ lat: 89, lon: 9.18 });
      expect(host.pitch()).toBe(90);
      expect(host.writes).toEqual([]);
      // Held, the view is the one shown: writing the same again moves nothing.
      host.zoom.set(25);
      await settle();
      expect(jumps()).toHaveLength(1);
    });

    it('shows the north button on an interactive map while it is turned, and turns it to north', async () => {
      const north = () => element.querySelector<HTMLButtonElement>('button.north');
      host.bearing.set(30);
      await settle();
      expect(north(), 'a still map').toBeNull();
      host.interactive.set(true);
      host.bearing.set(0);
      await settle();
      expect(north(), 'at north').toBeNull();
      host.bearing.set(-30);
      await settle();
      const button = north()!;
      expect(button.getAttribute('aria-label')).toBe('Turn to north');
      expect(button.querySelector('neat-icon')?.getAttribute('data-icon')).toBe('north');
      // The needle points north as the map shows it.
      expect(button.querySelector<HTMLElement>('neat-icon')!.style.rotate).toBe('30deg');
      const before = map().argsOf('easeTo').length;
      button.click();
      await settle();
      const [options, by] = map().argsOf('easeTo').at(-1)! as [Record<string, unknown>, unknown];
      expect(map().argsOf('easeTo')).toHaveLength(before + 1);
      expect(options).toMatchObject({ bearing: 0 });
      expect(options).not.toHaveProperty('pitch');
      // A move of the kit's, as a fit's: it lets go of nothing the user holds.
      expect(by).toEqual({ neatKit: true });
      // The view models take the move at the next frame.
      runFrames();
      await settle();
      expect(host.writes.at(-1)).toEqual(['bearing', 0]);
      expect(north()).toBeNull();
    });

    it('shows the north button always or never as asked, and never while turning with a car', async () => {
      const north = () => element.querySelector('button.north');
      host.interactive.set(true);
      host.northControl.set('always');
      await settle();
      expect(north(), 'always, at north').not.toBeNull();
      host.northControl.set('none');
      host.bearing.set(45);
      await settle();
      expect(north(), 'none').toBeNull();
      host.northControl.set('auto');
      host.follow.set('a');
      host.followBearing.set(true);
      await settle();
      expect(north(), 'turning with a followed object').toBeNull();
    });

    it('switches the gestures, the wheel, the zoom extent and the pan bounds', async () => {
      host.interactive.set(true);
      await settle();
      expect(map().dragPan.isEnabled()).toBe(true);
      host.wheel.set('capture');
      await settle();
      expect(map().cooperativeGestures.isEnabled()).toBe(false);
      host.zoomExtent.set([4, 12]);
      await settle();
      expect([map().minZoom, map().maxZoom]).toEqual([4, 12]);
      host.panBounds.set({ west: 9, south: 48, east: 10, north: 49 });
      await settle();
      expect(map().argsOf('setMaxBounds').at(-1)).toEqual([
        [
          [9, 48],
          [10, 49],
        ],
      ]);
      host.interactive.set(false);
      await settle();
      expect(map().dragPan.isEnabled()).toBe(false);
    });

    it('attributes the data to OpenStreetMap and the schema to OpenMapTiles with links, the tiles to OpenFreeMap, and shows the app’s attribution as text', async () => {
      // Each "©" is joined to its name by a no-break space, so a narrow map never ends a line on it.
      const parts = () => [...element.querySelectorAll('.attribution > *')];
      const [osm, openMapTiles] = parts();
      expect(osm.textContent?.trim()).toBe('©\u00a0OpenStreetMap contributors');
      expect(osm.querySelector('a')?.getAttribute('href')).toBe(
        'https://www.openstreetmap.org/copyright',
      );
      expect(openMapTiles.textContent?.trim()).toBe('©\u00a0OpenMapTiles');
      expect(openMapTiles.querySelector('a')?.getAttribute('href')).toBe(
        'https://openmaptiles.org/',
      );
      expect(parts()).toHaveLength(2);
      host.tiles.set(NEAT_MAP_OPENFREEMAP);
      host.attribution.set(['<b>Survey office</b>', 'Fleet data']);
      await settle();
      expect(parts().map((part) => part.textContent?.trim())).toEqual([
        '©\u00a0OpenStreetMap contributors',
        '©\u00a0OpenMapTiles',
        'OpenFreeMap',
        '<b>Survey office</b>',
        'Fleet data',
      ]);
      expect(element.querySelector('.attribution b')).toBeNull();
    });

    it('credits only what it shows without a base map: the app’s attribution and the terrain, no tiles', async () => {
      const parts = () =>
        [...element.querySelectorAll('.attribution > *')].map((part) => part.textContent?.trim());
      host.tiles.set(NEAT_MAP_OPENFREEMAP);
      host.basemap.set('none');
      await settle();
      expect(element.querySelector('.attribution'), 'nothing to credit').toBeNull();
      host.attribution.set(['Imagery: Survey office']);
      host.terrain.set({ tiles: 'map/dem.pmtiles' });
      await settle();
      expect(parts()).toEqual(['Terrain:\u00a0Mapterhorn', 'Imagery: Survey office']);
      host.basemap.set('quiet');
      await settle();
      expect(parts()).toEqual([
        '©\u00a0OpenStreetMap contributors',
        '©\u00a0OpenMapTiles',
        'OpenFreeMap',
        'Terrain:\u00a0Mapterhorn',
        'Imagery: Survey office',
      ]);
    });

    it('shows each credit once: none of the app’s that one of the map’s shown says, nor one the list repeats', async () => {
      const parts = () =>
        [...element.querySelectorAll('.attribution > *')].map((part) => part.textContent?.trim());
      host.basemap.set('none');
      host.tiles.set(NEAT_MAP_OPENFREEMAP);
      // OpenStreetMap data on a map without a base map: the app credits it itself.
      host.attribution.set([
        '© OpenStreetMap contributors',
        'Fleet data',
        ' fleet\u00a0\u00a0DATA ',
        'openfreemap',
        'Terrain: Mapterhorn',
        'FLEET   data',
      ]);
      await settle();
      expect(parts()).toEqual([
        '© OpenStreetMap contributors',
        'Fleet data',
        'openfreemap',
        'Terrain: Mapterhorn',
      ]);
      // The map's own credits now say what three of the app's say.
      host.basemap.set('full');
      host.terrain.set({ tiles: 'map/dem.pmtiles' });
      await settle();
      expect(parts()).toEqual([
        '©\u00a0OpenStreetMap contributors',
        '©\u00a0OpenMapTiles',
        'OpenFreeMap',
        'Terrain:\u00a0Mapterhorn',
        'Fleet data',
      ]);
      host.tiles.set('map/area.pmtiles');
      await settle();
      expect(parts()).toEqual([
        '©\u00a0OpenStreetMap contributors',
        '©\u00a0OpenMapTiles',
        'Terrain:\u00a0Mapterhorn',
        'Fleet data',
        'openfreemap',
      ]);
    });

    describe('the pictures', () => {
      const AREA = { west: 9.17, south: 48.77, east: 9.19, north: 48.79 };
      const DETAIL = { west: 9.175, south: 48.775, east: 9.18, north: 48.78 };
      const OUTSIDE =
        'its bounds (west 9.17, south 48.77, east 9.19, north 90) are outside the world: west ' +
        'below east, south below north, latitudes within ±85.051129, and at most 360° of longitude';
      const picture = (index = 0) =>
        map().getSource(`picture-${index}`) as FakeImageSource | undefined;
      const pictureLayers = () =>
        map()
          .layers.map((layer) => layer.id)
          .filter((id) => /^picture[-:]/.test(id));
      const corners = ({ west, south, east, north }: NeatMapBounds) => [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ];

      beforeEach(() => map().loadStyle());

      it('draws none by default', () => {
        expect(Object.keys(styles()[0].sources).filter((id) => id.startsWith('picture'))).toEqual(
          [],
        );
        expect(picture()).toBeUndefined();
        expect(pictureLayers()).toEqual([]);
      });

      it('lays a picture over its bounds, its address resolved on the document, and changes and clears it', async () => {
        vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
        host.pictures.set([{ src: 'map/area.webp', bounds: AREA }]);
        await settle();
        expect(styles()).toHaveLength(2);
        expect(picture()?.spec).toEqual({
          type: 'image',
          url: 'https://h/ui/map/area.webp',
          coordinates: corners(AREA),
        });
        expect(map().getLayer('picture-0')).toMatchObject({ type: 'raster', source: 'picture-0' });
        const moved = { ...AREA, west: 9.16 };
        host.pictures.set([{ src: 'https://cdn.example/flight.jpg', bounds: moved }]);
        await settle();
        expect(picture()?.spec).toEqual({
          type: 'image',
          url: 'https://cdn.example/flight.jpg',
          coordinates: corners(moved),
        });
        host.pictures.set([]);
        await settle();
        expect(picture()).toBeUndefined();
        expect(pictureLayers()).toEqual([]);
      });

      it('lays two pictures in the list’s order, the first lowest, over the areas and under the roads', async () => {
        vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/detail.png', bounds: DETAIL },
        ]);
        await settle();
        expect(picture(0)?.spec).toMatchObject({ url: 'https://h/ui/map/area.webp' });
        expect(picture(1)?.spec).toEqual({
          type: 'image',
          url: 'https://h/ui/map/detail.png',
          coordinates: corners(DETAIL),
        });
        const shown = map().layers.map((layer) => layer.id);
        const at = shown.indexOf('picture-0');
        expect(shown.slice(at - 1, at + 2)).toEqual(['building-line', 'picture-0', 'picture-1']);
        expect(shown.indexOf('road-major-fill')).toBeGreaterThan(at + 1);
        host.basemap.set('none');
        await settle();
        expect(
          map()
            .layers.map((layer) => layer.id)
            .slice(0, 3),
        ).toEqual(['background', 'picture-0', 'picture-1']);
        host.pictures.set([{ src: 'map/detail.png', bounds: DETAIL }]);
        await settle();
        expect(picture(0)?.spec).toMatchObject({ url: 'https://h/ui/map/detail.png' });
        expect(picture(1)).toBeUndefined();
        expect(pictureLayers()).toEqual(['picture-0']);
      });

      it('keeps the pictures through a scheme switch, whose style leaves their sources as they were', async () => {
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/detail.png', bounds: DETAIL },
        ]);
        await settle();
        const held = [picture(0), picture(1)];
        expect(held.every((source) => source instanceof FakeImageSource)).toBe(true);
        const specs = held.map((source) => source?.spec);
        TestBed.inject(ThemeService).setScheme('dark', { persist: false });
        await settle();
        expect(styles()).toHaveLength(3);
        expect(picture(0)).toBe(held[0]);
        expect(picture(1)).toBe(held[1]);
        expect([picture(0)?.spec, picture(1)?.spec]).toEqual(specs);
      });

      it('draws in every look', async () => {
        host.pictures.set([{ src: 'map/area.webp', bounds: AREA }]);
        for (const basemap of ['full', 'quiet', 'none'] as const) {
          host.basemap.set(basemap);
          await settle();
          expect(picture(), basemap).toBeDefined();
        }
      });

      it('is busy while the pictures load, as for the base map’s tiles, until a frame draws them all', async () => {
        map().fire('render');
        await settle();
        expect(element.hasAttribute('aria-busy')).toBe(false);
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/detail.png', bounds: DETAIL },
        ]);
        await settle();
        expect(element.getAttribute('aria-busy')).toBe('true');
        map().fire('render');
        await settle();
        expect(element.getAttribute('aria-busy'), 'none loaded yet').toBe('true');
        map().finishImage('picture-0');
        map().fire('render');
        await settle();
        expect(element.getAttribute('aria-busy'), 'the second not loaded yet').toBe('true');
        map().finishImage('picture-1');
        map().fire('render');
        await settle();
        expect(element.hasAttribute('aria-busy')).toBe(false);
      });

      it('ends being busy for a picture that fails to load, asking for the frame that ends it, and says so once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        map().fire('render');
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/missing.webp', bounds: DETAIL },
        ]);
        await settle();
        map().finishImage('picture-0');
        // MapLibre draws the first; the second is still on its way.
        map().fire('render');
        await settle();
        expect(element.getAttribute('aria-busy')).toBe('true');
        const asked = map().argsOf('triggerRepaint').length;
        // Its request fails. MapLibre then counts it as loaded but draws no frame of its own.
        map().finishImage('picture-1', { failed: true });
        expect(map().argsOf('triggerRepaint')).toHaveLength(asked + 1);
        // The frame asked for.
        map().fire('render');
        await settle();
        expect(element.hasAttribute('aria-busy')).toBe(false);
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0][0]).toMatch(/Could not load image \S+\/map\/missing\.webp/);
      });

      it('asks for no frame for an error of the app’s data, nor while it is not busy', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        map().fire('render');
        await settle();
        const asked = map().argsOf('triggerRepaint').length;
        map().fire('error', { error: new Error('a tile failed'), sourceId: 'openmaptiles' });
        map().fire('dataloading', { dataType: 'source', sourceId: 'openmaptiles' });
        map().fire('error', { error: new Error('bad data'), sourceId: FRAME_SOURCES[0] });
        expect(map().argsOf('triggerRepaint')).toHaveLength(asked);
      });

      it('draws no picture whose bounds leave the world, said once in dev mode, and the rest of the map', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        host.pictures.set([{ src: 'map/area.webp', bounds: { ...AREA, north: 90 } }]);
        await settle();
        host.pictures.set([{ src: 'map/area.webp', bounds: { ...AREA, east: Number.NaN } }]);
        await settle();
        expect(picture()).toBeUndefined();
        expect(map().getLayer('background')).toBeDefined();
        expect(element.querySelector('.note')).toBeNull();
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0][0]).toBe(`neat-map: pictures[0] is drawn as nothing: ${OUTSIDE}`);
      });

      it('knows a picture with an id by it: moved, or with others inserted or removed, it keeps its loaded image', async () => {
        vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
        const area = { id: 'area', src: 'map/area.webp', bounds: AREA };
        const detail = { id: 'detail', src: 'map/detail.png', bounds: DETAIL };
        const byId = (id: string) =>
          map().getSource(`picture:${id}`) as FakeImageSource | undefined;
        host.pictures.set([area, detail]);
        await settle();
        map().finishImage('picture:area');
        map().finishImage('picture:detail');
        const held = [byId('area'), byId('detail')];
        expect(held.every((source) => source instanceof FakeImageSource && source.loaded)).toBe(
          true,
        );
        expect(pictureLayers()).toEqual(['picture:area', 'picture:detail']);
        // Moved: the same sources, loaded, their layers in the new order.
        host.pictures.set([detail, area]);
        await settle();
        expect([byId('area'), byId('detail')]).toEqual(held);
        expect(byId('area')).toBe(held[0]);
        expect(byId('detail')).toBe(held[1]);
        expect(held.every((source) => source?.loaded)).toBe(true);
        expect(pictureLayers()).toEqual(['picture:detail', 'picture:area']);
        // One without an id inserted before them, then one removed: the others stay.
        host.pictures.set([{ src: 'map/wide.webp', bounds: AREA }, detail, area]);
        await settle();
        expect(pictureLayers()).toEqual(['picture-0', 'picture:detail', 'picture:area']);
        host.pictures.set([area]);
        await settle();
        expect(byId('area')).toBe(held[0]);
        expect(byId('area')?.loaded).toBe(true);
        expect(byId('detail')).toBeUndefined();
        expect(pictureLayers()).toEqual(['picture:area']);
        // A new address loads it again.
        host.pictures.set([{ ...area, src: 'map/area-2026.webp' }]);
        await settle();
        expect(byId('area')).not.toBe(held[0]);
        expect(byId('area')?.loaded).toBe(false);
        expect(byId('area')?.spec).toMatchObject({ url: 'https://h/ui/map/area-2026.webp' });
      });

      it('draws a second picture with an id already given as nothing, said once in dev mode', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const pictures = [
          { id: 'site', src: 'map/area.webp', bounds: AREA },
          { src: 'map/plain.webp', bounds: AREA },
          { id: 'site', src: 'map/detail.png', bounds: DETAIL },
        ];
        host.pictures.set(pictures);
        await settle();
        expect(pictureLayers()).toEqual(['picture:site', 'picture-1']);
        expect(map().getSource('picture:site')?.spec).toMatchObject({
          url: expect.stringMatching(/area\.webp$/),
        });
        host.pictures.set([...pictures]);
        await settle();
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0][0]).toBe(
          'neat-map: pictures[2] is drawn as nothing: its id "site" is an earlier one\u2019s',
        );
        // The first holds its id even while it is drawn as nothing, so the outcome does not flip
        // with its bounds; an id is quoted as JSON, whatever it holds.
        host.pictures.set([
          { id: 'say "hi"', src: 'map/area.webp', bounds: { ...AREA, north: 90 } },
          { id: 'say "hi"', src: 'map/detail.png', bounds: DETAIL },
        ]);
        await settle();
        expect(pictureLayers()).toEqual([]);
        expect(warn.mock.calls.slice(1).map(([words]) => words)).toEqual([
          `neat-map: pictures[0] is drawn as nothing: ${OUTSIDE}`,
          'neat-map: pictures[1] is drawn as nothing: its id "say \\"hi\\"" is an earlier one\u2019s',
        ]);
      });

      it('lays a picture across the antimeridian, or on another copy of the world, where it is on the globe', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const band = { south: 60, north: 70 };
        host.pictures.set([
          { src: 'map/strait.webp', bounds: { ...band, west: 175, east: 185 } },
          { src: 'map/far.webp', bounds: { ...band, west: 530, east: 545 } },
        ]);
        await settle();
        expect(picture(0)?.spec).toMatchObject({
          coordinates: corners({ ...band, west: -185, east: -175 }),
        });
        expect(picture(1)?.spec).toMatchObject({
          coordinates: corners({ ...band, west: 170, east: 185 }),
        });
        expect(warn).not.toHaveBeenCalled();
      });

      it('draws no picture too small for MapLibre to place, said once in dev mode', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        // 0.3 m a side at the equator, under MapLibre's 0.6 m.
        const side = 360 / 2 ** 27;
        const tiny = { west: 8, south: 0, east: 8 + side, north: side };
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/speck.webp', bounds: tiny },
        ]);
        await settle();
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/speck.webp', bounds: { ...tiny } },
        ]);
        await settle();
        expect(pictureLayers()).toEqual(['picture-0']);
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0][0]).toMatch(
          /^neat-map: pictures\[1\] is drawn as nothing: its bounds .* are too small for MapLibre to place an image: its longer side in Web Mercator must be more than 2⁻²⁶ of the world, 0\.6 m at the equator$/,
        );
        // Twice that, 1.2 m, is drawn.
        host.pictures.set([{ src: 'map/speck.webp', bounds: { ...tiny, east: 8 + 4 * side } }]);
        await settle();
        expect(pictureLayers()).toEqual(['picture-0']);
        expect(picture(0)?.spec).toMatchObject({ url: expect.stringMatching(/speck\.webp$/) });
      });

      describe('pictureFailed', () => {
        const failures = () => host.pictureFailures;
        /** The failures told, as reason, index and the picture's `src`. */
        const told = () =>
          failures().map(({ reason, index, picture }) => [reason, index, picture.src]);

        beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));

        it('tells a picture whose image did not load, once, with the app’s own picture and its index', async () => {
          const area = { src: 'map/area.webp', bounds: AREA };
          const missing = { src: 'map/missing.webp', bounds: DETAIL };
          host.pictures.set([area, missing]);
          await settle();
          map().finishImage('picture-0');
          expect(failures()).toEqual([]);
          map().finishImage('picture-1', { failed: true });
          expect(failures()).toHaveLength(1);
          const [failure] = failures();
          expect(failure.picture).toBe(missing);
          expect(failure).toMatchObject({ index: 1, reason: 'load' });
          expect(failure.message).toMatch(/^Could not load image \S+\/map\/missing\.webp$/);
          // A scheme switch keeps the source, and MapLibre telling the same error again (as a
          // style built anew would) tells nothing new.
          TestBed.inject(ThemeService).setScheme('dark', { persist: false });
          await settle();
          map().fire('error', {
            error: new Error('Could not load image again'),
            sourceId: 'picture-1',
          });
          host.pictures.set([area, { ...missing }]);
          await settle();
          expect(failures()).toHaveLength(1);
        });

        it('tells a picture given a new address that fails again, and one with an id at its index then', async () => {
          host.pictures.set([{ id: 'site', src: 'map/missing.webp', bounds: AREA }]);
          await settle();
          map().finishImage('picture:site', { failed: true });
          const moved = { id: 'site', src: 'map/still-missing.webp', bounds: AREA };
          const plain = { src: 'map/area.webp', bounds: DETAIL };
          host.pictures.set([plain, moved]);
          await settle();
          map().finishImage('picture-0');
          map().finishImage('picture:site', { failed: true });
          expect(told()).toEqual([
            ['load', 0, 'map/missing.webp'],
            ['load', 1, 'map/still-missing.webp'],
          ]);
          expect(failures()[1].picture).toBe(moved);
        });

        it('tells nothing for a picture that loads, nor for an error of the base map’s or the data’s sources', async () => {
          host.terrain.set({ tiles: 'map/dem.pmtiles' });
          host.pictures.set([{ src: 'map/area.webp', bounds: AREA }]);
          await settle();
          map().finishImage('picture-0');
          for (const sourceId of [
            'openmaptiles',
            'terrain',
            'hillshade',
            FRAME_SOURCES[0],
            'picture-1',
          ]) {
            map().fire('error', { error: new Error(`${sourceId} failed`), sourceId });
          }
          map().fire('error', { error: new Error('no source') });
          await settle();
          expect(failures()).toEqual([]);
        });

        it('tells a picture whose bounds the map cannot place, after the render, once while they stay', async () => {
          const bad = { src: 'map/area.webp', bounds: { ...AREA, north: 90 } };
          host.pictures.set([bad]);
          await settle();
          // Not inside the map's effect: an effect after it in the same pass still saw none told.
          expect(host.probed.at(-1)).toBe(0);
          expect(told()).toEqual([['bounds', 0, 'map/area.webp']]);
          expect(failures()[0].picture).toBe(bad);
          expect(failures()[0].message).toBe(`pictures[0] is drawn as nothing: ${OUTSIDE}`);
          host.pictures.set([{ ...bad }]);
          host.basemap.set('quiet');
          await settle();
          TestBed.inject(ThemeService).setScheme('dark', { persist: false });
          await settle();
          expect(failures()).toHaveLength(1);
          // Mended, then wrong again: told again.
          host.pictures.set([{ ...bad, bounds: AREA }]);
          await settle();
          host.pictures.set([bad]);
          await settle();
          expect(told()).toEqual([
            ['bounds', 0, 'map/area.webp'],
            ['bounds', 0, 'map/area.webp'],
          ]);
        });

        it('tells nothing of a picture mended before the render that would have told it', async () => {
          const bad = [{ src: 'map/area.webp', bounds: { ...AREA, north: 90 } }];
          const mended = [{ src: 'map/area.webp', bounds: AREA }];
          host.mend = { from: bad, to: mended };
          host.pictures.set(bad);
          await settle();
          expect(host.pictures()).toBe(mended);
          expect(picture()?.spec).toMatchObject({ coordinates: corners(AREA) });
          expect(failures()).toEqual([]);
        });

        it('tells an error of a source the app replaced before a style replaced it of none, and then the new picture’s own', async () => {
          const missing = { src: 'map/missing.webp', bounds: AREA };
          const site = { id: 'site', src: 'map/site.webp', bounds: DETAIL };
          host.pictures.set([missing, site]);
          await settle();
          // No style can be made while the theme's colors do not resolve (its stylesheet not
          // there yet), so the map takes the new pictures while MapLibre still holds the old
          // sources under the same names.
          sheet.remove();
          TestBed.inject(ThemeService).setScheme('dark', { persist: false });
          await settle();
          const count = styles().length;
          const replaced = { src: 'map/other.webp', bounds: AREA };
          const resited = { ...site, src: 'map/site-2026.webp' };
          host.pictures.set([replaced, resited]);
          await settle();
          expect(styles()).toHaveLength(count);
          // The old sources' requests fail then: no failure of the pictures that replace them.
          map().finishImage('picture-0', { failed: true });
          map().finishImage('picture:site', { failed: true });
          expect(failures()).toEqual([]);
          document.head.append(sheet);
          TestBed.inject(ThemeService).setScheme('light', { persist: false });
          await settle();
          expect(styles()).toHaveLength(count + 1);
          map().finishImage('picture-0', { failed: true });
          map().finishImage('picture:site', { failed: true });
          expect(told()).toEqual([
            ['load', 0, 'map/other.webp'],
            ['load', 1, 'map/site-2026.webp'],
          ]);
        });

        it('tells a picture whose src is malformed as one that did not load, and draws the others', async () => {
          const warn = vi.mocked(console.warn);
          const malformed = { src: MALFORMED, bounds: DETAIL };
          host.pictures.set([{ src: 'map/area.webp', bounds: AREA }, malformed]);
          await settle();
          host.pictures.set([{ src: 'map/area.webp', bounds: AREA }, { ...malformed }]);
          await settle();
          expect(pictureLayers()).toEqual(['picture-0']);
          expect(picture(0)?.spec).toMatchObject({ coordinates: corners(AREA) });
          expect(failures()).toEqual([
            { picture: malformed, index: 1, reason: 'load', message: parserWords() },
          ]);
          expect(warn.mock.calls.map(([said]) => said)).toEqual([
            `neat-map: pictures[1] is drawn as nothing: its src ("${MALFORMED}") is no address the ` +
              `browser can resolve (${parserWords()})`,
          ]);
        });

        it('tells a second picture with an id already given', async () => {
          const second = { id: 'site', src: 'map/detail.png', bounds: DETAIL };
          host.pictures.set([{ id: 'site', src: 'map/area.webp', bounds: AREA }, second]);
          await settle();
          expect(failures()).toEqual([
            {
              picture: second,
              index: 1,
              reason: 'id',
              message: 'pictures[1] is drawn as nothing: its id "site" is an earlier one\u2019s',
            },
          ]);
        });

        it('tells nothing once the map is destroyed', async () => {
          host.pictures.set([{ src: 'map/missing.webp', bounds: AREA }]);
          await settle();
          const fake = map();
          fixture.destroy();
          fake.finishImage('picture-0', { failed: true });
          expect(failures()).toEqual([]);
        });
      });

      it('still draws the other pictures when one of two leaves the world, saying which, once for each', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        host.pictures.set([
          { src: 'map/area.webp', bounds: AREA },
          { src: 'map/detail.png', bounds: { ...AREA, north: 90 } },
        ]);
        await settle();
        expect(picture(0)?.spec).toMatchObject({ coordinates: corners(AREA) });
        expect(picture(1)).toBeUndefined();
        expect(pictureLayers()).toEqual(['picture-0']);
        host.pictures.set([
          { src: 'map/area.webp', bounds: { ...AREA, north: 90 } },
          { src: 'map/detail.png', bounds: { ...AREA, north: 90 } },
        ]);
        await settle();
        host.pictures.set([
          { src: 'map/area.webp', bounds: { ...AREA, north: 90 } },
          { src: 'map/detail.png', bounds: DETAIL },
        ]);
        await settle();
        expect(picture(0)).toBeUndefined();
        expect(picture(1)?.spec).toMatchObject({ coordinates: corners(DETAIL) });
        expect(pictureLayers()).toEqual(['picture-1']);
        expect(warn.mock.calls.map(([words]) => words)).toEqual([
          `neat-map: pictures[1] is drawn as nothing: ${OUTSIDE}`,
          `neat-map: pictures[0] is drawn as nothing: ${OUTSIDE}`,
        ]);
      });
    });

    it('keeps the middle dot between two parts out of the links: a part holds its link', async () => {
      // The dot is the part's ::before; inside a link it was underlined and took the link's click.
      host.tiles.set(NEAT_MAP_OPENFREEMAP);
      host.attribution.set(['Fleet data']);
      await settle();
      const parts = [...element.querySelectorAll('.attribution > *')];
      expect(parts).toHaveLength(4);
      for (const part of parts) expect(part.tagName).toBe('SPAN');
      expect(parts.filter((part) => part.querySelector('a'))).toHaveLength(3);
    });

    it('takes pan bounds outside the world without a throw or the note', async () => {
      host.panBounds.set({ west: 8, south: -95, east: 10, north: 49 });
      await settle();
      host.panBounds.set({ west: 8, south: Number.NaN, east: 10, north: 49 });
      await settle();
      expect(map().argsOf('setMaxBounds')).toEqual([
        [
          [
            [8, -85.051129],
            [10, 49],
          ],
        ],
        [null],
      ]);
      expect(element.querySelector('.note')).toBeNull();
    });

    it('says a map error once in dev mode', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      map().fire('error', { error: new Error('Glyph range 0-255 failed') });
      map().fire('error', { error: new Error('Glyph range 0-255 failed') });
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toContain('Glyph range 0-255 failed');
    });

    it('says it is busy while the style and the base map load, until they are drawn', async () => {
      expect(element.getAttribute('aria-busy')).toBe('true');
      map().loadStyle();
      map().fire('render');
      await settle();
      expect(element.hasAttribute('aria-busy')).toBe(false);
      map().fire('dataloading', { dataType: 'source', sourceId: 'openmaptiles' });
      await settle();
      expect(element.getAttribute('aria-busy')).toBe('true');
      map().fire('idle');
      await settle();
      expect(element.hasAttribute('aria-busy')).toBe(false);
    });

    describe('the data', () => {
      // The style has loaded, so the engine gives a source its data at once.
      beforeEach(() => map().loadStyle());

      it('drops a grid whose corners shrink below what MapLibre can place, with no throw out of the frame', async () => {
        vi.stubGlobal('ImageData', FakeImageData);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const cells = new Uint8Array([0, 255, 255, 0]);
        const gridAt = (west: number, east: number): NeatMapFrame => ({
          grids: [
            {
              label: 'drivable',
              cells,
              columns: 2,
              rows: 2,
              bounds: { west, south: 48.77, east, north: 48.79 },
            },
          ],
        });
        host.frame.set(gridAt(9.17, 9.19));
        await settle();
        runFrames();
        expect(map().getSource('neat-grid-frame-0')).toBeInstanceOf(FakeImageSource);
        // The same cells over 0.3 m: MapLibre's `setCoordinates` throws for an image smaller than its
        // deepest tile, so the grid must not reach it.
        host.frame.set({
          grids: [
            {
              ...gridAt(0, 0).grids![0],
              bounds: { west: 9.17, south: 0, east: 9.17 + 360 / 2 ** 27, north: 360 / 2 ** 27 },
            },
          ],
        });
        await settle();
        expect(runFrames).not.toThrow();
        expect(map().getSource('neat-grid-frame-0')).toBeUndefined();
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0][0]).toContain(
          'a grid of "drivable" is drawn as nothing: its bounds',
        );
      });

      it('draws a grid across the antimeridian on the copy of the world MapLibre places it on, as it moves', async () => {
        vi.stubGlobal('ImageData', FakeImageData);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const cells = new Uint8Array([0, 255, 255, 0]);
        const gridAt = (west: number, east: number): NeatMapFrame => ({
          grids: [
            {
              label: 'drivable',
              cells,
              columns: 2,
              rows: 2,
              bounds: { west, south: 60, east, north: 60.02 },
            },
          ],
        });
        host.frame.set(gridAt(179.97, 179.99));
        await settle();
        runFrames();
        const grid = map().getSource('neat-grid-frame-0') as FakeImageSource;
        // Its middle moves to 180: MapLibre's `setCoordinates` throws for that, not for it a world west.
        host.frame.set(gridAt(179.99, 180.01));
        await settle();
        expect(runFrames).not.toThrow();
        expect(map().getSource('neat-grid-frame-0')).toBe(grid);
        expect(grid.coordinates).toEqual([
          [-180.01, 60.02],
          [-179.99, 60.02],
          [-179.99, 60],
          [-180.01, 60],
        ]);
        expect(warn).not.toHaveBeenCalled();
      });

      it('sets each of a new frame’s sources once, and nothing for the same frame again', async () => {
        host.frame.set({ objects: [car] });
        await settle();
        runFrames();
        expect(frameSets()).toEqual([0, 0, 1]);
        expect(objectColors()).toHaveLength(1);
        host.frame.set(host.frame());
        host.zoom.set(12);
        await settle();
        runFrames();
        expect(frameSets()).toEqual([0, 0, 1]);
        host.frame.set({ objects: [car, { ...car, lat: 48.79 }] });
        await settle();
        runFrames();
        expect(frameSets()).toEqual([0, 0, 2]);
        expect(objectColors()).toHaveLength(2);
      });

      it('sets the background’s and the foreground’s sources when their objects change', async () => {
        host.background.set(route);
        await settle();
        runFrames();
        expect(colorsIn(sourceId('background', 'lines'))).toHaveLength(1);
        expect(source(sourceId('foreground', 'lines')).setDataCalls).toHaveLength(0);
        host.foreground.set(route);
        host.frame.set({ objects: [car] });
        await settle();
        runFrames();
        expect(source(sourceId('background', 'lines')).setDataCalls).toHaveLength(1);
        expect(colorsIn(sourceId('foreground', 'lines'))).toHaveLength(1);
      });

      it('gives MapLibre the data in one frame however many inputs change', async () => {
        host.frame.set({ objects: [car] });
        host.background.set(route);
        host.styles.set([{ label: 'car', color: '#123456', style: 'solid', width: 3 }]);
        await settle();
        expect(frameSets(), 'not before the frame').toEqual([0, 0, 0]);
        runFrames();
        expect(frameSets()).toEqual([0, 0, 1]);
        expect(frames).toHaveLength(0);
      });

      it('colors the data anew in new style rows', async () => {
        host.frame.set({ objects: [car] });
        host.background.set(route);
        await settle();
        runFrames();
        const [before] = objectColors();
        host.styles.set([{ label: 'car', color: '#123456', style: 'solid', width: 3 }]);
        await settle();
        runFrames();
        // As the page resolved it: MapLibre parses `rgb()`, not every notation a browser knows.
        expect(objectColors()).toEqual(['rgb(18 52 86)']);
        expect(before).not.toBe('rgb(18 52 86)');
        expect(source(sourceId('background', 'lines')).setDataCalls).toHaveLength(2);
      });

      it('draws nothing of an object whose color the page could not resolve to numbers', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        // The fake canvas resolves only `#rrggbb`, as a browser resolves none of a typo.
        host.styles.set([{ label: 'car', color: 'oklch(0.6 0.2 250)', style: 'solid', width: 3 }]);
        host.frame.set({ objects: [car, { ...car, label: 'bus' }] });
        await settle();
        runFrames();
        const given = objectsGiven.mock.calls.at(-1)?.[0] as readonly MapObject[];
        expect(given.map((object) => object.index)).toEqual([1]);
      });

      it('draws the routes it is given with the next frame, in the route colors of the scheme', async () => {
        const setRoutes = vi.spyOn(RouteLinesLayer.prototype, 'setRoutes');
        const lonLat = new Float64Array([9.18, 48.78, 9.19, 48.79]);
        host.routes.set([{ id: 'r', lonLat, progress: 10 }]);
        await settle();
        runFrames();
        expect(setRoutes.mock.calls.at(-1)?.[0].map((route) => route.id)).toEqual(['r']);
        // The casing's color, as the routes' layer draws it.
        const casing = () => {
          map().gl.draws.length = 0;
          map().drawFrame();
          return map().gl.draws.at(-1)?.uniforms['u_casing'];
        };
        const light = casing();
        expect(light).toHaveLength(3);
        TestBed.inject(ThemeService).setScheme('dark', { persist: false });
        await settle();
        runFrames();
        expect(casing()).toHaveLength(3);
        expect(casing()).not.toEqual(light);
        expect(map().gl.errors).toEqual([]);
      });

      it('draws new routes alone with the next frame, no other input changed', async () => {
        const setRoutes = vi.spyOn(RouteLinesLayer.prototype, 'setRoutes');
        const lonLat = new Float64Array([9.18, 48.78, 9.19, 48.79]);
        host.routes.set([{ id: 'r', lonLat, progress: 10 }]);
        await settle();
        runFrames();
        const share = setRoutes.mock.calls.at(-1)![0][0].share!;
        host.routes.set([{ id: 'r', lonLat, progress: 200 }]);
        await settle();
        runFrames();
        expect(setRoutes.mock.calls.at(-1)![0][0].share).toBeGreaterThan(share);
      });

      it('keeps the data through a scheme switch, which sets it no more', async () => {
        host.frame.set({ objects: [car] });
        await settle();
        runFrames();
        TestBed.inject(ThemeService).setScheme('dark', { persist: false });
        await settle();
        runFrames();
        expect(styles()).toHaveLength(2);
        expect(frameSets()).toEqual([0, 0, 1]);
        expect(objectColors()).toHaveLength(1);
      });

      it('tells the color it draws a label in through colorOf, which a computed follows', async () => {
        const color = computed(() => neatMap().colorOf('car'));
        expect(color(), 'not drawn yet').toBeNull();
        host.frame.set({ objects: [car] });
        await settle();
        runFrames();
        const [drawn] = objectColors();
        // colorOf gives the CSS text for a swatch; the map draws it as the page resolved it.
        expect(color()).toMatch(/^#[0-9a-f]{6}$/i);
        expect(drawn).toBe(rgbOfHex(color()!));
        host.styles.set([{ label: 'car', color: '#123456', style: 'solid', width: 3 }]);
        await settle();
        expect(color(), 'a style row').toBe('#123456');
      });

      it('sets nothing while the page is hidden, and catches up when it shows again', async () => {
        let hidden = true;
        vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
        runFrames();
        host.frame.set({ objects: [car] });
        await settle();
        runFrames();
        expect(frameSets()).toEqual([0, 0, 0]);
        hidden = false;
        document.dispatchEvent(new Event('visibilitychange'));
        runFrames();
        expect(frameSets()).toEqual([0, 0, 1]);
      });

      it('draws the frame’s points from their arrays in their label’s color, through a scheme switch', async () => {
        const lonLat = new Float64Array([9.18, 48.78, 9.181, 48.781]);
        host.frame.set({ points: [{ label: 'radar', lonLat }] });
        await settle();
        runFrames();
        map().drawFrame();
        const { gl } = map();
        const hex = neatMap().colorOf('radar')!;
        const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
        expect(gl.draws.map((draw) => [draw.count, draw.uniforms['u_color']])).toEqual([[2, rgb]]);
        expect(frameSets(), 'no GeoJSON of them').toEqual([0, 0, 0]);
        TestBed.inject(ThemeService).setScheme('dark', { persist: false });
        await settle();
        runFrames();
        map().drawFrame();
        expect(gl.draws).toHaveLength(2);
        expect(gl.argsOf('bufferData'), 'uploaded once').toHaveLength(1);
        expect(gl.errors).toEqual([]);
      });

      it('sets nothing once destroyed, from a frame that was coming', async () => {
        host.frame.set({ objects: [car] });
        await settle();
        const sources = FRAME_SOURCES.map(source);
        fixture.destroy();
        runFrames();
        expect(sources.map((s) => s.setDataCalls.length)).toEqual([0, 0]);
        expect(objectsGiven).not.toHaveBeenCalled();
      });
    });

    describe('the summary', () => {
      let now = 0;
      /** Well after the summary the first frame wrote on the real clock. */
      let base = 0;

      beforeEach(() => {
        base = performance.now() + 10_000;
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        map().shownBounds = { west: 9.1, south: 48.7, east: 9.3, north: 48.9 };
      });

      // Faked timeouts would stall Angular's scheduler: the tests run change detection themselves.
      afterEach(() => vi.useRealTimers());

      it('says what the frame shows in view, for a screen reader', () => {
        now = base;
        host.frame.set({ objects: [car, { ...car, label: 'bus' }, { ...car, lat: 10 }] });
        fixture.detectChanges();
        runFrames();
        expect(summary()).toBe('1 car, 1 bus in view');
      });

      it('says the routes and their stops too, and follows new routes', () => {
        now = base;
        const lonLat = new Float64Array([9.18, 48.78, 9.19, 48.78]);
        const stop = { lat: 48.78, lon: 9.185 };
        host.routes.set([{ id: 'r', lonLat, waypoints: [stop, stop, stop] }]);
        fixture.detectChanges();
        runFrames();
        expect(summary()).toBe('1 route, 1 stop');
        now = base + 2000;
        host.routes.set([
          { id: 'r', lonLat },
          { id: 's', lonLat },
        ]);
        fixture.detectChanges();
        runFrames();
        expect(summary()).toBe('2 routes');
      });

      it('changes at most once a second, to the newest frame and view', () => {
        now = base;
        host.frame.set({ objects: [car] });
        fixture.detectChanges();
        runFrames();
        expect(summary()).toBe('1 car in view');
        now = base + 200;
        host.frame.set({ objects: [car, car] });
        fixture.detectChanges();
        runFrames();
        now = base + 400;
        host.frame.set({ objects: [car, car, car] });
        fixture.detectChanges();
        runFrames();
        expect(summary()).toBe('1 car in view');
        now = base + 1000;
        vi.advanceTimersByTime(800);
        expect(summary()).toBe('3 car in view');
      });

      it('says it anew when the user moves the view', () => {
        now = base;
        host.frame.set({ objects: [car] });
        fixture.detectChanges();
        runFrames();
        now = base + 2000;
        map().shownBounds = { west: 10, south: 50, east: 10.1, north: 50.1 };
        map().userMove({ lng: 10.05, lat: 50.05 });
        runFrames();
        fixture.detectChanges();
        runFrames();
        expect(summary()).toBe('Nothing in view');
      });

      it('says it anew when the map is resized, a move of the camera the app did not make', () => {
        now = base;
        host.frame.set({ objects: [car] });
        fixture.detectChanges();
        runFrames();
        now = base + 2000;
        map().shownBounds = { west: 9.1, south: 48.7, east: 9.15, north: 48.9 };
        // Resized while the camera moves: MapLibre fires `resize` and no `move`.
        map().resize(true);
        runFrames();
        expect(summary()).toBe('Nothing in view');
      });
    });

    describe('the interaction', () => {
      /** At the camera's center, so on the map at `FAKE_SCREEN_CENTER`. */
      const a: NeatMapObject = { ...car, id: 'a', text: 'Score 0.9' };
      /** 0.001° north of it: 10 px up on the map. */
      const b: NeatMapObject = { ...car, id: 'b', lat: 48.781 };
      const { x, y } = FAKE_SCREEN_CENTER;
      /** MapLibre's own element, where the map takes the pointer. */
      const surface = () => element.querySelector<HTMLElement>('.map')!;
      const readout = () => element.querySelector<HTMLElement>('.readout')!;
      /** The object the objects' layer outlines, by its place among those drawn; null for none. */
      const highlight = () => highlights.mock.calls.at(-1)?.[0] ?? null;
      const pointer = (type: string, at: number, down: number, pointerType = 'mouse') => {
        const event = new MouseEvent(type, { bubbles: true, clientX: at, clientY: down });
        Object.defineProperty(event, 'pointerType', { value: pointerType });
        surface().dispatchEvent(event);
      };
      const click = (at: number, down: number, target: Element = surface()) =>
        target.dispatchEvent(
          new MouseEvent('click', { bubbles: true, clientX: at, clientY: down }),
        );
      /** Runs the frames, change detection and the frames it asked for. */
      const flush = async () => {
        runFrames();
        await settle();
        runFrames();
      };

      beforeEach(async () => {
        map().loadStyle();
        // jsdom lays nothing out: the map is 400 × 300 here, the readout's box 0 × 0.
        Object.defineProperty(surface(), 'clientWidth', { value: 400 });
        Object.defineProperty(surface(), 'clientHeight', { value: 300 });
        host.frame.set({ objects: [a, b] });
        await flush();
      });

      it('reads out the object a mouse hovers, outlined, beside it, and tells the app its id', async () => {
        expect(readout().hidden).toBe(true);
        pointer('pointermove', x + 3, y);
        await flush();
        expect(host.hovered()).toBe('a');
        expect(highlight()).toBe(0);
        expect(readout().hidden).toBe(false);
        expect(readout().textContent).toContain('car');
        expect(readout().textContent).toContain('Score 0.9');
        expect(readout().getAttribute('aria-hidden')).toBe('true');
        expect(readout().style.transform).toBe(`translate(${x + 12}px, ${y - 12}px)`);
        // The kit's swatch, in the label's color.
        const swatch = readout().querySelector<HTMLElement>('neat-swatch')!;
        expect(swatch.style.getPropertyValue('--swatch')).toBe(neatMap().colorOf('car'));
        // An object without text has no text line.
        pointer('pointermove', x, y - 10);
        await flush();
        expect(host.hovered()).toBe('b');
        expect(readout().textContent).not.toContain('Score 0.9');
      });

      it('puts it away, the hover back to null, when the pointer leaves the object or the map, or on Escape', async () => {
        pointer('pointermove', x, y);
        await flush();
        pointer('pointermove', x + 50, y);
        await flush();
        expect(readout().hidden).toBe(true);
        expect(host.hovered()).toBeNull();
        expect(highlight()).toBeNull();
        pointer('pointermove', x, y);
        await flush();
        pointer('pointerleave', 0, 0);
        await flush();
        expect(readout().hidden).toBe(true);
        expect(host.hovered()).toBeNull();
        pointer('pointermove', x, y);
        await flush();
        surface().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flush();
        expect(readout().hidden).toBe(true);
        expect(host.hovered()).toBeNull();
      });

      it('outlines the object the app hovers without a readout, until a pointer comes', async () => {
        host.hovered.set('b');
        await flush();
        expect(highlight()).toBe(1);
        expect(readout().hidden).toBe(true);
        host.hovered.set('nobody');
        await flush();
        expect(highlight()).toBeNull();
        host.hovered.set('b');
        await flush();
        pointer('pointermove', x, y);
        await flush();
        expect(host.hovered()).toBe('a');
        expect(highlight()).toBe(0);
        expect(readout().hidden).toBe(false);
      });

      it('keeps the outline on its object from frame to frame, and lets go of one that has gone', async () => {
        host.hovered.set('b');
        await flush();
        host.frame.set({ objects: [{ ...b, lat: 48.7811 }, a] });
        await flush();
        expect(highlight()).toBe(0);
        host.frame.set({ objects: [a] });
        await flush();
        expect(highlight()).toBeNull();
        expect(host.hovered(), 'the app’s choice stays').toBe('b');
      });

      it('keeps the readout beside its object while the view moves, the app’s move or a resize', async () => {
        pointer('pointermove', x, y);
        await flush();
        // The camera 0.0003° west: the object shows 3 px further east, still under the pointer.
        host.center.set({ lat: 48.78, lon: 9.1797 });
        await flush();
        const [left, top] = [...readout().style.transform.matchAll(/[\d.]+(?=px)/g)].map(Number);
        expect(left).toBeCloseTo(x + 3 + 12);
        expect(top).toBe(y - 12);
        // What comes under the pointer as the map moves under it is read out: 10 px further, as
        // MapLibre moves the camera on a resize, nothing is.
        map().camera.lng = 9.1787;
        map().resize(true);
        runFrames();
        expect(readout().hidden).toBe(true);
      });

      it('reads out by a tap on a touch screen, not by a finger moving', async () => {
        pointer('pointermove', x, y, 'touch');
        await flush();
        expect(readout().hidden).toBe(true);
        expect(host.hovered()).toBeNull();
        pointer('pointerdown', x, y, 'touch');
        click(x, y);
        await flush();
        expect(readout().hidden).toBe(false);
        expect(host.hovered()).toBe('a');
        expect(host.points, 'a tap is no pointer over the map').toEqual([]);
      });

      it('lets the app take hovered back after a tap: its own write releases the tap', async () => {
        pointer('pointerdown', x, y, 'touch');
        click(x, y);
        await flush();
        expect(host.hovered()).toBe('a');
        // A row tapped in the app's list beside the map, say.
        host.hovered.set('b');
        await flush();
        runFrames();
        expect(host.hovered()).toBe('b');
        expect(readout().hidden).toBe(true);
      });

      it('tells the app what a click hit, and where, in degrees, on a still map', () => {
        expect(host.interactive()).toBe(false);
        click(x, y - 10);
        click(x + 20, y);
        expect(host.picks).toHaveLength(2);
        expect(host.picks[0]).toMatchObject({ object: b, id: 'b' });
        expect(host.picks[0].lat).toBeCloseTo(48.781);
        expect(host.picks[0].lon).toBeCloseTo(9.18);
        expect(host.picks[0].event).toBeInstanceOf(MouseEvent);
        expect(host.picks[1]).toMatchObject({ object: null, id: null });
        expect(host.picks[1].lon).toBeCloseTo(9.18 + 20 / FAKE_PIXELS_PER_DEGREE);
      });

      describe('on a route', () => {
        const [, MARKS] = WAYPOINT_LAYERS;
        /** Due east and west through the camera's center, so on the map along `y`. */
        const route: NeatMapRoute = {
          id: 'r',
          lonLat: new Float64Array([9.17, 48.78, 9.19, 48.78]),
          waypoints: [
            { lon: 9.17, lat: 48.78 },
            { lon: 9.184, lat: 48.78 },
            { lon: 9.19, lat: 48.78 },
          ],
        };
        beforeEach(async () => {
          host.routes.set([route]);
          // The stop, 40 px east of the center, as MapLibre would find it drawn.
          map().rendered = [
            {
              layer: { id: MARKS },
              properties: { route: 'r', waypoint: 1 },
              covers: [
                [x + 35, y - 5],
                [x + 45, y + 5],
              ],
            },
          ];
          await flush();
        });

        it('tells the route and the waypoint a click hit, the route as the app gave it', () => {
          click(x + 40, y);
          click(x - 30, y);
          expect(host.picks[0]).toMatchObject({ object: null, id: null, route, waypoint: 1 });
          expect(host.picks[0].route).toBe(route);
          expect(host.picks[1]).toMatchObject({ object: null, id: null, route, waypoint: null });
        });

        it('tells the object under a click over the route, and no route', () => {
          click(x, y);
          expect(host.picks[0]).toMatchObject({ object: a, id: 'a', route: null, waypoint: null });
        });

        it('tells no route for a click on nothing', () => {
          click(x, y + 100);
          expect(host.picks[0]).toMatchObject({ object: null, route: null, waypoint: null });
        });

        it('hovers nothing over a route', async () => {
          pointer('pointermove', x - 30, y);
          await flush();
          expect(host.hovered()).toBeNull();
          expect(readout().hidden).toBe(true);
        });
      });

      it('tells no click for a drag, nor for a click outside the map’s own element', () => {
        pointer('pointerdown', x - 10, y);
        click(x, y);
        expect(host.picks, 'a drag of 10 px').toEqual([]);
        pointer('pointerdown', x - 1, y - 1);
        click(x, y);
        expect(host.picks).toHaveLength(1);
        click(x, y, element.querySelector('.attribution')!);
        expect(host.picks).toHaveLength(1);
      });

      it('reports where a mouse is, in degrees, once a frame and only when it moved', async () => {
        pointer('pointermove', x, y - 5);
        pointer('pointermove', x, y - 6);
        await flush();
        runFrames();
        expect(host.points).toHaveLength(1);
        expect(host.points[0]!.lat).toBeCloseTo(48.78 + 6 / FAKE_PIXELS_PER_DEGREE);
        expect(host.points[0]!.lon).toBeCloseTo(9.18);
        // The map moving under a still pointer moves the point too.
        host.center.set({ lat: 48.78, lon: 9.179 });
        await flush();
        expect(host.points).toHaveLength(2);
        expect(host.points[1]!.lon).toBeCloseTo(9.179);
        pointer('pointerleave', 0, 0);
        await flush();
        expect(host.points).toHaveLength(3);
        expect(host.points.at(-1)).toBeNull();
      });

      it('acts on the object under the pointer, and on the first of an id the app hovers', async () => {
        const first = { ...car, id: 'a', text: 'First' };
        const second = { ...car, id: 'a', lat: 48.781, text: 'Second' };
        const plain = { ...car, lat: 48.782 };
        const named = { ...car, id: 'c', lat: 48.783 };
        host.frame.set({ objects: [first, second, plain, named] });
        await flush();
        // The pointer over the second "a": that one is outlined, read out and picked.
        pointer('pointermove', x, y - 10);
        await flush();
        expect(host.hovered()).toBe('a');
        expect(highlight()).toBe(1);
        expect(readout().textContent).toContain('Second');
        expect(readout().textContent).not.toContain('First');
        click(x, y - 10);
        expect(host.picks.at(-1)).toMatchObject({ object: second, id: 'a' });
        // The object without an id is known by its index.
        pointer('pointermove', x, y - 20);
        await flush();
        expect(host.hovered()).toBe(2);
        expect(highlight()).toBe(2);
        click(x, y - 20);
        expect(host.picks.at(-1)).toMatchObject({ object: plain, id: 2 });
        pointer('pointerleave', 0, 0);
        await flush();
        // The app's choice names an object by its id: the first "a", and no index of one with an
        // id.
        host.hovered.set('a');
        await flush();
        expect(highlight()).toBe(0);
        host.hovered.set(1);
        await flush();
        expect(highlight()).toBeNull();
        host.hovered.set('c');
        await flush();
        expect(highlight()).toBe(3);
      });

      it('takes a hit on data drawn from an older frame by its id in the new one', async () => {
        // MapLibre still shows the frame before, where "b" was the second object.
        host.frame.set({ objects: [b, a] });
        await flush();
        pointer('pointermove', x, y - 10);
        await flush();
        expect(host.hovered()).toBe('b');
        expect(highlight()).toBe(0);
        click(x, y - 10);
        expect(host.picks.at(-1)).toMatchObject({ object: b, id: 'b' });
      });

      it('takes no hover, readout or pick from a marker, whose button the app hears', async () => {
        host.markers.set([{ id: 'stop', lat: 48.78, lon: 9.18, data: 'Depot' }]);
        await flush();
        const button = element.querySelector<HTMLButtonElement>('button.stop')!;
        expect(surface().contains(button), 'MapLibre puts markers inside its element').toBe(true);
        // The object "a" lies under the marker.
        button.dispatchEvent(
          new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y }),
        );
        await flush();
        expect(host.hovered()).toBeNull();
        expect(readout().hidden).toBe(true);
        expect(host.points).toEqual([]);
        button.click();
        expect(host.pressed).toEqual(['stop']);
        expect(host.picks).toEqual([]);
        // From the map onto the marker: the hover lets go, as when the pointer leaves the map.
        pointer('pointermove', x, y);
        await flush();
        expect(host.hovered()).toBe('a');
        button.dispatchEvent(
          new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y }),
        );
        await flush();
        expect(host.hovered()).toBeNull();
        expect(readout().hidden).toBe(true);
        expect(host.points.at(-1)).toBeNull();
      });

      it('listens no more once destroyed', () => {
        const removed = vi.spyOn(surface(), 'removeEventListener');
        fixture.destroy();
        const types = removed.mock.calls.map(([type]) => type);
        expect(types.sort()).toEqual([
          'click',
          'keydown',
          'pointerdown',
          'pointerleave',
          'pointermove',
        ]);
      });
    });

    describe('the markers', () => {
      const stop = (id: string | number, lat: number, data: string): NeatMapMarker => ({
        id,
        lat,
        lon: 9.18,
        data,
      });
      const buttons = () => [...element.querySelectorAll<HTMLButtonElement>('button.stop')];
      const placed = () =>
        [...map().markers].map((marker) => ({
          at: marker.lngLat,
          text: marker.element.textContent?.trim(),
        }));

      it('renders the template at each marker’s position, inside the map, the marker as its context', async () => {
        host.markers.set([stop('a', 48.78, 'Depot'), stop('b', 48.79, 'Gate')]);
        await settle();
        expect(placed()).toEqual([
          { at: [9.18, 48.78], text: 'Depot at 48.78' },
          { at: [9.18, 48.79], text: 'Gate at 48.79' },
        ]);
        expect(buttons().every((button) => map().getCanvasContainer().contains(button))).toBe(true);
      });

      it('keeps a marker’s content while its id stays, moving it and showing the new marker', async () => {
        host.markers.set([stop('a', 48.78, 'Depot'), stop('b', 48.79, 'Gate')]);
        await settle();
        const [depot] = buttons();
        host.markers.set([stop('a', 48.781, 'Depot 2'), stop('c', 48.8, 'Yard')]);
        await settle();
        expect(module.markers).toHaveLength(3);
        expect(buttons()[0]).toBe(depot);
        expect(placed()).toEqual([
          { at: [9.18, 48.781], text: 'Depot 2 at 48.781' },
          { at: [9.18, 48.8], text: 'Yard at 48.8' },
        ]);
        expect(element.textContent).not.toContain('Gate');
        // The same markers again move nothing.
        const moves = module.markers[0].positions.length;
        host.markers.set([stop('a', 48.781, 'Depot 2'), stop('c', 48.8, 'Yard')]);
        await settle();
        expect(module.markers[0].positions).toHaveLength(moves);
      });

      it('keeps a key on a marker’s button from the map, which would pan or zoom', async () => {
        host.markers.set([stop('a', 48.78, 'Depot')]);
        await settle();
        const heard = vi.fn();
        map().getCanvasContainer().addEventListener('keydown', heard);
        buttons()[0].dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }),
        );
        expect(heard).not.toHaveBeenCalled();
      });

      it('takes its markers off when it is destroyed', async () => {
        host.markers.set([stop('a', 48.78, 'Depot')]);
        await settle();
        const [button] = buttons();
        fixture.destroy();
        expect(button.isConnected).toBe(false);
      });
    });

    describe('pins', () => {
      const depot: NeatMapPin = {
        id: 'depot',
        label: 'Depot',
        lat: 48.78,
        lon: 9.18,
        shape: 'dot',
        interactive: true,
      };
      const gate: NeatMapPin = {
        id: 'gate',
        label: 'Gate',
        lat: 48.78,
        lon: 9.185,
        interactive: true,
      };
      const pins = () => [...element.querySelectorAll('neat-map-pin')];

      it('keeps a pin’s button while its style changes and can show a marker with the same id', async () => {
        host.markers.set([{ id: 'depot', lat: 48.79, lon: 9.19, data: 'Custom marker' }]);
        host.pins.set([depot]);
        await settle();
        const [pin] = pins();
        const button = pin.querySelector('button')!;
        button.focus();
        host.pins.set([{ ...depot, style: 'solid', selected: true, color: 'var(--info)' }]);
        await settle();
        expect(pins()).toEqual([pin]);
        expect(pin.querySelector('button')).toBe(button);
        expect(document.activeElement).toBe(button);
        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(pin.getAttribute('data-style')).toBe('solid');
        expect(pin.getAttribute('data-shape')).toBe('dot');
        expect(element.textContent).toContain('Custom marker');
      });

      it('emits pin activation and hover, clears hover on removal and ignores a drag', async () => {
        host.pins.set([depot]);
        await settle();
        const [pin] = pins();
        const button = pin.querySelector('button')!;
        pin.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
        button.click();
        button.dispatchEvent(
          new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 }),
        );
        button.dispatchEvent(
          new MouseEvent('click', { bubbles: true, detail: 1, clientX: 35, clientY: 10 }),
        );
        host.pins.set([]);
        await settle();
        expect(host.pinPicks).toEqual(['depot']);
        expect(host.pinHovers).toEqual(['depot', null]);
        expect(host.picks).toEqual([]);
      });

      it('skips a fully clipped pin in tab order and restores its tab stop when visible', async () => {
        let report!: IntersectionObserverCallback;
        const observer = { observe: vi.fn(), disconnect: vi.fn() };
        vi.stubGlobal('IntersectionObserver', class {
          constructor(callback: IntersectionObserverCallback) {
            report = callback;
            return observer;
          }
        });
        host.pins.set([depot]);
        await settle();
        const button = pins()[0].querySelector('button')!;
        expect(observer.observe).toHaveBeenCalledWith(button);
        const visible = (isIntersecting: boolean) =>
          report([{ isIntersecting } as IntersectionObserverEntry], observer as unknown as IntersectionObserver);
        visible(true);
        expect(button.tabIndex).toBe(0);
        visible(false);
        expect(button.tabIndex).toBe(-1);
        visible(true);
        expect(button.tabIndex).toBe(0);
        host.pins.set([]);
        await settle();
        expect(observer.disconnect).toHaveBeenCalledOnce();
      });

      it('stacks tied pins in input order and restacks with bearing in 3D without moving their buttons', async () => {
        host.pins.set([depot, gate]);
        await settle();
        const [a, b] = pins();
        const z = (pin: Element) => Number(pin.parentElement!.style.zIndex);
        expect(z(a)).toBeLessThan(z(b));
        host.pitch.set(55);
        host.bearing.set(90);
        await settle();
        runFrames();
        expect(z(a)).toBeGreaterThan(z(b));
        expect(pins()).toEqual([a, b]);
        host.pins.set([gate, depot]);
        await settle();
        expect(pins()).toEqual([b, a]);
      });
    });

    describe('follow', () => {
      const a: NeatMapObject = { ...car, id: 'a' };
      const b: NeatMapObject = { ...car, id: 'b', lat: 48.79, lon: 9.2, bearing: 40 };
      const lastJump = () => jumps().at(-1)?.[0];
      /** A frame of the map's, the frame's objects drawn, and the engine's frame that tells it. */
      const flush = async () => {
        await settle();
        runFrames();
        // The engine's frame that tells the move is asked for in the frames run here.
        for (let i = 0; i < 3 && frames.length > 0; i++) runFrames();
        await settle();
      };

      beforeEach(async () => {
        host.frame.set({ objects: [a, b] });
        await flush();
      });

      it('keeps the followed object in the middle frame by frame, at the zoom and turn it has', async () => {
        host.zoom.set(16);
        host.bearing.set(10);
        host.follow.set('b');
        await flush();
        // The center alone: the zoom, the turn and the tilt stay the map's.
        expect(lastJump()).toEqual({ center: [9.2, 48.79] });
        expect(map().camera).toMatchObject({ zoom: 16, bearing: 10, pitch: 0 });
        expect(host.center()).toEqual({ lat: 48.79, lon: 9.2 });
        host.frame.set({ objects: [a, { ...b, lat: 48.791 }] });
        await flush();
        expect(lastJump()).toEqual({ center: [9.2, 48.791] });
        expect(host.center()).toEqual({ lat: 48.791, lon: 9.2 });
        // Its own moves are no user's: it goes on following.
        expect(host.follow()).toBe('b');
        // The same frame again moves nothing.
        const count = jumps().length;
        host.frame.set({ ...host.frame()! });
        await flush();
        expect(jumps()).toHaveLength(count);
      });

      it('turns with the object to its bearing with followBearing', async () => {
        host.followBearing.set(true);
        host.follow.set('b');
        await flush();
        expect(lastJump()).toMatchObject({ center: [9.2, 48.79], bearing: 40 });
        expect(host.bearing()).toBe(40);
      });

      it('follows the first of an id that repeats, and an object without an id by its index', async () => {
        host.frame.set({ objects: [{ ...car }, b, { ...b, lat: 48.8 }] });
        host.follow.set('b');
        await flush();
        expect(lastJump()).toMatchObject({ center: [9.2, 48.79] });
        host.follow.set(0);
        await flush();
        expect(lastJump()).toMatchObject({ center: [9.18, 48.78] });
      });

      it('stays where it is while the followed object is gone, follow kept, and follows it back', async () => {
        host.follow.set('b');
        await flush();
        const count = jumps().length;
        host.frame.set({ objects: [a] });
        await flush();
        expect(jumps()).toHaveLength(count);
        expect(host.follow()).toBe('b');
        host.frame.set(null);
        await flush();
        expect(host.follow()).toBe('b');
        host.frame.set({ objects: [a, { ...b, lon: 9.21 }] });
        await flush();
        expect(lastJump()).toMatchObject({ center: [9.21, 48.79] });
      });

      it('does not undo a move of the user’s that the engine has not told yet', async () => {
        host.follow.set('b');
        await flush();
        // The user drags, and the map's next frame comes before the engine's frame that tells it.
        map().fire('dragstart', { originalEvent: new MouseEvent('mousedown') });
        map().userMove({ lng: 9.1 });
        host.frame.set({ objects: [a, { ...b, lat: 48.791 }] });
        await settle();
        const count = jumps().length;
        frames
          .splice(0)
          .reverse()
          .forEach((frame) => frame(0));
        await settle();
        expect(jumps()).toHaveLength(count);
        expect(map().camera.lng).toBe(9.1);
        expect(host.follow()).toBe('b');
        expect(host.center().lon).toBe(9.1);
      });

      /** The user starts a gesture as MapLibre tells it: a drag's or a turn's start event. */
      const gesture = (type: 'dragstart' | 'rotatestart') =>
        map().fire(type, { originalEvent: new MouseEvent('mousedown') });
      const back = () => element.querySelector<HTMLButtonElement>('button.follow');

      it('keeps tracking through a zoom or a tilt of the user’s', async () => {
        host.follow.set('b');
        await flush();
        map().userMove({ zoom: 17, pitch: 30 });
        await flush();
        expect(host.follow()).toBe('b');
        expect(host.followState()).toBe('tracking');
        host.frame.set({ objects: [a, { ...b, lat: 48.792 }] });
        await flush();
        expect(lastJump()).toMatchObject({ center: [9.2, 48.792] });
        expect(back()).toBeNull();
      });

      it('pauses on a pan, keeps follow, and the back button takes the object back', async () => {
        host.follow.set('b');
        await flush();
        gesture('dragstart');
        map().userMove({ lng: 9.1 });
        await flush();
        expect(host.follow()).toBe('b');
        expect(host.followState()).toBe('paused');
        const count = jumps().length;
        host.frame.set({ objects: [a, { ...b, lat: 48.792 }] });
        await flush();
        expect(jumps(), 'paused: the camera stays').toHaveLength(count);
        expect(host.center()).toEqual({ lat: 48.79, lon: 9.1 });
        const button = back()!;
        expect(button.getAttribute('aria-label')).toBe('Back to b');
        expect(button.querySelector('neat-icon')?.getAttribute('data-icon')).toBe('recenter');
        button.click();
        await flush();
        expect(host.followState()).toBe('tracking');
        expect(lastJump()).toMatchObject({ center: [9.2, 48.792] });
        expect(back()).toBeNull();
      });

      it('takes a parked object back after a pan, to where it last moved the camera', async () => {
        host.follow.set('b');
        await flush();
        const before = jumps().length;
        gesture('dragstart');
        map().userMove({ lng: 9.1 });
        await flush();
        back()!.click();
        await flush();
        expect(jumps()).toHaveLength(before + 1);
        expect(lastJump()).toMatchObject({ center: [9.2, 48.79] });
      });

      it('pans by the arrow keys, which pause, and turns or tilts by Shift with them, which do not', async () => {
        host.follow.set('b');
        await flush();
        const key = (init: KeyboardEventInit) =>
          map().fire('movestart', { originalEvent: new KeyboardEvent('keydown', init) });
        key({ key: 'ArrowUp', shiftKey: true });
        await flush();
        expect(host.followState()).toBe('tracking');
        key({ key: 'ArrowLeft' });
        await flush();
        expect(host.followState()).toBe('paused');
      });

      it('stops turning with the object on a turn of the user’s, and keeps it in the middle', async () => {
        host.followBearing.set(true);
        host.follow.set('b');
        await flush();
        expect(lastJump()).toMatchObject({ bearing: 40 });
        gesture('rotatestart');
        map().userMove({ bearing: 10 });
        await flush();
        expect(host.followState()).toBe('centered');
        host.frame.set({ objects: [a, { ...b, lat: 48.792, bearing: 80 }] });
        await flush();
        // The center alone: the map's bearing stays the user's.
        expect(lastJump()).toEqual({ center: [9.2, 48.792] });
        expect(map().camera.bearing).toBe(10);
        const button = back()!;
        expect(button.getAttribute('aria-label')).toBe('Turn with b');
        expect(button.querySelector('neat-icon')?.getAttribute('data-icon')).toBe('heading');
        button.click();
        await flush();
        expect(lastJump()).toMatchObject({ bearing: 80 });
        expect(back()).toBeNull();
      });

      it('turns to north with the north button while it keeps the object in the middle', async () => {
        host.interactive.set(true);
        host.follow.set('b');
        map().userMove({ bearing: 90 });
        await flush();
        const north = element.querySelector<HTMLButtonElement>('button.north')!;
        let now = performance.now();
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        north.click();
        // The turn plays in the following's frames, never as an ease the next frame would cut.
        await flush();
        expect(map().camera.bearing, 'on its way').toBeGreaterThan(0);
        for (let i = 0; i < 8; i++) {
          now += 50;
          await flush();
        }
        expect(map().argsOf('easeTo')).toEqual([]);
        expect(map().camera.bearing).toBe(0);
        expect(lastJump()).toMatchObject({ center: [9.2, 48.79], bearing: 0 });
        expect(host.followState()).toBe('tracking');
      });

      it('leaves its state alone without an object, and tracks a new one from the start', async () => {
        gesture('dragstart');
        await flush();
        expect(host.followState()).toBe('tracking');
        host.follow.set('b');
        await flush();
        gesture('dragstart');
        await flush();
        expect(host.followState()).toBe('paused');
        host.follow.set('a');
        await flush();
        expect(host.followState()).toBe('tracking');
      });

      it('shows no back button with followControl none', async () => {
        host.followControl.set('none');
        host.follow.set('b');
        await flush();
        gesture('dragstart');
        await flush();
        expect(host.followState()).toBe('paused');
        expect(back()).toBeNull();
      });

      it('zooms about the object while it tracks it, and about the pointer once paused', async () => {
        host.interactive.set(true);
        await flush();
        expect(map().scrollZoom.options).toBeUndefined();
        host.follow.set('b');
        await flush();
        expect(map().scrollZoom.options).toEqual({ around: 'center' });
        expect(map().touchZoomRotate.options).toEqual({ around: 'center' });
        gesture('dragstart');
        await flush();
        expect(map().scrollZoom.options).toBeUndefined();
        expect(map().scrollZoom.isEnabled()).toBe(true);
      });
    });

    describe('fit()', () => {
      const reduce = (on: boolean) =>
        vi.stubGlobal('matchMedia', (query: string) => ({
          matches: on && query.includes('reduce'),
        }));
      const surface = () => element.querySelector<HTMLElement>('.map')!;
      const fits = () => map().argsOf('fitBounds');
      const eases = () => map().argsOf('easeTo');

      beforeEach(() => {
        // jsdom lays nothing out: the map is 400 × 300 here.
        Object.defineProperty(surface(), 'clientWidth', { value: 400, configurable: true });
        Object.defineProperty(surface(), 'clientHeight', { value: 300, configurable: true });
        reduce(false);
      });

      it('frames all the data, a tenth of the smaller side around it, over 250 ms', () => {
        const markers = [{ id: 'm', lat: 48.7, lon: 9.0 }];
        host.frame.set({ objects: [car] });
        host.background.set(route);
        host.markers.set(markers);
        fixture.detectChanges();
        neatMap().fit();
        const extent = dataExtent({ frame: host.frame(), background: route, markers })!;
        expect(fits()).toHaveLength(1);
        const [[bounds, options]] = fits() as [[unknown, Record<string, unknown>]];
        expect(bounds).toEqual([
          [extent.west, extent.south],
          [extent.east, extent.north],
        ]);
        expect(options).toMatchObject({ padding: 30, duration: 250 });
        // The kit's ease-in-out, as the diagram's fit moves.
        const easing = options['easing'] as (t: number) => number;
        expect(easing(0.25)).toBeCloseTo(4 * 0.25 ** 3);
      });

      it('frames the routes, their waypoints included, on a map with nothing else', () => {
        const routes: NeatMapRoute[] = [
          {
            id: 'r',
            lonLat: new Float64Array([9.1, 48.7, 9.2, 48.8]),
            waypoints: [{ lat: 48.9, lon: 9.15 }],
          },
        ];
        host.routes.set(routes);
        fixture.detectChanges();
        neatMap().fit();
        expect(fits()[0][0]).toEqual([
          [9.1, 48.7],
          [9.2, 48.9],
        ]);
      });

      it('jumps under reduced motion', () => {
        reduce(true);
        host.frame.set({ objects: [car] });
        fixture.detectChanges();
        neatMap().fit();
        expect(fits()[0][1]).toMatchObject({ duration: 0 });
      });

      it('writes the view models as the camera fits, and pauses following', async () => {
        host.frame.set({ objects: [{ ...car, id: 'a' }] });
        host.follow.set('a');
        await settle();
        neatMap().fit();
        expect(host.follow()).toBe('a');
        expect(host.followState()).toBe('paused');
        runFrames();
        await settle();
        expect(host.center().lat).toBeCloseTo(48.78);
        expect(host.zoom()).toBe(map().camera.zoom);
      });

      it('keeps a follow the app sets after the fit: the fit’s moves are no user’s', async () => {
        host.frame.set({ objects: [{ ...car, id: 'a' }] });
        await settle();
        neatMap().fit();
        host.follow.set('a');
        await settle();
        runFrames();
        await settle();
        expect(host.follow()).toBe('a');
        expect(host.followState()).toBe('tracking');
      });

      it('moves nothing with nothing to frame, nor on a map of no size', () => {
        neatMap().fit();
        expect(fits()).toEqual([]);
        expect(eases()).toEqual([]);
        host.frame.set({ objects: [car] });
        fixture.detectChanges();
        Object.defineProperty(surface(), 'clientHeight', { value: 0 });
        neatMap().fit();
        expect(fits()).toEqual([]);
        expect(eases()).toEqual([]);
      });

      it('centers a single point at the zoom the map has', () => {
        host.frame.set({ points: [{ label: 'radar', lonLat: new Float64Array([9.2, 48.8]) }] });
        fixture.detectChanges();
        neatMap().fit();
        expect(fits()).toEqual([]);
        expect(map().camera).toMatchObject({ lng: 9.2, lat: 48.8, zoom: 14 });
      });

      it('stays within the zoom extent for a small object', async () => {
        host.zoomExtent.set([0, 17]);
        host.frame.set({ objects: [car] });
        await settle();
        neatMap().fit();
        expect(map().camera.zoom).toBe(17);
      });
    });

    it('removes the map when it is destroyed', () => {
      fixture.destroy();
      expect(map().removed).toBe(true);
    });
  });

  describe('the 3D models', () => {
    let given: (string | null)[][];
    beforeEach(async () => {
      vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
      given = [];
      await create((options) => {
        const engine = new MapEngine(options, module);
        const set = engine.setObjects.bind(engine);
        engine.setObjects = (objects) => {
          given.push(objects.map((o) => o.model));
          set(objects);
        };
        return engine;
      });
      map().loadStyle();
    });
    const frame = { objects: [car, { ...car, label: 'bus' }, { ...car, label: 'bike' }] };
    const latest = () => given.at(-1);

    it('draws every label as a box while `models` names none, cars too', async () => {
      host.frame.set(frame);
      await settle();
      runFrames();
      expect(latest()).toEqual([null, null, null]);
    });

    it('takes the app’s models, an address resolved against the document', async () => {
      host.models.set({ bus: 'models/bus.glb', bike: 'https://cdn.x/bike.glb' });
      host.frame.set(frame);
      await settle();
      runFrames();
      expect(latest()).toEqual([null, 'https://h/ui/models/bus.glb', 'https://cdn.x/bike.glb']);
    });

    it('draws a label whose model’s address is malformed as a box, said once', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      host.models.set({ bus: MALFORMED, bike: 'https://cdn.x/bike.glb' });
      host.frame.set(frame);
      await settle();
      runFrames();
      host.frame.set({ ...frame });
      await settle();
      runFrames();
      expect(latest()).toEqual([null, null, 'https://cdn.x/bike.glb']);
      expect(warn.mock.calls.map(([said]) => said)).toEqual([saidMalformed('models["bus"]')]);
    });

    it('finds the kit’s sedan in the default folder while assets is malformed', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      host.models.set({ car: NEAT_MAP_SEDAN });
      host.assets.set(MALFORMED);
      host.frame.set({ objects: [car] });
      await settle();
      runFrames();
      expect(latest()).toEqual(['https://h/ui/neat-map/models/sedan.glb']);
    });

    it('finds the kit’s sedan in the assets folder, and follows the folder', async () => {
      host.models.set({ car: NEAT_MAP_SEDAN });
      host.frame.set({ objects: [car] });
      await settle();
      runFrames();
      expect(latest()).toEqual(['https://h/ui/neat-map/models/sedan.glb']);
      const before = given.length;
      host.assets.set('static/neat-map');
      await settle();
      runFrames();
      expect(given.length).toBeGreaterThan(before);
      expect(latest()).toEqual(['https://h/ui/static/neat-map/models/sedan.glb']);
    });
  });

  it('reads an empty assets address as the document’s own folder, sub-path included', async () => {
    vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
    TestBed.overrideProvider(MAP_ENGINE, {
      useValue: (options: MapEngineOptions) => new MapEngine(options, module),
    });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    host.assets.set('');
    await settle();
    expect(styles()[0].glyphs).toBe('https://h/ui/glyphs/{fontstack}/{range}.pbf');
    expect(map().workerUrl).toBe(`https://h/ui/maplibre-gl-worker.mjs?v=${FAKE_MAPLIBRE_VERSION}`);
  });

  it('reads an assets address without its final slash as the folder', async () => {
    vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
    await create((options) => new MapEngine(options, module));
    host.assets.set('static/neat-map');
    await settle();
    expect(styles().at(-1)?.glyphs).toBe(
      'https://h/ui/static/neat-map/glyphs/{fontstack}/{range}.pbf',
    );
  });

  it('takes the worker and the glyphs from the default folder while assets is malformed, said once', async () => {
    vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    TestBed.overrideProvider(MAP_ENGINE, {
      useValue: (options: MapEngineOptions) => new MapEngine(options, module),
    });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    host.assets.set(MALFORMED);
    await settle();
    expect(styles()[0].glyphs).toBe('https://h/ui/neat-map/glyphs/{fontstack}/{range}.pbf');
    expect(map().workerUrl).toBe(
      `https://h/ui/neat-map/maplibre-gl-worker.mjs?v=${FAKE_MAPLIBRE_VERSION}`,
    );
    expect(warn.mock.calls.map(([said]) => said)).toEqual([saidMalformed('assets')]);
  });

  describe('in a document whose base is no base (an about:blank frame)', () => {
    const BASE = 'about:blank';
    let warn: MockInstance<typeof console.warn>;
    beforeEach(() => {
      vi.spyOn(document, 'baseURI', 'get').mockReturnValue(BASE);
      warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      TestBed.overrideProvider(MAP_ENGINE, {
        useValue: (options: MapEngineOptions) => new MapEngine(options, module),
      });
    });

    it('cannot draw without an assets folder, says why once, and makes no map', async () => {
      fixture = TestBed.createComponent(Host);
      host = fixture.componentInstance;
      await settle();
      element = fixture.nativeElement.querySelector('neat-map');
      host.basemap.set('quiet');
      await settle();
      expect(module.maps).toHaveLength(0);
      expect(element.querySelector('.note')?.textContent).toBe('This browser cannot draw the map.');
      expect(warn.mock.calls.map(([said]) => said)).toEqual([
        `neat-map: assets ("neat-map/") cannot be resolved against the document's base (${BASE}), ` +
          'which is no base for an address, so it counts as not given',
        `neat-map: the document's base (${BASE}) is no base for the assets folder ("neat-map/" by ` +
          'default), so the map has no worker and no fonts and cannot draw: give an absolute assets',
        // The relative tiles too, as the corner's credits read them.
        `neat-map: tiles ("map/area.pmtiles") cannot be resolved against the document's base ` +
          `(${BASE}), which is no base for an address, so it counts as not given`,
        'neat-map: basemap "full" draws no base map, as tiles is missing: it draws as "none" does',
      ]);
    });

    it('draws with an absolute assets folder, a relative address said as the base’s fault', async () => {
      fixture = TestBed.createComponent(Host);
      host = fixture.componentInstance;
      host.assets.set('https://cdn.x/neat-map/');
      const relative = {
        src: 'map/area.webp',
        bounds: { west: 9, south: 48, east: 9.1, north: 48.1 },
      };
      host.pictures.set([relative]);
      await settle();
      expect(map().workerUrl).toBe(
        `https://cdn.x/neat-map/maplibre-gl-worker.mjs?v=${FAKE_MAPLIBRE_VERSION}`,
      );
      expect(styles().at(-1)!.glyphs).toBe('https://cdn.x/neat-map/glyphs/{fontstack}/{range}.pbf');
      // The relative tiles count as none, so the map draws as none.
      expect(styles().at(-1)!.sources).not.toHaveProperty('openmaptiles');
      expect(host.pictureFailures).toMatchObject([{ picture: relative, index: 0, reason: 'load' }]);
      const why = `cannot be resolved against the document's base (${BASE}), which is no base for an address`;
      expect(warn.mock.calls.map(([said]) => said)).toEqual(
        expect.arrayContaining([
          `neat-map: pictures[0] is drawn as nothing: its src ("map/area.webp") ${why}`,
          `neat-map: tiles ("map/area.pmtiles") ${why}, so it counts as not given`,
        ]),
      );
    });

    it('says a malformed address as its own fault, not the base’s', async () => {
      fixture = TestBed.createComponent(Host);
      host = fixture.componentInstance;
      host.assets.set('https://cdn.x/neat-map/');
      const malformed = {
        src: 'http://[',
        bounds: { west: 9, south: 48, east: 9.1, north: 48.1 },
      };
      host.pictures.set([malformed]);
      await settle();
      expect(host.pictureFailures).toMatchObject([
        { picture: malformed, index: 0, reason: 'load' },
      ]);
      const said = warn.mock.calls
        .map(([words]) => String(words))
        .find((words) => words.startsWith('neat-map: pictures[0]'));
      expect(said).toMatch(
        /^neat-map: pictures\[0\] is drawn as nothing: its src \("http:\/\/\["\) is no address the browser can resolve \(.+\)$/,
      );
    });
  });

  it('takes the glyphs and the worker from the assets folder, resolved against the document base', async () => {
    // Not a <base> element: Angular's renderer keeps the first one it finds for the page.
    vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://h/ui/');
    await create((options) => new MapEngine(options, module));
    expect(styles()[0].glyphs).toBe('https://h/ui/neat-map/glyphs/{fontstack}/{range}.pbf');
    expect(map().workerUrl).toBe(
      `https://h/ui/neat-map/maplibre-gl-worker.mjs?v=${FAKE_MAPLIBRE_VERSION}`,
    );
    expect(styles()[0].sources['openmaptiles']).toMatchObject({
      url: 'pmtiles://https://h/ui/map/area.pmtiles',
    });
  });

  it('sets no style while a token reads no color, and keeps the last one set', async () => {
    colorProbe.context = null;
    await create((options) => new MapEngine(options, module));
    expect(styles()).toHaveLength(0);
    colorProbe.context = new HexContext() as unknown as CanvasRenderingContext2D;
    TestBed.inject(ThemeService).setScheme('dark', { persist: false });
    await settle();
    expect(styles()).toHaveLength(1);
    colorProbe.context = null;
    TestBed.inject(ThemeService).setScheme('light', { persist: false });
    await settle();
    expect(styles()).toHaveLength(1);
  });

  it('is made with pan bounds outside the world, holding them rather than showing the note', async () => {
    TestBed.overrideProvider(MAP_ENGINE, {
      useValue: (options: MapEngineOptions) => new MapEngine(options, module),
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.panBounds.set({ west: 8, south: -95, east: 10, north: 49 });
    await settle();
    element = fixture.nativeElement.querySelector('neat-map');
    expect(element.querySelector('.note')).toBeNull();
    expect(map().options['maxBounds']).toEqual([
      [8, -85.051129],
      [10, 49],
    ]);
  });

  it('is made with terrain given from the start, and raises the land once tilted', async () => {
    TestBed.overrideProvider(MAP_ENGINE, {
      useValue: (options: MapEngineOptions) =>
        new MapEngine({ ...options, loadThree: () => new Promise<never>(() => undefined) }, module),
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.terrain.set({ tiles: 'map/dem.pmtiles', exaggeration: 2 });
    fixture.componentInstance.pitch.set(60);
    await settle();
    map().loadStyle();
    await settle();
    expect(styles().at(-1)!.sources).toHaveProperty('terrain');
    expect(map().getTerrain()).toEqual({ source: 'terrain', exaggeration: 2 });
  });

  it('is not made before it renders, nor after it is destroyed before rendering', () => {
    const made = vi.fn((options: MapEngineOptions) => new MapEngine(options, module));
    TestBed.overrideProvider(MAP_ENGINE, { useValue: made });
    fixture = TestBed.createComponent(Host);
    expect(made).not.toHaveBeenCalled();
    fixture.destroy();
    TestBed.tick();
    expect(made).not.toHaveBeenCalled();
  });

  describe('at a live app’s pace', () => {
    it('draws frames at 20 Hz under a still mouse while following, through a scheme switch', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      /** What the engine told of loading, after the base map was drawn. */
      const told: boolean[] = [];
      await create(
        (options) =>
          new MapEngine(
            {
              ...options,
              onBusy: (busy) => {
                told.push(busy);
                options.onBusy(busy);
              },
            },
            module,
          ),
      );
      const flush = async () => {
        await settle();
        runFrames();
        runFrames();
        // MapLibre draws the frame.
        map().fire('render');
      };
      map().loadStyle();
      map().fire('render');
      await settle();
      expect(element.hasAttribute('aria-busy')).toBe(false);
      told.length = 0;
      const surface = element.querySelector<HTMLElement>('.map')!;
      Object.defineProperty(surface, 'clientWidth', { value: 400 });
      Object.defineProperty(surface, 'clientHeight', { value: 300 });
      // The followed car is always under the mouse, which stays where it is: the camera keeps it
      // in the middle.
      const hovers: (NeatMapObjectId | null)[] = [];
      neatMap().hovered.subscribe((id) => hovers.push(id));
      const cells = new Uint8Array([0, 255, 255, 0]);
      const bounds = { west: 9.17, south: 48.77, east: 9.19, north: 48.79 };
      /** The frame `i` steps of 50 ms in: car a driving north, a bus parked, a grid of the same cells. */
      const frameAt = (i: number): NeatMapFrame => ({
        objects: [
          { ...car, id: 'a', lat: 48.78 + i / 10_000 },
          { ...car, id: 'b', label: 'bus', lat: 48.79 },
        ],
        grids: [{ label: 'drivable', cells, columns: 2, rows: 2, bounds }],
      });
      host.follow.set('a');
      host.frame.set(frameAt(0));
      await flush();
      const { x, y } = FAKE_SCREEN_CENTER;
      const move = new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y });
      Object.defineProperty(move, 'pointerType', { value: 'mouse' });
      surface.dispatchEvent(move);
      await flush();
      expect(host.hovered()).toBe('a');
      const grid = map().getSource('neat-grid-frame-0') as FakeImageSource;
      expect(grid.updates).toHaveLength(1);

      for (let i = 1; i <= 10; i++) {
        if (i === 5) TestBed.inject(ThemeService).setScheme('dark', { persist: false });
        const sets = frameSets();
        const jumped = jumps().length;
        host.frame.set(frameAt(i));
        await flush();
        expect(
          frameSets().map((count, k) => count - sets[k]),
          `frame ${i}: the objects, once`,
        ).toEqual([0, 0, 1]);
        expect(jumps().length - jumped, `frame ${i}: one move to the car`).toBe(1);
        expect(jumps().at(-1)?.[0]).toMatchObject({ center: [9.18, 48.78 + i / 10_000] });
        expect(element.hasAttribute('aria-busy'), `frame ${i}`).toBe(false);
      }
      expect(styles(), 'the scheme’s style, as a diff').toHaveLength(2);
      expect(background(styles()[1])).not.toBe(background(styles()[0]));
      expect(grid.updates, 'the grid’s image, once').toHaveLength(1);
      expect(map().getSource('neat-grid-frame-0')).toBe(grid);
      expect(hovers, 'hovered, written once').toEqual(['a']);
      expect(host.follow(), 'follow, kept through the style diff').toBe('a');
      expect(told, 'no word of loading').toEqual([]);
      expect(highlights.mock.calls.at(-1)).toEqual([0]);
    });
  });

  describe('where the browser cannot draw the map', () => {
    const note = () => element.querySelector('.note')?.textContent?.trim();

    it('says so in the figure, throws nothing and does not try again', async () => {
      const made = vi.fn(
        (options: MapEngineOptions) => new MapEngine(options, fakeMaplibre(new Error('no WebGL'))),
      );
      await create(made);
      expect(note()).toBe('This browser cannot draw the map.');
      expect(element.hasAttribute('aria-busy')).toBe(false);
      host.zoom.set(3);
      host.interactive.set(true);
      TestBed.inject(ThemeService).setScheme('dark', { persist: false });
      await settle();
      expect(made).toHaveBeenCalledOnce();
      expect(element.querySelector('.attribution a')).not.toBeNull();
    });

    it('takes the data and tells no color for it, drawing nothing and throwing nothing', async () => {
      await create((options) => new MapEngine(options, fakeMaplibre(new Error('no WebGL'))));
      host.frame.set({ objects: [car], grids: [] });
      host.background.set(route);
      host.foreground.set(route);
      host.styles.set([{ label: 'bus', color: '#123456', style: 'solid', width: 3 }]);
      host.markers.set([{ id: 'stop', lat: 48.78, lon: 9.18, data: 'Depot' }]);
      host.follow.set(0);
      await settle();
      expect(runFrames).not.toThrow();
      expect(element.querySelector('button.stop'), 'no marker is rendered').toBeNull();
      expect(neatMap().colorOf('car')).toBeNull();
      expect(neatMap().colorOf('bus')).toBe('#123456');
      expect(note()).toBe('This browser cannot draw the map.');
      expect(summary()).toBe('');
    });

    it('takes a hover, a pointer and a click without a word', async () => {
      await create((options) => new MapEngine(options, fakeMaplibre(new Error('no WebGL'))));
      host.frame.set({ objects: [car] });
      host.hovered.set(0);
      await settle();
      const surface = element.querySelector<HTMLElement>('.map')!;
      surface.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
      surface.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(() => neatMap().fit()).not.toThrow();
      expect(runFrames).not.toThrow();
      expect(host.picks).toEqual([]);
      expect(host.points).toEqual([]);
      expect(element.querySelector<HTMLElement>('.readout')!.hidden).toBe(true);
    });

    it('says so with the real engine in jsdom, which has no WebGL', async () => {
      // jsdom has no canvas context of any kind; null, as a browser without WebGL answers, and no
      // "not implemented" message from jsdom in the output.
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      await create();
      expect(note()).toBe('This browser cannot draw the map.');
    });
  });
});
