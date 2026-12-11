<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Map

_Components › Charts_ · [All topics](../README.md)

A map in the kit's look: a base map drawn from vector tiles in the theme's colors, light or dark as the page is.

```html
<neat-map
  [tiles]="tiles"
  label="The depot"
  [(center)]="center"
  [(zoom)]="zoom"
  interactive
/>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/basic.dark.webp">
<img src="../images/map/basic.light.webp" alt="Map: Basic" width="900">
</picture>

```ts
import { NeatMap, NEAT_MAP_OPENFREEMAP } from '@sima-palette/ui/map';
```

## Examples

### Basic

A street map in the kit's colors: the roundabout on the Ostring in Karlsruhe at zoom 17, light or dark as the page is.

Its tiles are one file the showcase serves beside its pages, a `.pmtiles` cut of about 2 km × 2 km, so the map needs no tile server and no network. The map is still: the app sets its view.

The map's assets, its label fonts and MapLibre's worker, are the kit's: the showcase copies the package's `assets/neat-map` folder into its build, as an app does (see [`NeatMap`](../components/map.md#neatmap)).

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/basic.dark.webp">
<img src="../images/map/basic.light.webp" alt="Map: Basic" width="900">
</picture>

<details>
<summary>Code</summary>

`1-basic.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';

@Component({
  selector: 'app-basic',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-basic.example.html',
  styleUrl: './map.example.css',
})
export class Basic {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
}
```

`1-basic.example.html`

```html
<neat-map [tiles]="tiles" label="The Ostring in Karlsruhe" [center]="center" [zoom]="17" />
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks side by side, one above the other where there is no room. */
.looks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: var(--neat-space-4);
}

.looks figure {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-2);
  margin: 0;
}

.looks neat-map {
  height: 18rem;
}

figcaption {
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
  text-align: center;
}

/* The map beside the card that reports on it; one above the other where there is no room. */
.interactive {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: var(--neat-space-4);
  align-items: start;
}

.report {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--neat-space-2) var(--neat-space-4);
  margin: 0 0 var(--neat-space-4);
  font-size: var(--neat-text-sm);
}

.report dt {
  color: var(--muted-foreground);
}

.report dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--neat-space-2);
}
```

</details>

### Looks

The three looks of the base map, from the same tiles: `full`, `quiet` and `none`.

`full` draws everything the tiles have. `quiet` is paler, with only the major labels and no points of interest, so the app's data stands out, as in a driving demo. `none` draws nothing but the background, for an app whose data is the whole picture. The attribution stays in every look.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/looks.dark.webp">
<img src="../images/map/looks.light.webp" alt="Map: Looks" width="900">
</picture>

<details>
<summary>Code</summary>

`2-looks.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapBasemap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';

@Component({
  selector: 'app-looks',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-looks.example.html',
  styleUrl: './map.example.css',
})
export class Looks {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly looks: readonly NeatMapBasemap[] = ['full', 'quiet', 'none'];
}
```

`2-looks.example.html`

```html
<div class="looks">
  @for (look of looks; track look) {
    <figure>
      <neat-map
        [tiles]="tiles"
        [basemap]="look"
        [label]="'The Ostring, ' + look"
        [center]="center"
        [zoom]="16.5"
      />
      <figcaption>{{ look }}</figcaption>
    </figure>
  }
</div>
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks side by side, one above the other where there is no room. */
.looks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: var(--neat-space-4);
}

.looks figure {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-2);
  margin: 0;
}

.looks neat-map {
  height: 18rem;
}

figcaption {
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
  text-align: center;
}

/* The map beside the card that reports on it; one above the other where there is no room. */
.interactive {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: var(--neat-space-4);
  align-items: start;
}

.report {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--neat-space-2) var(--neat-space-4);
  margin: 0 0 var(--neat-space-4);
  font-size: var(--neat-text-sm);
}

.report dt {
  color: var(--muted-foreground);
}

.report dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--neat-space-2);
}
```

</details>

### Interactive

A map the user moves, and the view it reports: its `center`, `zoom`, `bearing` and `pitch` are models, which the card beside it reads and its buttons set.

Drag to pan, hold Ctrl or ⌘ while turning the wheel to zoom, and right-drag to turn and tilt. On a touch screen, move the map with two fingers. With the keyboard's focus on the map, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. There is no key that resets the view, as `0` does in the bird's-eye view: Reset view does it here.

The map keeps to the area its tiles cover (`panBounds`) and to the zooms they suit (`zoomExtent`).

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/interactive.dark.webp">
<img src="../images/map/interactive.light.webp" alt="Map: Interactive" width="900">
</picture>

<details>
<summary>Code</summary>

`3-interactive.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_AREA, OSTRING_TILES } from './ostring';

/** The zooms the map takes: the tiles' closest, 16, up to street level. */
const ZOOMS: readonly [min: number, max: number] = [16, 19];
/** How far Tilt tilts the map, in degrees from straight down. */
const TILT = 60;

@Component({
  selector: 'app-interactive',
  imports: [NeatButton, NeatCard, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-interactive.example.html',
  styleUrl: './map.example.css',
})
export class Interactive {
  protected readonly tiles = OSTRING_TILES;
  protected readonly area = OSTRING_AREA;
  protected readonly zooms = ZOOMS;

  protected readonly center = signal(OSTRING);
  protected readonly zoom = signal(17);
  protected readonly bearing = signal(0);
  protected readonly pitch = signal(0);

  protected readonly centerText = computed(() => {
    const { lat, lon } = this.center();
    const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
    const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
    return `${north}, ${east}`;
  });

  /** To the next whole zoom in or out, from wherever the user left it. */
  protected zoomIn(): void {
    this.zoom.update((zoom) => Math.min(ZOOMS[1], Math.floor(zoom) + 1));
  }

  protected zoomOut(): void {
    this.zoom.update((zoom) => Math.max(ZOOMS[0], Math.ceil(zoom) - 1));
  }

  /** A quarter turn clockwise. */
  protected turn(): void {
    this.bearing.update((bearing) => (((bearing + 90) % 360) + 360) % 360);
  }

  protected tilt(): void {
    this.pitch.update((pitch) => (pitch > 0 ? 0 : TILT));
  }

  protected reset(): void {
    this.center.set(OSTRING);
    this.zoom.set(17);
    this.bearing.set(0);
    this.pitch.set(0);
  }
}
```

`3-interactive.example.html`

```html
<div class="interactive">
  <neat-map
    [tiles]="tiles"
    label="The Ostring in Karlsruhe"
    [(center)]="center"
    [(zoom)]="zoom"
    [(bearing)]="bearing"
    [(pitch)]="pitch"
    [zoomExtent]="zooms"
    [panBounds]="area"
    interactive
  />
  <neat-card title="The view" subtitle="What the map reports, and what the app sets">
    <dl class="report">
      <dt>Center</dt>
      <dd>{{ centerText() }}</dd>
      <dt>Zoom</dt>
      <dd>{{ zoom().toFixed(2) }}</dd>
      <dt>Bearing</dt>
      <dd>{{ bearing().toFixed(0) }}°</dd>
      <dt>Pitch</dt>
      <dd>{{ pitch().toFixed(0) }}°</dd>
    </dl>
    <div class="actions">
      <button neatButton type="button" variant="outlined" size="small" (click)="zoomIn()">
        Zoom in
      </button>
      <button neatButton type="button" variant="outlined" size="small" (click)="zoomOut()">
        Zoom out
      </button>
      <button neatButton type="button" variant="outlined" size="small" (click)="turn()">
        Turn 90°
      </button>
      <button
        neatButton
        type="button"
        variant="outlined"
        size="small"
        [pressed]="pitch() > 0"
        (click)="tilt()"
      >
        Tilt
      </button>
      <button neatButton type="button" variant="text" size="small" (click)="reset()">
        Reset view
      </button>
    </div>
  </neat-card>
</div>
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks side by side, one above the other where there is no room. */
.looks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: var(--neat-space-4);
}

.looks figure {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-2);
  margin: 0;
}

.looks neat-map {
  height: 18rem;
}

figcaption {
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
  text-align: center;
}

/* The map beside the card that reports on it; one above the other where there is no room. */
.interactive {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: var(--neat-space-4);
  align-items: start;
}

.report {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--neat-space-2) var(--neat-space-4);
  margin: 0 0 var(--neat-space-4);
  font-size: var(--neat-text-sm);
}

.report dt {
  color: var(--muted-foreground);
}

.report dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--neat-space-2);
}
```

</details>

### Online tiles

The world from OpenFreeMap's tiles, for an app with no tiles of its own: pass [`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap) as `tiles`.

It needs no setup, but it needs the network, and OpenFreeMap is a free service with no guarantees: the map is only there while the service is. Its tiles go to zoom 14; closer, the map enlarges them, so small streets and buildings show less detail than in a cut of your own. The attribution names OpenFreeMap beside OpenStreetMap's credit. For a map that works offline, give the address of a `.pmtiles` file instead, as the other examples do.

Drag the map to pan it, and hold Ctrl or ⌘ while turning the wheel to zoom.

<details>
<summary>Code</summary>

`4-openfreemap.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NEAT_MAP_OPENFREEMAP, NeatMap } from '@sima-palette/ui/map';

@Component({
  selector: 'app-online-tiles',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-openfreemap.example.html',
  styleUrl: './map.example.css',
})
export class OnlineTiles {
  protected readonly tiles = NEAT_MAP_OPENFREEMAP;
  protected readonly center = signal({ lat: 49.0069, lon: 8.4037 });
  protected readonly zoom = signal(12);
}
```

`4-openfreemap.example.html`

```html
<neat-map
  [tiles]="tiles"
  label="Karlsruhe, from OpenFreeMap's tiles"
  [(center)]="center"
  [(zoom)]="zoom"
  interactive
/>
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks side by side, one above the other where there is no room. */
.looks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: var(--neat-space-4);
}

.looks figure {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-2);
  margin: 0;
}

.looks neat-map {
  height: 18rem;
}

figcaption {
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
  text-align: center;
}

/* The map beside the card that reports on it; one above the other where there is no room. */
.interactive {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: var(--neat-space-4);
  align-items: start;
}

.report {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--neat-space-2) var(--neat-space-4);
  margin: 0 0 var(--neat-space-4);
  font-size: var(--neat-text-sm);
}

.report dt {
  color: var(--muted-foreground);
}

.report dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--neat-space-2);
}
```

</details>

## API

### `NeatMap`

Component from `@sima-palette/ui/map`, selector `neat-map`.

`tiles`, the tile source, is required: OpenFreeMap's tiles ([`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap)), with no setup but online and on a free service with no guarantees, or the address of the app's own `.pmtiles` file, which works offline. The server of the file must answer range requests.

`basemap` is how much of the base map shows: `full`, `quiet` (paler, major labels only, so the app's data stands out) or `none`.

The app serves the map's assets: the label fonts and MapLibre's worker, the part of MapLibre that reads the tiles. Copy the package's `assets/neat-map` folder to `neat-map/`, where `assets` looks by default, with this entry in the build's `assets` in `angular.json`. Without it the map draws its background and nothing else.

```json
{
  "glob": "**",
  "input": "node_modules/@sima-palette/ui/assets/neat-map",
  "output": "neat-map"
}
```

An app that serves the folder elsewhere gives its address in `assets`. Its server must serve the worker's `.mjs` file as JavaScript (`text/javascript`): a browser starts no module worker sent as anything else, `application/octet-stream` included.

The view is four models, set by the app and following the user: `center`, `zoom`, `bearing` (degrees clockwise from north) and `pitch` (degrees from straight down). A value the camera cannot take is held to what it can, as MapLibre holds it, while the model keeps what the app wrote: a zoom outside `zoomExtent`, a latitude beyond ±85.0511, a pitch above 85. A value that is no number leaves that part of the view as it is.

The map is still by default. With `interactive`, a drag pans it, the wheel and a pinch zoom it, and a right-drag or two fingers turn and tilt it. With the keyboard's focus on it, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. No key resets the view, as `0` does in the bird's-eye view and the diagram: an app that wants a reset sets the models. `wheel` says whether a plain wheel zooms the map (`capture`) or scrolls the page, zooming only with Ctrl or ⌘ held (`ctrl`, the default, for a map in a page that scrolls). With `ctrl` on a touch screen, one finger scrolls the page and two move the map.

The host is a `figure` named by `label`. It fills the box the app gives it and has no height of its own: give it a height, or it shows nothing. The attribution, "© OpenStreetMap contributors", "© OpenMapTiles" (the tiles' schema) and the app's own in `attribution`, stays in its corner in every look.

While it loads what it shows (tiles, fonts, the style), the figure is `aria-busy`, until everything is loaded and drawn.

It draws with WebGL. Where the browser has none, the figure says "This browser cannot draw the map." instead.

**Inputs**

- **`tiles`** `NeatMapTiles`, required

  The tile source: [`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap), a TileJSON address, or the address of a `.pmtiles` file, absolute or relative to the document.

- **`basemap`** `NeatMapBasemap`, default `'full'`

  How much of the base map shows: `full`, `quiet` or `none`.

- **`interactive`** `boolean`, default `false`, transform `booleanAttribute`

  Whether the user moves the map: drag, wheel, pinch, turn, tilt and keys. Still without it.

- **`wheel`** `NeatMapWheel`, default `'ctrl'`

  What a plain mouse wheel does while the map is interactive: `ctrl` scrolls the page and zooms the map only with Ctrl or ⌘ held; `capture` zooms the map.

- **`zoomExtent`** `readonly [min: number, max: number]`, default `[0, 19]`

  The lowest and highest zoom the camera takes, from 0 (the world) to 19 by default.

- **`panBounds`** `NeatMapBounds | null`, default `null`

  A rectangle the center stays within, in degrees; null for none.

- **`label`** `string`, required

  The map's accessible name: what it shows, such as "The depot".

- **`attribution`** `readonly string[]`, default `[]`

  More attribution after OpenStreetMap's, each shown as text: for the app's data or tiles.

- **`assets`** `string`, default `'neat-map/'`

  Where the app serves the package's `assets/neat-map` folder (the label fonts and MapLibre's worker), relative to the document or absolute; empty is the document's own folder. The worker is the first map's of the page.

  On another origin (a CDN), that server must allow the page's origin (CORS): the fonts are fetched, and MapLibre starts the worker from a `blob:` script that imports it, so a Content Security Policy must also allow `blob:` workers (`worker-src`). On the page's own origin neither is needed.

**Models (two-way)**

- **`center`** `{ lat: number; lon: number }`, required

  The point in the middle of the map, in degrees; it follows the user.

- **`zoom`** `number`, default `14`

  The zoom level: 0 shows the world, each step doubles the scale; it follows the user.

- **`bearing`** `number`, default `0`

  Which way is up, in degrees clockwise from north; it follows the user.

- **`pitch`** `number`, default `0`

  How far the camera tilts, in degrees from straight down, up to 85; it follows the user.

### `NeatMapTiles`

Type from `@sima-palette/ui/map`.

Where a map's tiles come from: a TileJSON address, or the address of a `.pmtiles` file, absolute or relative to the document.

```ts
type NeatMapTiles = string
```

### `NeatMapBasemap`

Type from `@sima-palette/ui/map`.

How much of the base map the map draws: `full` is the roads, water, buildings and every label, `quiet` is paler, with major labels only and no points of interest, and `none` draws nothing but the app's data on the map's background.

```ts
type NeatMapBasemap = 'full' | 'quiet' | 'none'
```

### `NeatMapBounds`

Interface from `@sima-palette/ui/map`.

A rectangle on the earth, in degrees: its west and east longitudes, its south and north latitudes.

**Members**

- **`west`** `number`

  The west edge's longitude.

- **`south`** `number`

  The south edge's latitude.

- **`east`** `number`

  The east edge's longitude.

- **`north`** `number`

  The north edge's latitude.

### `NeatMapWheel`

Type from `@sima-palette/ui/map`.

What a plain mouse wheel does over an interactive map: `ctrl` scrolls the page and zooms the map only with Ctrl or ⌘ held, so a map in a long page does not catch the wheel; `capture` zooms the map on every wheel turn.

```ts
type NeatMapWheel = 'ctrl' | 'capture'
```

### `NEAT_MAP_OPENFREEMAP`

Constant from `@sima-palette/ui/map`.

OpenFreeMap's planet tiles, the address to pass as `tiles` for a map of the world with no tile server of your own. There is no default tile source: an app names its own, and says so by passing this or another address.

```ts
const NEAT_MAP_OPENFREEMAP: "https://tiles.openfreemap.org/planet"
```
