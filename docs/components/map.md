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
import { NeatMap, NeatMapMarkerTemplate, NEAT_MAP_OPENFREEMAP } from '@sima-palette/ui/map';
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

/* A marker's content: the app's own small card, centered on its place. */
.place {
  display: block;
  padding: var(--neat-space-2) var(--neat-space-3);
  font-size: var(--neat-text-sm);
  font-weight: 500;
  color: var(--card-foreground);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--foreground) 20%, transparent);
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

/* A marker's content: the app's own small card, centered on its place. */
.place {
  display: block;
  padding: var(--neat-space-2) var(--neat-space-3);
  font-size: var(--neat-text-sm);
  font-weight: 500;
  color: var(--card-foreground);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--foreground) 20%, transparent);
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

/* A marker's content: the app's own small card, centered on its place. */
.place {
  display: block;
  padding: var(--neat-space-2) var(--neat-space-3);
  font-size: var(--neat-text-sm);
  font-weight: 500;
  color: var(--card-foreground);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--foreground) 20%, transparent);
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

/* A marker's content: the app's own small card, centered on its place. */
.place {
  display: block;
  padding: var(--neat-space-2) var(--neat-space-3);
  font-size: var(--neat-text-sm);
  font-weight: 500;
  color: var(--card-foreground);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--foreground) 20%, transparent);
}
```

</details>

### Markers

Markers: places the app marks with content of its own. Each marker is an id, a position and the app's `data`; the `ng-template[neatMapMarker]` inside the map renders each one, with its middle at the position, and the map keeps it there as the view moves.

The content is the app's, styled by its own stylesheet, here a small card with the place's name. A marker given anew with the same id keeps its content and moves.

<details>
<summary>Code</summary>

`8-markers.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { type NeatMapMarker, NeatMap, NeatMapMarkerTemplate } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';

@Component({
  selector: 'app-markers',
  imports: [NeatMap, NeatMapMarkerTemplate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './8-markers.example.html',
  styleUrl: './map.example.css',
})
export class Markers {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly stops: readonly NeatMapMarker[] = [
    { id: 'depot', lat: OSTRING.lat + 0.0006, lon: OSTRING.lon - 0.0012, data: 'Depot' },
    { id: 'charger', lat: OSTRING.lat - 0.0005, lon: OSTRING.lon + 0.0011, data: 'Charger' },
  ];
}
```

`8-markers.example.html`

```html
<neat-map
  [tiles]="tiles"
  label="Two places on the Ostring"
  [center]="center"
  [zoom]="17"
  [markers]="stops"
>
  <ng-template neatMapMarker let-stop>
    <span class="place">{{ stop.data }}</span>
  </ng-template>
</neat-map>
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

/* A marker's content: the app's own small card, centered on its place. */
.place {
  display: block;
  padding: var(--neat-space-2) var(--neat-space-3);
  font-size: var(--neat-text-sm);
  font-weight: 500;
  color: var(--card-foreground);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--foreground) 20%, transparent);
}
```

</details>

## API

### `NeatMap`

Component from `@sima-palette/ui/map`, selector `neat-map`.

`tiles`, the tile source, is required: OpenFreeMap's tiles ([`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap)), with no setup but online and on a free service with no guarantees, or the address of the app's own `.pmtiles` file, which works offline. The server of the file must answer range requests.

`basemap` is how much of the base map shows: `full`, `quiet` (paler, major labels only, so the app's data stands out) or `none`.

Over the base map it draws the app's data, in every look:

- what is there now, `frame`: objects, points, lines and grids, over everything of the base map;
- what changes rarely, `background` and `foreground`: lines, points and GeoJSON, the first under the base map's labels and the second over everything.

Positions are in degrees, `lat` and `lon`, and a coordinate list holds longitude, latitude pairs, as GeoJSON does. Labels take their colors from the page's class colors, as the video overlays' classes and the bird's-eye view's labels do. So "car" has one color on the map, in the view and in every tile. `styles` sets a label's color and line, as the tiles' class rows do.

Hovering an object with a mouse or pen, or tapping it, outlines it and reads it out beside it: its label and its `text`. `hovered` names that object, and the app may set it to outline one (the row a list's pointer is on, say). A click or tap is `activated`, with what it hit and where, and `pointerMove` says where a mouse or pen is. A still map does all of this too.

`markers` are places the app marks with content of its own: the `ng-template[neatMapMarker]` inside the map, rendered once for each marker, with its middle at the marker's position, and kept there as the view moves.

```html
<neat-map [tiles]="tiles" label="The depot" [(center)]="center" [markers]="stops">
  <ng-template neatMapMarker let-stop>
    <span class="stop">{{ stop.data }}</span>
  </ng-template>
</neat-map>
```

`follow` keeps an object in the middle of the map, frame by frame, and with `followBearing` turns the map with it, its heading up. Any move of the user's (a drag, a zoom by wheel, pinch or key, a turn or a tilt) lets go of it, and so does `fit()`, which frames all the data.

The app serves the map's assets: the label fonts and MapLibre's worker, the part of MapLibre that reads the tiles. Copy the package's `assets/neat-map` folder to `neat-map/`, where `assets` looks by default, with this entry in the build's `assets` in `angular.json`. Without it the map draws its background and nothing else.

```json
{
  "glob": "**",
  "input": "node_modules/@sima-palette/ui/assets/neat-map",
  "output": "neat-map"
}
```

An app that serves the folder elsewhere gives its address in `assets`. Its server must serve the worker's `.mjs` file as JavaScript (`text/javascript`): a browser starts no module worker sent as anything else, `application/octet-stream` included.

The view is four models, set by the app and following the user: `center`, `zoom`, `bearing` (degrees clockwise from north) and `pitch` (degrees from straight down). A value the camera cannot take is held to what it can, as MapLibre holds it, while the model keeps what the app wrote: a zoom outside `zoomExtent`, a latitude beyond ±85.051129, a pitch above 85. A value that is no number leaves that part of the view as it is.

The map is still by default. With `interactive`, a drag pans it, the wheel and a pinch zoom it, and a right-drag or two fingers turn and tilt it. With the keyboard's focus on it, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. No key resets the view, as `0` does in the bird's-eye view and the diagram: an app that wants a reset sets the models. `wheel` says whether a plain wheel zooms the map (`capture`) or scrolls the page, zooming only with Ctrl or ⌘ held (`ctrl`, the default, for a map in a page that scrolls). With `ctrl` on a touch screen, one finger scrolls the page and two move the map.

The host is a `figure` named by `label`. The host fills the box the app gives it and has no height of its own: give it a height, or it shows nothing. The attribution, "© OpenStreetMap contributors", "© OpenMapTiles" (the tiles' schema) and the app's own in `attribution`, stays in its corner in every look.

A screen reader hears a summary of the objects in view: "3 car, 1 bus in view". It counts the objects whose center lies in the rectangle of longitudes and latitudes around what shows, so on a turned or tilted map it counts a little more than shows, toward the horizon most. The summary changes at most once a second.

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

- **`frame`** `NeatMapFrame | null`, default `null`

  What is there now: objects, points, lines and grids, drawn over everything of the base map; null draws none. Give a new object for each moment: the map takes the data again only from a new object, as the bird's-eye view does.

- **`background`** `NeatMapLayer | null`, default `null`

  Lines, points and GeoJSON drawn under the frame, which change rarely: a route, a site's plan. They lie over the base map's areas and roads and under its labels. Give a new object when it changes.

- **`foreground`** `NeatMapLayer | null`, default `null`

  The same, drawn over the frame and over everything of the base map: a zone, say.

- **`styles`** `readonly NeatOverlayClassStyle[]`, default `[]`

  A label's color, line and width, as the video overlays' class rows set them for the tiles.

  A row's dash is measured in line widths, so a wider row's dashes are longer than the bird's-eye view's.

- **`label`** `string`, required

  The map's accessible name: what it shows, such as "The depot".

- **`attribution`** `readonly string[]`, default `[]`

  More attribution after OpenStreetMap's, each shown as text: for the app's data or tiles.

- **`assets`** `string`, default `'neat-map/'`

  Where the app serves the package's `assets/neat-map` folder (the label fonts and MapLibre's worker), relative to the document or absolute; empty is the document's own folder. The worker is the first map's of the page.

  On another origin (a CDN), that server must allow the page's origin (CORS): the fonts are fetched, and MapLibre starts the worker from a `blob:` script that imports it, so a Content Security Policy must also allow `blob:` workers (`worker-src`). On the page's own origin neither is needed.

- **`markers`** `readonly NeatMapMarker[]`, default `[]`

  Places the app marks, each with an id and a position, drawn by the `ng-template[neatMapMarker]` inside the map, over the data. A marker whose position is no finite number is not shown, and of an id that repeats, the first marker is. A marker given anew with the same id keeps its content, moved to its new position.

- **`followBearing`** `boolean`, default `false`, transform `booleanAttribute`

  Whether the camera following an object turns with it, the object's `bearing` up.

**Models (two-way)**

- **`center`** `NeatMapPosition`, required

  The point in the middle of the map, in degrees; it follows the user.

- **`zoom`** `number`, default `14`

  The zoom level: 0 shows the world, each step doubles the scale; it follows the user.

- **`bearing`** `number`, default `0`

  Which way is up, in degrees clockwise from north; it follows the user.

- **`pitch`** `number`, default `0`

  How far the camera tilts, in degrees from straight down, up to 85; it follows the user.

- **`hovered`** `NeatMapObjectId | null`, default `null`

  The object outlined, by its `id`, or by its index in the frame's `objects` without one.

  While a mouse or pen is over the map, it is the object under the pointer, read out beside it, and null once the pointer leaves. Otherwise it is the one the app sets, outlined without a readout. It changes when another object comes under the pointer, not with every frame. The pointer acts on the object under it; an id the app sets that repeats names the first object that has it.

- **`follow`** `NeatMapObjectId | null`, default `null`

  The object the camera follows, by its `id`, or by its index in the frame's `objects` without one; of an id that repeats, the first object. Null for none.

  With each frame the camera centers on it, keeping its zoom, tilt and (without `followBearing`) its turn, and the view models follow. While the frame holds no such object the camera stays where it is and `follow` keeps the id, as the object may come back. Any move of the user's (a drag, a zoom by wheel, pinch or key, a turn or a tilt) lets go of it, setting `follow` to null, and so does `fit()`.

**Outputs**

- **`activated`** `NeatMapPick`

  A click or tap on the map that is no drag: the object it hit (or null), that object's id, and the position, in degrees.

- **`pointerMove`** `NeatMapPosition | null`

  Where a mouse or pen is over the map, in degrees; null when it leaves.

  It emits at most once a frame, and only when the position changed. The map moving under a pointer that stays moves it too.

**Methods**

- **`colorOf`**

  ```ts
  colorOf(label: string): string | null
  ```

  The color the map draws `label` in, for a swatch in a list beside it; null while it has none.

  ```html
  <neat-map #map [tiles]="tiles" label="The depot" [(center)]="center" [frame]="frame()" />
  @if (map.colorOf('car'); as color) {
    <neat-swatch [color]="color" />
  }
  car
  ```

  It is the label's row in `styles`, else its class color. A class has the same color in every video tile and bird's-eye view of the page, so this is the color a tile's `colorOf` gives a detection of that label without a style row.

  It is null for a label the page has not drawn yet, or no longer holds a color for: a class gone for about 5 s may give its color to another. A style row's color it gives at once.

  It reads signals, so a template or a `computed` that calls it updates when a class color is given or taken back, and when `styles` change. Asking records no draw, so it keeps no color alive.

- **`fit`**

  ```ts
  fit(): void
  ```

  Frames all the data: the frame's objects, points, lines and grids, the layers and the markers, as large as the zoom extent lets the map show them, with a tenth of its smaller side left around them, turned and tilted as it is. It moves over 250 ms, or at once under reduced motion, and the view models follow. A single position is centered at the zoom the map has. It lets go of `follow`. With nothing to frame, or before the map draws, it does nothing.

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

### `NeatMapPosition`

Interface from `@sima-palette/ui/map`.

A point on the earth, in degrees (WGS84).

**Members**

- **`lat`** `number`

  Degrees north of the equator.

- **`lon`** `number`

  Degrees east of the prime meridian.

### `NeatMapObject`

Interface from `@sima-palette/ui/map`.

An object seen on the map, such as a detection, a track or a vehicle.

It is a box centered on `lat`, `lon`: `length` long along its heading `bearing`, and `width` across it. It is drawn as a rotated rectangle, filled and outlined in its label's color. A line runs from its center to the middle of its front edge. It mirrors [`NeatBevObject`](../components/bev.md#neatbevobject) in degrees: `bearing` replaces `yaw`.

**Members**

- **`id`** `NeatMapObjectId`, optional

  What identifies it from frame to frame (a track's id), for `hovered` and `activated`. Give every object an id, or none: without one an object is known by its index in `objects`.

- **`length`** `number`

  Meters along its heading.

- **`width`** `number`

  Meters across its heading.

- **`height`** `number`, optional

  Meters tall, for the 3D view; the view picks a height where it is missing.

- **`bearing`** `number`

  Its heading, degrees clockwise from north.

- **`label`** `string`

  Its class ("car"): what picks its color, and what the readout names.

- **`text`** `string`, optional

  More for the readout, after the label (a score, a speed).

### `NeatMapObjectId`

Type from `@sima-palette/ui/map`.

What identifies an object across frames: its `id`, or its index in `objects` without one.

```ts
type NeatMapObjectId = string | number
```

### `NeatMapPoints`

Interface from `@sima-palette/ui/map`.

Points in one label's color, such as radar or lidar returns.

`lonLat` holds longitude, latitude pairs in degrees, in GeoJSON's order. A 64-bit array, since a 32-bit float holds a longitude near 8° to only about 0.1 m.

**Members**

- **`label`** `string`

  What picks the points' color.

- **`lonLat`** `Float64Array`

  Longitude, latitude pairs in degrees.

### `NeatMapLine`

Interface from `@sima-palette/ui/map`.

A polyline in one label's color, such as a planned path, a lane or a boundary.

With `fill` it is a polygon, such as a road, a zone or free space from a model: an area, filled as a grid is, a light tint without an outline. Each polygon is tinted on its own, so where two polygons overlap the tint shows darker; the bird's-eye view fills a label's polygons as one area.

**Members**

- **`label`** `string`

  What picks its color.

- **`lonLat`** `Float64Array`

  Longitude, latitude pairs in degrees.

- **`closed`** `boolean`, optional

  Whether the last point joins the first.

- **`fill`** `boolean`, optional

  Whether it is a polygon filled as an area, without an outline; it is closed.

- **`style`** `NeatOverlayLineStyle`, optional

  Its dash, as the video overlays' lines have it; a label's style row wins. Solid by default. The dash is measured in widths of the line, so a style row's wider line dashes in longer steps.

### `NeatMapGrid`

Interface from `@sima-palette/ui/map`.

A grid of cells over a rectangle, such as an occupancy or coverage map.

It is drawn in its label's color. Each cell's value, 0 to 255, scales the grid's opacity, and 0 leaves the cell clear. `cells` is row-major in screen order: row 0 is the north edge and column 0 the west edge. Give a new array for new cells.

**Members**

- **`label`** `string`

  What picks its color.

- **`cells`** `Uint8Array`

  `columns` × `rows` values, 0 to 255, row 0 north and column 0 west.

- **`columns`** `number`

- **`rows`** `number`

- **`bounds`** `NeatMapBounds`

  The rectangle the cells cover.

### `NeatMapFrame`

Interface from `@sima-palette/ui/map`.

What `neat-map` draws at one moment. Every part is optional.

**Members**

- **`objects`** `readonly NeatMapObject[]`, optional

- **`points`** `readonly NeatMapPoints[]`, optional

- **`lines`** `readonly NeatMapLine[]`, optional

- **`grids`** `readonly NeatMapGrid[]`, optional

### `NeatMapGeometry`

Interface from `@sima-palette/ui/map`.

A GeoJSON geometry, as far as the map reads one: its `type` and its `coordinates` (or, for a geometry collection, its `geometries`).

The kit declares this type itself, so an app needs no GeoJSON type package; a `GeoJSON.Geometry` is assignable to it.

**Members**

- **`type`** `string`

- **`coordinates`** `unknown`, optional

- **`geometries`** `readonly NeatMapGeometry[]`, optional

### `NeatMapFeature`

Interface from `@sima-palette/ui/map`.

A GeoJSON feature: a geometry and the properties, of which `label` picks the color.

**Members**

- **`type`** `'Feature'`

- **`geometry`** `NeatMapGeometry | null`

- **`properties`** `Readonly<Record<string, unknown>> | null`

### `NeatMapFeatureCollection`

Interface from `@sima-palette/ui/map`.

A GeoJSON feature collection, as a [`NeatMapLayer`](../components/map.md#neatmaplayer) takes it. A `GeoJSON.FeatureCollection` is assignable to it.

**Members**

- **`type`** `'FeatureCollection'`

- **`features`** `readonly NeatMapFeature[]`

### `NeatMapLayer`

Interface from `@sima-palette/ui/map`.

What the app draws besides a frame, under the data (`background`) or over it (`foreground`).

It holds lines, polygons and points in their labels' colors, and GeoJSON. It is for what changes rarely: a map's lanes, a zone around the vehicle. Give a new object when it changes.

**Members**

- **`lines`** `readonly NeatMapLine[]`, optional

- **`points`** `readonly NeatMapPoints[]`, optional

- **`geojson`** `NeatMapFeatureCollection`, optional

  GeoJSON features; each feature's `label` property picks its color.

### `NeatMapMarker`

Interface from `@sima-palette/ui/map`.

A place the app marks on the map, such as a stop or a charger, with data of its own: shown by the map's `ng-template[neatMapMarker]`, with its middle at the position.

**Members**

- **`id`** `string | number`

  What identifies it, stable across updates.

- **`data`** `unknown`, optional

  The app's own; the map never reads it.

### `NeatMapMarkerTemplate`

Template directive from `@sima-palette/ui/map`, selector `ng-template[neatMapMarker]`.

The content of the map's markers, placed with its middle at each marker's position and kept there as the view moves:

```html
<neat-map [tiles]="tiles" label="The depot" [(center)]="center" [markers]="stops">
  <ng-template neatMapMarker let-stop>
    <span class="stop">{{ stop.data }}</span>
  </ng-template>
</neat-map>
```

The map renders it once for each marker's id and keeps it while the id stays: a marker given anew with the same id moves, and its template sees the new marker. The content is the app's to style, and its own: the map takes no click, hover or readout from what lies under it.

Text, buttons and links work in it: a button is clicked and takes the keys as any other. The keys the map moves by (the arrows, `+` and `-`) and double-clicks stay in the marker, so they move no map; every other key, and any with Ctrl, ⌘ or Alt held, goes on to the page and its shortcuts. A form field does not take the focus by a click, since the map keeps a press from focusing, and a drag that starts on a marker still pans the map.

**Template context**

- **`$implicit`** `NeatMapMarker`

### `NeatMapPick`

Interface from `@sima-palette/ui/map`.

A click or tap on the map (not a drag): what it hit, and where.

**Members**

- **`object`** `NeatMapObject | null`

  The object under it, or null for none.

- **`id`** `NeatMapObjectId | null`

  That object's id (its index without one), or null.

- **`event`** `MouseEvent`

  The click itself, for its modifier keys.

### `NEAT_MAP_OPENFREEMAP`

Constant from `@sima-palette/ui/map`.

OpenFreeMap's planet tiles, the address to pass as `tiles` for a map of the world with no tile server of your own. There is no default tile source: an app names its own, and says so by passing this or another address.

```ts
const NEAT_MAP_OPENFREEMAP: "https://tiles.openfreemap.org/planet"
```
