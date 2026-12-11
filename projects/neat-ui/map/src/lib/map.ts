import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  isDevMode,
  model,
  NgZone,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  neatThemeColors,
  type NeatRgb,
  ɵLabelColors as LabelColors,
  ɵNeatOverlayColors as NeatOverlayColors,
  ɵrgbCss as rgbCss,
} from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import { MapData } from './map-data';
import {
  constrainView,
  MapEngine,
  type MapView,
  sameBounds,
  sameView,
  tileSource,
} from './map-engine';
import { MAP_ENGINE } from './map-engine-token';
import {
  MAP_TOKENS,
  type MapColors,
  type MapColorToken,
  mapStyle,
  QUIET_MIXED,
  QUIET_SHARE,
} from './map-style';
import type {
  NeatMapBasemap,
  NeatMapBounds,
  NeatMapFrame,
  NeatMapLayer,
  NeatMapPosition,
  NeatMapWheel,
} from './model';
import { SUMMARY_MS, summaryText } from './summary';
import { NEAT_MAP_OPENFREEMAP, type NeatMapTiles } from './tiles';

/*
 * Each "©" is joined to its name by a no-break space (\u00a0), so that a narrow map, whose
 * attribution wraps, never ends a line on a lone "©".
 */

/** The attribution OpenStreetMap's license (ODbL) asks for, and where it links. */
const OSM_ATTRIBUTION = '©\u00a0OpenStreetMap contributors';
const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright';
/**
 * The attribution of the OpenMapTiles schema (CC-BY), which every tile source the style draws
 * follows, and where it links.
 */
const OPENMAPTILES_ATTRIBUTION = '©\u00a0OpenMapTiles';
const OPENMAPTILES_SITE = 'https://openmaptiles.org/';

/** Where the camera starts for a part of the first view that is no finite number. */
const START: MapView = { center: { lat: 0, lon: 0 }, zoom: 0, bearing: 0, pitch: 0 };

/** `color` mixed toward `toward` by `share`, channel by channel. */
function mix(color: NeatRgb, toward: NeatRgb, share: number): NeatRgb {
  // In plain sRGB, unlike the theme's own mixes, which are in OKLab.
  const [red, green, blue] = color.map((channel, i) => channel + (toward[i] - channel) * share);
  return [red, green, blue];
}

/**
 * The map's colors in a look as MapLibre takes them, or null while a token reads no color: the
 * style then stays as it was rather than draw a part in no color. The `quiet` look's fills and
 * lines are mixed halfway toward the land.
 */
function mapColors(
  colors: Record<MapColorToken, NeatRgb | null>,
  basemap: NeatMapBasemap,
): MapColors | null {
  const entries = Object.entries(colors) as [MapColorToken, NeatRgb | null][];
  if (entries.some(([, rgb]) => rgb === null)) return null;
  const land = colors['neat-map-land'] as NeatRgb;
  const paler = (name: MapColorToken, rgb: NeatRgb) =>
    basemap === 'quiet' && QUIET_MIXED.has(name) ? mix(rgb, land, QUIET_SHARE) : rgb;
  return Object.fromEntries(
    entries.map(([name, rgb]) => [name, rgbCss(paler(name, rgb as NeatRgb))]),
  ) as MapColors;
}

/** MapLibre's worker, in the map's assets folder. */
const WORKER_FILE = 'maplibre-gl-worker.mjs';
/** The label fonts' address in the map's assets folder, with MapLibre's placeholders. */
const GLYPHS_PATH = 'glyphs/{fontstack}/{range}.pbf';

/**
 * The assets folder's absolute address, resolved against `base`, with its final `/`. An empty one
 * is the document's own folder (`./`), not the origin's root.
 */
function assetsFolder(assets: string, base: string): string {
  const folder = assets === '' ? './' : assets.endsWith('/') ? assets : `${assets}/`;
  return new URL(folder, base).href;
}

/**
 * A map in the kit's look: a base map drawn from vector tiles in the theme's colors, light or
 * dark as the page is.
 *
 * ```html
 * <neat-map
 *   [tiles]="tiles"
 *   label="The depot"
 *   [(center)]="center"
 *   [(zoom)]="zoom"
 *   interactive
 * />
 * ```
 *
 * `tiles`, the tile source, is required: OpenFreeMap's tiles (`NEAT_MAP_OPENFREEMAP`), with no
 * setup but online and on a free service with no guarantees, or the address of the app's own
 * `.pmtiles` file, which works offline. The server of the file must answer range requests.
 *
 * `basemap` is how much of the base map shows: `full`, `quiet` (paler, major labels only, so the
 * app's data stands out) or `none`.
 *
 * Over the base map it draws the app's data, in every look:
 * - what is there now, `frame`: objects, points, lines and grids, over everything of the base map;
 * - what changes rarely, `background` and `foreground`: lines, points and GeoJSON, the first under
 *   the base map's labels and the second over everything.
 *
 * Positions are in degrees, `lat` and `lon`, and a coordinate list holds longitude, latitude pairs,
 * as GeoJSON does. Labels take their colors from the page's class colors, as the video overlays'
 * classes and the bird's-eye view's labels do. So "car" has one color on the map, in the view and
 * in every tile. `styles` sets a label's color and line, as the tiles' class rows do.
 *
 * The app serves the map's assets: the label fonts and MapLibre's worker, the part of MapLibre
 * that reads the tiles. Copy the package's `assets/neat-map` folder to `neat-map/`, where `assets`
 * looks by default, with this entry in the build's `assets` in `angular.json`. Without it the map
 * draws its background and nothing else.
 *
 * ```json
 * {
 *   "glob": "**",
 *   "input": "node_modules/@sima-palette/ui/assets/neat-map",
 *   "output": "neat-map"
 * }
 * ```
 *
 * An app that serves the folder elsewhere gives its address in `assets`. Its server must serve the
 * worker's `.mjs` file as JavaScript (`text/javascript`): a browser starts no module worker sent
 * as anything else, `application/octet-stream` included.
 *
 * The view is four models, set by the app and following the user: `center`, `zoom`, `bearing`
 * (degrees clockwise from north) and `pitch` (degrees from straight down). A value the camera
 * cannot take is held to what it can, as MapLibre holds it, while the model keeps what the app
 * wrote: a zoom outside `zoomExtent`, a latitude beyond ±85.051129, a pitch above 85. A value that
 * is no number leaves that part of the view as it is.
 *
 * The map is still by default. With `interactive`, a drag pans it, the wheel and a pinch zoom it,
 * and a right-drag or two fingers turn and tilt it. With the keyboard's focus on it, the arrow
 * keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. No key resets the view,
 * as `0` does in the bird's-eye view and the diagram: an app that wants a reset sets the models.
 * `wheel` says whether a plain wheel zooms the map (`capture`) or scrolls the page, zooming only
 * with Ctrl or ⌘ held (`ctrl`, the default, for a map in a page that scrolls). With `ctrl` on a
 * touch screen, one finger scrolls the page and two move the map.
 *
 * The host is a `figure` named by `label`. The host fills the box the app gives it and has no
 * height of its own: give it a height, or it shows nothing. The attribution, "© OpenStreetMap
 * contributors", "© OpenMapTiles" (the tiles' schema) and the app's own in `attribution`, stays in
 * its corner in every look.
 *
 * A screen reader hears a summary of the objects in view: "3 car, 1 bus in view". It counts the
 * objects whose center lies in the rectangle of longitudes and latitudes around what shows, so on
 * a turned or tilted map it counts a little more than shows, toward the horizon most. The summary
 * changes at most once a second.
 *
 * While it loads what it shows (tiles, fonts, the style), the figure is `aria-busy`, until
 * everything is loaded and drawn.
 *
 * It draws with WebGL. Where the browser has none, the figure says "This browser cannot draw the
 * map." instead.
 */
@Component({
  selector: 'neat-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'figure',
    '[attr.aria-label]': 'label()',
    // The grab cursor's: MapLibre marks its own element interactive once and never unmarks it.
    '[attr.data-interactive]': 'interactive() ? "" : null',
    '[attr.aria-busy]': 'busy() ? "true" : null',
  },
  template: `
    <!-- MapLibre's own: it puts its canvas here. -->
    <div #map class="map"></div>
    <!-- What the map shows, for a screen reader: written by the frames, at most once a second. -->
    <p #summary class="sr-only"></p>
    @if (unavailable()) {
      <p class="note">This browser cannot draw the map.</p>
    }
    <p class="attribution">
      <span
        ><a [href]="osmCopyright" target="_blank" rel="noopener noreferrer">{{
          osmAttribution
        }}</a></span
      >
      <span
        ><a [href]="openMapTilesSite" target="_blank" rel="noopener noreferrer">{{
          openMapTilesAttribution
        }}</a></span
      >
      @if (openFreeMap()) {
        <span
          ><a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer"
            >OpenFreeMap</a
          ></span
        >
      }
      @for (part of attribution(); track $index) {
        <span>{{ part }}</span>
      }
    </p>
  `,
  styleUrl: './map.css',
})
export class NeatMap {
  /**
   * The tile source: `NEAT_MAP_OPENFREEMAP`, a TileJSON address, or the address of a `.pmtiles`
   * file, absolute or relative to the document.
   */
  readonly tiles = input.required<NeatMapTiles>();
  /** How much of the base map shows: `full`, `quiet` or `none`. */
  readonly basemap = input<NeatMapBasemap>('full');
  /** Whether the user moves the map: drag, wheel, pinch, turn, tilt and keys. Still without it. */
  readonly interactive = input(false, { transform: booleanAttribute });
  /**
   * What a plain mouse wheel does while the map is interactive: `ctrl` scrolls the page and zooms
   * the map only with Ctrl or ⌘ held; `capture` zooms the map.
   */
  readonly wheel = input<NeatMapWheel>('ctrl');
  /** The lowest and highest zoom the camera takes, from 0 (the world) to 19 by default. */
  readonly zoomExtent = input<readonly [min: number, max: number]>([0, 19]);
  /** A rectangle the center stays within, in degrees; null for none. */
  readonly panBounds = input<NeatMapBounds | null>(null);
  /**
   * What is there now: objects, points, lines and grids, drawn over everything of the base map;
   * null draws none. Give a new object for each moment: the map takes the data again only from a
   * new object, as the bird's-eye view does.
   */
  readonly frame = input<NeatMapFrame | null>(null);
  /**
   * Lines, points and GeoJSON drawn under the frame, which change rarely: a route, a site's plan.
   * They lie over the base map's areas and roads and under its labels. Give a new object when it
   * changes.
   */
  readonly background = input<NeatMapLayer | null>(null);
  /** The same, drawn over the frame and over everything of the base map: a zone, say. */
  readonly foreground = input<NeatMapLayer | null>(null);
  /**
   * A label's color, line and width, as the video overlays' class rows set them for the tiles.
   *
   * A row's dash is measured in line widths, so a wider row's dashes are longer than the bird's-eye
   * view's.
   */
  readonly styles = input<readonly NeatOverlayClassStyle[]>([]);
  /** The map's accessible name: what it shows, such as "The depot". */
  readonly label = input.required<string>();
  /** More attribution after OpenStreetMap's, each shown as text: for the app's data or tiles. */
  readonly attribution = input<readonly string[]>([]);
  /**
   * Where the app serves the package's `assets/neat-map` folder (the label fonts and MapLibre's
   * worker), relative to the document or absolute; empty is the document's own folder. The worker
   * is the first map's of the page.
   *
   * On another origin (a CDN), that server must allow the page's origin (CORS): the fonts are
   * fetched, and MapLibre starts the worker from a `blob:` script that imports it, so a Content
   * Security Policy must also allow `blob:` workers (`worker-src`). On the page's own origin
   * neither is needed.
   */
  readonly assets = input('neat-map/');
  /** The point in the middle of the map, in degrees; it follows the user. */
  readonly center = model.required<NeatMapPosition>();
  /** The zoom level: 0 shows the world, each step doubles the scale; it follows the user. */
  readonly zoom = model(14);
  /** Which way is up, in degrees clockwise from north; it follows the user. */
  readonly bearing = model(0);
  /** How far the camera tilts, in degrees from straight down, up to 85; it follows the user. */
  readonly pitch = model(0);

  protected readonly osmAttribution = OSM_ATTRIBUTION;
  protected readonly osmCopyright = OSM_COPYRIGHT;
  protected readonly openMapTilesAttribution = OPENMAPTILES_ATTRIBUTION;
  protected readonly openMapTilesSite = OPENMAPTILES_SITE;
  protected readonly openFreeMap = computed(() => this.tiles() === NEAT_MAP_OPENFREEMAP);
  /** Whether the browser could not draw the map: the figure says so in its place. */
  protected readonly unavailable = signal(false);
  /** Whether the map is loading what it shows, until everything is loaded and drawn. */
  protected readonly busy = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly makeEngine = inject(MAP_ENGINE);
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly summaryElement = viewChild.required<ElementRef<HTMLElement>>('summary');
  private readonly themeColors = neatThemeColors(MAP_TOKENS, () => this.host);
  private readonly colors = new LabelColors<NeatOverlayClassStyle>(inject(NeatOverlayColors));

  /** Whether the engine is made: the style is made from then on, with the host in its place. */
  private readonly made = signal(false);
  private engine: MapEngine | null = null;
  /** What the app's data becomes for the engine, from when the engine is made. */
  private data: MapData | null = null;
  /** The view the camera shows: the last one given to it, or the user's last move. */
  private shown: MapView = START;
  /** The animation frame coming, or 0. */
  private request = 0;
  /** The summary written, the frame and view it was made from, when, and the one waiting. */
  private summary = '';
  private summaryOf: { frame: NeatMapFrame | null; shown: NeatMapBounds } | null = null;
  private summaryAt = -Infinity;
  private summaryTimer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;

  /** The style for the scheme's colors, the look and the tile source; null leaves it as it is. */
  private readonly style = computed(() => {
    if (!this.made()) return null;
    const basemap = this.basemap();
    const colors = mapColors(this.themeColors(), basemap);
    if (!colors) return null;
    const base = this.document.baseURI;
    return mapStyle({
      colors,
      basemap,
      source: tileSource(this.tiles(), base),
      glyphs: assetsFolder(this.assets(), base) + GLYPHS_PATH,
      attribution: OSM_ATTRIBUTION,
    });
  });

  constructor() {
    effect(() => {
      const style = this.style();
      if (style) untracked(() => this.call((engine) => engine.setStyle(style)));
    });
    // The limits before the view, so that a camera move meets the extent it was held to.
    effect(() => {
      const extent = this.zoomExtent();
      untracked(() => this.call((engine) => engine.setZoomExtent(extent)));
    });
    effect(() => {
      const bounds = this.panBounds();
      untracked(() => this.call((engine) => engine.setPanBounds(bounds)));
    });
    effect(() => {
      const view = this.view();
      const extent = this.zoomExtent();
      untracked(() => this.show(view, extent));
    });
    effect(() => {
      const on = this.interactive();
      untracked(() => this.call((engine) => engine.setInteractive(on)));
    });
    effect(() => {
      const label = this.label();
      untracked(() => this.call((engine) => engine.setLabel(label)));
    });
    effect(() => {
      const wheel = this.wheel();
      untracked(() => this.call((engine) => engine.setWheel(wheel)));
    });
    // New data reaches the engine at the next animation frame, once however many inputs changed.
    effect(() => {
      this.frame();
      this.background();
      this.foreground();
      this.styles();
      untracked(() => this.schedule());
    });
    afterNextRender(() =>
      this.zone.runOutsideAngular(() => {
        if (this.destroyed) return;
        this.make();
      }),
    );
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      if (this.request !== 0) cancelAnimationFrame(this.request);
      this.request = 0;
      clearTimeout(this.summaryTimer);
      this.document.removeEventListener('visibilitychange', this.visibility);
      this.engine?.destroy();
      this.engine = null;
    });
  }

  /**
   * The color the map draws `label` in, for a swatch in a list beside it; null while it has none.
   *
   * ```html
   * <neat-map #map [tiles]="tiles" label="The depot" [(center)]="center" [frame]="frame()" />
   * @if (map.colorOf('car'); as color) {
   *   <neat-swatch [color]="color" />
   * }
   * car
   * ```
   *
   * It is the label's row in `styles`, else its class color. A class has the same color in every
   * video tile and bird's-eye view of the page, so this is the color a tile's `colorOf` gives a
   * detection of that label without a style row.
   *
   * It is null for a label the page has not drawn yet, or no longer holds a color for: a class
   * gone for about 5 s may give its color to another. A style row's color it gives at once.
   *
   * It reads signals, so a template or a `computed` that calls it updates when a class color is
   * given or taken back, and when `styles` change. Asking records no draw, so it keeps no color
   * alive.
   */
  colorOf(label: string): string | null {
    return this.colors.heldColorOf(label, this.styles());
  }

  /** The view the models ask for. */
  private view(): MapView {
    return {
      center: this.center(),
      zoom: this.zoom(),
      bearing: this.bearing(),
      pitch: this.pitch(),
    };
  }

  /**
   * Makes the engine with the inputs as they are now; later changes reach it through the effects.
   * Where the browser cannot draw (no WebGL), the figure says so and nothing is tried again.
   */
  private make(): void {
    const extent = untracked(this.zoomExtent);
    const view = constrainView(
      untracked(() => this.view()),
      START,
      extent,
    );
    try {
      this.engine = this.makeEngine({
        container: this.container().nativeElement,
        view,
        interactive: untracked(this.interactive),
        label: untracked(this.label),
        worker: assetsFolder(untracked(this.assets), this.document.baseURI) + WORKER_FILE,
        wheel: untracked(this.wheel),
        zoomExtent: extent,
        panBounds: untracked(this.panBounds),
        onView: (moved) => this.zone.run(() => this.follow(moved)),
        onBusy: (busy) => this.zone.run(() => this.busy.set(busy)),
        onError: (message) => {
          if (isDevMode()) console.warn(`neat-map "${untracked(this.label)}": ${message}`);
        },
      });
    } catch {
      this.unavailable.set(true);
      return;
    }
    this.shown = view;
    this.data = new MapData(this.engine, this.colors);
    this.made.set(true);
    this.document.addEventListener('visibilitychange', this.visibility);
    this.schedule();
  }

  /** Moves the camera to what the models ask, unless the camera shows that already. */
  private show(wanted: MapView, extent: readonly [number, number]): void {
    if (!this.engine) return;
    const view = constrainView(wanted, this.shown, extent);
    if (sameView(view, this.shown)) return;
    this.shown = view;
    this.call((engine) => engine.setView(view));
    // The view shows other objects: the summary may say so.
    this.schedule();
  }

  /** A move of the user's: each model that it changed is written, once. */
  private follow(moved: MapView): void {
    this.shown = moved;
    const center = this.center();
    if (center.lat !== moved.center.lat || center.lon !== moved.center.lon) {
      this.center.set({ lat: moved.center.lat, lon: moved.center.lon });
    }
    if (this.zoom() !== moved.zoom) this.zoom.set(moved.zoom);
    if (this.bearing() !== moved.bearing) this.bearing.set(moved.bearing);
    if (this.pitch() !== moved.pitch) this.pitch.set(moved.pitch);
    this.schedule();
  }

  /** A frame, unless one is coming, the page is hidden, or there is no engine (any more). */
  private schedule(): void {
    if (this.request !== 0 || this.destroyed || !this.engine || this.document.hidden) return;
    this.request = this.zone.runOutsideAngular(() => requestAnimationFrame(this.tick));
  }

  private readonly visibility = (): void => {
    if (!this.document.hidden) this.schedule();
  };

  /** Gives the engine the data that changed, and says what the view shows; outside Angular. */
  private readonly tick = (): void => {
    this.request = 0;
    const { engine, data } = this;
    if (this.destroyed || !engine || !data) return;
    const frame = untracked(this.frame);
    data.update(
      {
        frame,
        background: untracked(this.background),
        foreground: untracked(this.foreground),
        styles: untracked(this.styles),
      },
      performance.now(),
    );
    this.summarize(frame, engine.bounds());
  };

  /**
   * Says what a new frame or view shows, at most once every `SUMMARY_MS`: one sooner waits for its
   * turn, and the newest frame and view by then are the ones summed up.
   */
  private summarize(frame: NeatMapFrame | null, shown: NeatMapBounds): void {
    const of = this.summaryOf;
    if (of?.frame === frame && sameBounds(of.shown, shown)) return;
    if (this.summaryTimer !== undefined) return;
    const wait = this.summaryAt + SUMMARY_MS - performance.now();
    if (wait > 0) {
      this.summaryTimer = setTimeout(() => {
        this.summaryTimer = undefined;
        if (!this.destroyed && this.engine) {
          this.summarize(untracked(this.frame), this.engine.bounds());
        }
      }, wait);
      return;
    }
    this.summaryOf = { frame, shown };
    this.summaryAt = performance.now();
    const text = summaryText(frame?.objects, shown);
    if (text === this.summary) return;
    this.summary = text;
    this.summaryElement().nativeElement.textContent = text;
  }

  /** Calls the engine outside Angular, where MapLibre's frames cause no change detection. */
  private call(action: (engine: MapEngine) => void): void {
    const engine = this.engine;
    if (engine) this.zone.runOutsideAngular(() => action(engine));
  }
}
