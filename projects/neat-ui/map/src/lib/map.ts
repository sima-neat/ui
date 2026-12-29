import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  isDevMode,
  model,
  NgZone,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import {
  NeatButton,
  NeatIcon,
  NeatSwatch,
  NeatTooltip,
  neatThemeColors,
  type NeatRgb,
  NEAT_EASINGS,
  ɵLabelColors as LabelColors,
  ɵNeatOverlayColors as NeatOverlayColors,
  ɵobjectIndex as objectIndex,
  ɵREADOUT_CLASSES as READOUT_CLASSES,
  ɵReadoutBox as ReadoutBox,
  ɵreducedMotion as reducedMotion,
  ɵrgbCss as rgbCss,
} from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import { dataExtent } from './extent';
import { ASSETS_SCHEME } from './kit-models';
import { MapData } from './map-data';
import {
  constrainView,
  MapEngine,
  type MapGesture,
  type MapHit,
  type MapView,
  sameBounds,
  sameView,
  tileSource,
} from './map-engine';
import { MAP_ENGINE } from './map-engine-token';
import { MapPin } from './map-pin';
import {
  basemapLabelSet,
  MAP_TOKENS,
  type MapColors,
  type MapColorToken,
  mapStyle,
  pictureId,
  QUIET_MIXED,
  QUIET_SHARE,
} from './map-style';
import { NeatMapMarkerTemplate } from './marker-template';
import { MapMarkers, onMarker } from './markers';
import { boundsProblem } from './mercator';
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
  NeatMapNavigationChevron,
  NeatMapPin,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapTerrain,
  NeatMapTiles,
  NeatMapWheel,
} from './model';
import type { RouteLineColors } from './route-lines-layer';
import { sayOnce } from './say-once';
import { type MalformedAddress, resolveAddress } from './address';
import { SUMMARY_MS, summaryText } from './summary';
import {
  NEAT_MAP_OPENFREEMAP,
  TERRAIN_CREDIT,
  TERRAIN_CREDIT_SITE,
  terrainExaggeration,
  terrainSource,
} from './tiles';

/*
 * Each "©" is joined to its name by a no-break space (\u00a0), so that a narrow map, whose
 * attribution wraps, never ends a line on a lone "©".
 */

/** One of the map's own credits in its corner: its words, and where it links. */
interface MapCredit {
  readonly text: string;
  readonly href: string;
}

/** The attribution OpenStreetMap's license (ODbL) asks for, and where it links. */
const OSM_CREDIT: MapCredit = {
  text: '©\u00a0OpenStreetMap contributors',
  href: 'https://www.openstreetmap.org/copyright',
};
/**
 * The attribution of the OpenMapTiles schema (CC-BY), which every tile source the style draws
 * follows, and where it links.
 */
const OPENMAPTILES_CREDIT: MapCredit = {
  text: '©\u00a0OpenMapTiles',
  href: 'https://openmaptiles.org/',
};
/** The credit of OpenFreeMap's tiles, shown with them, and where it links. */
const OPENFREEMAP_CREDIT: MapCredit = { text: 'OpenFreeMap', href: 'https://openfreemap.org' };
/** The terrain's credit, shown while `terrain` is set, whatever its tiles (`NeatMapTerrain`). */
const TERRAIN_MAP_CREDIT: MapCredit = { text: TERRAIN_CREDIT, href: TERRAIN_CREDIT_SITE };

/**
 * A picture of `pictures` as the map takes it, at its index: drawn under its source's and layer's
 * name (`pictureId`), or not drawn, and why. Its key is what it is drawn as, its id (or its index
 * without one), its address and its bounds: a failure is told once while these stay
 * (`pictureFailed`).
 */
interface PictureEntry {
  readonly picture: NeatMapPicture;
  readonly index: number;
  readonly key: string;
  readonly name: string | null;
  /** Its `src` resolved against the document; null for one not drawn. */
  readonly href: string | null;
  readonly failure: Pick<NeatMapPictureFailure, 'reason' | 'message'> | null;
}

/**
 * What a credit says, to tell two that say the same: its text without the spaces at its ends, each
 * run of spaces (no-break ones too, as the map's own credits join "©" by one) a single space, in
 * lower case.
 */
const creditSaid = (credit: string): string => credit.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * How far a press may move, CSS px, and still be a click (or a tap): MapLibre's own rule for its
 * clicks, which its drags keep to.
 */
const CLICK_TOLERANCE = 3;

/** How long `fit()` moves the camera, ms, unless reduced motion, and how: as the diagram's fit. */
const FIT_MS = 250;
const FIT_EASING = NEAT_EASINGS['ease-in-out'];
/** How far the bearing may be from north, degrees, before `auto` shows the north button. */
const NORTH_TOLERANCE = 0.5;

/** The room `fit()` leaves around the data on each side: this share of the map's smaller side. */
const FIT_PADDING = 0.1;

/**
 * The index in `objects` of the object `hit` found: its own while the data MapLibre drew still
 * matches the frame there, so the pointer acts on the object under it even where an id repeats;
 * else, for data drawn from an older frame, the object its id names now.
 */
function hitIndex(objects: readonly NeatMapObject[], hit: MapHit): number {
  const drawn = objects[hit.index];
  return drawn && (drawn.id ?? hit.index) === hit.id ? hit.index : objectIndex(objects, hit.id);
}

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
 * lines are mixed toward the land (`QUIET_SHARE`).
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

/** Where the app serves the map's assets folder unless `assets` says otherwise. */
const DEFAULT_ASSETS = 'neat-map/';
/** MapLibre's worker, in the map's assets folder. */
const WORKER_FILE = 'maplibre-gl-worker.mjs';
const NAVIGATION_MODEL = 'models/navigation-chevron.glb';
/** The label fonts' address in the map's assets folder, with MapLibre's placeholders. */
const GLYPHS_PATH = 'glyphs/{fontstack}/{range}.pbf';

/**
 * Whether `base` is no base for a relative address, as an `about:blank` frame's is: not even the
 * document's own folder resolves against it.
 */
const baseless = (base: string): boolean => typeof resolveAddress('./', base) !== 'string';

/** A base every well-formed address resolves against: tells a malformed address from a bad base. */
const SOUND_BASE = 'https://neat-map.invalid/';

/**
 * Why `address` did not resolve against `base`, for the words said of it: the base's fault where
 * it is no base (`baseless`) and the address would resolve against a sound one, else the
 * address's, with the parser's `error`.
 */
const unresolved = (address: string, base: string, error: string): string =>
  baseless(base) && typeof resolveAddress(address, SOUND_BASE) === 'string'
    ? `cannot be resolved against the document's base (${base}), which is no base for an address`
    : `is no address the browser can resolve (${error})`;

/**
 * The assets folder's absolute address, resolved against `base`, with its final `/`; the parser's
 * words for a malformed one. An empty one is the document's own folder (`./`), not the origin's
 * root.
 */
function assetsFolder(assets: string, base: string): string | MalformedAddress {
  const folder = assets === '' ? './' : assets.endsWith('/') ? assets : `${assets}/`;
  return resolveAddress(folder, base);
}

/**
 * A 3D model's absolute address: one in the map's assets (`NEAT_MAP_SEDAN`) in `assets`, the
 * folder's absolute address, and any other resolved against `base`; the parser's words for a
 * malformed one.
 */
function modelAddress(address: string, assets: string, base: string): string | MalformedAddress {
  return address.startsWith(ASSETS_SCHEME)
    ? assets + address.slice(ASSETS_SCHEME.length)
    : resolveAddress(address, base);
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
 * `tiles`, the tile source, has no default, so an app picks one on purpose: OpenFreeMap's tiles
 * (`NEAT_MAP_OPENFREEMAP`), with no setup but online and on a free service with no guarantees, or
 * the address of the app's own `.pmtiles` file, which works offline. The server of the file must
 * answer range requests. A map with `basemap` `none` reads no tile and needs none; one in `full`
 * or `quiet` without tiles draws as `none` does, said once in dev mode.
 *
 * Every address the map takes, absolute or relative to the document (`tiles`, `extras`,
 * `terrain.tiles`, `assets`, a model in `models`, a picture's `src`), counts as not given where
 * the browser cannot parse it (`http://[`), said once in dev mode with the input and the address;
 * the rest of the map draws as usual.
 *
 * `basemap` is how much of the base map shows: `full`, `quiet` (paler, major labels only, so the
 * app's data stands out) or `none`. `basemapLabels` chooses the labels apart from it, such as full
 * colors with only the major labels. `extras` adds the details OpenFreeMap's and other tiles in the
 * OpenMapTiles schema leave out (single trees, tree rows, hedges, fences, walls), from tiles the
 * app cuts with the kit's profile (below), drawn in `full` and `quiet`.
 *
 * `pictures` lays base pictures, the app's own images, each north up over its bounds: an aerial or
 * satellite photo of the area, or a site's plan. In `full` and `quiet` they lie over the base map's
 * areas and under its roads and labels, so a photo shows with the streets and names over it. With
 * `basemap` `none` they are the whole base, which the app serves as files, and the map needs no
 * tiles. Several are drawn in the list's order, a later one over an earlier one. Credit their
 * sources in `attribution`.
 *
 * ```html
 * <neat-map
 *   basemap="none"
 *   [pictures]="[{ src: 'site.webp', bounds: siteBounds }]"
 *   [attribution]="['Imagery: Survey office']"
 *   label="The site"
 *   [center]="center"
 * />
 * ```
 *
 * Over the base map it draws the app's data, in every look:
 * - what is there now, `frame`: objects, points, lines and grids, over everything of the base map
 *   but, on a tilted map, its labels;
 * - what changes rarely, `background` and `foreground`: lines, points and GeoJSON, the first under
 *   the base map's labels and the second over everything.
 *
 * Positions are in degrees, `lat` and `lon`, and a coordinate list holds longitude, latitude pairs,
 * as GeoJSON does. Labels take their colors from the page's class colors, as the video overlays'
 * classes and the bird's-eye view's labels do. So "car" has one color on the map, in the view and
 * in every tile. `styles` sets a label's color and line, as the tiles' class rows do.
 *
 * Hovering an object with a mouse or pen, or tapping it, outlines it and reads it out beside it:
 * its label and its `text`. `hovered` names that object, and the app may set it to outline one
 * (the row a list's pointer is on, say). A click or tap is `activated`, with what it hit and
 * where, and `pointerMove` says where a mouse or pen is. A still map does all of this too.
 *
 * `navigationChevron` draws a vehicle's position and compass bearing using the same orange and
 * white mesh overhead and on a tilted map. It keeps its size in CSS pixels as the camera moves.
 * The indicator has no hover readout and stays outside the frame's object selection.
 *
 * `pins` shows named places with the kit's pins. Each pin carries its own position, shape, style,
 * color and optional image or icon. In a tilted view a closer pin covers a farther one where
 * they overlap. `pinActivated` and `pinHovered` report the pin's ID.
 *
 * `markers` are places the app marks with content of its own: the `ng-template[neatMapMarker]`
 * inside the map, rendered once for each marker, with its middle at the marker's position, and kept
 * there as the view moves.
 *
 * ```html
 * <neat-map [tiles]="tiles" label="The depot" [(center)]="center" [markers]="stops">
 *   <ng-template neatMapMarker let-stop>
 *     <span class="stop">{{ stop.data }}</span>
 *   </ng-template>
 * </neat-map>
 * ```
 *
 * `follow` keeps an object in the middle of the map, frame by frame, and with `followBearing` turns
 * the map with it, its heading up. The user may zoom and tilt and the camera keeps tracking it; a
 * pan pauses following and a turn stops the map turning with it, which `followState` says, and the
 * map's follow button takes it back: "Back to car 1" after a pan, "Turn with car 1" after a turn.
 * `fit()`, which frames all the data, pauses it too. The camera moves with the object as the map
 * draws it, in the same frame. Followed with `followBearing` on a tilted map, the camera drives
 * along in 3D behind the object.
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
 * Tilted (`pitch` above 0), the map is in 3D: the frame's objects are drawn as 3D models or boxes
 * in their label's color, and the buildings of the `full` and `quiet` looks stand up, solid by
 * default, hiding what is behind them, or with `buildings` set to `see-through` letting it show
 * faintly. The base map's labels stand over the buildings, and so over the frame's lines, points
 * and grids. The objects' headings and the hover outline stay on the ground. `models` says
 * which 3D model a label gets, any other label being a box; the map's assets hold a sedan,
 * `NEAT_MAP_SEDAN`. The 3D drawing loads on the first tilt, so a flat map carries none of it.
 * Where it cannot draw on the browser's WebGL (it needs WebGL 2), the objects stay as a flat map
 * draws them, said once in dev mode.
 *
 * **Terrain.** `terrain` adds relief, opt-in: with it null, the default, nothing of it is fetched or
 * drawn. Set, the `full` and `quiet` looks shade the slopes as hillshade, and while the map is
 * tilted the base map stands on a mesh of the elevation, stretched by `exaggeration`, and the
 * frame's objects stand on it, level or, with `objects` set to `slope`, tilted to it. The map
 * credits the elevation tiles in its corner, "Terrain: Mapterhorn", while it is set.
 *
 * **From a vehicle's frame.** A vehicle's detections, as the bird's-eye view takes them (meters
 * around it, x forward, y to the left), go on the map through `neatMapObjectsFromBev` at the
 * vehicle's pose (`NeatMapPose`, its position and compass bearing), which gives the map's objects,
 * ids kept. Anything else of the vehicle's frame goes through `neatMapTransformFromBev`, an affine
 * transform the app applies itself. The map shows where things are; a point cloud or an occupancy
 * grid belongs in a view of its own.
 *
 * **Own tiles.** An app cuts its own tiles with the kit's command, `npx neat-map-region`, which
 * runs Planetiler (onthegomap/planetiler on GitHub: with Homebrew, the single-file launcher, or its
 * jar with Java 25) and writes the two files the map takes: `<name>.pmtiles` for `tiles` and
 * `<name>-extras.pmtiles` for `extras`. The area is one or more shapes: `--box` (west, south, east,
 * north, in degrees), `--around` (a point and a width and height in meters), or a named region of
 * the kit's list, such as the nuScenes maps.
 *
 * ```sh
 * npx neat-map-region --name area --around 8.4247,49.0012,2000x2000
 * npx neat-map-region nuscenes-singapore-one-north
 * ```
 *
 * For each shape it downloads the smallest OpenStreetMap extract of Geofabrik's that holds it,
 * once, into `~/.cache/neat-map-region` (`--osm <file>` reads one you have instead), cuts zoom 12
 * to 16 (`--minzoom`, `--maxzoom`) and prints what the app sets: `panBounds`, a `center` and the
 * zooms. Shapes far apart go into one file, even from different extracts; shapes of different
 * extracts close enough to share a tile are cut from one extract that holds both, or refused.
 * `npx neat-map-region --help` lists the options and regions. The app serves both files with its
 * static assets; the map then needs no network.
 *
 * `--terrain` also cuts the elevation from Mapterhorn into `<name>-terrain.pmtiles`, for `terrain`
 * (`--terrain-maxzoom`, 13 to 17, 15 by default, sets its highest zoom; Mapterhorn's terrain ends
 * at 13 to 18 depending on the area, and above it MapLibre enlarges the last zoom). Without the
 * flag the command asks Mapterhorn for nothing. It reads only the tiles of your shapes, by byte
 * ranges, and says how many and how large before it does. It smooths the heights by a blur of
 * 5 m, which takes out the curbs and walls a tilted map's ground would show as bumps and keeps the
 * land's shape; `--terrain-smooth` sets the meters, 0 keeping them as Mapterhorn has them. Beyond
 * the elevation tiles the ground
 * lies at 0 m, so a tilted map that looks past their edge shows a wall there: cut the terrain wider
 * than what the map lets the user see (its `panBounds` and `zoomExtent`, and the horizon of a
 * tilted view from them), with a run of its own over a larger shape.
 *
 * The command cuts the base map with `--building_hide_outlines_with_parts`, which matters on a
 * tilted map: a building that OpenStreetMap maps as an outline and parts stands right only where
 * the tiles mark the outline `hide_3d`, else both stand and the walls they share flicker in
 * stripes. With the flag, Planetiler marks an outline its parts mostly cover.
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
 * `wheel` says whether a plain wheel zooms the map (`capture`, the default, as the bird's-eye view
 * and the diagram do) or scrolls the page, zooming only with Ctrl or ⌘ held (`ctrl`, for a map in a
 * page that scrolls). With `ctrl` on a touch screen, one finger scrolls the page and two move the
 * map. Turned, an interactive map shows a north button in its top right corner, which turns it
 * back to north (`northControl`, and `turnNorth()` for an app's own button).
 *
 * The host is a `figure` named by `label`. The host fills the box the app gives it and has no
 * height of its own: give it a height, or it shows nothing. The attribution in its corner credits
 * what the map shows: "© OpenStreetMap contributors" and "© OpenMapTiles" (the tiles' schema) for
 * the base map in `full` and `quiet`, and the app's own in `attribution` in every look. Without a
 * base map (`none`, or no `tiles`) no tile shows, so only the app's credits and the terrain's
 * stay. A credit of the app's that says what one of the map's own says is shown once.
 *
 * A screen reader hears a summary of the objects, pins and navigation chevron in view, such as
 * "3 car, 1 pin in view". It counts their positions inside the rectangle around what shows, so on
 * a turned or tilted map it counts a little more than shows, toward the horizon most. The summary
 * changes at most once a second.
 *
 * While it loads the base map (the style, its tiles and their fonts, the extras' tiles and the
 * pictures), the figure is `aria-busy`, until they are loaded and drawn; a picture or a tile that
 * fails to load ends it too. The app's data never makes it busy, so frames at 20 Hz leave it as it
 * is.
 *
 * It draws with WebGL. Where the browser has none, or the map finds no assets folder (`assets`),
 * the figure says "This browser cannot draw the map." instead.
 */
@Component({
  selector: 'neat-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MapPin, NeatButton, NeatIcon, NeatSwatch, NeatTooltip],
  host: {
    role: 'figure',
    '[attr.aria-label]': 'label()',
    // The grab cursor's: MapLibre marks its own element interactive once and never unmarks it.
    '[attr.data-interactive]': 'interactive() ? "" : null',
    '[attr.aria-busy]': 'busy() ? "true" : null',
  },
  template: `
    <!-- MapLibre's own: it puts its canvas here, and the markers over it. -->
    <div #map class="map" [class.with-pins]="pins().length > 0"></div>
    <!-- Where the markers' views are made; their content goes into the map at once. -->
    <ng-container #markers />
    <ng-template #pinTemplate let-pin>
      <neat-map-pin
        [pin]="pin"
        (click)="activatePin($event, pin)"
        (pointerenter)="hoverPin($event, pin.id)"
        (pointerleave)="hoverPin($event, null)"
      />
    </ng-template>
    @if (followButton() || northButton()) {
      <div class="controls">
        @if (followButton(); as button) {
          <button
            neatButton
            class="follow"
            type="button"
            variant="secondary"
            size="small"
            iconOnly
            neatTooltipPosition="left"
            [attr.aria-label]="button.label"
            [neatTooltip]="button.label"
            (click)="followState.set('tracking')"
          >
            <neat-icon [name]="button.icon" [size]="16" />
          </button>
        }
        @if (northButton()) {
          <button
            neatButton
            class="north"
            type="button"
            variant="secondary"
            size="small"
            iconOnly
            neatTooltipPosition="left"
            aria-label="Turn to north"
            neatTooltip="Turn to north"
            (click)="turnNorth()"
          >
            <!-- The needle points north as the map shows it: turned back by the map's bearing. -->
            <neat-icon name="north" [size]="16" [style.rotate.deg]="-bearing()" />
          </button>
        }
      </div>
    }
    <!-- What the map shows, for a screen reader: written by the frames, at most once a second. -->
    <p #summary class="sr-only"></p>
    <!-- The object under the pointer; filled and placed by the frames, not by change detection. -->
    <div #readout class="readout" aria-hidden="true" hidden [class]="readoutClasses.box">
      <span [class]="readoutClasses.row"
        ><neat-swatch [color]="readoutColor()" /><span #name></span
      ></span>
      <span #text></span>
    </div>
    @if (unavailable()) {
      <p class="note">This browser cannot draw the map.</p>
    }
    <!-- What the map shows is credited: the tiles only while their base map is drawn. -->
    @if (credited()) {
      <p class="attribution">
        @for (credit of mapCredits(); track credit.href) {
          <span
            ><a [href]="credit.href" target="_blank" rel="noopener noreferrer">{{
              credit.text
            }}</a></span
          >
        }
        @for (part of appCredits(); track $index) {
          <span>{{ part }}</span>
        }
      </p>
    }
  `,
  styleUrl: './map.css',
})
export class NeatMap {
  /**
   * The tile source: `NEAT_MAP_OPENFREEMAP`, a TileJSON address, or the address of a `.pmtiles`
   * file, absolute or relative to the document.
   *
   * Null, the default, is no tile source: a map with `basemap` `none` reads no tile and needs none,
   * and one in `full` or `quiet` draws as `none` does (the background, the pictures and the app's
   * data, credited as `none` is), said once in dev mode. There is no default service, so an app
   * that depends on one, and on the network, says so. A malformed address counts as none.
   */
  readonly tiles = input<NeatMapTiles | null>(null);
  /**
   * The extras' tile source: the address of a `.pmtiles` file (or a TileJSON) cut with the kit's
   * Planetiler profile, `planetiler/neat-map-extras.yml` in the package, absolute or relative to
   * the document, as `tiles` is. Drawn in `full` and `quiet`, over the areas and under the roads,
   * so a road and the vehicles on it stay clear. Null, the default, draws none and fetches nothing;
   * so does a malformed address.
   */
  readonly extras = input<NeatMapTiles | null>(null);
  /** How much of the base map shows: `full`, `quiet` or `none`. */
  readonly basemap = input<NeatMapBasemap>('full');
  /**
   * Which of the base map's labels show, apart from the look's colors: `auto` (the default), the
   * look's own set, every label in `full` and the major ones in `quiet`; `all`; `major`, without
   * the names of medium and minor roads, of places below a town and of points of interest (water,
   * countries and states keep theirs); or `none`. Full colors
   * with few labels are `basemap="full"` with `basemapLabels="major"`. Without a base map
   * (`basemap` `none`) no label shows, whatever this says.
   */
  readonly basemapLabels = input<NeatMapBasemapLabels>('auto');
  /**
   * The terrain: elevation tiles (Terrarium-encoded, 512 px, a TileJSON address such as
   * `NEAT_MAP_MAPTERHORN` or a `.pmtiles` file, absolute or relative to the document) and an
   * optional `exaggeration`. Shades the relief as hillshade in `full` and `quiet`, and while the
   * map is tilted raises the base map over it as a mesh, with the frame's points, lines and
   * objects lying on it and the objects in 3D standing on it. The map credits the elevation tiles
   * in its corner, "Terrain: Mapterhorn" linked to Mapterhorn's attribution page, while it is set,
   * whatever the tiles; an app with elevation from elsewhere credits it in `attribution`.
   * Null, the default, is the map as without terrain: nothing is fetched or drawn. So is terrain
   * whose tiles' address is malformed, which is credited neither.
   */
  readonly terrain = input<NeatMapTerrain | null>(null);
  /**
   * The base pictures (`NeatMapPicture`): the app's own images, such as aerial or satellite photos
   * of the area, or a site's plan, each north up over its `bounds`. They are drawn in the list's
   * order, the first lowest, so a later one lies over an earlier one where they meet: a sharper
   * photo of a detail over a wider one.
   *
   * In `full` and `quiet` they lie over the base map's areas (land use, parks, water, the flat
   * buildings, the hillshade) and under the extras, its roads, paths, rails and boundaries, its
   * labels and its buildings in 3D: a photo with the streets and names over it. With `basemap`
   * `none` they are the whole base, and the map reads no tile, so it needs no `tiles` and no
   * network when the app serves the files. The app's data draws over them in every look.
   * They are the same in both schemes, as a photo is.
   *
   * While they load, the figure is `aria-busy`, until every one is loaded and drawn or has failed,
   * as for the base map's tiles. A picture that fails to load (a wrong address, a refused CORS
   * request, an image that does not decode, a malformed address) draws nothing, is said once in
   * dev mode and reported by `pictureFailed`. A picture whose bounds are outside the world or too
   * small for MapLibre to place (`NeatMapPicture.bounds`) draws nothing, is said once in dev mode
   * with its index and reported by `pictureFailed`; the others still draw. Bounds across the
   * antimeridian, or on another copy of the world, are drawn where they are on the globe.
   *
   * The map knows a picture by its `id`, or by its index where it has none. A picture with an id
   * keeps its image loaded while it moves in the list and others are inserted or removed; one
   * without is loaded again as a new image when its index changes. A new `src` or new bounds load
   * a picture again either way. Until it is drawn, its rectangle shows what lies under it. Give
   * ids to pictures an app reorders, inserts or removes. A second picture with an id already given
   * is drawn as nothing, said once in dev mode and reported by `pictureFailed`.
   *
   * Each picture is one image and one WebGL texture, which nearly every GPU takes up to 4096 px a
   * side; `NeatMapPicture` says more, and when to reproject a photo to Web Mercator. The map
   * credits nothing for them: give their sources' credits in `attribution`. The empty list, the
   * default, draws none.
   */
  readonly pictures = input<readonly NeatMapPicture[]>([]);
  /**
   * How the base map's buildings stand on a tilted map: `solid` (the default), which hides what is
   * behind them, or `see-through`, so a vehicle or a detection behind a building still shows.
   */
  readonly buildings = input<NeatMapBuildings>('solid');
  /** Whether the user moves the map: drag, wheel, pinch, turn, tilt and keys. Still without it. */
  readonly interactive = input(false, { transform: booleanAttribute });
  /**
   * What a plain mouse wheel does while the map is interactive: `capture` (the default) zooms the
   * map, as the bird's-eye view and the diagram do; `ctrl` scrolls the page and zooms the map only
   * with Ctrl or ⌘ held, for a map in a page that scrolls.
   */
  readonly wheel = input<NeatMapWheel>('capture');
  /**
   * When an interactive map shows its north button, in its top right corner, which turns it back
   * to north (its tilt kept): `auto` (the default) while it is turned, `always`, or `none`. Its
   * needle points north as the map shows it. A still map has none, and neither has a map that
   * turns with a followed object (`follow` with `followBearing`), which could not stay at north.
   */
  readonly northControl = input<NeatMapNorthControl>('auto');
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
   * Lines, points and GeoJSON drawn under the frame, which change rarely: a lane, a site's plan.
   * They lie over the base map's areas and roads and under its labels. Give a new object when it
   * changes.
   */
  readonly background = input<NeatMapLayer | null>(null);
  /** The same, drawn over the frame and over everything of the base map: a zone, say. */
  readonly foreground = input<NeatMapLayer | null>(null);
  /**
   * Routes drawn as a navigation app draws them (`NeatMapRoute`): each path a cased line over the
   * roads and under the street names, the part driven (`progress`) set apart from the part ahead,
   * and its waypoints as a start, numbered or named stops and an end; an alternative quieter, under
   * the others. The kit computes no route: the app gives the path and how far along it the vehicle
   * is.
   *
   * To move a route's progress, give a new route (or a new array) that keeps the same `lonLat`
   * array: the map then changes only where the driven part ends, which is cheap at a frame's rate.
   * A new `lonLat` array is a new path. A click on a route or a waypoint is told in `activated`.
   */
  readonly routes = input<readonly NeatMapRoute[]>([]);
  /**
   * A label's color, line and width, as the video overlays' class rows set them for the tiles.
   *
   * A row's dash is measured in line widths, so a wider row's dashes are longer than the bird's-eye
   * view's.
   */
  readonly styles = input<readonly NeatOverlayClassStyle[]>([]);
  /** The map's accessible name: what it shows, such as "The depot". */
  readonly label = input.required<string>();
  /**
   * The app's own credits, each shown as text in the map's corner in every look, after the map's
   * own credits for what it draws (the base map's tiles, the terrain): for the app's data, its
   * tiles or its `pictures`.
   *
   * A credit that says what one shown before it says is left out, so each shows once: one of the
   * map's own while the map shows it, such as "© OpenStreetMap contributors" for OpenStreetMap data
   * on a `none` map switched to `full`, or one the list repeats, of which the first stays. Two say
   * the same where they are equal but for case, the spaces at their ends and the kind and number of
   * spaces between words.
   */
  readonly attribution = input<readonly string[]>([]);
  /**
   * Where the app serves the package's `assets/neat-map` folder (the label fonts and MapLibre's
   * worker), relative to the document or absolute; empty is the document's own folder. The worker
   * is the first map's of the page.
   *
   * On another origin (a CDN), that server must allow the page's origin (CORS): the fonts are
   * fetched, and MapLibre starts the worker from a `blob:` script that imports it, so a Content
   * Security Policy must also allow `blob:` workers (`worker-src`). On the page's own origin
   * neither is needed. A malformed address counts as not given: the default, `neat-map/`. In a
   * document whose base is no base for a relative address (an `about:blank` frame), give an
   * absolute one, from the map's first render on: without an assets folder the map has no
   * worker and no fonts and cannot draw, said once in dev mode, and it is not made later.
   */
  readonly assets = input(DEFAULT_ASSETS);
  /**
   * The 3D models of the labels, each a glTF file (`.glb` or `.gltf`): a label to the file's
   * address, relative to the document or absolute, as `tiles` is.
   *
   * While the map is tilted (`pitch` above 0) each object is drawn in 3D: as the model of its
   * label if it has one, else as a box. Flat, nothing of 3D is drawn or loaded. No label has a
   * model unless it is named here: `{ car: NEAT_MAP_SEDAN }` draws cars as the sedan the map's
   * assets hold, found in the assets folder wherever `assets` says it is. Each map loads a model
   * once, on its first tilt (three.js itself is loaded once per page). One that does not load stays
   * a box, said once in dev mode.
   *
   * A model stands y up with its front toward +z, as glTF has it, and is stretched to its object:
   * its `length` and `width`, and its `height` where the object has one; without `height` the
   * model keeps its own proportion of height to length. A box without `height` is 1.5 m tall. It
   * is drawn in its label's color, not its own, as a see-through shape with edges, and a skinned
   * or animated model as it stands in its bind pose. Its textures are fetched and decoded but never
   * drawn, so strip them from the file, as the kit's sedan is stripped. The app serves the files as
   * it serves its assets. A label whose model's address is malformed is drawn as a box, as one
   * without a model.
   */
  readonly models = input<NeatMapModels>({});
  /** The point in the middle of the map, in degrees; it follows the user. */
  readonly center = model.required<NeatMapPosition>();
  /** The zoom level: 0 shows the world, each step doubles the scale; it follows the user. */
  readonly zoom = model(14);
  /** Which way is up, in degrees clockwise from north; it follows the user. */
  readonly bearing = model(0);
  /**
   * How far the camera tilts, in degrees from straight down, up to 85; it follows the user.
   *
   * Above 0 the map is in 3D: the objects are drawn as models or boxes (`models`) and the
   * buildings stand up. At 0 the map is flat, and nothing of 3D is drawn or loaded.
   */
  readonly pitch = model(0);
  /**
   * The object outlined, by its `id`, or by its index in the frame's `objects` without one.
   *
   * While a mouse or pen is over the map, it is the object under the pointer, read out beside it,
   * and null once the pointer leaves. Otherwise it is the one the app sets, outlined without a
   * readout. It changes when another object comes under the pointer, not with every frame. The
   * pointer acts on the object under it; an id the app sets that repeats names the first object
   * that has it.
   */
  readonly hovered = model<NeatMapObjectId | null>(null);
  /**
   * A click or tap on the map that is no drag: the object it hit (or null), that object's id, and
   * the position, in degrees.
   */
  readonly activated = output<NeatMapPick>();
  /**
   * Where a mouse or pen is over the map, in degrees; null when it leaves.
   *
   * It emits at most once a frame, and only when the position changed. The map moving under a
   * pointer that stays moves it too.
   */
  readonly pointerMove = output<NeatMapPosition | null>();
  /**
   * Places the app marks, each with an id and a position, drawn by the `ng-template[neatMapMarker]`
   * inside the map, over the data. A marker whose position is no finite number is not shown, and of
   * an id that repeats, the first marker is. A marker given anew with the same id keeps its
   * content, moved to its new position.
   */
  readonly markers = input<readonly NeatMapMarker[]>([]);
  /** Named places shown as pins. A pin keeps its content while its ID stays in the list. */
  readonly pins = input<readonly NeatMapPin[]>([]);
  /**
   * Draws the vehicle's position and bearing as a chevron. Its size defaults to 38 CSS pixels at
   * every zoom. Use `null` to hide it. Pass a pose or `null` on the map's first render to request
   * antialiasing when the browser creates the canvas.
   */
  readonly navigationChevron = input<NeatMapNavigationChevron | null>();
  /** A click, tap or keyboard activation of an interactive pin, by ID. */
  readonly pinActivated = output<NeatMapPin['id']>();
  /** The pin under the mouse or pen, by ID. Null on exit or when the hovered pin is removed. */
  readonly pinHovered = output<NeatMapPin['id'] | null>();
  /**
   * A picture of `pictures` the map does not draw (`NeatMapPictureFailure`): the app's own picture,
   * its index, why (`load`, `bounds` or `id`) and a message for a log. Every picture the map does
   * not draw is told here, whatever the reason, so an app can tell its user.
   *
   * It is told once for each failure of a picture as the map draws it. A picture whose `src` and
   * bounds stay (and its index, without an id) is not told again when the map draws anew, as for
   * a scheme or look switch; one given a new `src` or new bounds that fails again is. It is told
   * after the change that made it, never while the map is destroyed. The dev-mode warnings stay,
   * for an app that does not listen.
   */
  readonly pictureFailed = output<NeatMapPictureFailure>();
  /**
   * The object the camera follows, by its `id`, or by its index in the frame's `objects` without
   * one; of an id that repeats, the first object. Null for none.
   *
   * With each frame the camera centers on it, keeping its zoom, tilt and (without `followBearing`)
   * its turn, and the view models follow. While the frame holds no such object the camera stays
   * where it is and `follow` keeps the id, as the object may come back. It is the app's: no move of
   * the user's clears it. What the camera does about it is `followState`: the user zooms and tilts
   * and the camera keeps tracking (the wheel and a pinch then zoom about the object), a pan pauses
   * it, and a turn stops it turning with the object. A new id tracks it from the start.
   */
  readonly follow = model<NeatMapObjectId | null>(null);
  /** Whether the camera following an object turns with it, the object's `bearing` up. */
  readonly followBearing = input(false, { transform: booleanAttribute });
  /**
   * What the camera does about the object `follow` names: `tracking` (the default) keeps it in the
   * middle, turned with it under `followBearing`; `centered` keeps it in the middle but no longer
   * turns with it, since the user turned the map; `paused` leaves the camera where the user panned
   * it, or where `fit()` framed the data. The map sets it as the user moves; the app may too, and
   * `tracking` takes the object back. Of no meaning while `follow` is null.
   */
  readonly followState = model<NeatMapFollowState>('tracking');
  /**
   * Whether the map shows its follow button, in its top right corner beside the north button, while
   * `followState` is not `tracking`: `auto` (the default) or `none`. It is "Back to car 1" while
   * following is `paused` and "Turn with car 1" while `centered`; a press sets `tracking`.
   */
  readonly followControl = input<NeatMapFollowControl>('auto');

  /**
   * The map's own credits its corner shows now, linked, before the app's: the tiles' while their
   * base map is drawn, in every look but `none` and only with `tiles` (OpenFreeMap's with its
   * tiles), and the terrain's while it is set.
   */
  protected readonly mapCredits = computed(() => {
    const tilesShown = this.drawnBasemap() !== 'none';
    return [
      ...(tilesShown ? [OSM_CREDIT, OPENMAPTILES_CREDIT] : []),
      ...(tilesShown && this.tiles() === NEAT_MAP_OPENFREEMAP ? [OPENFREEMAP_CREDIT] : []),
      ...(this.terrainGiven() !== null ? [TERRAIN_MAP_CREDIT] : []),
    ];
  });
  /**
   * The app's credits the corner shows: `attribution` without each that says what a credit shown
   * before it says (`creditSaid`), the map's own or an earlier one of the list.
   */
  protected readonly appCredits = computed(() => {
    const said = new Set(this.mapCredits().map(({ text }) => creditSaid(text)));
    return this.attribution().filter((credit) => {
      const words = creditSaid(credit);
      if (said.has(words)) return false;
      said.add(words);
      return true;
    });
  });
  /** Whether the corner credits anything: the tiles, the terrain or the app's own. */
  protected readonly credited = computed(
    () => this.mapCredits().length > 0 || this.appCredits().length > 0,
  );
  /** Whether the browser could not draw the map: the figure says so in its place. */
  protected readonly unavailable = signal(false);
  /** Whether the map is loading what it shows, until everything is loaded and drawn. */
  protected readonly busy = signal(false);
  protected readonly readoutClasses = READOUT_CLASSES;
  /** The color of the object read out, for its swatch: it changes only with another object. */
  protected readonly readoutColor = signal('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly makeEngine = inject(MAP_ENGINE);
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly summaryElement = viewChild.required<ElementRef<HTMLElement>>('summary');
  private readonly readoutBox = viewChild.required<ElementRef<HTMLElement>>('readout');
  private readonly readoutName = viewChild.required<ElementRef<HTMLElement>>('name');
  private readonly readoutText = viewChild.required<ElementRef<HTMLElement>>('text');
  private readonly markerTemplate = contentChild(NeatMapMarkerTemplate);
  private readonly markerViews = viewChild.required('markers', { read: ViewContainerRef });
  private readonly pinTemplate =
    viewChild.required<TemplateRef<{ $implicit: NeatMapPin }>>('pinTemplate');
  private readonly themeColors = neatThemeColors(MAP_TOKENS, () => this.host);
  /** The problems of its inputs this map has said, so each is said once. */
  private readonly said = new Set<string>();
  /**
   * The picture failures `pictureFailed` has told, by the picture's key (`PictureEntry`), while a
   * picture of that key is in `pictures`: so each is told once while the picture stays as it is.
   */
  private readonly toldFailures = new Map<string, Set<NeatMapPictureFailure['reason']>>();
  /**
   * The pictures the style last given to MapLibre draws: each one's key (`PictureEntry`) by its
   * source's name. A load error is a picture's only while its source is still the one this style
   * made, since `pictures` changes before the style that follows it is applied.
   */
  private appliedPictures = new Map<string, string>();
  private readonly injector = inject(Injector);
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
  private summaryOf: {
    frame: NeatMapFrame | null;
    routes: readonly NeatMapRoute[];
    pins: readonly NeatMapPin[];
    navigationChevron: NeatMapNavigationChevron | null | undefined;
    shown: NeatMapBounds;
  } | null = null;
  private summaryAt = -Infinity;
  private summaryTimer: ReturnType<typeof setTimeout> | undefined;
  /** The readout, from when the engine is made. */
  private readout: ReadoutBox<'name' | 'text'> | null = null;
  /** MapLibre's own element, where the map takes the pointer: from when the engine is made. */
  private surface: HTMLElement | null = null;
  /** Where the pointer is over the map (CSS px), or the last tap; null for neither. */
  private pointer: { x: number; y: number } | null = null;
  /** Whether `pointer` is a mouse or pen over the map, not a tap: what `pointerMove` reports. */
  private hovering = false;
  /** What the map last wrote to `hovered`: a value other than it is the app's, which ends a tap. */
  private wroteHovered: NeatMapObjectId | null = null;
  /** Whether the pointer has left, or the readout was put away: the hover goes back to null. */
  private released = false;
  /** The position `pointerMove` last reported. */
  private reported: NeatMapPosition | null = null;
  /** The last press: its kind (a finger reads out by a tap) and where, for the click after it. */
  private pressed: { by: string; x: number; y: number } | null = null;
  /** The app's markers on the map, from when the engine is made. */
  private placed: MapMarkers | null = null;
  private placedPins: MapMarkers<NeatMapPin> | null = null;
  private hoveredPin: NeatMapPin['id'] | null = null;
  private destroyed = false;

  /**
   * The labels' 3D models as `MapData` takes them: the app's `models`, each address absolute. A
   * new object only when `models` or `assets` change.
   */
  /**
   * Whether the north button shows: on an interactive map, by `northControl`, while the map is
   * turned more than half a degree from north in `auto`; never while it turns with a followed
   * object.
   */
  protected readonly northButton = computed(() => {
    const control = this.northControl();
    if (!this.interactive() || control === 'none') return false;
    if (this.turnsWithObject()) return false;
    if (control === 'always') return true;
    const turned = ((this.bearing() % 360) + 360) % 360;
    return Math.min(turned, 360 - turned) > NORTH_TOLERANCE;
  });

  /** Whether the camera turns with the object it follows, which no turn of the user's can hold. */
  private readonly turnsWithObject = computed(
    () => this.follow() !== null && this.followBearing() && this.followState() === 'tracking',
  );

  /**
   * The follow button, while the camera does not track the object followed: "Back to car 1" once
   * the user panned away, "Turn with car 1" once the user turned the map while it turned with the
   * object; null while it tracks, or with `followControl` none.
   */
  protected readonly followButton = computed(() => {
    const id = this.follow();
    const state = this.followState();
    if (this.followControl() === 'none' || id === null || state === 'tracking') return null;
    return state === 'paused'
      ? { label: `Back to ${id}`, icon: 'recenter' as const }
      : { label: `Turn with ${id}`, icon: 'heading' as const };
  });

  /**
   * A turn to north while the camera follows an object, which the following itself plays, frame by
   * frame (a MapLibre ease would be cut off by the next frame's following): the bearing it starts
   * from and when, on the frame clock.
   */
  private northTurn: { readonly from: number; readonly start: number; readonly ms: number } | null =
    null;

  /** Where the follow step last moved the camera, so it does not move it there again. */
  private followedTo: MapView | null = null;

  /** The object `follow` named before, so a new id is tracked from the start. */
  private followed: NeatMapObjectId | null = null;

  /**
   * `address`, the value of the input `input`, resolved against the document (`resolveAddress`),
   * or as `resolved` gives it; null for a malformed one, which counts as not given, said once in
   * dev mode.
   */
  private address(
    input: string,
    address: string,
    resolved: string | MalformedAddress = resolveAddress(address, this.document.baseURI),
  ): string | null {
    if (typeof resolved === 'string') return resolved;
    const why = unresolved(address, this.document.baseURI, resolved.error);
    sayOnce(
      this.said,
      `address ${input} ${address}`,
      `${input} (${JSON.stringify(address)}) ${why}, so it counts as not given`,
    );
    return null;
  }

  /** `tiles` resolved; null without them or for a malformed address (`address`). */
  private readonly tilesAddress = computed(() => {
    const tiles = this.tiles();
    return tiles === null ? null : this.address('tiles', tiles);
  });

  /** `extras` resolved; null without them or for a malformed address (`address`). */
  private readonly extrasAddress = computed(() => {
    const extras = this.extras();
    return extras === null ? null : this.address('extras', extras);
  });

  /**
   * `terrain` with its tiles' address resolved; null without terrain, and for terrain whose tiles'
   * address is malformed (`address`), which counts as no terrain: none drawn, none credited.
   */
  private readonly terrainGiven = computed(() => {
    const terrain = this.terrain();
    const address = terrain && this.address('terrain.tiles', terrain.tiles);
    return terrain && address ? { terrain, address } : null;
  });

  /**
   * The assets folder's absolute address (`assetsFolder`); for a malformed `assets`, said once in
   * dev mode, the default's, `neat-map/`. Null where not even the default resolves: the document's
   * base is no base (an `about:blank` frame), said once in dev mode. The map then has no worker
   * and no fonts, so it cannot draw (`make`).
   */
  private readonly assetsAddress = computed((): string | null => {
    const base = this.document.baseURI;
    const assets = this.assets();
    const folder = this.address('assets', assets, assetsFolder(assets, base));
    if (folder !== null) return folder;
    const fallback = assetsFolder(DEFAULT_ASSETS, base);
    if (typeof fallback === 'string') return fallback;
    sayOnce(
      this.said,
      'assets base',
      `the document's base (${base}) is no base for the assets folder ("${DEFAULT_ASSETS}" by ` +
        `default), so the map has no worker and no fonts and cannot draw: give an absolute assets`,
    );
    return null;
  });

  /**
   * The labels' models by their absolute addresses (`modelAddress`); a label whose model's address
   * is malformed (`address`) is left out, as a label without a model is.
   */
  private readonly modelAddresses = computed<Readonly<Record<string, string>>>(() => {
    const base = this.document.baseURI;
    const assets = this.assetsAddress();
    // Without an assets folder the map cannot draw, and so draws no model.
    if (assets === null) return {};
    return Object.fromEntries(
      Object.entries(this.models()).flatMap(([label, address]) => {
        const resolved = modelAddress(address, assets, base);
        const model = this.address(`models[${JSON.stringify(label)}]`, address, resolved);
        return model === null ? [] : [[label, model]];
      }),
    );
  });

  /**
   * The look drawn: `basemap`, but `none` without `tiles` (or with a malformed address), as no base
   * map can be drawn from none; said once in dev mode for `full` and `quiet`.
   */
  private readonly drawnBasemap = computed<NeatMapBasemap>(() => {
    const basemap = this.basemap();
    if (basemap === 'none' || this.tilesAddress() !== null) return basemap;
    sayOnce(
      this.said,
      'tiles',
      `basemap "${basemap}" draws no base map, as tiles is missing: it draws as "none" does`,
    );
    return 'none';
  });

  /** The style for the scheme's colors, the look and the tile source; null leaves it as it is. */
  private readonly style = computed(() => {
    // Made only with an assets folder (`make`).
    const assets = this.assetsAddress();
    if (!this.made() || assets === null) return null;
    const basemap = this.drawnBasemap();
    const colors = mapColors(this.themeColors(), basemap);
    if (!colors) return null;
    // Read only for a base map, so a `none` map's style never changes with them.
    const tiles = basemap === 'none' ? null : this.tilesAddress();
    const extras = this.extrasAddress();
    const terrain = this.terrainGiven();
    return mapStyle({
      colors,
      basemap,
      labels: basemapLabelSet(basemap, this.basemapLabels()),
      source: tiles === null ? null : tileSource(tiles),
      glyphs: assets + GLYPHS_PATH,
      attribution: OSM_CREDIT.text,
      extras: extras === null ? null : tileSource(extras),
      terrain: terrain === null ? null : terrainSource(terrain.address),
      pictures: this.pictureEntries().map(({ picture: { id, bounds }, href }) =>
        href === null ? null : { id, src: href, bounds },
      ),
      buildings: this.buildings(),
    });
  });

  /**
   * `pictures` as the map takes them (`PictureEntry`), each `src` resolved against the document as
   * `tiles` is. One is drawn as nothing, said once in dev mode, where its id an earlier picture has
   * (said once per id), where MapLibre cannot place its bounds (`boundsProblem`, said once per
   * index): it throws for a corner that is no number or an image smaller than its deepest tile,
   * and cannot place one beyond its latitudes; and where its `src` is malformed, a `load` failure
   * whose message is the parser's (said once per index).
   */
  private readonly pictureEntries = computed((): readonly PictureEntry[] => {
    const ids = new Set<string>();
    const base = this.document.baseURI;
    return this.pictures().map((picture, index) => {
      const { id, src, bounds } = picture;
      const key = JSON.stringify([id ?? index, src, bounds]);
      // Said once per `once` in dev mode; the same words are the failure's message, but for a
      // `message` of its own (a malformed address's, the parser's).
      const nothing = (
        reason: NeatMapPictureFailure['reason'],
        once: string,
        why: string,
        message?: string,
      ): PictureEntry => {
        const words = `pictures[${index}] is drawn as nothing: ${why}`;
        sayOnce(this.said, once, words);
        const failure = { reason, message: message ?? words };
        return { picture, index, key, name: null, href: null, failure };
      };
      if (id !== undefined) {
        if (ids.has(id)) {
          return nothing(
            'id',
            `picture id ${id}`,
            `its id ${JSON.stringify(id)} is an earlier one’s`,
          );
        }
        ids.add(id);
      }
      const outside = boundsProblem(bounds);
      if (outside !== null) return nothing('bounds', `picture ${index} bounds`, outside);
      const href = resolveAddress(src, base);
      if (typeof href !== 'string') {
        const why = `its src (${JSON.stringify(src)}) ${unresolved(src, base, href.error)}`;
        return nothing('load', `picture ${index} src`, why, href.error);
      }
      return { picture, index, key, name: pictureId(picture, index), href, failure: null };
    });
  });

  /**
   * Tells `pictureFailed` of the pictures `entries` does not draw that it has not told of while
   * they stayed as they are, after the render this change makes, outside the effect that found
   * them; and forgets what it told of pictures no longer there as they were. A failure is told only
   * if `pictures` still holds it then, at its index then: the list may change again before that
   * render, as an effect or a handler mends a picture in the same pass.
   */
  private tellPictureFailures(entries: readonly PictureEntry[]): void {
    const keys = new Set(entries.map(({ key }) => key));
    for (const key of this.toldFailures.keys()) if (!keys.has(key)) this.toldFailures.delete(key);
    const fresh = entries.flatMap(({ failure, key }) =>
      failure !== null && this.firstTold(key, failure.reason)
        ? [[key, failure.reason] as const]
        : [],
    );
    if (fresh.length === 0) return;
    afterNextRender(
      () => {
        const now = untracked(this.pictureEntries);
        for (const [key, reason] of fresh) {
          if (this.destroyed) return;
          const entry = now.find((held) => held.key === key && held.failure?.reason === reason);
          if (entry?.failure) {
            const { picture, index, failure } = entry;
            this.pictureFailed.emit({ picture, index, ...failure });
          }
        }
      },
      { injector: this.injector },
    );
  }

  /** Whether a failure of `reason` of the picture of `key` is new, which it records. */
  private firstTold(key: string, reason: NeatMapPictureFailure['reason']): boolean {
    const told = this.toldFailures.get(key) ?? new Set();
    if (told.has(reason)) return false;
    this.toldFailures.set(key, told.add(reason));
    return true;
  }

  /**
   * A base source's error (`onBaseSourceError`): for one of the pictures drawn, by its name, a
   * picture whose image did not load, told by `pictureFailed` once while it stays as it is. The
   * base map's and the terrain's own sources are none of the pictures. The source must still be
   * the one the last style applied made for a picture `pictures` holds as it was then
   * (`appliedPictures`): an error of a source the app has replaced, which arrives before the style
   * replacing it is applied, is no failure of the picture that replaces it.
   */
  private pictureLoadFailed(sourceId: string, message: string): void {
    if (this.destroyed) return;
    const key = this.appliedPictures.get(sourceId);
    const entry = untracked(this.pictureEntries).find(
      (held) => held.name === sourceId && held.key === key,
    );
    if (!entry || !this.firstTold(entry.key, 'load')) return;
    const { picture, index } = entry;
    this.zone.run(() => this.pictureFailed.emit({ picture, index, reason: 'load', message }));
  }

  /**
   * The colors the routes' lines are drawn in, as numbers: the app's data, so the same in every
   * look; null while a token reads no color.
   */
  private readonly routeColors = computed((): RouteLineColors | null => {
    if (!this.made()) return null;
    const colors = this.themeColors();
    const route = colors['neat-map-route'];
    const casing = colors['neat-map-route-casing'];
    const driven = colors['neat-map-route-driven'];
    return route && casing && driven && { route, casing, driven };
  });

  constructor() {
    effect(() => {
      const colors = this.routeColors();
      if (colors) untracked(() => this.call((engine) => engine.setRouteColors(colors)));
    });
    effect(() => {
      const style = this.style();
      if (!style) return;
      untracked(() =>
        this.call((engine) => {
          // The pictures this style draws, as `style` read them.
          this.appliedPictures = new Map(
            this.pictureEntries().flatMap(({ name, key }) => (name === null ? [] : [[name, key]])),
          );
          engine.setStyle(style);
        }),
      );
    });
    effect(() => {
      const entries = this.pictureEntries();
      untracked(() => this.tellPictureFailures(entries));
    });
    // As the style: from the engine's making on, so terrain given from the start reaches it.
    effect(() => {
      if (!this.made()) return;
      const terrain = this.terrainGiven()?.terrain ?? null;
      const exaggeration = terrain === null ? null : terrainExaggeration(terrain);
      const onSlope = terrain?.objects === 'slope';
      untracked(() =>
        this.call((engine) => {
          engine.setTerrain(exaggeration);
          engine.setObjectsOnSlope(onSlope);
        }),
      );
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
      this.modelAddresses();
      this.routes();
      this.pins();
      this.navigationChevron();
      untracked(() => this.schedule());
    });
    // An object the app hovers is outlined, and one it follows centered, at the next frame.
    effect(() => {
      this.hovered();
      this.follow();
      this.followBearing();
      this.followState();
      untracked(() => this.schedule());
    });
    // A new object followed is tracked from the start, whatever the user did with the last one.
    effect(() => {
      const id = this.follow();
      untracked(() => {
        if (id === this.followed) return;
        this.followed = id;
        if (id !== null && this.followState() !== 'tracking') this.followState.set('tracking');
      });
    });
    // While the camera keeps an object in the middle, the wheel and a pinch zoom about it.
    effect(() => {
      const around = this.follow() !== null && this.followState() !== 'paused';
      if (this.made()) untracked(() => this.engine?.setZoomAroundCenter(around));
    });
    // The app's write to `hovered` ends a tap's readout, which would take it back at the next frame.
    effect(() => {
      const hovered = this.hovered();
      untracked(() => {
        if (hovered !== this.wroteHovered && !this.hovering) this.pointer = null;
      });
    });
    // The markers, once the engine is made to place them.
    effect(() => {
      if (!this.made()) return;
      const markers = this.markers();
      const template = this.markerTemplate();
      untracked(() => this.placed?.place(markers, template?.template));
    });
    effect(() => {
      if (!this.made()) return;
      const pins = this.pins();
      const template = this.pinTemplate();
      untracked(() => {
        this.placedPins?.place(pins, template);
        this.stackPins();
        if (this.hoveredPin !== null && !this.placedPins?.has(this.hoveredPin)) {
          this.setHoveredPin(null);
        }
      });
    });
    effect(() => {
      if (!this.made()) return;
      const pose = this.navigationChevron();
      const assets = this.assetsAddress();
      if (assets === null) return;
      const model = assets + NAVIGATION_MODEL;
      this.zone.runOutsideAngular(() => untracked(() => this.engine?.setNavigationChevron(pose, model)));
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
      this.surface?.removeEventListener('pointermove', this.moved);
      this.surface?.removeEventListener('pointerleave', this.left);
      this.surface?.removeEventListener('pointerdown', this.pointerDown);
      this.surface?.removeEventListener('click', this.click);
      this.surface?.removeEventListener('keydown', this.escape);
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
   * Where the browser cannot draw (no WebGL), or the map has no assets folder for its worker and
   * fonts (`assetsAddress`), the figure says so and nothing is tried again.
   */
  private make(): void {
    const assets = untracked(this.assetsAddress);
    if (assets === null) {
      this.unavailable.set(true);
      return;
    }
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
        navigationAntialias: untracked(this.navigationChevron) !== undefined,
        label: untracked(this.label),
        worker: assets + WORKER_FILE,
        wheel: untracked(this.wheel),
        zoomExtent: extent,
        panBounds: untracked(this.panBounds),
        onView: (moved) => this.zone.run(() => this.cameraMoved(moved)),
        onGesture: (gesture) => this.zone.run(() => this.userGesture(gesture)),
        onCamera: this.tickNow,
        onBusy: (busy) => this.zone.run(() => this.busy.set(busy)),
        onError: (message) => {
          if (isDevMode()) console.warn(`neat-map "${untracked(this.label)}": ${message}`);
        },
        onBaseSourceError: (sourceId, message) => this.pictureLoadFailed(sourceId, message),
      });
    } catch {
      this.unavailable.set(true);
      return;
    }
    this.shown = view;
    this.data = new MapData(this.engine, this.colors);
    this.placed = new MapMarkers(this.markerViews(), this.engine, this.document, this.zone);
    this.placedPins = new MapMarkers(
      this.markerViews(),
      this.engine,
      this.document,
      this.zone,
      true,
    );
    this.readout = new ReadoutBox(this.readoutBox().nativeElement, {
      name: this.readoutName().nativeElement,
      text: this.readoutText().nativeElement,
    });
    this.made.set(true);
    this.document.addEventListener('visibilitychange', this.visibility);
    // On MapLibre's own element, so the attribution over it is no part of the map.
    const surface = (this.surface = this.container().nativeElement);
    surface.addEventListener('pointermove', this.moved);
    surface.addEventListener('pointerleave', this.left);
    surface.addEventListener('pointerdown', this.pointerDown);
    surface.addEventListener('click', this.click);
    surface.addEventListener('keydown', this.escape);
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

  /**
   * Frames all the data: the frame's objects, points, lines and grids, the layers, markers, pins,
   * routes with their waypoints, and navigation chevron. It leaves a tenth of the map's smaller
   * side around them within its zoom extent, keeping its turn and tilt. It moves over 250 ms, or at once under reduced motion,
   * and the view models follow. A single position is centered at the zoom the map has. It pauses
   * following (`followState`). With nothing to frame, or before the map draws, it does nothing.
   */
  fit(): void {
    const { engine, surface } = this;
    if (!engine || !surface) return;
    const extent = untracked(() =>
      dataExtent({
        frame: this.frame(),
        background: this.background(),
        foreground: this.foreground(),
        markers: [...this.markers(), ...this.pins()],
        routes: this.routes(),
        navigationChevron: this.navigationChevron(),
      }),
    );
    const side = Math.min(surface.clientWidth, surface.clientHeight);
    if (!extent || !(side > 0)) return;
    if (this.follow() !== null) this.followState.set('paused');
    this.northTurn = null;
    const options = {
      padding: side * FIT_PADDING,
      duration: reducedMotion() ? 0 : FIT_MS,
      easing: FIT_EASING,
    };
    this.call((engine) => engine.fitBounds(extent, options));
  }

  /**
   * Turns the map back to north (bearing 0), its center, zoom and tilt kept, over 250 ms on the
   * fit's curve or at once under reduced motion; the view models follow. While the camera follows
   * an object, it keeps the object in the middle as it turns, and `followState` stays as it is. The
   * north button calls it; an app may too. Before the map draws, it does nothing.
   */
  turnNorth(): void {
    const ms = reducedMotion() ? 0 : FIT_MS;
    if (this.following()) {
      this.northTurn = { from: this.shown.bearing, start: performance.now(), ms };
      this.schedule();
      return;
    }
    this.call((engine) => engine.turnNorth({ duration: ms, easing: FIT_EASING }));
  }

  /** Whether the camera keeps the object followed in the middle: one followed, in the frame. */
  private following(): boolean {
    const id = untracked(this.follow);
    if (id === null || untracked(this.followState) === 'paused') return false;
    const objects = untracked(this.frame)?.objects ?? [];
    return objectIndex(objects, id) >= 0;
  }

  /**
   * A move the engine told, the user's or the kit's (a fit, a turn to north): the view models take
   * it.
   */
  private cameraMoved(moved: MapView): void {
    // The view told now is the camera's: the follow step compares with it again.
    this.followedTo = null;
    this.adopt(moved);
    this.schedule();
  }

  /** The camera shows `view`: each view model that it changed is written, once. */
  private adopt(view: MapView): void {
    this.shown = view;
    const center = this.center();
    if (center.lat !== view.center.lat || center.lon !== view.center.lon) {
      this.center.set({ lat: view.center.lat, lon: view.center.lon });
    }
    if (this.zoom() !== view.zoom) this.zoom.set(view.zoom);
    if (this.bearing() !== view.bearing) this.bearing.set(view.bearing);
    if (this.pitch() !== view.pitch) this.pitch.set(view.pitch);
  }

  /**
   * A pan or a turn the user started: a pan pauses following, and a turn while the camera turns
   * with the object keeps it centered but no longer turned with it. Zooms and tilts keep it.
   */
  private userGesture(gesture: MapGesture): void {
    this.northTurn = null;
    if (this.follow() === null) return;
    const state = this.followState();
    if (gesture === 'pan' && state !== 'paused') this.followState.set('paused');
    else if (gesture === 'turn' && state === 'tracking' && this.followBearing()) {
      this.followState.set('centered');
    }
  }

  /**
   * Centers the camera on the object `follow` names, turned to its bearing while `followBearing`
   * and `tracking` (or toward north while a turn to north plays), through the engine, which tells
   * the view models; nothing while following is paused or the frame holds no such object.
   */
  private keepFollowing(engine: MapEngine, objects: readonly NeatMapObject[]): void {
    const id = untracked(this.follow);
    const state = untracked(this.followState);
    const object =
      id === null || state === 'paused' ? undefined : objects[objectIndex(objects, id)];
    if (!object) {
      this.northTurn = null;
      return;
    }
    const shown = this.shown;
    let bearing: number | null = null;
    if (untracked(this.followBearing) && state === 'tracking') {
      this.northTurn = null;
      bearing = object.bearing;
    } else if (this.northTurn) {
      bearing = this.northBearing(this.northTurn, performance.now());
      if (bearing === 0) this.northTurn = null;
      else this.schedule();
    }
    const view = constrainView(
      {
        center: { lat: object.lat, lon: object.lon },
        zoom: shown.zoom,
        bearing: bearing ?? shown.bearing,
        pitch: shown.pitch,
      },
      shown,
      untracked(this.zoomExtent),
    );
    // The engine tells the move at its next frame: until then `shown` is the view before it.
    if (sameView(view, shown) || (this.followedTo && sameView(view, this.followedTo))) return;
    this.followedTo = view;
    engine.follow({ center: view.center, bearing: bearing === null ? null : view.bearing });
  }

  /**
   * The bearing a turn to north shows at `now`: the shorter way round, on the fit's curve (below 0
   * or up to 360 on the way, which the view holds to 0 to 360).
   */
  private northBearing(turn: NonNullable<typeof this.northTurn>, now: number): number {
    const t = turn.ms > 0 ? Math.min((now - turn.start) / turn.ms, 1) : 1;
    if (t >= 1) return 0;
    const way = turn.from > 180 ? 360 - turn.from : -turn.from;
    return turn.from + way * FIT_EASING(t);
  }

  /** A frame, unless one is coming, the page is hidden, or there is no engine (any more). */
  private schedule(): void {
    if (this.request !== 0 || this.destroyed || !this.engine || this.document.hidden) return;
    this.request = this.zone.runOutsideAngular(() => requestAnimationFrame(this.tick));
  }

  private readonly visibility = (): void => {
    if (!this.document.hidden) this.schedule();
  };

  /**
   * Ticks at once, in place of a frame that may be coming: from the engine's frame after the camera
   * moved, so the readout and the summary follow the view in that frame, not in the next.
   */
  private readonly tickNow = (): void => {
    this.stackPins();
    if (this.request !== 0) cancelAnimationFrame(this.request);
    this.tick();
  };

  /** Where `event` is over the map, CSS px: over MapLibre's own element, which heard it. */
  private pointOf(
    event: MouseEvent,
    surface = event.currentTarget as HTMLElement,
  ): { x: number; y: number } {
    const rect = surface.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private stackPins(): void {
    const { engine, placedPins } = this;
    if (engine && placedPins)
      this.zone.runOutsideAngular(() => placedPins.stack(engine.pinFrontness));
  }

  protected activatePin(event: MouseEvent, pin: NeatMapPin): void {
    const { pressed, surface } = this;
    if (!pin.interactive || !(event.target instanceof Element)) return;
    const button = event.target.closest('button');
    if (!button) return;
    if (event.detail !== 0 && pressed && surface) {
      const at = this.pointOf(event, surface);
      if (Math.hypot(at.x - pressed.x, at.y - pressed.y) >= CLICK_TOLERANCE) return;
    }
    button.focus({ preventScroll: true });
    this.pinActivated.emit(pin.id);
  }

  protected hoverPin(event: PointerEvent, id: NeatMapPin['id'] | null): void {
    if (event.pointerType !== 'touch') this.setHoveredPin(id);
  }

  private setHoveredPin(id: NeatMapPin['id'] | null): void {
    if (id === this.hoveredPin) return;
    this.hoveredPin = id;
    this.pinHovered.emit(id);
  }

  /**
   * A mouse or pen over the map reads out what it hovers; a finger does by tapping. Over a marker
   * the pointer is over the app's content, as if it had left the map.
   */
  private readonly moved = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    if (onMarker(event)) {
      if (this.pointer !== null) this.release();
      return;
    }
    this.pointer = this.pointOf(event);
    this.hovering = true;
    this.schedule();
  };

  private readonly left = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    this.release();
  };

  /** No pointer any more: the hover goes back to null at the next frame. */
  private release(): void {
    this.pointer = null;
    this.hovering = false;
    this.released = true;
    this.schedule();
  }

  private readonly pointerDown = (event: PointerEvent): void => {
    this.pressed = { by: event.pointerType, ...this.pointOf(event) };
  };

  /**
   * A click or tap that is no drag: the app hears what it hit and where, an object or else a route
   * (the first given with the id the map drew it by); a tap also reads out what it lands on, or puts
   * the readout away. One on a marker is the app's alone.
   */
  private readonly click = (event: MouseEvent): void => {
    const { engine, pressed } = this;
    this.pressed = null;
    if (!engine || onMarker(event)) return;
    const at = this.pointOf(event);
    if (pressed && Math.hypot(at.x - pressed.x, at.y - pressed.y) >= CLICK_TOLERANCE) return;
    if (pressed?.by === 'touch') {
      this.pointer = at;
      this.hovering = false;
      this.schedule();
    }
    const objects = untracked(this.frame)?.objects ?? [];
    const hit = engine.hit(at.x, at.y);
    const index = hit ? hitIndex(objects, hit) : -1;
    const object = index >= 0 ? objects[index] : null;
    const id = object && hit ? hit.id : null;
    const onRoute = object ? null : engine.hitRoute(at.x, at.y);
    const route = untracked(this.routes).find((r) => r.id === onRoute?.id) ?? null;
    const waypoint = route && onRoute ? onRoute.waypoint : null;
    const { lat, lon } = engine.unproject(at.x, at.y);
    this.zone.run(() => this.activated.emit({ object, id, route, waypoint, lat, lon, event }));
  };

  private readonly escape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || this.pointer === null) return;
    this.release();
  };

  /**
   * Gives the engine the data that changed, centers the object followed, and says what the view
   * shows; outside Angular.
   */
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
        models: untracked(this.modelAddresses),
        routes: untracked(this.routes),
      },
      performance.now(),
    );
    const objects = frame?.objects ?? [];
    this.keepFollowing(engine, objects);
    this.summarize(frame, untracked(this.routes), engine.bounds());
    this.interact(engine, objects);
  };

  /**
   * Outlines the hovered object, reads it out beside it while a pointer is over the map or a tap
   * landed on it, and says where a mouse or pen is.
   */
  private interact(engine: MapEngine, objects: readonly NeatMapObject[]): void {
    const index = this.hover(engine, objects);
    engine.setHighlight(index >= 0 ? index : null);
    this.report(engine);
    const object = this.pointer && index >= 0 ? objects[index] : undefined;
    const at = object ? engine.project(object.lon, object.lat) : null;
    const { readout, surface } = this;
    if (!readout || !surface) return;
    if (!object || !at) {
      readout.hide();
      return;
    }
    this.readoutColor.set(this.colors.of(object.label).color);
    readout.line('name', object.label);
    readout.line('text', object.text ?? '');
    readout.show(at.x, at.y, surface.clientWidth, surface.clientHeight);
  }

  /**
   * The index of the object to outline. While a pointer is over the map, the one under it, and
   * `hovered` follows when that is another object; otherwise the one `hovered` names, as the app
   * may have set it (null once the pointer has left), the first of an id that repeats.
   */
  private hover(engine: MapEngine, objects: readonly NeatMapObject[]): number {
    if (this.pointer) {
      const hit = engine.hit(this.pointer.x, this.pointer.y);
      const index = hit ? hitIndex(objects, hit) : -1;
      this.setHovered(hit && index >= 0 ? hit.id : null);
      return index;
    }
    if (this.released) {
      this.released = false;
      this.setHovered(null);
    }
    return objectIndex(objects, untracked(this.hovered));
  }

  /** Sets `hovered` when it changes, in the zone, so that an app's listener runs as any other. */
  private setHovered(id: NeatMapObjectId | null): void {
    this.wroteHovered = id;
    if (untracked(this.hovered) === id) return;
    this.zone.run(() => this.hovered.set(id));
  }

  /** Reports where a mouse or pen is, in degrees, when that changed; null once it has gone. */
  private report(engine: MapEngine): void {
    const pointer = this.hovering ? this.pointer : null;
    const point = pointer ? engine.unproject(pointer.x, pointer.y) : null;
    const last = this.reported;
    if (point === last || (point && last && point.lat === last.lat && point.lon === last.lon)) {
      return;
    }
    this.reported = point;
    this.zone.run(() => this.pointerMove.emit(point));
  }

  /**
   * Says what a new frame or view shows, at most once every `SUMMARY_MS`: one sooner waits for its
   * turn, and the newest frame and view by then are the ones summed up.
   */
  private summarize(
    frame: NeatMapFrame | null,
    routes: readonly NeatMapRoute[],
    shown: NeatMapBounds,
  ): void {
    const of = this.summaryOf;
    const pins = untracked(this.pins);
    const navigationChevron = untracked(this.navigationChevron);
    if (
      of?.frame === frame &&
      of.routes === routes &&
      of.pins === pins &&
      of.navigationChevron === navigationChevron &&
      sameBounds(of.shown, shown)
    ) return;
    if (this.summaryTimer !== undefined) return;
    const wait = this.summaryAt + SUMMARY_MS - performance.now();
    if (wait > 0) {
      this.summaryTimer = setTimeout(() => {
        this.summaryTimer = undefined;
        if (!this.destroyed && this.engine) {
          this.summarize(untracked(this.frame), untracked(this.routes), this.engine.bounds());
        }
      }, wait);
      return;
    }
    this.summaryOf = { frame, routes, pins, navigationChevron, shown };
    this.summaryAt = performance.now();
    const text = summaryText(frame?.objects, shown, routes, { pins, navigationChevron });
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
