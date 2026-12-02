<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Grid

_Layout_ · [All topics](../README.md)

Lays its children out in columns and rows, and arranges them anew from widths of its own:

```html
<neat-grid columns="2">
  <neat-card title="CPU">…</neat-card>
  <neat-card title="Memory">…</neat-card>
</neat-grid>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/areas.dark.webp">
<img src="../images/grid/areas.light.webp" alt="Grid: Areas" width="1116">
</picture>

```ts
import { NeatGrid, NeatGridCell } from '@sima-palette/ui/grid';
```

## Examples

### Two columns

Four cards in two equal columns. `columns="2"` is the whole arrangement: the cards fill the places in order, a row at a time, with the grid's gap between them.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/two-columns.dark.webp">
<img src="../images/grid/two-columns.light.webp" alt="Grid: Two columns" width="1116">
</picture>

<details>
<summary>Code</summary>

`1-two-columns.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatGrid } from '@sima-palette/ui/grid';

@Component({
  selector: 'app-two-columns',
  imports: [NeatChartCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-two-columns.example.html',
})
export class TwoColumns {}
```

`1-two-columns.example.html`

```html
<neat-grid columns="2">
  <neat-chart-card heading="CPU usage" value="34" unit="%" caption="All cores" />
  <neat-chart-card heading="Memory" value="2.1" unit="GB" caption="Of 8 GB" />
  <neat-chart-card
    heading="MLA temperature"
    value="78.2"
    unit="°C"
    caption="Hottest of 8 sensors"
  />
  <neat-chart-card heading="Board power" value="11.4" unit="W" caption="Now" />
</neat-grid>
```

</details>

### Areas

A dashboard laid out by areas. Each row of `areas` names the cells in it, and a name written in neighboring places spans them: the chart takes two columns, the board's card two rows.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/areas.dark.webp">
<img src="../images/grid/areas.light.webp" alt="Grid: Areas" width="1116">
</picture>

<details>
<summary>Code</summary>

`2-areas.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatChartCard, NeatTimeChart } from '@sima-palette/ui/charts';
import { NeatDetails } from '@sima-palette/ui/details';
import { NeatGrid, NeatGridCell } from '@sima-palette/ui/grid';
import { CPU, percent, TIMES } from './data';

@Component({
  selector: 'app-areas',
  imports: [NeatCard, NeatChartCard, NeatDetails, NeatGrid, NeatGridCell, NeatTimeChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-areas.example.html',
})
export class Areas {
  protected readonly areas = ['chart chart side', 'power temperature side'];
  protected readonly cpu = CPU;
  protected readonly times = TIMES;
  protected readonly percent = percent;
}
```

`2-areas.example.html`

```html
<neat-grid [areas]="areas">
  <neat-chart-card neatGridCell="chart" heading="CPU usage" value="34" unit="%" caption="All cores">
    <neat-time-chart
      label="CPU usage"
      headless
      [valueLabels]="false"
      [series]="cpu"
      [times]="times"
      [domain]="[0, 100]"
      [format]="percent"
    />
  </neat-chart-card>
  <neat-card neatGridCell="side" title="Board">
    <dl neatDetails>
      <dt>Model</dt>
      <dd>Modalix DevKit</dd>
      <dt>Address</dt>
      <dd>192.168.1.20</dd>
      <dt>Up for</dt>
      <dd>3 d 04 h</dd>
      <dt>Streams</dt>
      <dd>4</dd>
    </dl>
  </neat-card>
  <neat-chart-card neatGridCell="power" heading="Board power" value="11.4" unit="W" caption="Now" />
  <neat-chart-card
    neatGridCell="temperature"
    heading="MLA temperature"
    value="78.2"
    unit="°C"
    caption="Hottest of 8 sensors"
  />
</neat-grid>
```

`data.ts`

```ts
import type { NeatChartFormat, NeatSeries } from '@sima-palette/ui/charts';

/**
 * Eight minutes of samples four seconds apart, ending at a fixed instant so the demo stands still.
 */
const SAMPLES = 120;
export const TIMES: readonly number[] = Array.from(
  { length: SAMPLES },
  (_, index) => Date.UTC(2026, 9, 24, 12, 0, 0) + index * 4000,
);

/** A smooth CPU load between 20 and 62 %. */
export const CPU: readonly NeatSeries[] = [
  {
    key: 'cpu',
    label: 'CPU',
    values: TIMES.map((_, index) => {
      const wave = (Math.sin((index / SAMPLES) * 3 * 2 * Math.PI) + 1) / 2;
      return Number((20 + wave * 42).toFixed(2));
    }),
  },
];

export const percent: NeatChartFormat = (value) => `${value.toFixed(0)}%`;
```

</details>

### Shares

Columns of different widths: two shares, one share and a fixed 12rem. The fixed column keeps its width, and the shares split what is left, two to one.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/shares.dark.webp">
<img src="../images/grid/shares.light.webp" alt="Grid: Shares" width="1116">
</picture>

<details>
<summary>Code</summary>

`3-shares.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatGrid } from '@sima-palette/ui/grid';

@Component({
  selector: 'app-shares',
  imports: [NeatCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-shares.example.html',
  styleUrl: './shares.example.css',
})
export class Shares {}
```

`3-shares.example.html`

```html
<neat-grid [columns]="[2, 1, '12rem']">
  <neat-card title="Camera 1" subtitle="Two shares">
    <p>Front door, 1920 × 1080 at 30 fps.</p>
  </neat-card>
  <neat-card title="Detections" subtitle="One share">
    <p>Person, car, person.</p>
  </neat-card>
  <neat-card title="Model" subtitle="12rem">
    <p>YOLOv8n, 640 × 640.</p>
  </neat-card>
</neat-grid>
```

`shares.example.css`

```css
p {
  margin: 0;
}
```

</details>

### By width

One column, two from a width of 24rem and four from 40rem. The widths are the grid's own, not the window's, so the same grid arranges itself to the room it is given: a side panel, a card, a whole page.

Drag the box's corner to make it narrower or wider; the line under it says how wide the grid is.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/by-width.dark.webp">
<img src="../images/grid/by-width.light.webp" alt="Grid: By width" width="1116">
</picture>

<details>
<summary>Code</summary>

`4-by-width.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatGrid, type NeatGridLayout } from '@sima-palette/ui/grid';

@Component({
  selector: 'app-by-width',
  imports: [NeatChartCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-by-width.example.html',
  styleUrl: './resizable.example.css',
})
export class ByWidth {
  protected readonly layouts: NeatGridLayout[] = [
    { minWidth: '24rem', columns: 2 },
    { minWidth: '40rem', columns: 4 },
  ];

  /** The grid's width in rem, for the line under the box. */
  protected readonly width = signal<number | null>(null);
  private readonly grid = viewChild.required(NeatGrid, { read: ElementRef<HTMLElement> });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.grid().nativeElement;
      const rem = parseFloat(getComputedStyle(element.ownerDocument.documentElement).fontSize);
      const observer = new ResizeObserver(([entry]) =>
        this.width.set(entry.contentRect.width / rem),
      );
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
```

`4-by-width.example.html`

```html
<div class="box">
  <neat-grid [layouts]="layouts">
    <neat-chart-card heading="CPU usage" value="34" unit="%" caption="All cores" />
    <neat-chart-card heading="Memory" value="2.1" unit="GB" caption="Of 8 GB" />
    <neat-chart-card heading="MLA temperature" value="78.2" unit="°C" caption="Hottest of 8" />
    <neat-chart-card heading="Board power" value="11.4" unit="W" caption="Now" />
  </neat-grid>
</div>
@if (width(); as rem) {
  <p class="width">The grid is {{ rem.toFixed(1) }}rem wide.</p>
}
```

`resizable.example.css`

```css
/* A box the reader resizes by its corner, standing in for the room a grid is given. */
.box {
  overflow: auto;
  resize: horizontal;
  max-width: 100%;
  min-width: 12rem;
  padding: var(--neat-space-3);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
}

.width {
  margin: var(--neat-space-2) 0 0;
  color: var(--muted-foreground);
  font-size: var(--neat-text-sm);
}
```

</details>

### Nested

A grid in another grid's cell, each arranged by its own width. The outer grid puts the board beside the figures from 40rem; the figures' grid takes two columns from 28rem of its own.

Widen the box past 40rem: the board moves beside the figures, and their grid, narrower now, goes back to one column. Widen it further and the figures take two columns again.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/nested.dark.webp">
<img src="../images/grid/nested.light.webp" alt="Grid: Nested" width="1116">
</picture>

<details>
<summary>Code</summary>

`5-nested.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatDetails } from '@sima-palette/ui/details';
import { NeatGrid, type NeatGridLayout } from '@sima-palette/ui/grid';

@Component({
  selector: 'app-nested',
  imports: [NeatCard, NeatChartCard, NeatDetails, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-nested.example.html',
  styleUrl: './resizable.example.css',
})
export class Nested {
  protected readonly page: NeatGridLayout[] = [{ minWidth: '40rem', columns: [2, 1] }];
  protected readonly figures: NeatGridLayout[] = [{ minWidth: '28rem', columns: 2 }];
}
```

`5-nested.example.html`

```html
<div class="box">
  <neat-grid [layouts]="page">
    <neat-grid [layouts]="figures">
      <neat-chart-card heading="CPU usage" value="34" unit="%" caption="All cores" />
      <neat-chart-card heading="Memory" value="2.1" unit="GB" caption="Of 8 GB" />
      <neat-chart-card heading="MLA temperature" value="78.2" unit="°C" caption="Hottest of 8" />
      <neat-chart-card heading="Board power" value="11.4" unit="W" caption="Now" />
    </neat-grid>
    <neat-card title="Board">
      <dl neatDetails>
        <dt>Model</dt>
        <dd>Modalix DevKit</dd>
        <dt>Address</dt>
        <dd>192.168.1.20</dd>
        <dt>Up for</dt>
        <dd>3 d 04 h</dd>
      </dl>
    </neat-card>
  </neat-grid>
</div>
```

`resizable.example.css`

```css
/* A box the reader resizes by its corner, standing in for the room a grid is given. */
.box {
  overflow: auto;
  resize: horizontal;
  max-width: 100%;
  min-width: 12rem;
  padding: var(--neat-space-3);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
}

.width {
  margin: var(--neat-space-2) 0 0;
  color: var(--muted-foreground);
  font-size: var(--neat-text-sm);
}
```

</details>

### Rows share a height

Rows that split a height: one share and two shares of the 18rem the grid is given. Without a height of its own, a grid sizes such rows to their content, so the height comes from the layout around it: here the example's stylesheet, in an app the page or a panel.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/rows-share-a-height.dark.webp">
<img src="../images/grid/rows-share-a-height.light.webp" alt="Grid: Rows share a height" width="1116">
</picture>

<details>
<summary>Code</summary>

`6-rows-share-a-height.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatGrid } from '@sima-palette/ui/grid';

@Component({
  selector: 'app-rows-share-a-height',
  imports: [NeatCard, NeatGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-rows-share-a-height.example.html',
  styleUrl: './rows-share-a-height.example.css',
})
export class RowsShareAHeight {}
```

`6-rows-share-a-height.example.html`

```html
<neat-grid [rows]="[1, 2]">
  <neat-card title="Summary" subtitle="One share">
    <p>Four streams, all live.</p>
  </neat-card>
  <neat-card title="Events" subtitle="Two shares">
    <p>Person at the front door, 12:04.</p>
    <p>Car in the garage, 11:58.</p>
  </neat-card>
</neat-grid>
```

`rows-share-a-height.example.css`

```css
neat-grid {
  height: 18rem;
}

p {
  margin: 0;
}
```

</details>

### Areas by width

Areas that change with the grid's width, and a cell a narrow arrangement leaves out. Below 32rem the areas name the chart and the power card only, so the board's card is not shown; from 32rem a layout's areas put it beside them, two rows high.

Drag the box's corner to make it narrower or wider.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/grid/areas-by-width.dark.webp">
<img src="../images/grid/areas-by-width.light.webp" alt="Grid: Areas by width" width="1116">
</picture>

<details>
<summary>Code</summary>

`7-areas-by-width.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatChartCard, NeatTimeChart } from '@sima-palette/ui/charts';
import { NeatDetails } from '@sima-palette/ui/details';
import { NeatGrid, NeatGridCell, type NeatGridLayout } from '@sima-palette/ui/grid';
import { CPU, percent, TIMES } from './data';

@Component({
  selector: 'app-areas-by-width',
  imports: [NeatCard, NeatChartCard, NeatDetails, NeatGrid, NeatGridCell, NeatTimeChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-areas-by-width.example.html',
  styleUrl: './resizable.example.css',
})
export class AreasByWidth {
  protected readonly layouts: NeatGridLayout[] = [
    { minWidth: '32rem', areas: ['chart board', 'power board'], columns: [2, 1] },
  ];
  protected readonly cpu = CPU;
  protected readonly times = TIMES;
  protected readonly percent = percent;
}
```

`7-areas-by-width.example.html`

```html
<div class="box">
  <neat-grid [areas]="['chart', 'power']" [layouts]="layouts">
    <neat-chart-card
      neatGridCell="chart"
      heading="CPU usage"
      value="34"
      unit="%"
      caption="All cores"
    >
      <neat-time-chart
        label="CPU usage"
        headless
        [valueLabels]="false"
        [series]="cpu"
        [times]="times"
        [domain]="[0, 100]"
        [format]="percent"
      />
    </neat-chart-card>
    <neat-chart-card
      neatGridCell="power"
      heading="Board power"
      value="11.4"
      unit="W"
      caption="Now"
    />
    <neat-card neatGridCell="board" title="Board">
      <dl neatDetails>
        <dt>Model</dt>
        <dd>Modalix DevKit</dd>
        <dt>Address</dt>
        <dd>192.168.1.20</dd>
        <dt>Up for</dt>
        <dd>3 d 04 h</dd>
      </dl>
    </neat-card>
  </neat-grid>
</div>
```

`data.ts`

```ts
import type { NeatChartFormat, NeatSeries } from '@sima-palette/ui/charts';

/**
 * Eight minutes of samples four seconds apart, ending at a fixed instant so the demo stands still.
 */
const SAMPLES = 120;
export const TIMES: readonly number[] = Array.from(
  { length: SAMPLES },
  (_, index) => Date.UTC(2026, 9, 24, 12, 0, 0) + index * 4000,
);

/** A smooth CPU load between 20 and 62 %. */
export const CPU: readonly NeatSeries[] = [
  {
    key: 'cpu',
    label: 'CPU',
    values: TIMES.map((_, index) => {
      const wave = (Math.sin((index / SAMPLES) * 3 * 2 * Math.PI) + 1) / 2;
      return Number((20 + wave * 42).toFixed(2));
    }),
  },
];

export const percent: NeatChartFormat = (value) => `${value.toFixed(0)}%`;
```

`resizable.example.css`

```css
/* A box the reader resizes by its corner, standing in for the room a grid is given. */
.box {
  overflow: auto;
  resize: horizontal;
  max-width: 100%;
  min-width: 12rem;
  padding: var(--neat-space-3);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
}

.width {
  margin: var(--neat-space-2) 0 0;
  color: var(--muted-foreground);
  font-size: var(--neat-text-sm);
}
```

</details>

## API

### `NeatGrid`

Component from `@sima-palette/ui/grid`, selector `neat-grid`.

For a page's or a panel's parts side by side: cards on a dashboard, gauges in a side panel. Its own inputs are its arrangement at any width, and `layouts` gives other arrangements from given widths of the grid on:

```html
<neat-grid [areas]="['speed voice', 'ttft ttfa']" rowGap="6" [layouts]="wide">
  <neat-gauge neatGridCell="speed" … />
  <neat-gauge neatGridCell="voice" … />
  <neat-chart-card neatGridCell="ttft" … />
  <neat-chart-card neatGridCell="ttfa" … />
</neat-grid>
```

```ts
readonly wide: NeatGridLayout[] = [{ minWidth: '36rem', areas: ['speed voice ttft ttfa'] }];
```

**Tracks.** `columns` and `rows` each take a [`NeatGridTracks`](../layout/grid.md#neatgridtracks): a number is that many equal tracks; a list gives each track, where a number is a share (`[2, 1]`: two thirds and one third), a length is fixed (`'12rem'`, `'240px'`) and `'auto'` takes its content's size. A share may shrink to nothing, so a cell shrinks with its track instead of pushing the grid wider than its container. Without `columns`, the grid has as many equal columns as its areas are wide, or one. Without `rows`, each row takes its content's height. Rows with shares split the height the grid is given; a grid with no height of its own sizes them to their content.

**Areas.** `areas` names the places of the cells, a row at a time ([`NeatGridCell`](../layout/grid.md#neatgridcell)). A name written in neighboring places spans them, which is the one way a cell covers several tracks.

**Gaps.** The grid owns the space between its cells and nothing around itself: the page, the side panel or the card it sits in owns its inset, so grids inside grids add nothing up. `gap` is a step of the kit's spacing scale ([`NeatGridGap`](../layout/grid.md#neatgridgap)), 3 by default.

**Widths.** The arrangement in effect is the grid's own, or the one layout with the largest `minWidth` the grid's width reaches. That width is the grid's own, not the window's: the grid is a container (`container-type: inline-size`), so a grid in a side panel or in another grid's cell follows the room it has. It fills its container's width as a block does, also in a flex row or column, and shrinks beside its siblings there; give it a width to make it narrower.

A grid inside another grid's cell follows its own width. Give the track it sits in a share or a length, not `'auto'`: the inner grid takes no width from its content (it is a container), so beside shares an `'auto'` track holding it comes to nothing.

Its cells must be its own children ([`NeatGridCell`](../layout/grid.md#neatgridcell)). What is wrong in an arrangement (areas rows of different lengths, an area that is not a rectangle, a track that is no share, length or `'auto'`) is said once in dev mode, and the grid shows its children in one column instead.

**Inputs**

- **`columns`** `NeatGridTracks | undefined`, default `undefined`, transform `tracksAttribute`

  The columns: a number for that many equal columns (`columns="2"`), or a list of tracks, each a share, a length in `rem` or `px` or `'auto'` (`[columns]="[2, 1, '12rem']"`). By default as many equal columns as the areas are wide, or one.

- **`rows`** `NeatGridTracks | undefined`, default `undefined`, transform `tracksAttribute`

  The rows, as `columns` takes them. By default each row takes its content's height; rows with shares split the height the grid is given.

- **`areas`** `readonly string[]`

  Where the named cells go: a list of rows, each the names of its cells separated by spaces, `.` for an empty place (`['chart chart side', 'power temperature side']`). A name written in neighboring places spans them, and must form a rectangle; every row has the same number of places. A name is letters, digits, `_` and `-`, and no word CSS reserves there, such as auto or span.

- **`gap`** `NeatGridGap | undefined`, default `undefined`, transform `gapAttribute`

  The space between rows and between columns: a step of the spacing scale, 3 by default.

- **`rowGap`** `NeatGridGap | undefined`, default `undefined`, transform `gapAttribute`

  The space between rows, in place of `gap`.

- **`columnGap`** `NeatGridGap | undefined`, default `undefined`, transform `gapAttribute`

  The space between columns, in place of `gap`.

- **`layouts`** `readonly NeatGridLayout[]`, default `[]`

  Other arrangements, each from a width of the grid on ([`NeatGridLayout`](../layout/grid.md#neatgridlayout)), in any order. The one with the largest `minWidth` the grid reaches replaces the grid's own inputs; one that sets any of `columns`, `rows` and `areas` sets the whole shape anew, and a gap it leaves out stays the grid's own.

### `NeatGridCell`

Directive from `@sima-palette/ui/grid`, selector `[neatGridCell]`.

Names a child of `neat-grid`, so the grid can place it in the area of that name:

```html
<neat-grid [areas]="['chart side']">
  <neat-card neatGridCell="chart" title="Throughput">…</neat-card>
  <neat-card neatGridCell="side" title="Status">…</neat-card>
</neat-grid>
```

A cell must be the grid's own child on the page: written in the grid's element (inside an `@if`, a `@for` or an `ng-container` there too), or projected into it through a part of the app's own whose template puts its `ng-content` in a `neat-grid`. An element deeper inside one of the grid's children is that child's content. A child needs no `neatGridCell` to be placed: without a name, or in a grid without areas, it takes the next free place, one track wide.

In an arrangement with areas, a named cell those areas do not use is not shown, so a narrow arrangement can leave out a part (a legend). An arrangement without areas shows every child. Two cells of one name both take its area, one over the other, so give each cell a name of its own.

**Inputs**

- **`neatGridCell`** `string`, default `''`

  The name of the area this cell takes: letters, digits, `_` and `-`, starting with a letter or `_`. Empty for a cell that takes the next free place.

### `NeatGridLayout`

Interface from `@sima-palette/ui/grid`.

A grid layout: an arrangement that takes effect from a width of the grid on. It replaces the grid's own arrangement, which a layout that sets any of `columns`, `rows` and `areas` does for the shape as a whole; a gap it leaves out stays the grid's own.

**Members**

- **`minWidth`** `string`

  The grid's width from which the layout applies, a length in `rem` or `px`. Give all of a grid's layouts the same unit: they are put in order at 16 px a rem, so `px` and `rem` mixed could come out of order where the root font size is not 16 px.

### `NeatGridArrangement`

Interface from `@sima-palette/ui/grid`.

How a grid places its cells: the tracks, the named areas and the gaps. Anything left out takes its default: as many equal columns as the areas are wide (or one), rows that fit their content and a gap of 3.

**Members**

- **`columns`** `NeatGridTracks`, optional

  The columns.

- **`rows`** `NeatGridTracks`, optional

  The rows.

- **`areas`** `readonly string[]`, optional

  The cells' places as a list of rows, each the names of its cells separated by spaces and `.` for an empty place. A name written in neighboring places spans them, and must form a rectangle.

- **`gap`** `NeatGridGap`, optional

  The space between rows and between columns.

- **`rowGap`** `NeatGridGap`, optional

  The space between rows, in place of `gap`.

- **`columnGap`** `NeatGridGap`, optional

  The space between columns, in place of `gap`.

### `NeatGridTracks`

Type from `@sima-palette/ui/grid`.

The columns or the rows of a grid: a number is that many equal tracks, a list gives each track.

```ts
type NeatGridTracks = number | readonly NeatGridTrack[]
```

### `NeatGridTrack`

Type from `@sima-palette/ui/grid`.

One track of a grid: a number is a share of the room the tracks have, a string is a fixed length (`'12rem'`, `'240px'`) or `'auto'`, which takes its content's size.

```ts
type NeatGridTrack = number | string
```

### `NeatGridGap`

Type from `@sima-palette/ui/grid`.

A step of the kit's spacing scale for the space between a grid's cells: `0`, or `2`, `3`, `4` and `6` for `--neat-space-2` to `--neat-space-6`.

```ts
type NeatGridGap = 0 | 2 | 3 | 4 | 6
```
