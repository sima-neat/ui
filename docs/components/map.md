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
import { NeatMap, NeatMapMarkerTemplate, neatMapObjectsFromBev, neatMapTransformFromBev, NEAT_MAP_OPENFREEMAP, NEAT_MAP_MAPTERHORN, NEAT_MAP_SEDAN } from '@sima-palette/ui/map';
```

## Examples

### Basic

A street map in the kit's colors, at zoom 17, light or dark as the page is.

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
import { AREA_CENTER, AREA_TILES } from './area';

@Component({
  selector: 'app-basic',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-basic.example.html',
  styleUrl: './map.example.css',
})
export class Basic {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
}
```

`1-basic.example.html`

```html
<neat-map [tiles]="tiles" label="A street map" [center]="center" [zoom]="17" />
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

The three looks of the base map, from the same tiles: `full`, `quiet` and `none`, over a city square, its streets and shops, and last `full` with only the major labels.

`full` draws everything the tiles have. `quiet` is paler, with only the major labels and no points of interest, so the app's data stands out, as in a driving demo. `none` draws nothing but the background, for an app whose data is the whole picture, and credits no tiles, since it draws none.

`basemapLabels` chooses the labels apart from the colors: the last map is `full`'s colors with `quiet`'s labels (`major`). It also takes `all` and `none`; `auto`, the default, is each look's own set.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/looks.dark.webp">
<img src="../images/map/looks.light.webp" alt="Map: Looks" width="900">
</picture>

<details>
<summary>Code</summary>

`2-looks.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapBasemap, type NeatMapBasemapLabels } from '@sima-palette/ui/map';
import { AREA_TILES } from './area';

/** A look of the base map and the labels it shows, as the example names it. */
interface Look {
  readonly basemap: NeatMapBasemap;
  readonly labels: NeatMapBasemapLabels;
  readonly name: string;
}

@Component({
  selector: 'app-looks',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-looks.example.html',
  styleUrl: './map.example.css',
})
export class Looks {
  protected readonly tiles = AREA_TILES;
  protected readonly center = { lat: 48.77866, lon: 9.17793 };
  protected readonly looks: readonly Look[] = [
    { basemap: 'full', labels: 'auto', name: 'full' },
    { basemap: 'quiet', labels: 'auto', name: 'quiet' },
    { basemap: 'none', labels: 'auto', name: 'none' },
    { basemap: 'full', labels: 'major', name: 'full with major labels' },
  ];
}
```

`2-looks.example.html`

```html
<div class="looks">
  @for (look of looks; track look.name) {
    <figure>
      <neat-map
        [tiles]="tiles"
        [basemap]="look.basemap"
        [basemapLabels]="look.labels"
        [label]="'A city square, ' + look.name"
        [center]="center"
        [zoom]="16"
      />
      <figcaption>{{ look.name }}</figcaption>
    </figure>
  }
</div>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

Drag to pan, turn the wheel to zoom, and right-drag to turn and tilt; turned, the map shows its north button, which turns it back. On a touch screen, drag with a finger and pinch to zoom. With the keyboard's focus on the map, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. There is no key that resets the view, as `0` does in the bird's-eye view: Reset view does it here.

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
import { AREA_CENTER, AREA_BOUNDS, AREA_TILES, AREA_ZOOMS as ZOOMS } from './area';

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
  protected readonly tiles = AREA_TILES;
  protected readonly area = AREA_BOUNDS;
  protected readonly zooms = ZOOMS;

  protected readonly center = signal(AREA_CENTER);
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
    this.center.set(AREA_CENTER);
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
    label="A street map to move"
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

Drag the map to pan it, and turn the wheel to zoom.

<details>
<summary>Code</summary>

`4-openfreemap.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NEAT_MAP_OPENFREEMAP, NeatMap } from '@sima-palette/ui/map';
import { AREA_CENTER } from './area';

@Component({
  selector: 'app-online-tiles',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-openfreemap.example.html',
  styleUrl: './map.example.css',
})
export class OnlineTiles {
  protected readonly tiles = NEAT_MAP_OPENFREEMAP;
  protected readonly center = signal(AREA_CENTER);
  protected readonly zoom = signal(12);
}
```

`4-openfreemap.example.html`

```html
<neat-map
  [tiles]="tiles"
  label="The showcase's area, from OpenFreeMap's tiles"
  [(center)]="center"
  [(zoom)]="zoom"
  interactive
/>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

The app's data on the map: a frame of objects, here eight vehicles driving round a loop of roads, with a new frame 20 times a second.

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
import { AREA_CENTER, AREA_TILES } from './area';
import { trafficFrames } from './traffic';

@Component({
  selector: 'app-live-objects',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-live-objects.example.html',
  styleUrl: './map.example.css',
})
export class LiveObjects {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  protected readonly frame = trafficFrames();
}
```

`5-live-objects.example.html`

```html
<neat-map
  [tiles]="tiles"
  basemap="quiet"
  label="Traffic round the loop"
  [center]="center"
  [zoom]="17"
  [frame]="frame()"
/>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

Under the traffic are the route of the loop the vehicles drive and a work zone on one of its roads, given as GeoJSON, as a routing service returns them: a feature's `label` property picks its color. The zone is a polygon, filled as an area, a light tint without an outline. Over the traffic is a geofence round the middle of the map, a dashed closed line. The background lies over the base map's areas and roads and under its labels; the foreground lies over everything.

Both take lines, polygons and points in their labels' colors, and GeoJSON. Give a new object when one changes.

The frame holds a grid too, as a sensor's occupancy grid: cells over a rectangle in a park, a pixel each, as opaque as its value in its label's color, a cell of 0 clear. Every frame gives the same `cells` array, so the map makes the grid's image once; give a new array for new cells.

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
import { AREA_CENTER, AREA_TILES } from './area';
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
 * A made-up occupancy grid on the open ground of a park south-east of the middle of the map: 24 ×
 * 16 cells of 2 m, two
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
  // Its middle 95 m east of the middle of the map and 50 m south.
  const lon = AREA_CENTER.lon + 95 / metersPerLonDegree(AREA_CENTER.lat);
  const lat = AREA_CENTER.lat - 50 / METERS_PER_DEGREE;
  const halfLon = (columns * size) / 2 / metersPerLonDegree(AREA_CENTER.lat);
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
 * with its end at its start, and a work zone on one of its roads, a polygon.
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
              [9.186029, 48.774004],
              [9.185727, 48.774187],
              [9.185681, 48.774154],
              [9.185983, 48.773971],
              [9.186029, 48.774004],
            ],
          ],
        },
      },
    ],
  },
};

/** A geofence 60 m round the middle of the map, dashed. */
const GEOFENCE: NeatMapLayer = {
  lines: [{ label: 'geofence', closed: true, style: 'dashed', lonLat: circle(AREA_CENTER, 60) }],
};

@Component({
  selector: 'app-layers',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-layers.example.html',
  styleUrl: './map.example.css',
})
export class Layers {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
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
  label="Traffic round the loop, with a route, a work zone, a geofence and an occupancy grid"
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

Its list of the vehicles near the middle of the map is bound to `hovered` both ways. Hover a vehicle on the map: its row is selected. Select a row, by a click or the arrow keys, and the map outlines its vehicle, until the pointer comes back over the map. On a touch screen, tap a vehicle on the map to read it out.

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
import { AREA_CENTER, AREA_TILES } from './area';
import { Traffic } from './traffic';

/** The moment of the traffic the example shows, s. */
const MOMENT = 2;
/** How far from the middle of the map a vehicle is listed, m. */
const NEAR = 150;
/** Whole meters from the middle of the map to `position`. */
function fromCenter(position: NeatMapPosition): number {
  return Math.round(metersBetween(AREA_CENTER, position));
}

/** A vehicle in the card's list: its id, its label and how far it is from the middle. */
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
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  protected readonly frame = new Traffic().frameAt(MOMENT);
  protected readonly hovered = signal<NeatMapObjectId | null>(null);
  protected readonly picked = signal<NeatMapPick | null>(null);
  protected readonly pointer = signal<NeatMapPosition | null>(null);

  /** The vehicles near the middle of the map, nearest first. */
  protected readonly near: readonly Vehicle[] = (this.frame.objects ?? [])
    .map((object) => ({
      id: object.id ?? '',
      label: object.label,
      distance: fromCenter(object),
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
    return object ? `${object.id}, ${fromCenter(object)} m from the middle` : 'Nothing';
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
    label="Traffic round the loop, at one moment"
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
        label="Vehicles near the middle"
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
          header="From the middle"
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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
import { AREA_CENTER, AREA_TILES } from './area';

@Component({
  selector: 'app-markers',
  imports: [NeatMap, NeatMapMarkerTemplate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './8-markers.example.html',
  styleUrl: './map.example.css',
})
export class Markers {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  protected readonly stops: readonly NeatMapMarker[] = [
    { id: 'depot', lat: AREA_CENTER.lat + 0.0006, lon: AREA_CENTER.lon - 0.0012, data: 'Depot' },
    {
      id: 'charger',
      lat: AREA_CENTER.lat - 0.0005,
      lon: AREA_CENTER.lon + 0.0011,
      data: 'Charger',
    },
  ];
}
```

`8-markers.example.html`

```html
<neat-map
  [tiles]="tiles"
  label="Two places on the map"
  [center]="center"
  [zoom]="17"
  [markers]="stops"
>
  <ng-template neatMapMarker let-stop>
    <span class="place">{{ stop.data }}</span>
  </ng-template>
</neat-map>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

The vehicle is car 1, the first car on the loop round a block: the one the map keeps in the middle.

The user can zoom and tilt and the map keeps tracking the car. Drag the map, and it pauses: `follow` keeps the car, and `followState`, a model, says `paused`, which the line beside the buttons shows. With Turn with it on, turning the map keeps the car in the middle but stops turning with it (`centered`). The map's own follow button, in its top right corner, takes the car back: "Back to car 1" after a drag, "Turn with car 1" after a turn. Fit shows all the traffic with the map's `fit()`, which pauses following too.

Turning with the car off turns the map back to north up: the map leaves its bearing where the car last headed, and the app sets `bearing` to 0.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/follow.dark.webp">
<img src="../images/map/follow.light.webp" alt="Map: Follow" width="900">
</picture>

<details>
<summary>Code</summary>

`9-follow.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatMap, type NeatMapFollowState, type NeatMapObjectId } from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_BOUNDS, AREA_TILES, AREA_ZOOMS } from './area';
import { trafficFrames } from './traffic';

/** The vehicle the example follows: the first car on the loop. */
const CAR: NeatMapObjectId = 'car 1';

@Component({
  selector: 'app-follow',
  imports: [NeatButton, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './9-follow.example.html',
  styleUrl: './map.example.css',
})
export class Follow {
  protected readonly tiles = AREA_TILES;
  protected readonly area = AREA_BOUNDS;
  protected readonly zooms = AREA_ZOOMS;
  protected readonly frame = trafficFrames();

  protected readonly center = signal(AREA_CENTER);
  protected readonly zoom = signal(17.5);
  protected readonly bearing = signal(0);
  protected readonly follow = signal<NeatMapObjectId | null>(CAR);
  protected readonly state = signal<NeatMapFollowState>('tracking');
  protected readonly turn = signal(false);

  /** What the camera does about the car, in words. */
  protected readonly stateText = computed(() => {
    if (this.follow() === null) return 'Not following';
    const state = this.state();
    return state === 'tracking'
      ? 'Tracking'
      : state === 'centered'
        ? 'Centered, not turning'
        : 'Paused';
  });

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
    <span class="state" aria-live="polite">{{ stateText() }}</span>
  </div>
  <neat-map
    #map
    [tiles]="tiles"
    basemap="quiet"
    label="Car 1 on its way round the loop"
    [(center)]="center"
    [(zoom)]="zoom"
    [(bearing)]="bearing"
    [zoomExtent]="zooms"
    [panBounds]="area"
    [frame]="frame()"
    [(follow)]="follow"
    [(followState)]="state"
    [followBearing]="turn()"
    interactive
  />
</div>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

The map in 3D. Tilted, with `pitch` above 0, it draws each object of the frame standing up, and the buildings rise to their heights from the tiles. Here the camera is tilted 60° and drives behind car 1 through the traffic round the loop, turning with it (`follow` and `followBearing`).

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
import { AREA_CENTER, AREA_TILES } from './area';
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
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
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
  label="Car 1 driving round the loop, in 3D"
  [center]="center"
  [zoom]="18"
  [pitch]="60"
  [frame]="frame()"
  [models]="models"
  [follow]="car"
  followBearing
/>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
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

The map's extras in a park at zoom 18: single trees, hedges, fences and walls, drawn under the roads from tiles of their own, `extras`.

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
import { AREA_EXTRAS, AREA_TILES } from './area';

@Component({
  selector: 'app-own-tiles-with-extras',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './11-own-tiles-with-extras.example.html',
  styleUrl: './map.example.css',
})
export class OwnTilesWithExtras {
  protected readonly tiles = AREA_TILES;
  protected readonly extras = AREA_EXTRAS;
  protected readonly center = { lat: 48.77753, lon: 9.18298 };
}
```

`11-own-tiles-with-extras.example.html`

```html
<neat-map
  [tiles]="tiles"
  [extras]="extras"
  label="Trees, hedges, fences and walls in a park"
  [center]="center"
  [zoom]="18"
/>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

### Terrain

The map with terrain: the hills and the valley under it. `terrain` takes elevation tiles, here the showcase's own, and is null by default, when the map is as it was and fetches nothing of it.

With terrain the map shades the slopes, flat as well as tilted (the hillshade, in the theme's colors), and while it is tilted, as here, the land rises: the city stands on the ground, and the hills beyond it stand above it. `exaggeration` stretches the heights: 1, the default, is true scale; this example sets 2 so that the slopes of a gentle valley show. Drag to pan, turn the wheel to zoom, and right-drag to turn and tilt. The map keeps to the area its tiles cover (`panBounds`, `zoomExtent`): beyond the elevation tiles the ground lies at 0 m, a wall on a tilted map, so they reach wider than the view can. They reach twice as far as the base tiles, so from this view the hills beyond the city show as the land and its shading alone.

The app's data goes with the ground: the traffic round the loop lies on it flat, and stands on it in 3D while the map is tilted, each vehicle at the height of the ground under it and, with `objects` set to `slope`, tilted to it, nose up a hill and leaning across one. By default (`level`) a vehicle stands level, one end in the slope.

The showcase cut its elevation tiles with the map region command (`npx neat-map-region … --terrain`), which reads them once from Mapterhorn, a free online service that joins open elevation data of the whole world into one set of tiles; [`NeatMap`](../components/map.md#neatmap) says how.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/terrain.dark.webp">
<img src="../images/map/terrain.light.webp" alt="Map: Terrain" width="900">
</picture>

<details>
<summary>Code</summary>

`12-terrain.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  NEAT_MAP_SEDAN,
  NeatMap,
  type NeatMapModels,
  type NeatMapTerrain,
} from '@sima-palette/ui/map';
import {
  AREA_BOUNDS,
  AREA_CENTER,
  AREA_EXTRAS,
  AREA_TERRAIN,
  AREA_TILES,
  AREA_ZOOMS as ZOOMS,
} from './area';
import { trafficFrames } from './traffic';

@Component({
  selector: 'app-terrain',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './12-terrain.example.html',
  styleUrl: './map.example.css',
})
export class Terrain {
  protected readonly tiles = AREA_TILES;
  protected readonly extras = AREA_EXTRAS;
  protected readonly terrain: NeatMapTerrain = {
    ...AREA_TERRAIN,
    exaggeration: 2,
    objects: 'slope',
  };
  protected readonly center = AREA_CENTER;
  protected readonly area = AREA_BOUNDS;
  /**
   * From 15.5, half a zoom further out than the area's other maps: the terrain reaches 4 km, twice
   * the base tiles, and the hills around the valley show from there.
   */
  protected readonly zooms = [15.5, ZOOMS[1]] as const;
  /** Looking north-east across the valley, at the ridge beyond it. */
  protected readonly bearing = 60;
  protected readonly models: NeatMapModels = { car: NEAT_MAP_SEDAN };
  protected readonly frame = trafficFrames();
}
```

`12-terrain.example.html`

```html
<neat-map
  [tiles]="tiles"
  [extras]="extras"
  [terrain]="terrain"
  label="Traffic in the city's valley, the hills around it raised, seen from the south-west"
  [center]="center"
  [zoom]="15.5"
  [pitch]="72"
  [bearing]="bearing"
  [zoomExtent]="zooms"
  [panBounds]="area"
  [frame]="frame()"
  [models]="models"
  interactive
/>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

### Vehicle frame

A vehicle's detections on the map. The bird's-eye view draws them in the vehicle's own frame, as its sensors give them. The map draws them where they are on the earth, through [`neatMapObjectsFromBev`](../components/map.md#neatmapobjectsfrombev) at the vehicle's pose (its position and compass bearing, here from the loop's traffic, in a demo from GPS or localization). Their ids stay, so the two bound to one `hovered` outline the same object: hover one in either.

The map's own frame holds the car too. The map follows it and turns with it, forward up as in the view. Anything else in the vehicle's frame goes through [`neatMapTransformFromBev`](../components/map.md#neatmaptransformfrombev), an affine transform an app applies itself, as the camera's field of view does here. The map is for where things are; a point cloud or an occupancy grid belongs in a view of its own.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/vehicle-frame.dark.webp">
<img src="../images/map/vehicle-frame.light.webp" alt="Map: Vehicle frame" width="900">
</picture>

<details>
<summary>Code</summary>

`13-vehicle-frame.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  NeatBev,
  type NeatBevFrame,
  type NeatBevObject,
  type NeatBevObjectId,
} from '@sima-palette/ui/bev';
import {
  NeatMap,
  neatMapObjectsFromBev,
  neatMapTransformFromBev,
  type NeatMapFrame,
  type NeatMapObject,
  type NeatMapPose,
} from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_TILES } from './area';
import { trafficFrames } from './traffic';

/** The car whose sensors see. */
const CAR = 'car 1';

/** What it detects around it, in its own frame: meters, x forward and y to the left. */
const DETECTED: readonly NeatBevObject[] = [
  { id: 'car ahead', label: 'car', x: 14, y: 0.3, yaw: 0, length: 4.5, width: 1.9, text: '0.94' },
  { id: 'van behind', label: 'car', x: -11, y: -0.2, yaw: 0, length: 5.2, width: 2, text: '0.88' },
  {
    id: 'cyclist',
    label: 'bicycle',
    x: 6,
    y: -3.4,
    yaw: 0.1,
    length: 1.8,
    width: 0.6,
    text: '0.81',
  },
  {
    id: 'pedestrian',
    label: 'person',
    x: 9,
    y: 6,
    yaw: -Math.PI / 2,
    length: 0.6,
    width: 0.6,
    text: '0.77',
  },
];

/** Its front camera's field of view, 30 m deep, as a polygon in its own frame. */
const FIELD_OF_VIEW = Float32Array.of(0, 0, 30, 15, 30, -15);

@Component({
  selector: 'app-vehicle-frame',
  imports: [NeatBev, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './13-vehicle-frame.example.html',
  styleUrl: './vehicle-frame.example.css',
})
export class VehicleFrame {
  protected readonly tiles = AREA_TILES;
  protected readonly center = AREA_CENTER;
  private readonly traffic = trafficFrames();

  /** The car as the traffic has it on the map. */
  private readonly car = computed(
    () => this.traffic().objects!.find((object) => object.id === CAR) as NeatMapObject,
  );
  /** Where the car is and which way it faces: what its localization would say. */
  private readonly pose = computed<NeatMapPose>(() => {
    const { lat, lon, bearing } = this.car();
    return { lat, lon, bearing };
  });

  protected readonly seen: NeatBevFrame = {
    objects: DETECTED,
    lines: [{ label: 'camera', xy: FIELD_OF_VIEW, fill: true }],
  };

  protected readonly onMap = computed<NeatMapFrame>(() => {
    const pose = this.pose();
    const [a, b, c, d, e, f] = neatMapTransformFromBev(pose);
    const lonLat = new Float64Array(FIELD_OF_VIEW.length);
    for (let i = 0; i < FIELD_OF_VIEW.length; i += 2) {
      const [x, y] = [FIELD_OF_VIEW[i], FIELD_OF_VIEW[i + 1]];
      lonLat[i] = a * x + c * y + e;
      lonLat[i + 1] = b * x + d * y + f;
    }
    return {
      objects: [this.car(), ...neatMapObjectsFromBev(DETECTED, pose)],
      lines: [{ label: 'camera', lonLat, fill: true }],
    };
  });

  /** The object under the pointer in either, by its id. */
  protected readonly hovered = signal<NeatBevObjectId | null>(null);
}
```

`13-vehicle-frame.example.html`

```html
<div class="vehicle-frame">
  <neat-bev
    [frame]="seen"
    [range]="25"
    label="What car 1 sees around it, in its own frame"
    [(hovered)]="hovered"
  />
  <neat-map
    [tiles]="tiles"
    basemap="quiet"
    label="Car 1 and what it sees, on the map"
    [center]="center"
    [zoom]="18.5"
    [frame]="onMap()"
    follow="car 1"
    [followBearing]="true"
    [(hovered)]="hovered"
  />
</div>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`vehicle-frame.example.css`

```css
/* The view and the map side by side, one above the other where there is no room. */
.vehicle-frame {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: var(--neat-space-4);
}

/* Their sizes are the app's to set: neither has a height of its own. */
neat-bev,
neat-map {
  height: 22rem;
}
```

</details>

### Routes

A route drawn as a navigation app draws it: `routes` takes the path the app's planner made, and the map draws it as a cased line over the roads, under the street names, with direction marks along it. The kit computes no route.

A van drives a delivery round along most of the loop round a block. Its `progress`, the meters it has come, sets the driven part apart in gray, given anew with each frame of the van; the map then moves only where the gray ends. The waypoints are a start, numbered stops and an end, each with its name; the app marks a waypoint `passed` once the van is by it.

Click the route, a waypoint or the van: `activated` names the route and the waypoint, or the object, which wins over a route under it. The card reads the last click.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/map/routes.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/map/routes.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/map/routes.dark.animated.webp">
<img src="../images/map/routes.light.animated.webp" alt="Map: Routes" width="900">
</picture>

<details>
<summary>Code</summary>

`14-routes.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatMap, type NeatMapPick } from '@sima-palette/ui/map';
import { AREA_TILES } from './area';
import { ROUND_CENTER, roundFrames } from './drive';
import { degreesText } from './geo';

@Component({
  selector: 'app-routes',
  imports: [NeatCard, NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './14-routes.example.html',
  styleUrl: './map.example.css',
})
export class Routes {
  protected readonly tiles = AREA_TILES;
  protected readonly center = ROUND_CENTER;
  private readonly round = roundFrames();
  protected readonly routes = computed(() => [this.round().route]);
  protected readonly frame = computed(() => this.round().frame);
  protected readonly picked = signal<NeatMapPick | null>(null);

  protected readonly pickedText = computed(() => {
    const pick = this.picked();
    if (!pick) return 'None yet';
    return `${pickWords(pick)}, at ${degreesText(pick)}`;
  });
}

/** What a click hit, in words: the object, a route's waypoint by its place, or its line. */
function pickWords({ object, id, route, waypoint }: NeatMapPick): string {
  if (object) return String(id);
  if (!route) return 'Nothing';
  const waypoints = route.waypoints ?? [];
  if (waypoint === null) return `The ${route.id} route`;
  const name = waypoints[waypoint]?.name;
  const place =
    waypoint === waypoints.length - 1
      ? 'its end'
      : waypoint === 0
        ? 'its start'
        : `stop ${waypoint}`;
  return `The ${route.id} route, ${place}${name ? `, ${name}` : ''}`;
}
```

`14-routes.example.html`

```html
<div class="beside">
  <neat-map
    [tiles]="tiles"
    label="A van on its delivery round"
    [center]="center"
    [zoom]="16"
    [routes]="routes()"
    [frame]="frame()"
    (activated)="picked.set($event)"
  />
  <neat-card title="What the map reports">
    <dl class="report">
      <dt>Last click</dt>
      <dd>{{ pickedText() }}</dd>
    </dl>
  </neat-card>
</div>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`drive.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type {
  NeatMapFrame,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapWaypoint,
} from '@sima-palette/ui/map';
import { LOOP } from './tracks';
import { Track } from './traffic';

/*
 * A made-up delivery round for the map's Routes example: a route along most of the loop round a
 * block (`tracks.ts`), with a start, two named stops and an end, and a van driving it at a steady
 * speed, back at the start once it arrives, so the example repeats. A moment is a function of time
 * alone: the same moment draws the same route and frame, on every load and in every picture.
 */

/** The loop, measured. */
const TRACK = new Track(LOOP);

/** How much of the loop the route takes, so its end stands apart from its start. */
const SHARE = 0.8;

/** The route's length, m. */
const LENGTH = TRACK.length * SHARE;

/** The van's speed, m/s (36 km/h). */
const SPEED = 10;

/** The route's path, from the loop's start to the route's end. */
const PATH = TRACK.upTo(LENGTH);

/** The middle of the rectangle around the route, where the example centers its map. */
export const ROUND_CENTER: NeatMapPosition = (() => {
  const lon = PATH.filter((_, i) => i % 2 === 0);
  const lat = PATH.filter((_, i) => i % 2 === 1);
  return {
    lon: (Math.min(...lon) + Math.max(...lon)) / 2,
    lat: (Math.min(...lat) + Math.max(...lat)) / 2,
  };
})();

/** The waypoints, each with how far along the route it is, as a share of its length. */
const STOPS: readonly (Omit<NeatMapWaypoint, 'lat' | 'lon' | 'passed'> & { at: number })[] = [
  { at: 0, name: 'Depot' },
  { at: 0.3, name: 'Bakery' },
  { at: 0.65, name: 'Pharmacy' },
  { at: 1, name: 'Garage' },
];

/**
 * The waypoints with the first `passed` of them passed, one array for each count, so the map is
 * given a new array only when a waypoint is passed.
 */
const WAYPOINTS: readonly (readonly NeatMapWaypoint[])[] = Array.from(
  { length: STOPS.length + 1 },
  (_, passed) =>
    STOPS.map(({ at, name }, i) => ({ ...TRACK.at(at * LENGTH), name, passed: i < passed })),
);

/** A moment of the round: the route, with how far the van has come, and the van. */
export interface Round {
  readonly route: NeatMapRoute;
  readonly frame: NeatMapFrame;
}

/** The round `seconds` after the start. */
export function roundAt(seconds: number): Round {
  return roundAtDistance((SPEED * seconds) % LENGTH);
}

/** A position along the route, including the end at 100 percent. */
export function roundAtPercent(percent: number): Round {
  return roundAtDistance((percent / 100) * LENGTH);
}

function roundAtDistance(progress: number): Round {
  const passed = STOPS.filter(({ at }) => at * LENGTH <= progress).length;
  return {
    route: { id: 'round', lonLat: PATH, progress, waypoints: WAYPOINTS[passed] },
    frame: {
      objects: [
        {
          id: 'van',
          label: 'van',
          length: 5.5,
          width: 2.1,
          ...TRACK.at(progress),
          bearing: TRACK.bearing(progress),
          text: `${Math.round(SPEED * 3.6)} km/h`,
        },
      ],
    },
  };
}

/**
 * The round, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function roundFrames(): Signal<Round> {
  const started = performance.now();
  const round = signal(roundAt(0));
  const timer = setInterval(() => round.set(roundAt((performance.now() - started) / 1000)), 50);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return round.asReadonly();
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

### Pins

Use `pins` to show named places alongside a route. Select pins on the map or in the list to make their labels solid, and use the switches to show or hide them. A pin keeps its shape when its fill changes.

Tilt or turn the map to see how Camera A and Survey site overlap.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/pins.dark.webp">
<img src="../images/map/pins.light.webp" alt="Map: Pins" width="900">
</picture>

<details>
<summary>Code</summary>

`15-pins.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NeatButton, NeatViewport } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatMap, type NeatMapPin } from '@sima-palette/ui/map';
import { NeatSwitch } from '@sima-palette/ui/switch';
import { AREA_BOUNDS, AREA_TILES } from './area';
import { ROUND_CENTER, roundAt } from './drive';

@Component({
  selector: 'app-pins',
  imports: [NeatButton, NeatCard, NeatMap, NeatSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './15-pins.example.html',
  styleUrl: './pins.example.css',
})
export class Pins {
  protected readonly tiles = AREA_TILES;
  protected readonly bounds = AREA_BOUNDS;
  protected readonly center = ROUND_CENTER;
  protected readonly zooms = [15, 19] as const;
  protected readonly narrow = inject(NeatViewport).narrow;
  protected readonly routes = [roundAt(35).route];
  protected readonly places: readonly NeatMapPin[] = [
    {
      id: 'camera',
      label: 'Camera A',
      lat: 48.77385,
      lon: 9.18666,
      icon: 'camera',
      interactive: true,
    },
    {
      id: 'survey',
      label: 'Survey site',
      lat: 48.77415,
      lon: 9.18645,
      // Photo of the Neues Schloss by Robert von Oliva (CC0 1.0).
      // https://commons.wikimedia.org/wiki/File:Neues_Schloss_in_Stuttgart_seen_from_the_Schlossplatz.jpg
      image: 'examples/stuttgart-neues-schloss.jpg',
      color: 'var(--info)',
      interactive: true,
    },
    {
      id: 'service',
      label: 'Service lot',
      lat: 48.7738,
      lon: 9.1886,
      shape: 'dot',
      color: 'var(--success)',
      interactive: true,
    },
  ];
  protected readonly hovered = signal<NeatMapPin['id'] | null>(null);
  protected readonly selected = signal<ReadonlySet<NeatMapPin['id']>>(new Set(['camera']));
  protected readonly hidden = signal<ReadonlySet<NeatMapPin['id']>>(new Set());
  protected readonly pins = computed(() =>
    this.places
      .filter(({ id }) => !this.hidden().has(id))
      .map((place): NeatMapPin => {
        const selected = this.selected().has(place.id);
        return { ...place, style: selected ? 'solid' : place.style, selected };
      }),
  );
  protected readonly hoveredLabel = computed(
    () => this.places.find(({ id }) => id === this.hovered())?.label ?? 'None',
  );

  protected toggleSelected(id: NeatMapPin['id']): void {
    this.selected.update((selected) => {
      const next = new Set(selected);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected setVisible(id: NeatMapPin['id'], visible: boolean): void {
    this.hidden.update((hidden) => {
      const next = new Set(hidden);
      if (visible) next.delete(id);
      else next.add(id);
      return next;
    });
  }
}
```

`15-pins.example.html`

```html
<div class="pins-example">
  <neat-map
    [tiles]="tiles"
    label="Places around a delivery route"
    [center]="center"
    [zoom]="narrow() ? 15 : 16"
    [zoomExtent]="zooms"
    [panBounds]="bounds"
    [routes]="routes"
    [pins]="pins()"
    (pinActivated)="toggleSelected($event)"
    (pinHovered)="hovered.set($event)"
    interactive
  />
  <neat-card title="Places">
    <ul class="places">
      @for (place of places; track place.id) {
        <li>
          <button
            neatButton
            type="button"
            variant="outlined"
            size="small"
            [pressed]="selected().has(place.id)"
            [disabled]="hidden().has(place.id)"
            (click)="toggleSelected(place.id)"
          >
            {{ place.label }}
          </button>
          <button
            neatSwitch
            [attr.aria-label]="'Show ' + place.label"
            [checked]="!hidden().has(place.id)"
            (checkedChange)="setVisible(place.id, $event)"
          >
            Show
          </button>
        </li>
      }
    </ul>
    <p class="hovered">
      Hovered pin <span>{{ hoveredLabel() }}</span>
    </p>
  </neat-card>
</div>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`drive.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type {
  NeatMapFrame,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapWaypoint,
} from '@sima-palette/ui/map';
import { LOOP } from './tracks';
import { Track } from './traffic';

/*
 * A made-up delivery round for the map's Routes example: a route along most of the loop round a
 * block (`tracks.ts`), with a start, two named stops and an end, and a van driving it at a steady
 * speed, back at the start once it arrives, so the example repeats. A moment is a function of time
 * alone: the same moment draws the same route and frame, on every load and in every picture.
 */

/** The loop, measured. */
const TRACK = new Track(LOOP);

/** How much of the loop the route takes, so its end stands apart from its start. */
const SHARE = 0.8;

/** The route's length, m. */
const LENGTH = TRACK.length * SHARE;

/** The van's speed, m/s (36 km/h). */
const SPEED = 10;

/** The route's path, from the loop's start to the route's end. */
const PATH = TRACK.upTo(LENGTH);

/** The middle of the rectangle around the route, where the example centers its map. */
export const ROUND_CENTER: NeatMapPosition = (() => {
  const lon = PATH.filter((_, i) => i % 2 === 0);
  const lat = PATH.filter((_, i) => i % 2 === 1);
  return {
    lon: (Math.min(...lon) + Math.max(...lon)) / 2,
    lat: (Math.min(...lat) + Math.max(...lat)) / 2,
  };
})();

/** The waypoints, each with how far along the route it is, as a share of its length. */
const STOPS: readonly (Omit<NeatMapWaypoint, 'lat' | 'lon' | 'passed'> & { at: number })[] = [
  { at: 0, name: 'Depot' },
  { at: 0.3, name: 'Bakery' },
  { at: 0.65, name: 'Pharmacy' },
  { at: 1, name: 'Garage' },
];

/**
 * The waypoints with the first `passed` of them passed, one array for each count, so the map is
 * given a new array only when a waypoint is passed.
 */
const WAYPOINTS: readonly (readonly NeatMapWaypoint[])[] = Array.from(
  { length: STOPS.length + 1 },
  (_, passed) =>
    STOPS.map(({ at, name }, i) => ({ ...TRACK.at(at * LENGTH), name, passed: i < passed })),
);

/** A moment of the round: the route, with how far the van has come, and the van. */
export interface Round {
  readonly route: NeatMapRoute;
  readonly frame: NeatMapFrame;
}

/** The round `seconds` after the start. */
export function roundAt(seconds: number): Round {
  return roundAtDistance((SPEED * seconds) % LENGTH);
}

/** A position along the route, including the end at 100 percent. */
export function roundAtPercent(percent: number): Round {
  return roundAtDistance((percent / 100) * LENGTH);
}

function roundAtDistance(progress: number): Round {
  const passed = STOPS.filter(({ at }) => at * LENGTH <= progress).length;
  return {
    route: { id: 'round', lonLat: PATH, progress, waypoints: WAYPOINTS[passed] },
    frame: {
      objects: [
        {
          id: 'van',
          label: 'van',
          length: 5.5,
          width: 2.1,
          ...TRACK.at(progress),
          bearing: TRACK.bearing(progress),
          text: `${Math.round(SPEED * 3.6)} km/h`,
        },
      ],
    },
  };
}

/**
 * The round, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function roundFrames(): Signal<Round> {
  const started = performance.now();
  const round = signal(roundAt(0));
  const timer = setInterval(() => round.set(roundAt((performance.now() - started) / 1000)), 50);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return round.asReadonly();
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`pins.example.css`

```css
.pins-example {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--neat-space-4);
}

neat-map {
  flex: 2 1 27rem;
  min-width: 0;
  height: 27rem;
}

neat-card {
  flex: 1 1 14rem;
  min-width: 0;
}

.places {
  display: grid;
  gap: var(--neat-space-2);
}

.places li,
.hovered {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--neat-space-2);
}

.hovered {
  margin-top: var(--neat-space-4);
  color: var(--muted-foreground);
  font-size: var(--neat-text-sm);
}
```

</details>

### Navigation chevron

Bind `navigationChevron` to the vehicle's position and compass bearing. Drag Route position to drive the route. Zoom or tilt the map to see how the chevron keeps its size on screen. To tilt, right-drag vertically or press Shift with the up or down arrow on the focused map.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/navigation-chevron.dark.webp">
<img src="../images/map/navigation-chevron.light.webp" alt="Map: Navigation chevron" width="900">
</picture>

<details>
<summary>Code</summary>

`16-navigation-chevron.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NeatButton, NeatViewport } from '@sima-palette/ui';
import { NeatMap, type NeatMapNavigationChevron } from '@sima-palette/ui/map';
import { NeatSlider } from '@sima-palette/ui/slider';
import { AREA_BOUNDS, AREA_TILES } from './area';
import { ROUND_CENTER, roundAtPercent } from './drive';

@Component({
  selector: 'app-navigation-chevron',
  imports: [NeatButton, NeatMap, NeatSlider],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './16-navigation-chevron.example.html',
  styleUrl: './navigation-chevron.example.css',
})
export class NavigationChevron {
  protected readonly tiles = AREA_TILES;
  protected readonly bounds = AREA_BOUNDS;
  protected readonly center = ROUND_CENTER;
  protected readonly zooms = [15, 19] as const;
  protected readonly narrow = inject(NeatViewport).narrow;
  protected readonly position = signal(72);
  protected readonly size = signal<number | undefined>(undefined);
  protected readonly round = computed(() => roundAtPercent(this.position()));
  protected readonly routes = computed(() => [this.round().route]);
  protected readonly chevron = computed((): NeatMapNavigationChevron => {
    const { lon, lat, bearing } = this.round().frame.objects![0];
    return { lon, lat, bearing, size: this.size() };
  });
}
```

`16-navigation-chevron.example.html`

```html
<neat-map
  label="Navigation chevron on the delivery route"
  [tiles]="tiles"
  [center]="center"
  [zoom]="narrow() ? 15 : 16.6"
  [zoomExtent]="zooms"
  [panBounds]="bounds"
  [pitch]="58"
  [routes]="routes()"
  [navigationChevron]="chevron()"
  interactive
/>
<div class="controls">
  <div class="field">
    <span>Route position</span>
    <neat-slider label="Route position in percent" [min]="0" [max]="100" [step]="1" [(value)]="position" />
  </div>
  <div class="field">
    <span>Chevron size</span>
    <neat-slider label="Chevron size in pixels" [min]="20" [max]="80" [step]="1"
      [value]="size() ?? 38" (valueChange)="size.set($event)" />
    <span class="showcase-code">{{ size() ?? 38 }} px</span>
  </div>
  <button neatButton type="button" variant="outlined" size="small"
    (click)="size.set(undefined)">Reset size</button>
</div>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`drive.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type {
  NeatMapFrame,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapWaypoint,
} from '@sima-palette/ui/map';
import { LOOP } from './tracks';
import { Track } from './traffic';

/*
 * A made-up delivery round for the map's Routes example: a route along most of the loop round a
 * block (`tracks.ts`), with a start, two named stops and an end, and a van driving it at a steady
 * speed, back at the start once it arrives, so the example repeats. A moment is a function of time
 * alone: the same moment draws the same route and frame, on every load and in every picture.
 */

/** The loop, measured. */
const TRACK = new Track(LOOP);

/** How much of the loop the route takes, so its end stands apart from its start. */
const SHARE = 0.8;

/** The route's length, m. */
const LENGTH = TRACK.length * SHARE;

/** The van's speed, m/s (36 km/h). */
const SPEED = 10;

/** The route's path, from the loop's start to the route's end. */
const PATH = TRACK.upTo(LENGTH);

/** The middle of the rectangle around the route, where the example centers its map. */
export const ROUND_CENTER: NeatMapPosition = (() => {
  const lon = PATH.filter((_, i) => i % 2 === 0);
  const lat = PATH.filter((_, i) => i % 2 === 1);
  return {
    lon: (Math.min(...lon) + Math.max(...lon)) / 2,
    lat: (Math.min(...lat) + Math.max(...lat)) / 2,
  };
})();

/** The waypoints, each with how far along the route it is, as a share of its length. */
const STOPS: readonly (Omit<NeatMapWaypoint, 'lat' | 'lon' | 'passed'> & { at: number })[] = [
  { at: 0, name: 'Depot' },
  { at: 0.3, name: 'Bakery' },
  { at: 0.65, name: 'Pharmacy' },
  { at: 1, name: 'Garage' },
];

/**
 * The waypoints with the first `passed` of them passed, one array for each count, so the map is
 * given a new array only when a waypoint is passed.
 */
const WAYPOINTS: readonly (readonly NeatMapWaypoint[])[] = Array.from(
  { length: STOPS.length + 1 },
  (_, passed) =>
    STOPS.map(({ at, name }, i) => ({ ...TRACK.at(at * LENGTH), name, passed: i < passed })),
);

/** A moment of the round: the route, with how far the van has come, and the van. */
export interface Round {
  readonly route: NeatMapRoute;
  readonly frame: NeatMapFrame;
}

/** The round `seconds` after the start. */
export function roundAt(seconds: number): Round {
  return roundAtDistance((SPEED * seconds) % LENGTH);
}

/** A position along the route, including the end at 100 percent. */
export function roundAtPercent(percent: number): Round {
  return roundAtDistance((percent / 100) * LENGTH);
}

function roundAtDistance(progress: number): Round {
  const passed = STOPS.filter(({ at }) => at * LENGTH <= progress).length;
  return {
    route: { id: 'round', lonLat: PATH, progress, waypoints: WAYPOINTS[passed] },
    frame: {
      objects: [
        {
          id: 'van',
          label: 'van',
          length: 5.5,
          width: 2.1,
          ...TRACK.at(progress),
          bearing: TRACK.bearing(progress),
          text: `${Math.round(SPEED * 3.6)} km/h`,
        },
      ],
    },
  };
}

/**
 * The round, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function roundFrames(): Signal<Round> {
  const started = performance.now();
  const round = signal(roundAt(0));
  const timer = setInterval(() => round.set(roundAt((performance.now() - started) / 1000)), 50);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return round.asReadonly();
}
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`traffic.ts`

```ts
import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
 * Positions in the showcase's area in words and in meters, for the map's examples. The meters come
 * from a flat approximation of the earth around a position, close enough for a few kilometers.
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

/** A position in words, to five decimals (about a meter): "48.77385° N, 9.18742° E". */
export function degreesText({ lat, lon }: NeatMapPosition): string {
  const north = `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}`;
  const east = `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;
  return `${north}, ${east}`;
}
```

`navigation-chevron.example.css`

```css
neat-map {
  height: 24rem;
}

.controls,
.field {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.controls {
  flex-wrap: wrap;
  margin-top: 0.75rem;
  font-size: 0.875rem;
}

.field {
  flex: 1 1 14rem;
  min-width: 0;
}

neat-slider {
  flex: 1;
  min-width: 2rem;
}

.showcase-code {
  white-space: nowrap;
}
```

</details>

### Base picture

A base picture under the app's data: `pictures` lays the app's own images north up over their bounds, and with `basemap="none"` they are the whole base. In `full` and `quiet` the base map's roads and labels would lie over them. Here a list of one, with a track round the loop; several are drawn in the list's order, a later one over an earlier one, such as a sharper photo of a detail over a wider one.

The picture stands in for an aerial or satellite photo of the area: it is the showcase's own tiles, drawn once and saved as one WebP file the showcase serves. Without a base map the map reads no tile, so it is given no `tiles` and needs no network. It credits no tiles either; the app credits the picture's sources in `attribution`.

Drag to pan and use the wheel to zoom. Switch the page to dark: the picture stays as it is, as a photo would, and the track keeps its color.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/map/picture.dark.webp">
<img src="../images/map/picture.light.webp" alt="Map: Base picture" width="900">
</picture>

<details>
<summary>Code</summary>

`17-picture.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatMap, type NeatMapFrame } from '@sima-palette/ui/map';
import { AREA_CENTER, AREA_PICTURE, AREA_PICTURE_CREDITS } from './area';
import { LOOP } from './tracks';

@Component({
  selector: 'app-picture',
  imports: [NeatMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './17-picture.example.html',
  styleUrl: './map.example.css',
})
export class BasePicture {
  protected readonly pictures = [AREA_PICTURE] as const;
  protected readonly credits = AREA_PICTURE_CREDITS;
  protected readonly center = AREA_CENTER;
  protected readonly zooms = [15.5, 18] as const;
  protected readonly frame: NeatMapFrame = {
    lines: [{ label: 'track', lonLat: LOOP, closed: true }],
  };
}
```

`17-picture.example.html`

```html
<neat-map
  label="A base picture of the showcase's area, with a track round the loop"
  basemap="none"
  [pictures]="pictures"
  [attribution]="credits"
  [center]="center"
  [zoom]="16"
  [zoomExtent]="zooms"
  [panBounds]="pictures[0].bounds"
  [frame]="frame"
  interactive
/>
```

`area.ts`

```ts
import type {
  NeatMapBounds,
  NeatMapPicture,
  NeatMapTerrain,
  NeatMapTiles,
} from '@sima-palette/ui/map';

/**
 * The showcase's own tiles: an area of 2 km × 2 km, zoom 12 to 16. The address is relative, so it
 * holds wherever the app is served from.
 */
export const AREA_TILES: NeatMapTiles = 'map/showcase.pmtiles';

/**
 * The extras of the same area (single trees, tree rows, hedges, fences, walls), cut with the kit's
 * Planetiler profile, zoom 15 and 16.
 */
export const AREA_EXTRAS: NeatMapTiles = 'map/showcase-extras.pmtiles';

/**
 * The terrain around the area: elevation tiles of 4 km × 4 km, zoom 12 to 14, cut with the map
 * region command's `--terrain` (the README of the tiles says how). Beyond the 2 km of base tiles
 * the map shows the land and the hillshade.
 */
export const AREA_TERRAIN: NeatMapTerrain = { tiles: 'map/showcase-terrain.pmtiles' };

/**
 * A picture of the middle of the area, north up, standing in for an aerial photo: the showcase's
 * own tiles drawn once in the `full` look, light and without labels, 1024 px square at about 1.4 m
 * a pixel, saved as one WebP file (the README of the tiles says how).
 */
export const AREA_PICTURE: NeatMapPicture = {
  src: 'map/showcase-picture.webp',
  bounds: { west: 9.177713, south: 48.767454, east: 9.197135, north: 48.780254 },
};

/**
 * The picture's credits, which the app gives in `attribution`: it is drawn from the tiles, whose
 * data and schema the map credits itself only while it draws them.
 */
export const AREA_PICTURE_CREDITS: readonly string[] = [
  '©\u00a0OpenStreetMap contributors',
  '©\u00a0OpenMapTiles',
];

/** The middle of the area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** The area the tiles cover, for a map the user moves: beyond it there is nothing to show. */
export const AREA_BOUNDS: NeatMapBounds = {
  west: 9.17374,
  south: 48.76485,
  east: 9.20112,
  north: 48.78285,
};

/** The zooms a map the user moves takes: the tiles' closest, 16, up to street level. */
export const AREA_ZOOMS: readonly [min: number, max: number] = [16, 19];
```

`tracks.ts`

```ts
/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
```

`map.example.css`

```css
/* The maps' sizes are the app's to set: a map has no height of its own. */
neat-map {
  height: 26rem;
}

/* The looks two by two, one above the other where there is no room. */
.looks {
  display: grid;
  /* At least half the width each, so never more than two columns. */
  grid-template-columns: repeat(
    auto-fit,
    minmax(max(16rem, calc((100% - var(--neat-space-4)) / 2)), 1fr)
  );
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

/* What the camera does, after the buttons. */
.state {
  align-self: center;
  font-size: var(--neat-text-sm);
  color: var(--muted-foreground);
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

`tiles`, the tile source, has no default, so an app picks one on purpose: OpenFreeMap's tiles ([`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap)), with no setup but online and on a free service with no guarantees, or the address of the app's own `.pmtiles` file, which works offline. The server of the file must answer range requests. A map with `basemap` `none` reads no tile and needs none; one in `full` or `quiet` without tiles draws as `none` does, said once in dev mode.

Every address the map takes, absolute or relative to the document (`tiles`, `extras`, `terrain.tiles`, `assets`, a model in `models`, a picture's `src`), counts as not given where the browser cannot parse it (`http://[`), said once in dev mode with the input and the address; the rest of the map draws as usual.

`basemap` is how much of the base map shows: `full`, `quiet` (paler, major labels only, so the app's data stands out) or `none`. `basemapLabels` chooses the labels apart from it, such as full colors with only the major labels. `extras` adds the details OpenFreeMap's and other tiles in the OpenMapTiles schema leave out (single trees, tree rows, hedges, fences, walls), from tiles the app cuts with the kit's profile (below), drawn in `full` and `quiet`.

`pictures` lays base pictures, the app's own images, each north up over its bounds: an aerial or satellite photo of the area, or a site's plan. In `full` and `quiet` they lie over the base map's areas and under its roads and labels, so a photo shows with the streets and names over it. With `basemap` `none` they are the whole base, which the app serves as files, and the map needs no tiles. Several are drawn in the list's order, a later one over an earlier one. Credit their sources in `attribution`.

```html
<neat-map
  basemap="none"
  [pictures]="[{ src: 'site.webp', bounds: siteBounds }]"
  [attribution]="['Imagery: Survey office']"
  label="The site"
  [center]="center"
/>
```

Over the base map it draws the app's data, in every look:

- what is there now, `frame`: objects, points, lines and grids, over everything of the base map but, on a tilted map, its labels;
- what changes rarely, `background` and `foreground`: lines, points and GeoJSON, the first under the base map's labels and the second over everything.

Positions are in degrees, `lat` and `lon`, and a coordinate list holds longitude, latitude pairs, as GeoJSON does. Labels take their colors from the page's class colors, as the video overlays' classes and the bird's-eye view's labels do. So "car" has one color on the map, in the view and in every tile. `styles` sets a label's color and line, as the tiles' class rows do.

Hovering an object with a mouse or pen, or tapping it, outlines it and reads it out beside it: its label and its `text`. `hovered` names that object, and the app may set it to outline one (the row a list's pointer is on, say). A click or tap is `activated`, with what it hit and where, and `pointerMove` says where a mouse or pen is. A still map does all of this too.

`navigationChevron` draws a vehicle's position and compass bearing using the same orange and white mesh overhead and on a tilted map. It keeps its size in CSS pixels as the camera moves. The indicator has no hover readout and stays outside the frame's object selection.

`pins` shows named places with the kit's pins. Each pin carries its own position, shape, style, color and optional image or icon. In a tilted view a closer pin covers a farther one where they overlap. `pinActivated` and `pinHovered` report the pin's ID.

`markers` are places the app marks with content of its own: the `ng-template[neatMapMarker]` inside the map, rendered once for each marker, with its middle at the marker's position, and kept there as the view moves.

```html
<neat-map [tiles]="tiles" label="The depot" [(center)]="center" [markers]="stops">
  <ng-template neatMapMarker let-stop>
    <span class="stop">{{ stop.data }}</span>
  </ng-template>
</neat-map>
```

`follow` keeps an object in the middle of the map, frame by frame, and with `followBearing` turns the map with it, its heading up. The user may zoom and tilt and the camera keeps tracking it; a pan pauses following and a turn stops the map turning with it, which `followState` says, and the map's follow button takes it back: "Back to car 1" after a pan, "Turn with car 1" after a turn. `fit()`, which frames all the data, pauses it too. The camera moves with the object as the map draws it, in the same frame. Followed with `followBearing` on a tilted map, the camera drives along in 3D behind the object.

The app serves the map's assets: the label fonts and MapLibre's worker, the part of MapLibre that reads the tiles. Copy the package's `assets/neat-map` folder to `neat-map/`, where `assets` looks by default, with this entry in the build's `assets` in `angular.json`. Without it the map draws its background and nothing else.

```json
{
  "glob": "**",
  "input": "node_modules/@sima-palette/ui/assets/neat-map",
  "output": "neat-map"
}
```

An app that serves the folder elsewhere gives its address in `assets`. Its server must serve the worker's `.mjs` file as JavaScript (`text/javascript`): a browser starts no module worker sent as anything else, `application/octet-stream` included.

Tilted (`pitch` above 0), the map is in 3D: the frame's objects are drawn as 3D models or boxes in their label's color, and the buildings of the `full` and `quiet` looks stand up, solid by default, hiding what is behind them, or with `buildings` set to `see-through` letting it show faintly. The base map's labels stand over the buildings, and so over the frame's lines, points and grids. The objects' headings and the hover outline stay on the ground. `models` says which 3D model a label gets, any other label being a box; the map's assets hold a sedan, [`NEAT_MAP_SEDAN`](../components/map.md#neat_map_sedan). The 3D drawing loads on the first tilt, so a flat map carries none of it. Where it cannot draw on the browser's WebGL (it needs WebGL 2), the objects stay as a flat map draws them, said once in dev mode.

**Terrain.** `terrain` adds relief, opt-in: with it null, the default, nothing of it is fetched or drawn. Set, the `full` and `quiet` looks shade the slopes as hillshade, and while the map is tilted the base map stands on a mesh of the elevation, stretched by `exaggeration`, and the frame's objects stand on it, level or, with `objects` set to `slope`, tilted to it. The map credits the elevation tiles in its corner, "Terrain: Mapterhorn", while it is set.

**From a vehicle's frame.** A vehicle's detections, as the bird's-eye view takes them (meters around it, x forward, y to the left), go on the map through [`neatMapObjectsFromBev`](../components/map.md#neatmapobjectsfrombev) at the vehicle's pose ([`NeatMapPose`](../components/map.md#neatmappose), its position and compass bearing), which gives the map's objects, ids kept. Anything else of the vehicle's frame goes through [`neatMapTransformFromBev`](../components/map.md#neatmaptransformfrombev), an affine transform the app applies itself. The map shows where things are; a point cloud or an occupancy grid belongs in a view of its own.

**Own tiles.** An app cuts its own tiles with the kit's command, `npx neat-map-region`, which runs Planetiler (onthegomap/planetiler on GitHub: with Homebrew, the single-file launcher, or its jar with Java 25) and writes the two files the map takes: `<name>.pmtiles` for `tiles` and `<name>-extras.pmtiles` for `extras`. The area is one or more shapes: `--box` (west, south, east, north, in degrees), `--around` (a point and a width and height in meters), or a named region of the kit's list, such as the nuScenes maps.

```sh
npx neat-map-region --name area --around 8.4247,49.0012,2000x2000
npx neat-map-region nuscenes-singapore-one-north
```

For each shape it downloads the smallest OpenStreetMap extract of Geofabrik's that holds it, once, into `~/.cache/neat-map-region` (`--osm <file>` reads one you have instead), cuts zoom 12 to 16 (`--minzoom`, `--maxzoom`) and prints what the app sets: `panBounds`, a `center` and the zooms. Shapes far apart go into one file, even from different extracts; shapes of different extracts close enough to share a tile are cut from one extract that holds both, or refused. `npx neat-map-region --help` lists the options and regions. The app serves both files with its static assets; the map then needs no network.

`--terrain` also cuts the elevation from Mapterhorn into `<name>-terrain.pmtiles`, for `terrain` (`--terrain-maxzoom`, 13 to 17, 15 by default, sets its highest zoom; Mapterhorn's terrain ends at 13 to 18 depending on the area, and above it MapLibre enlarges the last zoom). Without the flag the command asks Mapterhorn for nothing. It reads only the tiles of your shapes, by byte ranges, and says how many and how large before it does. It smooths the heights by a blur of 5 m, which takes out the curbs and walls a tilted map's ground would show as bumps and keeps the land's shape; `--terrain-smooth` sets the meters, 0 keeping them as Mapterhorn has them. Beyond the elevation tiles the ground lies at 0 m, so a tilted map that looks past their edge shows a wall there: cut the terrain wider than what the map lets the user see (its `panBounds` and `zoomExtent`, and the horizon of a tilted view from them), with a run of its own over a larger shape.

The command cuts the base map with `--building_hide_outlines_with_parts`, which matters on a tilted map: a building that OpenStreetMap maps as an outline and parts stands right only where the tiles mark the outline `hide_3d`, else both stand and the walls they share flicker in stripes. With the flag, Planetiler marks an outline its parts mostly cover.

The view is four models, set by the app and following the user: `center`, `zoom`, `bearing` (degrees clockwise from north) and `pitch` (degrees from straight down). A value the camera cannot take is held to what it can, as MapLibre holds it, while the model keeps what the app wrote: a zoom outside `zoomExtent`, a latitude beyond ±85.051129, a pitch above 85. A value that is no number leaves that part of the view as it is.

The map is still by default. With `interactive`, a drag pans it, the wheel and a pinch zoom it, and a right-drag or two fingers turn and tilt it. With the keyboard's focus on it, the arrow keys pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. No key resets the view, as `0` does in the bird's-eye view and the diagram: an app that wants a reset sets the models. `wheel` says whether a plain wheel zooms the map (`capture`, the default, as the bird's-eye view and the diagram do) or scrolls the page, zooming only with Ctrl or ⌘ held (`ctrl`, for a map in a page that scrolls). With `ctrl` on a touch screen, one finger scrolls the page and two move the map. Turned, an interactive map shows a north button in its top right corner, which turns it back to north (`northControl`, and `turnNorth()` for an app's own button).

The host is a `figure` named by `label`. The host fills the box the app gives it and has no height of its own: give it a height, or it shows nothing. The attribution in its corner credits what the map shows: "© OpenStreetMap contributors" and "© OpenMapTiles" (the tiles' schema) for the base map in `full` and `quiet`, and the app's own in `attribution` in every look. Without a base map (`none`, or no `tiles`) no tile shows, so only the app's credits and the terrain's stay. A credit of the app's that says what one of the map's own says is shown once.

A screen reader hears a summary of the objects, pins and navigation chevron in view, such as "3 car, 1 pin in view". It counts their positions inside the rectangle around what shows, so on a turned or tilted map it counts a little more than shows, toward the horizon most. The summary changes at most once a second.

While it loads the base map (the style, its tiles and their fonts, the extras' tiles and the pictures), the figure is `aria-busy`, until they are loaded and drawn; a picture or a tile that fails to load ends it too. The app's data never makes it busy, so frames at 20 Hz leave it as it is.

It draws with WebGL. Where the browser has none, or the map finds no assets folder (`assets`), the figure says "This browser cannot draw the map." instead.

**Inputs**

- **`tiles`** `NeatMapTiles | null`, default `null`

  The tile source: [`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap), a TileJSON address, or the address of a `.pmtiles` file, absolute or relative to the document.

  Null, the default, is no tile source: a map with `basemap` `none` reads no tile and needs none, and one in `full` or `quiet` draws as `none` does (the background, the pictures and the app's data, credited as `none` is), said once in dev mode. There is no default service, so an app that depends on one, and on the network, says so. A malformed address counts as none.

- **`extras`** `NeatMapTiles | null`, default `null`

  The extras' tile source: the address of a `.pmtiles` file (or a TileJSON) cut with the kit's Planetiler profile, `planetiler/neat-map-extras.yml` in the package, absolute or relative to the document, as `tiles` is. Drawn in `full` and `quiet`, over the areas and under the roads, so a road and the vehicles on it stay clear. Null, the default, draws none and fetches nothing; so does a malformed address.

- **`basemap`** `NeatMapBasemap`, default `'full'`

  How much of the base map shows: `full`, `quiet` or `none`.

- **`basemapLabels`** `NeatMapBasemapLabels`, default `'auto'`

  Which of the base map's labels show, apart from the look's colors: `auto` (the default), the look's own set, every label in `full` and the major ones in `quiet`; `all`; `major`, without the names of medium and minor roads, of places below a town and of points of interest (water, countries and states keep theirs); or `none`. Full colors with few labels are `basemap="full"` with `basemapLabels="major"`. Without a base map (`basemap` `none`) no label shows, whatever this says.

- **`terrain`** `NeatMapTerrain | null`, default `null`

  The terrain: elevation tiles (Terrarium-encoded, 512 px, a TileJSON address such as [`NEAT_MAP_MAPTERHORN`](../components/map.md#neat_map_mapterhorn) or a `.pmtiles` file, absolute or relative to the document) and an optional `exaggeration`. Shades the relief as hillshade in `full` and `quiet`, and while the map is tilted raises the base map over it as a mesh, with the frame's points, lines and objects lying on it and the objects in 3D standing on it. The map credits the elevation tiles in its corner, "Terrain: Mapterhorn" linked to Mapterhorn's attribution page, while it is set, whatever the tiles; an app with elevation from elsewhere credits it in `attribution`. Null, the default, is the map as without terrain: nothing is fetched or drawn. So is terrain whose tiles' address is malformed, which is credited neither.

- **`pictures`** `readonly NeatMapPicture[]`, default `[]`

  The base pictures ([`NeatMapPicture`](../components/map.md#neatmappicture)): the app's own images, such as aerial or satellite photos of the area, or a site's plan, each north up over its `bounds`. They are drawn in the list's order, the first lowest, so a later one lies over an earlier one where they meet: a sharper photo of a detail over a wider one.

  In `full` and `quiet` they lie over the base map's areas (land use, parks, water, the flat buildings, the hillshade) and under the extras, its roads, paths, rails and boundaries, its labels and its buildings in 3D: a photo with the streets and names over it. With `basemap` `none` they are the whole base, and the map reads no tile, so it needs no `tiles` and no network when the app serves the files. The app's data draws over them in every look. They are the same in both schemes, as a photo is.

  While they load, the figure is `aria-busy`, until every one is loaded and drawn or has failed, as for the base map's tiles. A picture that fails to load (a wrong address, a refused CORS request, an image that does not decode, a malformed address) draws nothing, is said once in dev mode and reported by `pictureFailed`. A picture whose bounds are outside the world or too small for MapLibre to place ([`NeatMapPicture.bounds`](../components/map.md#neatmappicture)) draws nothing, is said once in dev mode with its index and reported by `pictureFailed`; the others still draw. Bounds across the antimeridian, or on another copy of the world, are drawn where they are on the globe.

  The map knows a picture by its `id`, or by its index where it has none. A picture with an id keeps its image loaded while it moves in the list and others are inserted or removed; one without is loaded again as a new image when its index changes. A new `src` or new bounds load a picture again either way. Until it is drawn, its rectangle shows what lies under it. Give ids to pictures an app reorders, inserts or removes. A second picture with an id already given is drawn as nothing, said once in dev mode and reported by `pictureFailed`.

  Each picture is one image and one WebGL texture, which nearly every GPU takes up to 4096 px a side; [`NeatMapPicture`](../components/map.md#neatmappicture) says more, and when to reproject a photo to Web Mercator. The map credits nothing for them: give their sources' credits in `attribution`. The empty list, the default, draws none.

- **`buildings`** `NeatMapBuildings`, default `'solid'`

  How the base map's buildings stand on a tilted map: `solid` (the default), which hides what is behind them, or `see-through`, so a vehicle or a detection behind a building still shows.

- **`interactive`** `boolean`, default `false`, transform `booleanAttribute`

  Whether the user moves the map: drag, wheel, pinch, turn, tilt and keys. Still without it.

- **`wheel`** `NeatMapWheel`, default `'capture'`

  What a plain mouse wheel does while the map is interactive: `capture` (the default) zooms the map, as the bird's-eye view and the diagram do; `ctrl` scrolls the page and zooms the map only with Ctrl or ⌘ held, for a map in a page that scrolls.

- **`northControl`** `NeatMapNorthControl`, default `'auto'`

  When an interactive map shows its north button, in its top right corner, which turns it back to north (its tilt kept): `auto` (the default) while it is turned, `always`, or `none`. Its needle points north as the map shows it. A still map has none, and neither has a map that turns with a followed object (`follow` with `followBearing`), which could not stay at north.

- **`zoomExtent`** `readonly [min: number, max: number]`, default `[0, 19]`

  The lowest and highest zoom the camera takes, from 0 (the world) to 19 by default.

- **`panBounds`** `NeatMapBounds | null`, default `null`

  A rectangle the center stays within, in degrees; null for none.

- **`frame`** `NeatMapFrame | null`, default `null`

  What is there now: objects, points, lines and grids, drawn over everything of the base map; null draws none. Give a new object for each moment: the map takes the data again only from a new object, as the bird's-eye view does.

- **`background`** `NeatMapLayer | null`, default `null`

  Lines, points and GeoJSON drawn under the frame, which change rarely: a lane, a site's plan. They lie over the base map's areas and roads and under its labels. Give a new object when it changes.

- **`foreground`** `NeatMapLayer | null`, default `null`

  The same, drawn over the frame and over everything of the base map: a zone, say.

- **`routes`** `readonly NeatMapRoute[]`, default `[]`

  Routes drawn as a navigation app draws them ([`NeatMapRoute`](../components/map.md#neatmaproute)): each path a cased line over the roads and under the street names, the part driven (`progress`) set apart from the part ahead, and its waypoints as a start, numbered or named stops and an end; an alternative quieter, under the others. The kit computes no route: the app gives the path and how far along it the vehicle is.

  To move a route's progress, give a new route (or a new array) that keeps the same `lonLat` array: the map then changes only where the driven part ends, which is cheap at a frame's rate. A new `lonLat` array is a new path. A click on a route or a waypoint is told in `activated`.

- **`styles`** `readonly NeatOverlayClassStyle[]`, default `[]`

  A label's color, line and width, as the video overlays' class rows set them for the tiles.

  A row's dash is measured in line widths, so a wider row's dashes are longer than the bird's-eye view's.

- **`label`** `string`, required

  The map's accessible name: what it shows, such as "The depot".

- **`attribution`** `readonly string[]`, default `[]`

  The app's own credits, each shown as text in the map's corner in every look, after the map's own credits for what it draws (the base map's tiles, the terrain): for the app's data, its tiles or its `pictures`.

  A credit that says what one shown before it says is left out, so each shows once: one of the map's own while the map shows it, such as "© OpenStreetMap contributors" for OpenStreetMap data on a `none` map switched to `full`, or one the list repeats, of which the first stays. Two say the same where they are equal but for case, the spaces at their ends and the kind and number of spaces between words.

- **`assets`** `string`, default `DEFAULT_ASSETS`

  Where the app serves the package's `assets/neat-map` folder (the label fonts and MapLibre's worker), relative to the document or absolute; empty is the document's own folder. The worker is the first map's of the page.

  On another origin (a CDN), that server must allow the page's origin (CORS): the fonts are fetched, and MapLibre starts the worker from a `blob:` script that imports it, so a Content Security Policy must also allow `blob:` workers (`worker-src`). On the page's own origin neither is needed. A malformed address counts as not given: the default, `neat-map/`. In a document whose base is no base for a relative address (an `about:blank` frame), give an absolute one, from the map's first render on: without an assets folder the map has no worker and no fonts and cannot draw, said once in dev mode, and it is not made later.

- **`models`** `NeatMapModels`, default `{}`

  The 3D models of the labels, each a glTF file (`.glb` or `.gltf`): a label to the file's address, relative to the document or absolute, as `tiles` is.

  While the map is tilted (`pitch` above 0) each object is drawn in 3D: as the model of its label if it has one, else as a box. Flat, nothing of 3D is drawn or loaded. No label has a model unless it is named here: `{ car: NEAT_MAP_SEDAN }` draws cars as the sedan the map's assets hold, found in the assets folder wherever `assets` says it is. Each map loads a model once, on its first tilt (three.js itself is loaded once per page). One that does not load stays a box, said once in dev mode.

  A model stands y up with its front toward +z, as glTF has it, and is stretched to its object: its `length` and `width`, and its `height` where the object has one; without `height` the model keeps its own proportion of height to length. A box without `height` is 1.5 m tall. It is drawn in its label's color, not its own, as a see-through shape with edges, and a skinned or animated model as it stands in its bind pose. Its textures are fetched and decoded but never drawn, so strip them from the file, as the kit's sedan is stripped. The app serves the files as it serves its assets. A label whose model's address is malformed is drawn as a box, as one without a model.

- **`markers`** `readonly NeatMapMarker[]`, default `[]`

  Places the app marks, each with an id and a position, drawn by the `ng-template[neatMapMarker]` inside the map, over the data. A marker whose position is no finite number is not shown, and of an id that repeats, the first marker is. A marker given anew with the same id keeps its content, moved to its new position.

- **`pins`** `readonly NeatMapPin[]`, default `[]`

  Named places shown as pins. A pin keeps its content while its ID stays in the list.

- **`navigationChevron`** `NeatMapNavigationChevron | null`

  Draws the vehicle's position and bearing as a chevron. Its size defaults to 38 CSS pixels at every zoom. Use `null` to hide it. Pass a pose or `null` on the map's first render to request antialiasing when the browser creates the canvas.

- **`followBearing`** `boolean`, default `false`, transform `booleanAttribute`

  Whether the camera following an object turns with it, the object's `bearing` up.

- **`followControl`** `NeatMapFollowControl`, default `'auto'`

  Whether the map shows its follow button, in its top right corner beside the north button, while `followState` is not `tracking`: `auto` (the default) or `none`. It is "Back to car 1" while following is `paused` and "Turn with car 1" while `centered`; a press sets `tracking`.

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

  With each frame the camera centers on it, keeping its zoom, tilt and (without `followBearing`) its turn, and the view models follow. While the frame holds no such object the camera stays where it is and `follow` keeps the id, as the object may come back. It is the app's: no move of the user's clears it. What the camera does about it is `followState`: the user zooms and tilts and the camera keeps tracking (the wheel and a pinch then zoom about the object), a pan pauses it, and a turn stops it turning with the object. A new id tracks it from the start.

- **`followState`** `NeatMapFollowState`, default `'tracking'`

  What the camera does about the object `follow` names: `tracking` (the default) keeps it in the middle, turned with it under `followBearing`; `centered` keeps it in the middle but no longer turns with it, since the user turned the map; `paused` leaves the camera where the user panned it, or where `fit()` framed the data. The map sets it as the user moves; the app may too, and `tracking` takes the object back. Of no meaning while `follow` is null.

**Outputs**

- **`activated`** `NeatMapPick`

  A click or tap on the map that is no drag: the object it hit (or null), that object's id, and the position, in degrees.

- **`pointerMove`** `NeatMapPosition | null`

  Where a mouse or pen is over the map, in degrees; null when it leaves.

  It emits at most once a frame, and only when the position changed. The map moving under a pointer that stays moves it too.

- **`pinActivated`** `NeatMapPin['id']`

  A click, tap or keyboard activation of an interactive pin, by ID.

- **`pinHovered`** `NeatMapPin['id'] | null`

  The pin under the mouse or pen, by ID. Null on exit or when the hovered pin is removed.

- **`pictureFailed`** `NeatMapPictureFailure`

  A picture of `pictures` the map does not draw ([`NeatMapPictureFailure`](../components/map.md#neatmappicturefailure)): the app's own picture, its index, why (`load`, `bounds` or `id`) and a message for a log. Every picture the map does not draw is told here, whatever the reason, so an app can tell its user.

  It is told once for each failure of a picture as the map draws it. A picture whose `src` and bounds stay (and its index, without an id) is not told again when the map draws anew, as for a scheme or look switch; one given a new `src` or new bounds that fails again is. It is told after the change that made it, never while the map is destroyed. The dev-mode warnings stay, for an app that does not listen.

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

  Frames all the data: the frame's objects, points, lines and grids, the layers, markers, pins, routes with their waypoints, and navigation chevron. It leaves a tenth of the map's smaller side around them within its zoom extent, keeping its turn and tilt. It moves over 250 ms, or at once under reduced motion, and the view models follow. A single position is centered at the zoom the map has. It pauses following (`followState`). With nothing to frame, or before the map draws, it does nothing.

- **`turnNorth`**

  ```ts
  turnNorth(): void
  ```

  Turns the map back to north (bearing 0), its center, zoom and tilt kept, over 250 ms on the fit's curve or at once under reduced motion; the view models follow. While the camera follows an object, it keeps the object in the middle as it turns, and `followState` stays as it is. The north button calls it; an app may too. Before the map draws, it does nothing.

### `NeatMapTiles`

Type from `@sima-palette/ui/map`.

Where a map's tiles come from: a TileJSON address, or the address of a `.pmtiles` file, absolute or relative to the document.

```ts
type NeatMapTiles = string
```

### `NeatMapTerrain`

Interface from `@sima-palette/ui/map`.

Where a map's terrain comes from and how strongly it shows: elevation tiles in the Terrarium encoding, drawn as hillshade and, while the map is tilted, as relief under the base map.

**Members**

- **`tiles`** `NeatMapTiles`

  The elevation tiles: a TileJSON address, such as [`NEAT_MAP_MAPTERHORN`](../components/map.md#neat_map_mapterhorn), or the address of a `.pmtiles` file. They hold Terrarium-encoded 512 px tiles. The map credits Mapterhorn for them, as the tiles [`NEAT_MAP_MAPTERHORN`](../components/map.md#neat_map_mapterhorn) names and the map region command cuts are its; an app with elevation from elsewhere gives that source's credit in `attribution`.

- **`exaggeration`** `number`, optional

  How much the raised ground of a tilted map is stretched: 1 is true height, 0 is flat, up to 5. Unset, or a value that is no finite number, counts as 1. The hillshade shades the slopes as they are, whatever it is.

- **`objects`** `'level' | 'slope'`, optional

  How the frame's objects stand on the terrain while the map is tilted: `level` (the default) at the ground under their middle, so on a slope one end sinks into it, or `slope`, tilted to the ground under them, front to back and side to side. `slope` asks the terrain's elevation at four points of each object instead of one, on every update of the frame.

### `NeatMapPicture`

Interface from `@sima-palette/ui/map`.

One of the map's base pictures ([`NeatMap`](../components/map.md#neatmap)'s `pictures`): the app's own image, such as an aerial or satellite photo of an area or a site's plan, laid north up over a rectangle of the earth.

Its top edge lies on `bounds.north` and its left edge on `bounds.west`, and the map stretches it to the rectangle, turning and tilting it with the map. In `full` and `quiet` it lies over the base map's areas (land use, parks, water, the flat buildings, the hillshade) and under its roads, labels and buildings in 3D; with `basemap` `none` it is the whole base.

MapLibre places the image as it places its tiles, linearly in Web Mercator between its corners. So the image must be north up, its rows along parallels and its columns along meridians. It fits exactly when its rows are evenly spaced in Web Mercator (EPSG:3857). One whose rows are evenly spaced in latitude (EPSG:4326) is off most in its middle row, by about `R · Δφ · tan φ / 8` pixels for `R` rows over `Δφ` radians of latitude `φ`. That is `tan φ · L² / (8 · 6378 km)` for a picture `L` tall: about 0.1 m for 2 km and 0.6 m for 5 km at 49°, growing with the square of the height. In pixels, it stays under half a pixel for 4096 rows over 3 km at mid latitudes; above that, or nearer the poles, reproject the picture to Web Mercator first.

A photo in UTM or a national grid is north up only along one meridian of its zone: its grid north turns away from true north elsewhere, and its rows do not run along parallels. Reproject it to Web Mercator whatever its size (`gdalwarp -t_srs EPSG:3857`, say), and give the corners of the reprojected image as `bounds`, in degrees.

Each picture is one WebGL texture. A side longer than the GPU's maximum texture size draws nothing, or a black rectangle, and the map hears of no error. 4096 px a side is safe on nearly every GPU; lay a larger image as several pictures.

**Members**

- **`id`** `string`, optional

  What identifies it, stable across updates: the map then knows it by this, so it keeps the picture's image loaded while it moves in the list or others are inserted or removed; a new `src` or new bounds still load it again. Without an id the map knows it by its index in `pictures`. A second picture with an id already given, even by a picture drawn as nothing, is drawn as nothing, said once in dev mode.

- **`src`** `string`

  The picture's address: a PNG, JPEG or WebP file, absolute or relative to the document, as `tiles` is. On another origin its server must allow the page's origin (CORS), since the map fetches it. A malformed address draws nothing, a `load` failure (`pictureFailed`).

- **`bounds`** `NeatMapBounds`

  The rectangle it covers: west below east, south below north, latitudes within the map's (±85.051129), at most 360° of longitude, and its longer side more than about 0.6 m at the equator (less nearer the poles), the smallest image MapLibre can place. A picture across the antimeridian takes an east beyond 180, such as west 175 and east 185 (or a west below -180); longitudes on another copy of the world, such as 535 to 545, are laid where they are on the globe.

### `NeatMapPictureFailure`

Interface from `@sima-palette/ui/map`.

A picture of [`NeatMap`](../components/map.md#neatmap)'s `pictures` the map does not draw, and why: what `pictureFailed` emits, so an app can tell its user, try another address or drop the picture.

**Members**

- **`picture`** `NeatMapPicture`

  The app's own picture, the object given in `pictures`: an app finds it so, or by its `id`.

- **`index`** `number`

  Its index in `pictures` when it failed.

- **`reason`** `'load' | 'bounds' | 'id'`

  Why it is not drawn: `load`, its image did not load (a wrong address, a refused CORS request, an image that does not decode, or an address the browser cannot parse); `bounds`, the map cannot place its bounds ([`NeatMapPicture.bounds`](../components/map.md#neatmappicture)); `id`, an earlier picture has its id.

- **`message`** `string`

  What went wrong, in words for a log, not for a user: for `bounds` and `id` the words the map says in dev mode, for `load` MapLibre's error (or, for a malformed address, the parser's).

### `NeatMapBasemap`

Type from `@sima-palette/ui/map`.

How much of the base map the map draws: `full` is the roads, water, buildings and every label, `quiet` is paler, with major labels only and no points of interest by default, and `none` draws nothing but the app's data on the map's background. [`NeatMapBasemapLabels`](../components/map.md#neatmapbasemaplabels) chooses the labels apart from the look.

```ts
type NeatMapBasemap = 'full' | 'quiet' | 'none'
```

### `NeatMapBasemapLabels`

Type from `@sima-palette/ui/map`.

Which of the base map's labels the map draws (the names of streets, places and water, and the points of interest), apart from how strong its colors are: `all`, the set `full` draws; `major`, the set `quiet` draws, without the names of medium and minor roads, of places below a town and of points of interest (water, countries and states keep theirs); `none`, no label of the base map; or `auto`, the look's own set (`major` in `quiet`, `all` otherwise). A map without a base map (`none`) draws no label whatever this says.

```ts
type NeatMapBasemapLabels = 'auto' | 'all' | 'major' | 'none'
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

  The rectangle the cells cover, by the rule a base picture's bounds follow ([`NeatMapPicture.bounds`](../components/map.md#neatmappicture)): a grid outside it is drawn as nothing.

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

### `NeatMapRoute`

Interface from `@sima-palette/ui/map`.

A route the app hands the map to draw in a navigation app's look: its path as a cased line, the part already driven set apart from the part ahead, direction marks along it, and its waypoints as a start, numbered or named stops and an end. The kit computes no route and moves nothing onto one: the path comes from the app's planner or a routing service, and the app says how far along it the vehicle is.

Updating it is cheap while its path stays: give a new route object, or a new array, that keeps the same `lonLat` array, and the map changes only where the driven part ends. A new `lonLat` array is a new path, and a new `waypoints` array new waypoints; the map compares both by identity, at most once a frame.

**Members**

- **`id`** `NeatMapRouteId`

  What identifies it, stable across updates; a second route with an id already given is left out.

- **`lonLat`** `Float64Array`

  The path: longitude, latitude pairs in degrees, in driving order, as a line's. A position that is no finite number is left out; a path of fewer than two positions draws no line.

- **`waypoints`** `readonly NeatMapWaypoint[]`, optional

  Its waypoints in order: the first is its start, the last its end, those between stops numbered from 1; a single waypoint is an end. An alternative draws none.

- **`progress`** `number | null`, optional

  Meters along the path already driven, on the ground along `lonLat` as given (the sum of its segments' great-circle lengths), so give it along the same polyline; the rest is ahead. Below 0 is 0, past the path's end all of it is driven, and unset or a value that is no finite number draws all of it ahead. An alternative ignores it.

- **`alternative`** `boolean`, optional

  Whether it is an alternative to the others, such as a slower way to the same end: drawn quieter, under every route that is not one, with no direction marks, no progress and no waypoints.

- **`data`** `unknown`, optional

  The app's own; the map never reads it.

### `NeatMapRouteId`

Type from `@sima-palette/ui/map`.

What identifies a route across updates: its `id`.

```ts
type NeatMapRouteId = string | number
```

### `NeatMapWaypoint`

Interface from `@sima-palette/ui/map`.

A place on a route: its start, a stop or its end, by its order in the route's `waypoints`. The map draws it where it is given; it is not moved onto the route's path.

**Members**

- **`name`** `string`, optional

  Shown beside its mark; without one, a stop shows its number only.

- **`passed`** `boolean`, optional

  Whether the vehicle is past it: drawn in the driven part's color. The app decides, as it decides `progress`, since a route that loops passes a place twice.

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

### `NeatMapPin`

Interface from `@sima-palette/ui/map`.

A named place on the map, drawn as a pin that stays over its coordinate as the view moves.

**Members**

- **`id`** `string | number`

  What identifies the pin across updates and in activation and hover events.

- **`label`** `string`

  The text in the pill and the accessible name of an interactive pin.

- **`shape`** `NeatMapPinShape`, optional

  How the pin reaches its coordinate. The default is `pill`.

- **`style`** `NeatMapPinStyle`, optional

  How the pin's label is filled. The default is `outlined`.

- **`color`** `string`, optional

  The pin's accent, such as a CSS token reference or a hex color. The default is `var(--primary)`.

- **`image`** `string`, optional

  The image shown before the label, with the label naming the pin.

- **`icon`** `NeatIconName | NeatIconGlyph`, optional

  The icon before the label when the pin has no image.

- **`interactive`** `boolean`, optional

  Whether the pin is a button that emits [`NeatMap.pinActivated`](../components/map.md#neatmap).

- **`selected`** `boolean`, optional

  The app's pressed state for an interactive pin that acts as a toggle.

### `NeatMapPinShape`

Type from `@sima-palette/ui/map`.

How a pin marks its coordinate. A pill has a pointer, and a dot connects to its label by a stem.

```ts
type NeatMapPinShape = 'pill' | 'dot'
```

### `NeatMapPinStyle`

Type from `@sima-palette/ui/map`.

Whether the pin's label is filled with its accent color or outlined in it.

```ts
type NeatMapPinStyle = 'solid' | 'outlined'
```

### `NeatMapNavigationChevron`

Interface from `@sima-palette/ui/map`.

A vehicle's position and direction, shown by the map's orange and white chevron.

**Members**

- **`size`** `number`, optional

  Longest span on screen in CSS pixels. Defaults to 38 when absent or invalid.

### `NeatMapModels`

Type from `@sima-palette/ui/map`.

The 3D models of the labels: a label ("car") to the address of a glTF file (`.glb` or `.gltf`), relative to the document or absolute.

```ts
type NeatMapModels = Readonly<Record<string, string>>
```

### `NeatMapNorthControl`

Type from `@sima-palette/ui/map`.

When an interactive map shows its north button, which turns it back to north: `auto` while it is turned, `always`, or `none`.

```ts
type NeatMapNorthControl = 'none' | 'auto' | 'always'
```

### `NeatMapFollowState`

Type from `@sima-palette/ui/map`.

What the camera does about the object `follow` names: `tracking` keeps it in the middle (turned with it under `followBearing`); `centered` keeps it in the middle but no longer turns with it, since the user turned the map; `paused` leaves the camera where the user panned it.

```ts
type NeatMapFollowState = 'tracking' | 'centered' | 'paused'
```

### `NeatMapFollowControl`

Type from `@sima-palette/ui/map`.

Whether the map shows its follow button while its camera does not track the object followed.

```ts
type NeatMapFollowControl = 'auto' | 'none'
```

### `NeatMapPick`

Interface from `@sima-palette/ui/map`.

A click or tap on the map (not a drag): what it hit, and where. An object under it wins over a route, and a route's waypoint over its line, so at most one of `object` and `route` is set.

**Members**

- **`object`** `NeatMapObject | null`

  The object under it, or null for none.

- **`id`** `NeatMapObjectId | null`

  That object's id (its index without one), or null.

- **`route`** `NeatMapRoute | null`

  The route under it, as the app gave it in `routes`, where no object is: its line, an alternative's or one of its waypoints. Null for none.

- **`waypoint`** `number | null`

  The index in that route's `waypoints` of the waypoint under it, or null for none.

- **`event`** `MouseEvent`

  The click itself, for its modifier keys.

### `NeatMapPose`

Interface from `@sima-palette/ui/map`.

Where a vehicle is on the map and which way it faces: its position and its compass bearing, as GPS or a localization gives them. What [`neatMapObjectsFromBev`](../components/map.md#neatmapobjectsfrombev) and [`neatMapTransformFromBev`](../components/map.md#neatmaptransformfrombev) take to place what the vehicle sees around it.

**Members**

- **`bearing`** `number`

  Degrees clockwise from north, the way the vehicle's forward axis (its x) points.

### `NeatMapTransform`

Type from `@sima-palette/ui/map`.

A 2D affine transform from meters around a vehicle (x forward, y to the left) to the map, as `[a, b, c, d, e, f]`: longitude `a·x + c·y + e`, latitude `b·x + d·y + f`. The six numbers are laid out as a canvas's, SVG's and `DOMMatrix`'s, so an app can compose them with its own (a sensor's place on the vehicle) before it applies them.

```ts
type NeatMapTransform = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
]
```

### `neatMapObjectsFromBev`

Function from `@sima-palette/ui/map`.

A vehicle's objects (the bird's-eye view's [`NeatBevObject`](../components/bev.md#neatbevobject), its detections or tracks in meters around it) on the map, for a vehicle at `pose`: each at its place ([`neatMapTransformFromBev`](../components/map.md#neatmaptransformfrombev)), its heading the pose's bearing less its yaw in degrees, held to 0 to 360, with its id, label, text, length and width as they are. Since the ids stay, a bird's-eye view and a map bound to one `hovered` outline the same object. A pose or a value that is no finite number gives a position or bearing that is none, which the map leaves out; nothing throws.

```ts
neatMapObjectsFromBev(objects: readonly NeatBevObject[], pose: NeatMapPose): NeatMapObject[]
```

### `neatMapTransformFromBev`

Function from `@sima-palette/ui/map`.

The transform from a vehicle's frame to the map, for a vehicle at `pose`: for an app that places on the map more than its objects (a path it plans, a sensor's field of view), composing it with its own transforms first where it needs (a sensor's place on the vehicle).

It is the local east-north approximation the map places its objects' outlines by, under a centimeter off within a few hundred meters of the vehicle, so for what the vehicle's sensors see, not for a whole region. It moves positions only: the map's degrees of longitude are shorter than its degrees of latitude, so it stretches a direction. A heading on the map is the pose's bearing less the yaw in degrees, as [`neatMapObjectsFromBev`](../components/map.md#neatmapobjectsfrombev) turns its objects.

```ts
const [a, b, c, d, e, f] = neatMapTransformFromBev(pose);
const lon = a * x + c * y + e;
const lat = b * x + d * y + f;
```

```ts
neatMapTransformFromBev(pose: NeatMapPose): NeatMapTransform
```

### `NEAT_MAP_OPENFREEMAP`

Constant from `@sima-palette/ui/map`.

OpenFreeMap's planet tiles, the address to pass as `tiles` for a map of the world with no tile server of your own. There is no default tile source: an app names its own, and says so by passing this or another address.

```ts
const NEAT_MAP_OPENFREEMAP: "https://tiles.openfreemap.org/planet"
```

### `NEAT_MAP_MAPTERHORN`

Constant from `@sima-palette/ui/map`.

Mapterhorn's elevation tiles, the address to pass as `terrain.tiles` for terrain with no tile server of your own. Like [`NEAT_MAP_OPENFREEMAP`](../components/map.md#neat_map_openfreemap) it is a free online service with no guarantees, so an app that must work offline names its own `.pmtiles` file instead. The tiles' data is under each of its sources' licenses, which the map credits in its corner while `terrain` is set.

```ts
const NEAT_MAP_MAPTERHORN: "https://tiles.mapterhorn.com/tilejson.json"
```

### `NEAT_MAP_SEDAN`

Constant from `@sima-palette/ui/map`.

The kit's sedan, a 3D model of a car (Kenney's Car Kit, CC0) that the map's assets hold: give it a label in `models`, `{ car: NEAT_MAP_SEDAN }`. The map finds it in its assets folder, wherever `assets` says that is.

```ts
const NEAT_MAP_SEDAN: "neat-map:models/sedan.glb"
```
