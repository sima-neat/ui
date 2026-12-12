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
import { NeatMap, NeatMapMarkerTemplate, NEAT_MAP_OPENFREEMAP, NEAT_MAP_SEDAN } from '@sima-palette/ui/map';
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

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

The three looks of the base map, from the same tiles: `full`, `quiet` and `none`, over a park with a lake, homes and schools west of the Ostring.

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
import { OSTRING_TILES } from './ostring';

@Component({
  selector: 'app-looks',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-looks.example.html',
  styleUrl: './map.example.css',
})
export class Looks {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = { lat: 49.0035, lon: 8.417 };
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
        [label]="'West of the Ostring, ' + look"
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

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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
import { degreesText } from './geo';
import { OSTRING, OSTRING_AREA, OSTRING_TILES, OSTRING_ZOOMS as ZOOMS } from './ostring';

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

  protected readonly centerText = computed(() => degreesText(this.center()));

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
<div class="beside">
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

`geo.ts`

```ts
import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions near the Ostring in words and in meters, for the map's examples. The meters come from
 * a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "49.00327° N, 8.42432° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

### Live objects

The app's data on the map: a frame of objects, here 21 vehicles driving along the roads at the Ostring's roundabout, with a new frame 20 times a second.

An object is a box at its `lat` and `lon`, `length` long along its heading `bearing` and `width` wide. The map draws it in its label's color, with a line to its front. Give a new frame object for each moment: the map takes the data again only from a new object. The `quiet` look keeps the base map pale, so the vehicles stand out.

Hover a vehicle to read it out: its label and its `text`, here its speed. On a touch screen, tap it.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/map/live-objects.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/map/live-objects.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/map/live-objects.dark.animated.webp">
<img src="../images/map/live-objects.light.animated.webp" alt="Map: Live objects" width="900">
</picture>

<details>
<summary>Code</summary>

`5-live-objects.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';
import { trafficFrames } from './traffic';

@Component({
  selector: 'app-live-objects',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-live-objects.example.html',
  styleUrl: './map.example.css',
})
export class LiveObjects {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly frame = trafficFrames();
}
```

`5-live-objects.example.html`

```html
<neat-map
  [tiles]="tiles"
  basemap="quiet"
  label="Traffic at the Ostring's roundabout"
  [center]="center"
  [zoom]="17"
  [frame]="frame()"
/>
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP, SOUTH_EAST_TO_WEST, SOUTH_WEST_TO_WEST, WEST_TO_SOUTH_EAST } from './tracks';

/*
 * Made-up traffic for the map's examples: 21 vehicles driving along real roads at the
 * Ostring's roundabout (`tracks.ts`). Each track's vehicles keep evenly apart and pass any point of
 * it once every `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same
 * moment draws the same frame, on every load and in every picture. Nothing here comes from a real
 * recording.
 */

/** Seconds between two vehicles of a track passing the same point; the scene repeats as often. */
export const HEADWAY = 17;

/**
 * How far ahead and behind a vehicle its heading looks along the road, m: a heading from the road's
 * course over that stretch turns smoothly through a corner instead of snapping at each point.
 */
const LOOK = 4;

/**
 * What a vehicle is: its label and its size, m. A car has no height: tilted, the map draws it as
 * its 3D model, which keeps its own proportions.
 */
interface Kind {
  readonly label: string;
  readonly length: number;
  readonly width: number;
  readonly height?: number;
}

const CAR: Kind = { label: 'car', length: 4.6, width: 1.9 };
const BUS: Kind = { label: 'bus', length: 12, width: 2.55, height: 3.2 };
const TRUCK: Kind = { label: 'truck', length: 9, width: 2.5, height: 3.6 };

/** A track and the vehicles on it. */
interface Fleet {
  /** The track: longitude, latitude pairs. */
  readonly lonLat: Float64Array;
  /** Whether its last point joins its first, so the vehicles go round; else they start again. */
  readonly closed: boolean;
  /** Its vehicles, in order along it. */
  readonly kinds: readonly Kind[];
  /**
   * Where the first vehicle is at time 0, as a share of the gap between two. Chosen so that
   * vehicles of tracks that share a road, or cross, keep at least 12 m apart.
   */
  readonly phase: number;
}

const FLEETS: readonly Fleet[] = [
  { lonLat: LOOP, closed: true, kinds: [CAR, CAR, TRUCK, CAR, CAR, CAR], phase: 0 },
  { lonLat: WEST_TO_SOUTH_EAST, closed: false, kinds: [CAR, BUS, CAR, CAR, CAR], phase: 0 },
  { lonLat: SOUTH_EAST_TO_WEST, closed: false, kinds: [CAR, CAR, CAR, TRUCK, CAR], phase: 0.667 },
  { lonLat: SOUTH_WEST_TO_WEST, closed: false, kinds: [CAR, CAR, BUS, CAR, CAR], phase: 0 },
];

/** A track measured: its points, and how far along it each one is, m. */
class Track {
  private readonly lonLat: Float64Array;
  private readonly closed: boolean;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the track's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array, closed: boolean) {
    // A closed track ends where it starts.
    this.lonLat = closed ? Float64Array.of(...lonLat, lonLat[0], lonLat[1]) : lonLat;
    this.closed = closed;
    this.perLon = metersPerLonDegree(lonLat[1]);
    const count = this.lonLat.length / 2;
    this.along = new Float64Array(count);
    for (let i = 1; i < count; i++) {
      const east = (this.lonLat[2 * i] - this.lonLat[2 * i - 2]) * this.perLon;
      const north = (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]) * METERS_PER_DEGREE;
      this.along[i] = this.along[i - 1] + Math.hypot(east, north);
    }
  }

  get length(): number {
    return this.along[this.along.length - 1];
  }

  /** Where `distance` m along the track lies on it, counted round from its start. */
  private onTrack(distance: number): number {
    return ((distance % this.length) + this.length) % this.length;
  }

  /** The point `distance` m along the track, counted round from its start. */
  at(distance: number): { lat: number; lon: number } {
    return this.point(this.onTrack(distance));
  }

  /**
   * The road's heading `distance` m along the track, degrees clockwise from north. On an open
   * track it looks no further than the track's ends, not round from one end to the other.
   */
  bearing(distance: number): number {
    const d = this.onTrack(distance);
    const behind = this.closed ? this.at(d - LOOK) : this.point(Math.max(d - LOOK, 0));
    const ahead = this.closed ? this.at(d + LOOK) : this.point(Math.min(d + LOOK, this.length));
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The point `d` m from the track's start, from 0 to its length. */
  private point(d: number): { lat: number; lon: number } {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < d) i++;
    const share = (d - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    const lon = this.lonLat[2 * i - 2] + share * (this.lonLat[2 * i] - this.lonLat[2 * i - 2]);
    const lat = this.lonLat[2 * i - 1] + share * (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]);
    return { lat, lon };
  }
}

/** A vehicle: what it is, its id, its track, where it is at time 0 and its speed, m/s. */
interface Vehicle {
  readonly id: string;
  readonly kind: Kind;
  readonly track: Track;
  readonly start: number;
  readonly speed: number;
}

/** The vehicles of every fleet, each known by its label and a number ("car 3"). */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  return FLEETS.flatMap(({ lonLat, closed, kinds, phase }) => {
    const track = new Track(lonLat, closed);
    const gap = track.length / kinds.length;
    return kinds.map((kind, i) => {
      const n = (counts.get(kind.label) ?? 0) + 1;
      counts.set(kind.label, n);
      return {
        id: `${kind.label} ${n}`,
        kind,
        track,
        start: (i + phase) * gap,
        speed: gap / HEADWAY,
      };
    });
  });
}

/** The traffic at any moment. */
export class Traffic {
  private readonly vehicles = vehicles();

  /** The frame `seconds` after the start: every vehicle moved on along its track. */
  frameAt(seconds: number): NeatMapFrame {
    const objects = this.vehicles.map(({ id, kind, track, start, speed }): NeatMapObject => {
      const distance = start + speed * seconds;
      return {
        id,
        label: kind.label,
        length: kind.length,
        width: kind.width,
        ...(kind.height === undefined ? {} : { height: kind.height }),
        ...track.at(distance),
        bearing: track.bearing(distance),
        text: `${Math.round(speed * 3.6)} km/h`,
      };
    });
    return { objects };
  }
}

/**
 * The traffic, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function trafficFrames(): Signal<NeatMapFrame> {
  const traffic = new Traffic();
  const started = performance.now();
  const frame = signal(traffic.frameAt(0));
  const timer = setInterval(
    () => frame.set(traffic.frameAt((performance.now() - started) / 1000)),
    50,
  );
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return frame.asReadonly();
}
```

`geo.ts`

```ts
import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions near the Ostring in words and in meters, for the map's examples. The meters come from
 * a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "49.00327° N, 8.42432° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * Four tracks along the roads at the Ostring's roundabout in Karlsruhe, for the traffic of the
 * map's examples (`traffic.ts`): the lines OpenStreetMap draws the roads along, each way of a
 * divided road its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * They follow the roads of the showcase's own tiles (`public/map/karlsruhe-ostring.pmtiles`): taken
 * once from the tiles' `transportation` layer at zoom 16, along the roads' one-way directions as
 * OpenStreetMap has them, and thinned to the points that keep each line within 0.3 m of the road's.
 * Map data © OpenStreetMap contributors, under the Open Database License (ODbL).
 */

/**
 * A loop, back to where it starts: west along the Ludwig-Erhard-Allee, north into a side street,
 * east along the side streets of the block, and south down the Wolfartsweierer Straße to the
 * Ludwig-Erhard-Allee again, just west of the roundabout. The last point joins the first.
 */
export const LOOP = new Float64Array([
  8.421776, 49.003919, 8.421503, 49.003984, 8.42123, 49.004065, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418924, 49.004665, 8.418954, 49.004715, 8.419721, 49.005475, 8.419814,
  49.00542, 8.42041, 49.005155, 8.420919, 49.004896, 8.421151, 49.00479, 8.421447, 49.004699,
  8.421797, 49.004613, 8.4225, 49.004555, 8.422899, 49.004545, 8.423846, 49.004567, 8.424222,
  49.004572, 8.42431, 49.004569, 8.424312, 49.004034, 8.424285, 49.003786, 8.424238, 49.003745,
  8.424223, 49.003718, 8.4242, 49.003622, 8.424175, 49.003547, 8.424148, 49.003508, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036,
]);

/** From the west along the Ludwig-Erhard-Allee, past the roundabout, on to the south-east. */
export const WEST_TO_SOUTH_EAST = new Float64Array([
  8.417975, 49.004571, 8.418596, 49.004431, 8.419018, 49.004313, 8.41924, 49.004262, 8.419791,
  49.004142, 8.420421, 49.00403, 8.421544, 49.003769, 8.421975, 49.003657, 8.422359, 49.003566,
  8.423339, 49.003347, 8.423689, 49.003275, 8.42375, 49.003257, 8.423811, 49.003231, 8.423899,
  49.003184, 8.42405, 49.003068, 8.424102, 49.00304, 8.424152, 49.003019, 8.424298, 49.002979,
  8.424379, 49.002952, 8.424503, 49.0029, 8.424557, 49.002858, 8.424682, 49.002725, 8.426374,
  49.000793, 8.426416, 49.000743, 8.426523, 49.00059, 8.426629, 49.000466, 8.426783, 49.000303,
  8.426805, 49.0002,
]);

/** From the south-east along the Wolfartsweierer Straße, round the roundabout, on to the west. */
export const SOUTH_EAST_TO_WEST = new Float64Array([
  8.427081, 49.00024, 8.426959, 49.000355, 8.426602, 49.000751, 8.42619, 49.001226, 8.425928,
  49.001536, 8.425488, 49.002084, 8.42478, 49.0029, 8.424734, 49.002988, 8.424717, 49.003076,
  8.424721, 49.003119, 8.424747, 49.003205, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424464, 49.003516, 8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);

/** From the south-west up the Stuttgarter Straße, round the roundabout, on to the west. */
export const SOUTH_WEST_TO_WEST = new Float64Array([
  8.422144, 49.000752, 8.4223, 49.000827, 8.422722, 49.001056, 8.422816, 49.001108, 8.423035,
  49.001241, 8.423189, 49.001356, 8.423361, 49.001514, 8.423428, 49.001586, 8.42351, 49.001697,
  8.423583, 49.001807, 8.423708, 49.002024, 8.423857, 49.002335, 8.423927, 49.002502, 8.424031,
  49.002663, 8.424118, 49.002853, 8.42414, 49.002888, 8.424171, 49.002921, 8.424228, 49.002954,
  8.424561, 49.003074, 8.424737, 49.003171, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947, 49.003463, 8.423835,
  49.00346, 8.423774, 49.003467, 8.423726, 49.003478, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

### Layers

What the app draws besides the frame, which changes rarely: `background` under the frame, and `foreground` over it.

Under the traffic are the route of the loop that some of the vehicles drive and a work zone on the Ludwig-Erhard-Allee, given as GeoJSON, as a routing service returns them: a feature's `label` property picks its color. The zone is a polygon, filled as an area, a light tint without an outline. Over the traffic is a geofence round the roundabout, a dashed closed line. The background lies over the base map's areas and roads and under its labels; the foreground lies over everything.

Both take lines, polygons and points in their labels' colors, and GeoJSON. Give a new object when one changes.

The frame holds a grid too, as a sensor's occupancy grid: cells over a rectangle east of the roundabout, a pixel each, as opaque as its value in its label's color, a cell of 0 clear. Every frame gives the same `cells` array, so the map makes the grid's image once; give a new array for new cells.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/layers.dark.webp">
<img src="../images/map/layers.light.webp" alt="Map: Layers" width="900">
</picture>

<details>
<summary>Code</summary>

`6-layers.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import {
  NeatMap,
  type NeatMapFrame,
  type NeatMapGrid,
  type NeatMapLayer,
  type NeatMapPosition,
} from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { OSTRING, OSTRING_TILES } from './ostring';
import { trafficFrames } from './traffic';
import { LOOP } from './tracks';

/** A circle of `radius` m around `center`, as longitude, latitude pairs. */
function circle(center: NeatMapPosition, radius: number, points = 48): Float64Array {
  const lonLat = new Float64Array(2 * points);
  const perLon = metersPerLonDegree(center.lat);
  for (let i = 0; i < points; i++) {
    const angle = (2 * Math.PI * i) / points;
    lonLat[2 * i] = center.lon + (radius * Math.sin(angle)) / perLon;
    lonLat[2 * i + 1] = center.lat + (radius * Math.cos(angle)) / METERS_PER_DEGREE;
  }
  return lonLat;
}

/**
 * A made-up occupancy grid on the open ground east of the roundabout: 24 × 16 cells of 2 m, two
 * obstacles occupied (255), the cells around them uncertain (96), the rest clear (0).
 */
function occupancy(): NeatMapGrid {
  const columns = 24;
  const rows = 16;
  const size = 2;
  /** The obstacles' cells: their first and last column and row. */
  const obstacles = [
    { columns: [4, 9], rows: [4, 7] },
    { columns: [14, 20], rows: [10, 11] },
  ];
  const cells = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      // How many cells it lies outside the nearest obstacle, 0 inside one.
      const away = Math.min(
        ...obstacles.map((o) =>
          Math.max(
            o.columns[0] - column,
            column - o.columns[1],
            o.rows[0] - row,
            row - o.rows[1],
            0,
          ),
        ),
      );
      cells[row * columns + column] = away === 0 ? 255 : away === 1 ? 96 : 0;
    }
  }
  // Its middle 95 m east of the roundabout and 10 m south.
  const lon = OSTRING.lon + 95 / metersPerLonDegree(OSTRING.lat);
  const lat = OSTRING.lat - 10 / METERS_PER_DEGREE;
  const halfLon = (columns * size) / 2 / metersPerLonDegree(OSTRING.lat);
  const halfLat = (rows * size) / 2 / METERS_PER_DEGREE;
  return {
    label: 'occupancy',
    cells,
    columns,
    rows,
    bounds: {
      west: lon - halfLon,
      south: lat - halfLat,
      east: lon + halfLon,
      north: lat + halfLat,
    },
  };
}

/** The grid, made once: the frames share its cells, so the map draws its image once. */
const OCCUPANCY = occupancy();

/**
 * What a routing service returns, as GeoJSON: the route the loop's vehicles drive, one line string
 * with its end at its start, and a work zone on the Ludwig-Erhard-Allee, a polygon.
 */
const PLAN: NeatMapLayer = {
  geojson: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { label: 'route' },
        geometry: {
          type: 'LineString',
          coordinates: Array.from({ length: LOOP.length / 2 + 1 }, (_, i) => {
            const at = (2 * i) % LOOP.length;
            return [LOOP[at], LOOP[at + 1]];
          }),
        },
      },
      {
        type: 'Feature',
        properties: { label: 'work zone' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [8.42317, 49.003674],
              [8.422521, 49.003819],
              [8.422459, 49.0037],
              [8.423108, 49.003555],
              [8.42317, 49.003674],
            ],
          ],
        },
      },
    ],
  },
};

/** A geofence 60 m round the roundabout, dashed. */
const GEOFENCE: NeatMapLayer = {
  lines: [{ label: 'geofence', closed: true, style: 'dashed', lonLat: circle(OSTRING, 60) }],
};

@Component({
  selector: 'app-layers',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-layers.example.html',
  styleUrl: './map.example.css',
})
export class Layers {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  private readonly traffic = trafficFrames();
  protected readonly frame = computed((): NeatMapFrame => ({
    ...this.traffic(),
    grids: [OCCUPANCY],
  }));
  protected readonly plan = PLAN;
  protected readonly geofence = GEOFENCE;
}
```

`6-layers.example.html`

```html
<neat-map
  [tiles]="tiles"
  basemap="quiet"
  label="Traffic at the Ostring's roundabout, with a route, a work zone, a geofence and an occupancy grid"
  [center]="center"
  [zoom]="17"
  [frame]="frame()"
  [background]="plan"
  [foreground]="geofence"
/>
```

`geo.ts`

```ts
import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions near the Ostring in words and in meters, for the map's examples. The meters come from
 * a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "49.00327° N, 8.42432° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP, SOUTH_EAST_TO_WEST, SOUTH_WEST_TO_WEST, WEST_TO_SOUTH_EAST } from './tracks';

/*
 * Made-up traffic for the map's examples: 21 vehicles driving along real roads at the
 * Ostring's roundabout (`tracks.ts`). Each track's vehicles keep evenly apart and pass any point of
 * it once every `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same
 * moment draws the same frame, on every load and in every picture. Nothing here comes from a real
 * recording.
 */

/** Seconds between two vehicles of a track passing the same point; the scene repeats as often. */
export const HEADWAY = 17;

/**
 * How far ahead and behind a vehicle its heading looks along the road, m: a heading from the road's
 * course over that stretch turns smoothly through a corner instead of snapping at each point.
 */
const LOOK = 4;

/**
 * What a vehicle is: its label and its size, m. A car has no height: tilted, the map draws it as
 * its 3D model, which keeps its own proportions.
 */
interface Kind {
  readonly label: string;
  readonly length: number;
  readonly width: number;
  readonly height?: number;
}

const CAR: Kind = { label: 'car', length: 4.6, width: 1.9 };
const BUS: Kind = { label: 'bus', length: 12, width: 2.55, height: 3.2 };
const TRUCK: Kind = { label: 'truck', length: 9, width: 2.5, height: 3.6 };

/** A track and the vehicles on it. */
interface Fleet {
  /** The track: longitude, latitude pairs. */
  readonly lonLat: Float64Array;
  /** Whether its last point joins its first, so the vehicles go round; else they start again. */
  readonly closed: boolean;
  /** Its vehicles, in order along it. */
  readonly kinds: readonly Kind[];
  /**
   * Where the first vehicle is at time 0, as a share of the gap between two. Chosen so that
   * vehicles of tracks that share a road, or cross, keep at least 12 m apart.
   */
  readonly phase: number;
}

const FLEETS: readonly Fleet[] = [
  { lonLat: LOOP, closed: true, kinds: [CAR, CAR, TRUCK, CAR, CAR, CAR], phase: 0 },
  { lonLat: WEST_TO_SOUTH_EAST, closed: false, kinds: [CAR, BUS, CAR, CAR, CAR], phase: 0 },
  { lonLat: SOUTH_EAST_TO_WEST, closed: false, kinds: [CAR, CAR, CAR, TRUCK, CAR], phase: 0.667 },
  { lonLat: SOUTH_WEST_TO_WEST, closed: false, kinds: [CAR, CAR, BUS, CAR, CAR], phase: 0 },
];

/** A track measured: its points, and how far along it each one is, m. */
class Track {
  private readonly lonLat: Float64Array;
  private readonly closed: boolean;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the track's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array, closed: boolean) {
    // A closed track ends where it starts.
    this.lonLat = closed ? Float64Array.of(...lonLat, lonLat[0], lonLat[1]) : lonLat;
    this.closed = closed;
    this.perLon = metersPerLonDegree(lonLat[1]);
    const count = this.lonLat.length / 2;
    this.along = new Float64Array(count);
    for (let i = 1; i < count; i++) {
      const east = (this.lonLat[2 * i] - this.lonLat[2 * i - 2]) * this.perLon;
      const north = (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]) * METERS_PER_DEGREE;
      this.along[i] = this.along[i - 1] + Math.hypot(east, north);
    }
  }

  get length(): number {
    return this.along[this.along.length - 1];
  }

  /** Where `distance` m along the track lies on it, counted round from its start. */
  private onTrack(distance: number): number {
    return ((distance % this.length) + this.length) % this.length;
  }

  /** The point `distance` m along the track, counted round from its start. */
  at(distance: number): { lat: number; lon: number } {
    return this.point(this.onTrack(distance));
  }

  /**
   * The road's heading `distance` m along the track, degrees clockwise from north. On an open
   * track it looks no further than the track's ends, not round from one end to the other.
   */
  bearing(distance: number): number {
    const d = this.onTrack(distance);
    const behind = this.closed ? this.at(d - LOOK) : this.point(Math.max(d - LOOK, 0));
    const ahead = this.closed ? this.at(d + LOOK) : this.point(Math.min(d + LOOK, this.length));
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The point `d` m from the track's start, from 0 to its length. */
  private point(d: number): { lat: number; lon: number } {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < d) i++;
    const share = (d - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    const lon = this.lonLat[2 * i - 2] + share * (this.lonLat[2 * i] - this.lonLat[2 * i - 2]);
    const lat = this.lonLat[2 * i - 1] + share * (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]);
    return { lat, lon };
  }
}

/** A vehicle: what it is, its id, its track, where it is at time 0 and its speed, m/s. */
interface Vehicle {
  readonly id: string;
  readonly kind: Kind;
  readonly track: Track;
  readonly start: number;
  readonly speed: number;
}

/** The vehicles of every fleet, each known by its label and a number ("car 3"). */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  return FLEETS.flatMap(({ lonLat, closed, kinds, phase }) => {
    const track = new Track(lonLat, closed);
    const gap = track.length / kinds.length;
    return kinds.map((kind, i) => {
      const n = (counts.get(kind.label) ?? 0) + 1;
      counts.set(kind.label, n);
      return {
        id: `${kind.label} ${n}`,
        kind,
        track,
        start: (i + phase) * gap,
        speed: gap / HEADWAY,
      };
    });
  });
}

/** The traffic at any moment. */
export class Traffic {
  private readonly vehicles = vehicles();

  /** The frame `seconds` after the start: every vehicle moved on along its track. */
  frameAt(seconds: number): NeatMapFrame {
    const objects = this.vehicles.map(({ id, kind, track, start, speed }): NeatMapObject => {
      const distance = start + speed * seconds;
      return {
        id,
        label: kind.label,
        length: kind.length,
        width: kind.width,
        ...(kind.height === undefined ? {} : { height: kind.height }),
        ...track.at(distance),
        bearing: track.bearing(distance),
        text: `${Math.round(speed * 3.6)} km/h`,
      };
    });
    return { objects };
  }
}

/**
 * The traffic, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function trafficFrames(): Signal<NeatMapFrame> {
  const traffic = new Traffic();
  const started = performance.now();
  const frame = signal(traffic.frameAt(0));
  const timer = setInterval(
    () => frame.set(traffic.frameAt((performance.now() - started) / 1000)),
    50,
  );
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return frame.asReadonly();
}
```

`tracks.ts`

```ts
/*
 * Four tracks along the roads at the Ostring's roundabout in Karlsruhe, for the traffic of the
 * map's examples (`traffic.ts`): the lines OpenStreetMap draws the roads along, each way of a
 * divided road its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * They follow the roads of the showcase's own tiles (`public/map/karlsruhe-ostring.pmtiles`): taken
 * once from the tiles' `transportation` layer at zoom 16, along the roads' one-way directions as
 * OpenStreetMap has them, and thinned to the points that keep each line within 0.3 m of the road's.
 * Map data © OpenStreetMap contributors, under the Open Database License (ODbL).
 */

/**
 * A loop, back to where it starts: west along the Ludwig-Erhard-Allee, north into a side street,
 * east along the side streets of the block, and south down the Wolfartsweierer Straße to the
 * Ludwig-Erhard-Allee again, just west of the roundabout. The last point joins the first.
 */
export const LOOP = new Float64Array([
  8.421776, 49.003919, 8.421503, 49.003984, 8.42123, 49.004065, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418924, 49.004665, 8.418954, 49.004715, 8.419721, 49.005475, 8.419814,
  49.00542, 8.42041, 49.005155, 8.420919, 49.004896, 8.421151, 49.00479, 8.421447, 49.004699,
  8.421797, 49.004613, 8.4225, 49.004555, 8.422899, 49.004545, 8.423846, 49.004567, 8.424222,
  49.004572, 8.42431, 49.004569, 8.424312, 49.004034, 8.424285, 49.003786, 8.424238, 49.003745,
  8.424223, 49.003718, 8.4242, 49.003622, 8.424175, 49.003547, 8.424148, 49.003508, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036,
]);

/** From the west along the Ludwig-Erhard-Allee, past the roundabout, on to the south-east. */
export const WEST_TO_SOUTH_EAST = new Float64Array([
  8.417975, 49.004571, 8.418596, 49.004431, 8.419018, 49.004313, 8.41924, 49.004262, 8.419791,
  49.004142, 8.420421, 49.00403, 8.421544, 49.003769, 8.421975, 49.003657, 8.422359, 49.003566,
  8.423339, 49.003347, 8.423689, 49.003275, 8.42375, 49.003257, 8.423811, 49.003231, 8.423899,
  49.003184, 8.42405, 49.003068, 8.424102, 49.00304, 8.424152, 49.003019, 8.424298, 49.002979,
  8.424379, 49.002952, 8.424503, 49.0029, 8.424557, 49.002858, 8.424682, 49.002725, 8.426374,
  49.000793, 8.426416, 49.000743, 8.426523, 49.00059, 8.426629, 49.000466, 8.426783, 49.000303,
  8.426805, 49.0002,
]);

/** From the south-east along the Wolfartsweierer Straße, round the roundabout, on to the west. */
export const SOUTH_EAST_TO_WEST = new Float64Array([
  8.427081, 49.00024, 8.426959, 49.000355, 8.426602, 49.000751, 8.42619, 49.001226, 8.425928,
  49.001536, 8.425488, 49.002084, 8.42478, 49.0029, 8.424734, 49.002988, 8.424717, 49.003076,
  8.424721, 49.003119, 8.424747, 49.003205, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424464, 49.003516, 8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);

/** From the south-west up the Stuttgarter Straße, round the roundabout, on to the west. */
export const SOUTH_WEST_TO_WEST = new Float64Array([
  8.422144, 49.000752, 8.4223, 49.000827, 8.422722, 49.001056, 8.422816, 49.001108, 8.423035,
  49.001241, 8.423189, 49.001356, 8.423361, 49.001514, 8.423428, 49.001586, 8.42351, 49.001697,
  8.423583, 49.001807, 8.423708, 49.002024, 8.423857, 49.002335, 8.423927, 49.002502, 8.424031,
  49.002663, 8.424118, 49.002853, 8.42414, 49.002888, 8.424171, 49.002921, 8.424228, 49.002954,
  8.424561, 49.003074, 8.424737, 49.003171, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947, 49.003463, 8.423835,
  49.00346, 8.423774, 49.003467, 8.423726, 49.003478, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

### Interaction

The map tells the app what happens on it, and the app can set what it outlines.

The card beside it reads:

- `hovered`, the vehicle under the pointer, by its id;
- `activated`, what a click hit, and where;
- `pointerMove`, where the pointer is, in degrees.

Its list of the vehicles near the roundabout is bound to `hovered` both ways. Hover a vehicle on the map: its row is selected. Select a row, by a click or the arrow keys, and the map outlines its vehicle, until the pointer comes back over the map. On a touch screen, tap a vehicle on the map to read it out.

The traffic stands still here, so that a tap's readout stays on its vehicle: the map reads out what lies under the tap, and a vehicle driving on would leave it.

Each row's swatch is the color the map draws its label in, from the map's `colorOf`.

<details>
<summary>Code</summary>

`7-interaction.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatSwatch } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import {
  NeatMap,
  type NeatMapObjectId,
  type NeatMapPick,
  type NeatMapPosition,
} from '@sima-palette/ui/map';
import { NeatColumn, NeatSelectList } from '@sima-palette/ui/select-list';
import { degreesText, metersBetween } from './geo';
import { OSTRING, OSTRING_TILES } from './ostring';
import { Traffic } from './traffic';

/** The moment of the traffic the example shows, s: with nine vehicles near the roundabout. */
const MOMENT = 2;
/** How far from the roundabout a vehicle is listed, m. */
const NEAR = 150;
/** Whole meters from the roundabout to `position`. */
function fromRoundabout(position: NeatMapPosition): number {
  return Math.round(metersBetween(OSTRING, position));
}

/** A vehicle in the card's list: its id, its label and how far it is from the roundabout. */
interface Vehicle {
  readonly id: NeatMapObjectId;
  readonly label: string;
  readonly distance: number;
}

@Component({
  selector: 'app-interaction',
  imports: [NeatCard, NeatColumn, NeatMap, NeatSelectList, NeatSwatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-interaction.example.html',
  styleUrl: './map.example.css',
})
export class Interaction {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly frame = new Traffic().frameAt(MOMENT);
  protected readonly hovered = signal<NeatMapObjectId | null>(null);
  protected readonly picked = signal<NeatMapPick | null>(null);
  protected readonly pointer = signal<NeatMapPosition | null>(null);

  /** The vehicles near the roundabout, nearest first. */
  protected readonly near: readonly Vehicle[] = (this.frame.objects ?? [])
    .map((object) => ({
      id: object.id ?? '',
      label: object.label,
      distance: fromRoundabout(object),
    }))
    .filter((vehicle) => vehicle.distance <= NEAR)
    .sort((a, b) => a.distance - b.distance);
  protected readonly vehicleId = (vehicle: Vehicle) => vehicle.id;

  /** The row of the vehicle outlined, if it is listed. */
  protected readonly selectedVehicle = computed(
    () => this.near.find((vehicle) => vehicle.id === this.hovered()) ?? null,
  );

  protected readonly hoveredText = computed(() => {
    const id = this.hovered();
    const object = this.frame.objects?.find((candidate) => candidate.id === id);
    return object ? `${object.id}, ${fromRoundabout(object)} m from the roundabout` : 'Nothing';
  });

  protected readonly pickedText = computed(() => {
    const pick = this.picked();
    if (!pick) return 'None yet';
    const what = pick.object ? String(pick.id) : 'Nothing';
    return `${what}, at ${degreesText(pick)}`;
  });

  protected readonly pointerText = computed(() => {
    const position = this.pointer();
    return position ? degreesText(position) : 'Not over the map';
  });
}
```

`7-interaction.example.html`

```html
<div class="beside">
  <neat-map
    #map
    [tiles]="tiles"
    basemap="quiet"
    label="Traffic at the Ostring's roundabout, at one moment"
    [center]="center"
    [zoom]="17"
    [frame]="frame"
    [(hovered)]="hovered"
    (activated)="picked.set($event)"
    (pointerMove)="pointer.set($event)"
  />
  <neat-card title="What the map reports" subtitle="And what the app sets">
    <dl class="report">
      <dt>Hovered</dt>
      <dd>{{ hoveredText() }}</dd>
      <dt>Last click</dt>
      <dd>{{ pickedText() }}</dd>
      <dt>Pointer</dt>
      <dd>{{ pointerText() }}</dd>
    </dl>
    <div class="vehicles">
      <neat-select-list
        label="Vehicles near the roundabout"
        [items]="near"
        [trackBy]="vehicleId"
        [selected]="selectedVehicle()"
        (selectedChange)="hovered.set($event?.id ?? null)"
      >
        <ng-template neatColumn="vehicle" header="Vehicle" let-vehicle>
          <span class="vehicle">
            @if (map.colorOf(vehicle.label); as color) {
              <neat-swatch [color]="color" />
            }
            {{ vehicle.id }}
          </span>
        </ng-template>
        <ng-template
          neatColumn="distance"
          header="From the roundabout"
          width="10rem"
          align="end"
          let-vehicle
          >{{ vehicle.distance }} m</ng-template
        >
      </neat-select-list>
    </div>
  </neat-card>
</div>
```

`geo.ts`

```ts
import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions near the Ostring in words and in meters, for the map's examples. The meters come from
 * a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "49.00327° N, 8.42432° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP, SOUTH_EAST_TO_WEST, SOUTH_WEST_TO_WEST, WEST_TO_SOUTH_EAST } from './tracks';

/*
 * Made-up traffic for the map's examples: 21 vehicles driving along real roads at the
 * Ostring's roundabout (`tracks.ts`). Each track's vehicles keep evenly apart and pass any point of
 * it once every `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same
 * moment draws the same frame, on every load and in every picture. Nothing here comes from a real
 * recording.
 */

/** Seconds between two vehicles of a track passing the same point; the scene repeats as often. */
export const HEADWAY = 17;

/**
 * How far ahead and behind a vehicle its heading looks along the road, m: a heading from the road's
 * course over that stretch turns smoothly through a corner instead of snapping at each point.
 */
const LOOK = 4;

/**
 * What a vehicle is: its label and its size, m. A car has no height: tilted, the map draws it as
 * its 3D model, which keeps its own proportions.
 */
interface Kind {
  readonly label: string;
  readonly length: number;
  readonly width: number;
  readonly height?: number;
}

const CAR: Kind = { label: 'car', length: 4.6, width: 1.9 };
const BUS: Kind = { label: 'bus', length: 12, width: 2.55, height: 3.2 };
const TRUCK: Kind = { label: 'truck', length: 9, width: 2.5, height: 3.6 };

/** A track and the vehicles on it. */
interface Fleet {
  /** The track: longitude, latitude pairs. */
  readonly lonLat: Float64Array;
  /** Whether its last point joins its first, so the vehicles go round; else they start again. */
  readonly closed: boolean;
  /** Its vehicles, in order along it. */
  readonly kinds: readonly Kind[];
  /**
   * Where the first vehicle is at time 0, as a share of the gap between two. Chosen so that
   * vehicles of tracks that share a road, or cross, keep at least 12 m apart.
   */
  readonly phase: number;
}

const FLEETS: readonly Fleet[] = [
  { lonLat: LOOP, closed: true, kinds: [CAR, CAR, TRUCK, CAR, CAR, CAR], phase: 0 },
  { lonLat: WEST_TO_SOUTH_EAST, closed: false, kinds: [CAR, BUS, CAR, CAR, CAR], phase: 0 },
  { lonLat: SOUTH_EAST_TO_WEST, closed: false, kinds: [CAR, CAR, CAR, TRUCK, CAR], phase: 0.667 },
  { lonLat: SOUTH_WEST_TO_WEST, closed: false, kinds: [CAR, CAR, BUS, CAR, CAR], phase: 0 },
];

/** A track measured: its points, and how far along it each one is, m. */
class Track {
  private readonly lonLat: Float64Array;
  private readonly closed: boolean;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the track's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array, closed: boolean) {
    // A closed track ends where it starts.
    this.lonLat = closed ? Float64Array.of(...lonLat, lonLat[0], lonLat[1]) : lonLat;
    this.closed = closed;
    this.perLon = metersPerLonDegree(lonLat[1]);
    const count = this.lonLat.length / 2;
    this.along = new Float64Array(count);
    for (let i = 1; i < count; i++) {
      const east = (this.lonLat[2 * i] - this.lonLat[2 * i - 2]) * this.perLon;
      const north = (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]) * METERS_PER_DEGREE;
      this.along[i] = this.along[i - 1] + Math.hypot(east, north);
    }
  }

  get length(): number {
    return this.along[this.along.length - 1];
  }

  /** Where `distance` m along the track lies on it, counted round from its start. */
  private onTrack(distance: number): number {
    return ((distance % this.length) + this.length) % this.length;
  }

  /** The point `distance` m along the track, counted round from its start. */
  at(distance: number): { lat: number; lon: number } {
    return this.point(this.onTrack(distance));
  }

  /**
   * The road's heading `distance` m along the track, degrees clockwise from north. On an open
   * track it looks no further than the track's ends, not round from one end to the other.
   */
  bearing(distance: number): number {
    const d = this.onTrack(distance);
    const behind = this.closed ? this.at(d - LOOK) : this.point(Math.max(d - LOOK, 0));
    const ahead = this.closed ? this.at(d + LOOK) : this.point(Math.min(d + LOOK, this.length));
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The point `d` m from the track's start, from 0 to its length. */
  private point(d: number): { lat: number; lon: number } {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < d) i++;
    const share = (d - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    const lon = this.lonLat[2 * i - 2] + share * (this.lonLat[2 * i] - this.lonLat[2 * i - 2]);
    const lat = this.lonLat[2 * i - 1] + share * (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]);
    return { lat, lon };
  }
}

/** A vehicle: what it is, its id, its track, where it is at time 0 and its speed, m/s. */
interface Vehicle {
  readonly id: string;
  readonly kind: Kind;
  readonly track: Track;
  readonly start: number;
  readonly speed: number;
}

/** The vehicles of every fleet, each known by its label and a number ("car 3"). */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  return FLEETS.flatMap(({ lonLat, closed, kinds, phase }) => {
    const track = new Track(lonLat, closed);
    const gap = track.length / kinds.length;
    return kinds.map((kind, i) => {
      const n = (counts.get(kind.label) ?? 0) + 1;
      counts.set(kind.label, n);
      return {
        id: `${kind.label} ${n}`,
        kind,
        track,
        start: (i + phase) * gap,
        speed: gap / HEADWAY,
      };
    });
  });
}

/** The traffic at any moment. */
export class Traffic {
  private readonly vehicles = vehicles();

  /** The frame `seconds` after the start: every vehicle moved on along its track. */
  frameAt(seconds: number): NeatMapFrame {
    const objects = this.vehicles.map(({ id, kind, track, start, speed }): NeatMapObject => {
      const distance = start + speed * seconds;
      return {
        id,
        label: kind.label,
        length: kind.length,
        width: kind.width,
        ...(kind.height === undefined ? {} : { height: kind.height }),
        ...track.at(distance),
        bearing: track.bearing(distance),
        text: `${Math.round(speed * 3.6)} km/h`,
      };
    });
    return { objects };
  }
}

/**
 * The traffic, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function trafficFrames(): Signal<NeatMapFrame> {
  const traffic = new Traffic();
  const started = performance.now();
  const frame = signal(traffic.frameAt(0));
  const timer = setInterval(
    () => frame.set(traffic.frameAt((performance.now() - started) / 1000)),
    50,
  );
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return frame.asReadonly();
}
```

`tracks.ts`

```ts
/*
 * Four tracks along the roads at the Ostring's roundabout in Karlsruhe, for the traffic of the
 * map's examples (`traffic.ts`): the lines OpenStreetMap draws the roads along, each way of a
 * divided road its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * They follow the roads of the showcase's own tiles (`public/map/karlsruhe-ostring.pmtiles`): taken
 * once from the tiles' `transportation` layer at zoom 16, along the roads' one-way directions as
 * OpenStreetMap has them, and thinned to the points that keep each line within 0.3 m of the road's.
 * Map data © OpenStreetMap contributors, under the Open Database License (ODbL).
 */

/**
 * A loop, back to where it starts: west along the Ludwig-Erhard-Allee, north into a side street,
 * east along the side streets of the block, and south down the Wolfartsweierer Straße to the
 * Ludwig-Erhard-Allee again, just west of the roundabout. The last point joins the first.
 */
export const LOOP = new Float64Array([
  8.421776, 49.003919, 8.421503, 49.003984, 8.42123, 49.004065, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418924, 49.004665, 8.418954, 49.004715, 8.419721, 49.005475, 8.419814,
  49.00542, 8.42041, 49.005155, 8.420919, 49.004896, 8.421151, 49.00479, 8.421447, 49.004699,
  8.421797, 49.004613, 8.4225, 49.004555, 8.422899, 49.004545, 8.423846, 49.004567, 8.424222,
  49.004572, 8.42431, 49.004569, 8.424312, 49.004034, 8.424285, 49.003786, 8.424238, 49.003745,
  8.424223, 49.003718, 8.4242, 49.003622, 8.424175, 49.003547, 8.424148, 49.003508, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036,
]);

/** From the west along the Ludwig-Erhard-Allee, past the roundabout, on to the south-east. */
export const WEST_TO_SOUTH_EAST = new Float64Array([
  8.417975, 49.004571, 8.418596, 49.004431, 8.419018, 49.004313, 8.41924, 49.004262, 8.419791,
  49.004142, 8.420421, 49.00403, 8.421544, 49.003769, 8.421975, 49.003657, 8.422359, 49.003566,
  8.423339, 49.003347, 8.423689, 49.003275, 8.42375, 49.003257, 8.423811, 49.003231, 8.423899,
  49.003184, 8.42405, 49.003068, 8.424102, 49.00304, 8.424152, 49.003019, 8.424298, 49.002979,
  8.424379, 49.002952, 8.424503, 49.0029, 8.424557, 49.002858, 8.424682, 49.002725, 8.426374,
  49.000793, 8.426416, 49.000743, 8.426523, 49.00059, 8.426629, 49.000466, 8.426783, 49.000303,
  8.426805, 49.0002,
]);

/** From the south-east along the Wolfartsweierer Straße, round the roundabout, on to the west. */
export const SOUTH_EAST_TO_WEST = new Float64Array([
  8.427081, 49.00024, 8.426959, 49.000355, 8.426602, 49.000751, 8.42619, 49.001226, 8.425928,
  49.001536, 8.425488, 49.002084, 8.42478, 49.0029, 8.424734, 49.002988, 8.424717, 49.003076,
  8.424721, 49.003119, 8.424747, 49.003205, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424464, 49.003516, 8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);

/** From the south-west up the Stuttgarter Straße, round the roundabout, on to the west. */
export const SOUTH_WEST_TO_WEST = new Float64Array([
  8.422144, 49.000752, 8.4223, 49.000827, 8.422722, 49.001056, 8.422816, 49.001108, 8.423035,
  49.001241, 8.423189, 49.001356, 8.423361, 49.001514, 8.423428, 49.001586, 8.42351, 49.001697,
  8.423583, 49.001807, 8.423708, 49.002024, 8.423857, 49.002335, 8.423927, 49.002502, 8.424031,
  49.002663, 8.424118, 49.002853, 8.42414, 49.002888, 8.424171, 49.002921, 8.424228, 49.002954,
  8.424561, 49.003074, 8.424737, 49.003171, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947, 49.003463, 8.423835,
  49.00346, 8.423774, 49.003467, 8.423726, 49.003478, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/markers.dark.webp">
<img src="../images/map/markers.light.webp" alt="Map: Markers" width="900">
</picture>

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

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

### Follow

The camera follows a vehicle: `follow` names it, and the map keeps it in the middle, frame by frame, at the zoom it shows. With `followBearing` the map also turns with it, its heading up.

The vehicle is car 1, the first car on the loop round the block west of the roundabout: the one the map keeps in the middle.

Any move of the user's lets go: drag the map, and Follow car 1 is no longer pressed, since `follow` is a model that the map sets to null. Fit shows all the traffic with the map's `fit()`, which lets go too.

Turning with the car off turns the map back to north up: the map leaves its bearing where the car last headed, and the app sets `bearing` to 0.

Only the loop goes round. The other vehicles drive tracks with two ends and start again at the first, so after a fit they vanish at one end and come back at the other.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/follow.dark.webp">
<img src="../images/map/follow.light.webp" alt="Map: Follow" width="900">
</picture>

<details>
<summary>Code</summary>

`9-follow.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatMap, type NeatMapObjectId } from '@sima-palette/ui/map';
import { OSTRING, OSTRING_AREA, OSTRING_TILES, OSTRING_ZOOMS } from './ostring';
import { trafficFrames } from './traffic';

/** The vehicle the example follows: the first on the loop round the roundabout and a block. */
const CAR: NeatMapObjectId = 'car 1';

@Component({
  selector: 'app-follow',
  imports: [NeatButton, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './9-follow.example.html',
  styleUrl: './map.example.css',
})
export class Follow {
  protected readonly tiles = OSTRING_TILES;
  protected readonly area = OSTRING_AREA;
  protected readonly zooms = OSTRING_ZOOMS;
  protected readonly frame = trafficFrames();

  protected readonly center = signal(OSTRING);
  protected readonly zoom = signal(17.5);
  protected readonly bearing = signal(0);
  protected readonly follow = signal<NeatMapObjectId | null>(CAR);
  protected readonly turn = signal(false);

  protected toggleFollow(): void {
    this.follow.update((id) => (id === null ? CAR : null));
  }

  protected toggleTurn(): void {
    this.turn.update((on) => !on);
    if (!this.turn()) this.bearing.set(0);
  }
}
```

`9-follow.example.html`

```html
<div class="follow">
  <div class="actions">
    <button
      neatButton
      type="button"
      variant="outlined"
      size="small"
      [pressed]="follow() !== null"
      (click)="toggleFollow()"
    >
      Follow car 1
    </button>
    <button
      neatButton
      type="button"
      variant="outlined"
      size="small"
      [pressed]="turn()"
      (click)="toggleTurn()"
    >
      Turn with it
    </button>
    <button neatButton type="button" variant="text" size="small" (click)="map.fit()">Fit</button>
  </div>
  <neat-map
    #map
    [tiles]="tiles"
    basemap="quiet"
    label="Car 1 on its way round the Ostring"
    [(center)]="center"
    [(zoom)]="zoom"
    [(bearing)]="bearing"
    [zoomExtent]="zooms"
    [panBounds]="area"
    [frame]="frame()"
    [(follow)]="follow"
    [followBearing]="turn()"
    interactive
  />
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

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP, SOUTH_EAST_TO_WEST, SOUTH_WEST_TO_WEST, WEST_TO_SOUTH_EAST } from './tracks';

/*
 * Made-up traffic for the map's examples: 21 vehicles driving along real roads at the
 * Ostring's roundabout (`tracks.ts`). Each track's vehicles keep evenly apart and pass any point of
 * it once every `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same
 * moment draws the same frame, on every load and in every picture. Nothing here comes from a real
 * recording.
 */

/** Seconds between two vehicles of a track passing the same point; the scene repeats as often. */
export const HEADWAY = 17;

/**
 * How far ahead and behind a vehicle its heading looks along the road, m: a heading from the road's
 * course over that stretch turns smoothly through a corner instead of snapping at each point.
 */
const LOOK = 4;

/**
 * What a vehicle is: its label and its size, m. A car has no height: tilted, the map draws it as
 * its 3D model, which keeps its own proportions.
 */
interface Kind {
  readonly label: string;
  readonly length: number;
  readonly width: number;
  readonly height?: number;
}

const CAR: Kind = { label: 'car', length: 4.6, width: 1.9 };
const BUS: Kind = { label: 'bus', length: 12, width: 2.55, height: 3.2 };
const TRUCK: Kind = { label: 'truck', length: 9, width: 2.5, height: 3.6 };

/** A track and the vehicles on it. */
interface Fleet {
  /** The track: longitude, latitude pairs. */
  readonly lonLat: Float64Array;
  /** Whether its last point joins its first, so the vehicles go round; else they start again. */
  readonly closed: boolean;
  /** Its vehicles, in order along it. */
  readonly kinds: readonly Kind[];
  /**
   * Where the first vehicle is at time 0, as a share of the gap between two. Chosen so that
   * vehicles of tracks that share a road, or cross, keep at least 12 m apart.
   */
  readonly phase: number;
}

const FLEETS: readonly Fleet[] = [
  { lonLat: LOOP, closed: true, kinds: [CAR, CAR, TRUCK, CAR, CAR, CAR], phase: 0 },
  { lonLat: WEST_TO_SOUTH_EAST, closed: false, kinds: [CAR, BUS, CAR, CAR, CAR], phase: 0 },
  { lonLat: SOUTH_EAST_TO_WEST, closed: false, kinds: [CAR, CAR, CAR, TRUCK, CAR], phase: 0.667 },
  { lonLat: SOUTH_WEST_TO_WEST, closed: false, kinds: [CAR, CAR, BUS, CAR, CAR], phase: 0 },
];

/** A track measured: its points, and how far along it each one is, m. */
class Track {
  private readonly lonLat: Float64Array;
  private readonly closed: boolean;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the track's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array, closed: boolean) {
    // A closed track ends where it starts.
    this.lonLat = closed ? Float64Array.of(...lonLat, lonLat[0], lonLat[1]) : lonLat;
    this.closed = closed;
    this.perLon = metersPerLonDegree(lonLat[1]);
    const count = this.lonLat.length / 2;
    this.along = new Float64Array(count);
    for (let i = 1; i < count; i++) {
      const east = (this.lonLat[2 * i] - this.lonLat[2 * i - 2]) * this.perLon;
      const north = (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]) * METERS_PER_DEGREE;
      this.along[i] = this.along[i - 1] + Math.hypot(east, north);
    }
  }

  get length(): number {
    return this.along[this.along.length - 1];
  }

  /** Where `distance` m along the track lies on it, counted round from its start. */
  private onTrack(distance: number): number {
    return ((distance % this.length) + this.length) % this.length;
  }

  /** The point `distance` m along the track, counted round from its start. */
  at(distance: number): { lat: number; lon: number } {
    return this.point(this.onTrack(distance));
  }

  /**
   * The road's heading `distance` m along the track, degrees clockwise from north. On an open
   * track it looks no further than the track's ends, not round from one end to the other.
   */
  bearing(distance: number): number {
    const d = this.onTrack(distance);
    const behind = this.closed ? this.at(d - LOOK) : this.point(Math.max(d - LOOK, 0));
    const ahead = this.closed ? this.at(d + LOOK) : this.point(Math.min(d + LOOK, this.length));
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The point `d` m from the track's start, from 0 to its length. */
  private point(d: number): { lat: number; lon: number } {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < d) i++;
    const share = (d - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    const lon = this.lonLat[2 * i - 2] + share * (this.lonLat[2 * i] - this.lonLat[2 * i - 2]);
    const lat = this.lonLat[2 * i - 1] + share * (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]);
    return { lat, lon };
  }
}

/** A vehicle: what it is, its id, its track, where it is at time 0 and its speed, m/s. */
interface Vehicle {
  readonly id: string;
  readonly kind: Kind;
  readonly track: Track;
  readonly start: number;
  readonly speed: number;
}

/** The vehicles of every fleet, each known by its label and a number ("car 3"). */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  return FLEETS.flatMap(({ lonLat, closed, kinds, phase }) => {
    const track = new Track(lonLat, closed);
    const gap = track.length / kinds.length;
    return kinds.map((kind, i) => {
      const n = (counts.get(kind.label) ?? 0) + 1;
      counts.set(kind.label, n);
      return {
        id: `${kind.label} ${n}`,
        kind,
        track,
        start: (i + phase) * gap,
        speed: gap / HEADWAY,
      };
    });
  });
}

/** The traffic at any moment. */
export class Traffic {
  private readonly vehicles = vehicles();

  /** The frame `seconds` after the start: every vehicle moved on along its track. */
  frameAt(seconds: number): NeatMapFrame {
    const objects = this.vehicles.map(({ id, kind, track, start, speed }): NeatMapObject => {
      const distance = start + speed * seconds;
      return {
        id,
        label: kind.label,
        length: kind.length,
        width: kind.width,
        ...(kind.height === undefined ? {} : { height: kind.height }),
        ...track.at(distance),
        bearing: track.bearing(distance),
        text: `${Math.round(speed * 3.6)} km/h`,
      };
    });
    return { objects };
  }
}

/**
 * The traffic, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function trafficFrames(): Signal<NeatMapFrame> {
  const traffic = new Traffic();
  const started = performance.now();
  const frame = signal(traffic.frameAt(0));
  const timer = setInterval(
    () => frame.set(traffic.frameAt((performance.now() - started) / 1000)),
    50,
  );
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return frame.asReadonly();
}
```

`geo.ts`

```ts
import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions near the Ostring in words and in meters, for the map's examples. The meters come from
 * a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "49.00327° N, 8.42432° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * Four tracks along the roads at the Ostring's roundabout in Karlsruhe, for the traffic of the
 * map's examples (`traffic.ts`): the lines OpenStreetMap draws the roads along, each way of a
 * divided road its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * They follow the roads of the showcase's own tiles (`public/map/karlsruhe-ostring.pmtiles`): taken
 * once from the tiles' `transportation` layer at zoom 16, along the roads' one-way directions as
 * OpenStreetMap has them, and thinned to the points that keep each line within 0.3 m of the road's.
 * Map data © OpenStreetMap contributors, under the Open Database License (ODbL).
 */

/**
 * A loop, back to where it starts: west along the Ludwig-Erhard-Allee, north into a side street,
 * east along the side streets of the block, and south down the Wolfartsweierer Straße to the
 * Ludwig-Erhard-Allee again, just west of the roundabout. The last point joins the first.
 */
export const LOOP = new Float64Array([
  8.421776, 49.003919, 8.421503, 49.003984, 8.42123, 49.004065, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418924, 49.004665, 8.418954, 49.004715, 8.419721, 49.005475, 8.419814,
  49.00542, 8.42041, 49.005155, 8.420919, 49.004896, 8.421151, 49.00479, 8.421447, 49.004699,
  8.421797, 49.004613, 8.4225, 49.004555, 8.422899, 49.004545, 8.423846, 49.004567, 8.424222,
  49.004572, 8.42431, 49.004569, 8.424312, 49.004034, 8.424285, 49.003786, 8.424238, 49.003745,
  8.424223, 49.003718, 8.4242, 49.003622, 8.424175, 49.003547, 8.424148, 49.003508, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036,
]);

/** From the west along the Ludwig-Erhard-Allee, past the roundabout, on to the south-east. */
export const WEST_TO_SOUTH_EAST = new Float64Array([
  8.417975, 49.004571, 8.418596, 49.004431, 8.419018, 49.004313, 8.41924, 49.004262, 8.419791,
  49.004142, 8.420421, 49.00403, 8.421544, 49.003769, 8.421975, 49.003657, 8.422359, 49.003566,
  8.423339, 49.003347, 8.423689, 49.003275, 8.42375, 49.003257, 8.423811, 49.003231, 8.423899,
  49.003184, 8.42405, 49.003068, 8.424102, 49.00304, 8.424152, 49.003019, 8.424298, 49.002979,
  8.424379, 49.002952, 8.424503, 49.0029, 8.424557, 49.002858, 8.424682, 49.002725, 8.426374,
  49.000793, 8.426416, 49.000743, 8.426523, 49.00059, 8.426629, 49.000466, 8.426783, 49.000303,
  8.426805, 49.0002,
]);

/** From the south-east along the Wolfartsweierer Straße, round the roundabout, on to the west. */
export const SOUTH_EAST_TO_WEST = new Float64Array([
  8.427081, 49.00024, 8.426959, 49.000355, 8.426602, 49.000751, 8.42619, 49.001226, 8.425928,
  49.001536, 8.425488, 49.002084, 8.42478, 49.0029, 8.424734, 49.002988, 8.424717, 49.003076,
  8.424721, 49.003119, 8.424747, 49.003205, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424464, 49.003516, 8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);

/** From the south-west up the Stuttgarter Straße, round the roundabout, on to the west. */
export const SOUTH_WEST_TO_WEST = new Float64Array([
  8.422144, 49.000752, 8.4223, 49.000827, 8.422722, 49.001056, 8.422816, 49.001108, 8.423035,
  49.001241, 8.423189, 49.001356, 8.423361, 49.001514, 8.423428, 49.001586, 8.42351, 49.001697,
  8.423583, 49.001807, 8.423708, 49.002024, 8.423857, 49.002335, 8.423927, 49.002502, 8.424031,
  49.002663, 8.424118, 49.002853, 8.42414, 49.002888, 8.424171, 49.002921, 8.424228, 49.002954,
  8.424561, 49.003074, 8.424737, 49.003171, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947, 49.003463, 8.423835,
  49.00346, 8.423774, 49.003467, 8.423726, 49.003478, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

### Driving in 3D

The map in 3D. Tilted, with `pitch` above 0, it draws each object of the frame standing up, and the buildings rise to their heights from the tiles. Here the camera is tilted 60° and drives behind car 1 through the traffic at the Ostring, turning with it (`follow` and `followBearing`).

`models` gives a label a 3D model, a glTF file: here `car` is the sedan the map's assets hold, [`NEAT_MAP_SEDAN`](../components/map.md#neat_map_sedan), stretched to each car's `length` and `width`, and a label of the app's own would name its own file. Every other label is a box, as tall as the object's `height` (the buses and trucks here give theirs), else 1.5 m. Each is drawn see-through in its label's color, with its edges.

At `pitch` 0 the map is flat, and nothing of 3D is drawn or loaded: the first tilt loads it, and until it is there the objects lie on the ground as on a flat map.

Hover a vehicle to read it out. On a touch screen, tap it.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/map/driving-in-3d.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/map/driving-in-3d.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/map/driving-in-3d.dark.animated.webp">
<img src="../images/map/driving-in-3d.light.animated.webp" alt="Map: Driving in 3D" width="900">
</picture>

<details>
<summary>Code</summary>

`10-driving-in-3d.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NEAT_MAP_SEDAN,
  NeatMap,
  type NeatMapModels,
  type NeatMapObjectId,
} from '@sima-palette/ui/map';
import { OSTRING, OSTRING_TILES } from './ostring';
import { trafficFrames } from './traffic';

/** The vehicle the camera drives behind: the first car on the loop round the block. */
const CAR: NeatMapObjectId = 'car 1';

@Component({
  selector: 'app-driving-in-3d',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './10-driving-in-3d.example.html',
  styleUrl: './driving-in-3d.example.css',
})
export class DrivingIn3D {
  protected readonly tiles = OSTRING_TILES;
  protected readonly center = OSTRING;
  protected readonly car = CAR;
  protected readonly models: NeatMapModels = { car: NEAT_MAP_SEDAN };
  protected readonly frame = trafficFrames();
}
```

`10-driving-in-3d.example.html`

```html
<neat-map
  [tiles]="tiles"
  basemap="quiet"
  label="Car 1 driving round the Ostring, in 3D"
  [center]="center"
  [zoom]="18"
  [pitch]="60"
  [frame]="frame()"
  [models]="models"
  [follow]="car"
  followBearing
/>
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP, SOUTH_EAST_TO_WEST, SOUTH_WEST_TO_WEST, WEST_TO_SOUTH_EAST } from './tracks';

/*
 * Made-up traffic for the map's examples: 21 vehicles driving along real roads at the
 * Ostring's roundabout (`tracks.ts`). Each track's vehicles keep evenly apart and pass any point of
 * it once every `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same
 * moment draws the same frame, on every load and in every picture. Nothing here comes from a real
 * recording.
 */

/** Seconds between two vehicles of a track passing the same point; the scene repeats as often. */
export const HEADWAY = 17;

/**
 * How far ahead and behind a vehicle its heading looks along the road, m: a heading from the road's
 * course over that stretch turns smoothly through a corner instead of snapping at each point.
 */
const LOOK = 4;

/**
 * What a vehicle is: its label and its size, m. A car has no height: tilted, the map draws it as
 * its 3D model, which keeps its own proportions.
 */
interface Kind {
  readonly label: string;
  readonly length: number;
  readonly width: number;
  readonly height?: number;
}

const CAR: Kind = { label: 'car', length: 4.6, width: 1.9 };
const BUS: Kind = { label: 'bus', length: 12, width: 2.55, height: 3.2 };
const TRUCK: Kind = { label: 'truck', length: 9, width: 2.5, height: 3.6 };

/** A track and the vehicles on it. */
interface Fleet {
  /** The track: longitude, latitude pairs. */
  readonly lonLat: Float64Array;
  /** Whether its last point joins its first, so the vehicles go round; else they start again. */
  readonly closed: boolean;
  /** Its vehicles, in order along it. */
  readonly kinds: readonly Kind[];
  /**
   * Where the first vehicle is at time 0, as a share of the gap between two. Chosen so that
   * vehicles of tracks that share a road, or cross, keep at least 12 m apart.
   */
  readonly phase: number;
}

const FLEETS: readonly Fleet[] = [
  { lonLat: LOOP, closed: true, kinds: [CAR, CAR, TRUCK, CAR, CAR, CAR], phase: 0 },
  { lonLat: WEST_TO_SOUTH_EAST, closed: false, kinds: [CAR, BUS, CAR, CAR, CAR], phase: 0 },
  { lonLat: SOUTH_EAST_TO_WEST, closed: false, kinds: [CAR, CAR, CAR, TRUCK, CAR], phase: 0.667 },
  { lonLat: SOUTH_WEST_TO_WEST, closed: false, kinds: [CAR, CAR, BUS, CAR, CAR], phase: 0 },
];

/** A track measured: its points, and how far along it each one is, m. */
class Track {
  private readonly lonLat: Float64Array;
  private readonly closed: boolean;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the track's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array, closed: boolean) {
    // A closed track ends where it starts.
    this.lonLat = closed ? Float64Array.of(...lonLat, lonLat[0], lonLat[1]) : lonLat;
    this.closed = closed;
    this.perLon = metersPerLonDegree(lonLat[1]);
    const count = this.lonLat.length / 2;
    this.along = new Float64Array(count);
    for (let i = 1; i < count; i++) {
      const east = (this.lonLat[2 * i] - this.lonLat[2 * i - 2]) * this.perLon;
      const north = (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]) * METERS_PER_DEGREE;
      this.along[i] = this.along[i - 1] + Math.hypot(east, north);
    }
  }

  get length(): number {
    return this.along[this.along.length - 1];
  }

  /** Where `distance` m along the track lies on it, counted round from its start. */
  private onTrack(distance: number): number {
    return ((distance % this.length) + this.length) % this.length;
  }

  /** The point `distance` m along the track, counted round from its start. */
  at(distance: number): { lat: number; lon: number } {
    return this.point(this.onTrack(distance));
  }

  /**
   * The road's heading `distance` m along the track, degrees clockwise from north. On an open
   * track it looks no further than the track's ends, not round from one end to the other.
   */
  bearing(distance: number): number {
    const d = this.onTrack(distance);
    const behind = this.closed ? this.at(d - LOOK) : this.point(Math.max(d - LOOK, 0));
    const ahead = this.closed ? this.at(d + LOOK) : this.point(Math.min(d + LOOK, this.length));
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The point `d` m from the track's start, from 0 to its length. */
  private point(d: number): { lat: number; lon: number } {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < d) i++;
    const share = (d - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    const lon = this.lonLat[2 * i - 2] + share * (this.lonLat[2 * i] - this.lonLat[2 * i - 2]);
    const lat = this.lonLat[2 * i - 1] + share * (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]);
    return { lat, lon };
  }
}

/** A vehicle: what it is, its id, its track, where it is at time 0 and its speed, m/s. */
interface Vehicle {
  readonly id: string;
  readonly kind: Kind;
  readonly track: Track;
  readonly start: number;
  readonly speed: number;
}

/** The vehicles of every fleet, each known by its label and a number ("car 3"). */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  return FLEETS.flatMap(({ lonLat, closed, kinds, phase }) => {
    const track = new Track(lonLat, closed);
    const gap = track.length / kinds.length;
    return kinds.map((kind, i) => {
      const n = (counts.get(kind.label) ?? 0) + 1;
      counts.set(kind.label, n);
      return {
        id: `${kind.label} ${n}`,
        kind,
        track,
        start: (i + phase) * gap,
        speed: gap / HEADWAY,
      };
    });
  });
}

/** The traffic at any moment. */
export class Traffic {
  private readonly vehicles = vehicles();

  /** The frame `seconds` after the start: every vehicle moved on along its track. */
  frameAt(seconds: number): NeatMapFrame {
    const objects = this.vehicles.map(({ id, kind, track, start, speed }): NeatMapObject => {
      const distance = start + speed * seconds;
      return {
        id,
        label: kind.label,
        length: kind.length,
        width: kind.width,
        ...(kind.height === undefined ? {} : { height: kind.height }),
        ...track.at(distance),
        bearing: track.bearing(distance),
        text: `${Math.round(speed * 3.6)} km/h`,
      };
    });
    return { objects };
  }
}

/**
 * The traffic, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function trafficFrames(): Signal<NeatMapFrame> {
  const traffic = new Traffic();
  const started = performance.now();
  const frame = signal(traffic.frameAt(0));
  const timer = setInterval(
    () => frame.set(traffic.frameAt((performance.now() - started) / 1000)),
    50,
  );
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return frame.asReadonly();
}
```

`geo.ts`

```ts
import type { NeatMapPosition } from '@sima-palette/ui/map';

/*
 * Positions near the Ostring in words and in meters, for the map's examples. The meters come from
 * a flat approximation of the earth around a position, close enough for a few kilometers.
 */

/** Meters per degree of latitude: the earth's mean radius in meters, times π / 180. */
export const METERS_PER_DEGREE = 111_195;

/** Meters per degree of longitude at the latitude `lat`. */
export function metersPerLonDegree(lat: number): number {
  return METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
}

/** Meters from `a` to `b`. */
export function metersBetween(a: NeatMapPosition, b: NeatMapPosition): number {
  const east = (b.lon - a.lon) * metersPerLonDegree(a.lat);
  return Math.hypot(east, (b.lat - a.lat) * METERS_PER_DEGREE);
}

/** A position in words, to five decimals (about a meter): "49.00327° N, 8.42432° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * Four tracks along the roads at the Ostring's roundabout in Karlsruhe, for the traffic of the
 * map's examples (`traffic.ts`): the lines OpenStreetMap draws the roads along, each way of a
 * divided road its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * They follow the roads of the showcase's own tiles (`public/map/karlsruhe-ostring.pmtiles`): taken
 * once from the tiles' `transportation` layer at zoom 16, along the roads' one-way directions as
 * OpenStreetMap has them, and thinned to the points that keep each line within 0.3 m of the road's.
 * Map data © OpenStreetMap contributors, under the Open Database License (ODbL).
 */

/**
 * A loop, back to where it starts: west along the Ludwig-Erhard-Allee, north into a side street,
 * east along the side streets of the block, and south down the Wolfartsweierer Straße to the
 * Ludwig-Erhard-Allee again, just west of the roundabout. The last point joins the first.
 */
export const LOOP = new Float64Array([
  8.421776, 49.003919, 8.421503, 49.003984, 8.42123, 49.004065, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418924, 49.004665, 8.418954, 49.004715, 8.419721, 49.005475, 8.419814,
  49.00542, 8.42041, 49.005155, 8.420919, 49.004896, 8.421151, 49.00479, 8.421447, 49.004699,
  8.421797, 49.004613, 8.4225, 49.004555, 8.422899, 49.004545, 8.423846, 49.004567, 8.424222,
  49.004572, 8.42431, 49.004569, 8.424312, 49.004034, 8.424285, 49.003786, 8.424238, 49.003745,
  8.424223, 49.003718, 8.4242, 49.003622, 8.424175, 49.003547, 8.424148, 49.003508, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036,
]);

/** From the west along the Ludwig-Erhard-Allee, past the roundabout, on to the south-east. */
export const WEST_TO_SOUTH_EAST = new Float64Array([
  8.417975, 49.004571, 8.418596, 49.004431, 8.419018, 49.004313, 8.41924, 49.004262, 8.419791,
  49.004142, 8.420421, 49.00403, 8.421544, 49.003769, 8.421975, 49.003657, 8.422359, 49.003566,
  8.423339, 49.003347, 8.423689, 49.003275, 8.42375, 49.003257, 8.423811, 49.003231, 8.423899,
  49.003184, 8.42405, 49.003068, 8.424102, 49.00304, 8.424152, 49.003019, 8.424298, 49.002979,
  8.424379, 49.002952, 8.424503, 49.0029, 8.424557, 49.002858, 8.424682, 49.002725, 8.426374,
  49.000793, 8.426416, 49.000743, 8.426523, 49.00059, 8.426629, 49.000466, 8.426783, 49.000303,
  8.426805, 49.0002,
]);

/** From the south-east along the Wolfartsweierer Straße, round the roundabout, on to the west. */
export const SOUTH_EAST_TO_WEST = new Float64Array([
  8.427081, 49.00024, 8.426959, 49.000355, 8.426602, 49.000751, 8.42619, 49.001226, 8.425928,
  49.001536, 8.425488, 49.002084, 8.42478, 49.0029, 8.424734, 49.002988, 8.424717, 49.003076,
  8.424721, 49.003119, 8.424747, 49.003205, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424464, 49.003516, 8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947,
  49.003463, 8.423853, 49.003459, 8.423774, 49.003467, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);

/** From the south-west up the Stuttgarter Straße, round the roundabout, on to the west. */
export const SOUTH_WEST_TO_WEST = new Float64Array([
  8.422144, 49.000752, 8.4223, 49.000827, 8.422722, 49.001056, 8.422816, 49.001108, 8.423035,
  49.001241, 8.423189, 49.001356, 8.423361, 49.001514, 8.423428, 49.001586, 8.42351, 49.001697,
  8.423583, 49.001807, 8.423708, 49.002024, 8.423857, 49.002335, 8.423927, 49.002502, 8.424031,
  49.002663, 8.424118, 49.002853, 8.42414, 49.002888, 8.424171, 49.002921, 8.424228, 49.002954,
  8.424561, 49.003074, 8.424737, 49.003171, 8.424755, 49.003257, 8.424751, 49.003288, 8.424717,
  49.003366, 8.424698, 49.003392, 8.424674, 49.003418, 8.424604, 49.003467, 8.424537, 49.003496,
  8.424403, 49.00353, 8.424338, 49.003535, 8.424242, 49.003528, 8.423947, 49.003463, 8.423835,
  49.00346, 8.423774, 49.003467, 8.423726, 49.003478, 8.423204, 49.0036, 8.421644, 49.003948,
  8.421417, 49.004007, 8.42123, 49.004065, 8.420888, 49.004145, 8.420532, 49.004223, 8.419938,
  49.004321, 8.419725, 49.004371, 8.419681, 49.004425, 8.419604, 49.00449, 8.419543, 49.004519,
  8.419085, 49.004621, 8.418739, 49.00471, 8.418543, 49.004748, 8.418352, 49.004796,
]);
```

`driving-in-3d.example.css`

```css
/* The map has no height of its own: a view from behind a car, wide and low as a windshield. */
neat-map {
  height: 20rem;
}
```

</details>

### Own tiles with extras

The map's extras west of the Ostring at zoom 18: single trees, hedges, fences and walls, drawn under the roads from tiles of their own, `extras`.

The showcase cut them from the same OpenStreetMap extract as its base map, with the kit's Planetiler profile (`planetiler/neat-map-extras.yml` in the package); [`NeatMap`](../components/map.md#neatmap) says how.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/own-tiles-with-extras.dark.webp">
<img src="../images/map/own-tiles-with-extras.light.webp" alt="Map: Own tiles with extras" width="900">
</picture>

<details>
<summary>Code</summary>

`11-own-tiles-with-extras.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap } from '@sima-palette/ui/map';
import { OSTRING_EXTRAS, OSTRING_TILES } from './ostring';

@Component({
  selector: 'app-own-tiles-with-extras',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './11-own-tiles-with-extras.example.html',
  styleUrl: './map.example.css',
})
export class OwnTilesWithExtras {
  protected readonly tiles = OSTRING_TILES;
  protected readonly extras = OSTRING_EXTRAS;
  protected readonly center = { lat: 49.00297, lon: 8.41628 };
}
```

`11-own-tiles-with-extras.example.html`

```html
<neat-map
  [tiles]="tiles"
  [extras]="extras"
  label="Trees, hedges and fences west of the Ostring in Karlsruhe"
  [center]="center"
  [zoom]="18"
/>
```

`ostring.ts`

```ts
import type { NeatMapBounds, NeatMapTiles } from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: about 2 km × 2 km around the Ostring in Karlsruhe, zoom 12 to 16. The
 * address is relative, so it holds wherever the app is served from.
 */
export const OSTRING_TILES: NeatMapTiles = 'map/karlsruhe-ostring.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const OSTRING_EXTRAS: NeatMapTiles = 'map/karlsruhe-ostring-extras.pmtiles';

/** The Ostring's roundabout, in the middle of the tiles. */
export const OSTRING = { lat: 49.003269, lon: 8.424319 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const OSTRING_AREA: NeatMapBounds = {
  west: 8.4106,
  south: 48.9943,
  east: 8.438,
  north: 49.0123,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const OSTRING_ZOOMS: readonly [min: number, max: number] = [16, 19];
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
.beside {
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

/* A vehicle's swatch before its id, as in a legend. */
.vehicle {
  display: inline-flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/* The list fills its container, so the example gives it a height. */
.vehicles {
  height: 16rem;
}

/* The buttons above the map they drive. */
.follow {
  display: grid;
  gap: var(--neat-space-3);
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

`basemap` is how much of the base map shows: `full`, `quiet` (paler, major labels only, so the app's data stands out) or `none`. `extras` adds the details OpenFreeMap's and other tiles in the OpenMapTiles schema leave out (single trees, tree rows, hedges, fences, walls), from tiles the app cuts with the kit's profile (below), drawn in `full` and `quiet`.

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

`follow` keeps an object in the middle of the map, frame by frame, and with `followBearing` turns the map with it, its heading up. Any move of the user's (a drag, a zoom by wheel, pinch or key, a turn or a tilt) lets go of it, and so does `fit()`, which frames all the data. Followed with `followBearing` on a tilted map, the camera drives along in 3D behind the object.

The app serves the map's assets: the label fonts and MapLibre's worker, the part of MapLibre that reads the tiles. Copy the package's `assets/neat-map` folder to `neat-map/`, where `assets` looks by default, with this entry in the build's `assets` in `angular.json`. Without it the map draws its background and nothing else.

```json
{
  "glob": "**",
  "input": "node_modules/@sima-palette/ui/assets/neat-map",
  "output": "neat-map"
}
```

An app that serves the folder elsewhere gives its address in `assets`. Its server must serve the worker's `.mjs` file as JavaScript (`text/javascript`): a browser starts no module worker sent as anything else, `application/octet-stream` included.

Tilted (`pitch` above 0), the map is in 3D: the frame's objects are drawn as 3D models or boxes in their label's color, and the buildings of the `full` and `quiet` looks stand up, solid by default, hiding what is behind them, or with `buildings` set to `see-through` letting it show faintly. The objects' headings and the hover outline stay on the ground. `models` says which 3D model a label gets, any other label being a box; the map's assets hold a sedan, [`NEAT_MAP_SEDAN`](../components/map.md#neat_map_sedan). The 3D drawing loads on the first tilt, so a flat map carries none of it. Where it cannot draw on the browser's WebGL (it needs WebGL 2), the objects stay as a flat map draws them, said once in dev mode.

**Own tiles.** An app cuts its own tiles with Planetiler (onthegomap/planetiler on GitHub; with Homebrew, or its jar as `java -jar planetiler.jar` with Java 25) from an OpenStreetMap extract, such as one of Geofabrik's. Two runs cut the same area (`--bounds`: west, south, east, north, in degrees): the base map for `tiles`, and the extras for `extras`, with the kit's profile from the package's `planetiler` folder. The app serves both `.pmtiles` files with its static assets.

```sh
planetiler --osm-path=area.osm.pbf --output=area.pmtiles \
  --bounds=8.41,48.99,8.44,49.01 --minzoom=12 --maxzoom=16 \
  --building_hide_outlines_with_parts=true
planetiler node_modules/@sima-palette/ui/planetiler/neat-map-extras.yml \
  --osm_local_path=area.osm.pbf --output=area-extras.pmtiles \
  --bounds=8.41,48.99,8.44,49.01 --minzoom=15 --maxzoom=16
```

The first run downloads what it needs beside the extract (water polygons, Natural Earth); the map then needs no network. `--building_hide_outlines_with_parts` matters on a tilted map: a building that OpenStreetMap maps as an outline and parts stands right only where the tiles mark the outline `hide_3d`, else both stand and the walls they share flicker in stripes. With the flag, Planetiler marks an outline its parts mostly cover.

The view is four models, set by the app and following the user: `center`, `zoom`, `bearing` (degrees clockwise from north) and `pitch` (degrees from straight down). A value the camera cannot take is held to what it can, as MapLibre holds it, while the model keeps what the app wrote: a zoom outside `zoomExtent`, a latitude beyond ±85.051129, a pitch above 85. A value that is no number leaves that part of the view as it is.

The map is still by default. With `interactive`, a drag pans it, the wheel and a pinch zoom it, and a right-drag or two fingers turn and tilt it. With the keyboard's focus on it, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. No key resets the view, as `0` does in the bird's-eye view and the diagram: an app that wants a reset sets the models. `wheel` says whether a plain wheel zooms the map (`capture`) or scrolls the page, zooming only with Ctrl or ⌘ held (`ctrl`, the default, for a map in a page that scrolls). With `ctrl` on a touch screen, one finger scrolls the page and two move the map.

The host is a `figure` named by `label`. The host fills the box the app gives it and has no height of its own: give it a height, or it shows nothing. The attribution, "© OpenStreetMap contributors", "© OpenMapTiles" (the tiles' schema) and the app's own in `attribution`, stays in its corner in every look.

A screen reader hears a summary of the objects in view: "3 car, 1 bus in view". It counts the objects whose center lies in the rectangle of longitudes and latitudes around what shows, so on a turned or tilted map it counts a little more than shows, toward the horizon most. The summary changes at most once a second.

While it loads the base map (the style, its tiles and their fonts, and the extras' tiles), the figure is `aria-busy`, until they are loaded and drawn. The app's data never makes it busy, so frames at 20 Hz leave it as it is.

It draws with WebGL. Where the browser has none, the figure says "This browser cannot draw the map." instead.

**Inputs**

- **`tiles`** `NeatMapTiles`, required

  The tile source: [`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap), a TileJSON address, or the address of a `.pmtiles` file, absolute or relative to the document.

- **`extras`** `NeatMapTiles | null`, default `null`

  The extras' tile source: the address of a `.pmtiles` file (or a TileJSON) cut with the kit's Planetiler profile, `planetiler/neat-map-extras.yml` in the package, absolute or relative to the document, as `tiles` is. Drawn in `full` and `quiet`, over the areas and under the roads, so a road and the vehicles on it stay clear. Null, the default, draws none and fetches nothing.

- **`basemap`** `NeatMapBasemap`, default `'full'`

  How much of the base map shows: `full`, `quiet` or `none`.

- **`buildings`** `NeatMapBuildings`, default `'solid'`

  How the base map's buildings stand on a tilted map: `solid` (the default), which hides what is behind them, or `see-through`, so a vehicle or a detection behind a building still shows.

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

- **`models`** `NeatMapModels`, default `{}`

  The 3D models of the labels, each a glTF file (`.glb` or `.gltf`): a label to the file's address, relative to the document or absolute, as `tiles` is.

  While the map is tilted (`pitch` above 0) each object is drawn in 3D: as the model of its label if it has one, else as a box. Flat, nothing of 3D is drawn or loaded. No label has a model unless it is named here: `{ car: NEAT_MAP_SEDAN }` draws cars as the sedan the map's assets hold, found in the assets folder wherever `assets` says it is. Each map loads a model once, on its first tilt (three.js itself is loaded once per page). One that does not load stays a box, said once in dev mode.

  A model stands y up with its front toward +z, as glTF has it, and is stretched to its object: its `length` and `width`, and its `height` where the object has one; without `height` the model keeps its own proportion of height to length. A box without `height` is 1.5 m tall. It is drawn in its label's color, not its own, as a see-through shape with edges, and a skinned or animated model as it stands in its bind pose. Its textures are fetched and decoded but never drawn, so strip them from the file, as the kit's sedan is stripped. The app serves the files as it serves its assets.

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

  Above 0 the map is in 3D: the objects are drawn as models or boxes (`models`) and the buildings stand up. At 0 the map is flat, and nothing of 3D is drawn or loaded.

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

### `NeatMapBuildings`

Type from `@sima-palette/ui/map`.

How the base map's buildings stand on a tilted map: `solid`, which hides what is behind them, or `see-through`, at 80 % opacity, so a vehicle or a detection behind a building still shows faintly.

```ts
type NeatMapBuildings = 'solid' | 'see-through'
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

  Meters tall, for the 3D view. Without it a box is 1.5 m tall, and a model keeps its own proportion of height to length. A height that is no finite number above 0 counts as none, and dev mode says so once a label.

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

It is drawn in its label's color. Each cell's value, 0 to 255, scales the grid's opacity, and 0 leaves the cell clear. `cells` is row-major in screen order: row 0 is the north edge and column 0 the west edge. Give a new array for new cells: the map draws the same array as it drew it.

**Members**

- **`label`** `string`

  What picks its color.

- **`cells`** `Uint8Array`

  `columns` × `rows` values, 0 to 255, row 0 north and column 0 west.

- **`columns`** `number`

  How many cells across, west to east: a whole number above 0.

- **`rows`** `number`

  How many cells down, north to south: a whole number above 0.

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

### `NeatMapModels`

Type from `@sima-palette/ui/map`.

The 3D models of the labels: a label ("car") to the address of a glTF file (`.glb` or `.gltf`), relative to the document or absolute.

```ts
type NeatMapModels = Readonly<Record<string, string>>
```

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

### `NEAT_MAP_SEDAN`

Constant from `@sima-palette/ui/map`.

The kit's sedan, a 3D model of a car (Kenney's Car Kit, CC0) that the map's assets hold: give it a label in `models`, `{ car: NEAT_MAP_SEDAN }`. The map finds it in its assets folder, wherever `assets` says that is.

```ts
const NEAT_MAP_SEDAN: "neat-map:models/sedan.glb"
```
