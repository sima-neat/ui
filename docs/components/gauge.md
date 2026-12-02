<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Gauge

_Components › Charts_ · [All topics](../README.md)

A live value within a range, drawn as a ¾ arc: tokens per second, a frame rate, a power draw or a temperature.

```html
<neat-gauge label="Reply speed" [value]="tokensPerSecond()" [max]="60" unit="tokens/s" />
```

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/gauge/reply-speed.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/gauge/reply-speed.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/gauge/reply-speed.dark.animated.webp">
<img src="../images/gauge/reply-speed.light.animated.webp" alt="Gauge: Reply speed" width="288">
</picture>

```ts
import { NeatGauge, NEAT_GAUGE_FINISHES } from '@sima-palette/ui/gauge';
```

## Examples

### Reply speed

A reply's speed in tokens per second, a new reading each second, in a chart card. The card's heading says what it is, so the gauge shows no title of its own; the arc and the figure ease to each reading.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/gauge/reply-speed.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/gauge/reply-speed.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/gauge/reply-speed.dark.animated.webp">
<img src="../images/gauge/reply-speed.light.animated.webp" alt="Gauge: Reply speed" width="288">
</picture>

<details>
<summary>Code</summary>

`1-reply-speed.example.ts`

```ts
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NeatGauge } from '@sima-palette/ui/gauge';
import { REPLY_SPEEDS } from './data';

@Component({
  selector: 'app-reply-speed',
  imports: [NeatChartCard, NeatGauge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-reply-speed.example.html',
  styleUrl: './reply-speed.example.css',
})
export class ReplySpeed {
  protected readonly speed = signal<number>(REPLY_SPEEDS[0]);

  constructor() {
    let step = 0;
    const timer = setInterval(
      () => this.speed.set(REPLY_SPEEDS[++step % REPLY_SPEEDS.length]),
      1000,
    );
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
```

`1-reply-speed.example.html`

```html
<neat-chart-card heading="Reply speed" caption="While the model writes">
  <neat-gauge label="Reply speed" [value]="speed()" [max]="60" unit="tokens/s" />
</neat-chart-card>
```

`data.ts`

```ts
/**
 * A reply's speed as a model streams it, in tokens per second, one reading a second: it starts
 * from nothing, climbs as the reply gets going and wavers around 40.
 */
export const REPLY_SPEEDS: readonly number[] = [
  0, 18, 34, 41, 44, 39, 46, 42, 37, 43, 48, 41, 35, 40, 45, 38,
];

/** Three sensors' temperatures in °C: one below the zones, one in warning, one in danger. */
export const SENSORS = [
  { name: 'A65', celsius: 62 },
  { name: 'EV74', celsius: 91 },
  { name: 'MLA', celsius: 104 },
] as const;

/** Where a board's temperature turns from fine to warning, and from warning to danger. */
export const TEMPERATURE_ZONES = { warning: 85, danger: 100 } as const;
```

`reply-speed.example.css`

```css
/* A card as wide as a column of a dashboard's grid. */
:host {
  display: block;
  max-width: 16rem;
}
```

</details>

### With zones

Three temperatures from 0 to 110 °C, with a warning zone from 85 °C and a danger zone from 100 °C. The first is below both, so its arc keeps the line color; the second is in warning and its arc turns orange, the third in danger and its arc turns red, which each gauge also says in words. On their own, they show their label as a title.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/gauge/with-zones.dark.webp">
<img src="../images/gauge/with-zones.light.webp" alt="Gauge: With zones" width="608">
</picture>

<details>
<summary>Code</summary>

`2-with-zones.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatGauge } from '@sima-palette/ui/gauge';
import { SENSORS, TEMPERATURE_ZONES } from './data';

@Component({
  selector: 'app-with-zones',
  imports: [NeatGauge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-with-zones.example.html',
  styleUrl: './with-zones.example.css',
})
export class WithZones {
  protected readonly sensors = SENSORS;
  protected readonly zones = TEMPERATURE_ZONES;
}
```

`2-with-zones.example.html`

```html
<div class="row">
  @for (sensor of sensors; track sensor.name) {
    <neat-gauge
      [label]="sensor.name + ' temperature'"
      showLabel
      [value]="sensor.celsius"
      [max]="110"
      unit="°C"
      [zones]="zones"
    />
  }
</div>
```

`data.ts`

```ts
/**
 * A reply's speed as a model streams it, in tokens per second, one reading a second: it starts
 * from nothing, climbs as the reply gets going and wavers around 40.
 */
export const REPLY_SPEEDS: readonly number[] = [
  0, 18, 34, 41, 44, 39, 46, 42, 37, 43, 48, 41, 35, 40, 45, 38,
];

/** Three sensors' temperatures in °C: one below the zones, one in warning, one in danger. */
export const SENSORS = [
  { name: 'A65', celsius: 62 },
  { name: 'EV74', celsius: 91 },
  { name: 'MLA', celsius: 104 },
] as const;

/** Where a board's temperature turns from fine to warning, and from warning to danger. */
export const TEMPERATURE_ZONES = { warning: 85, danger: 100 } as const;
```

`with-zones.example.css`

```css
/* Gauges side by side, each given its width by the grid. */
.row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: var(--neat-space-6);
  max-width: 36rem;
}
```

</details>

### Measurement

A reply's speed, measured while the model writes and then shown as a result. While the reply streams, the gauge shows the current speed, four readings a second. Once it ends, the app sets `result` to the reply's average and the result phase begins. The value arc drains to `min`, the figure eases to the average under "avg.", and a closing motion marks it.

Pick a closing motion, then press Measure again to see it.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/gauge/measurement.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/gauge/measurement.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/gauge/measurement.dark.animated.webp">
<img src="../images/gauge/measurement.light.animated.webp" alt="Gauge: Measurement" width="351">
</picture>

<details>
<summary>Code</summary>

`3-measurement.example.ts`

```ts
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatChartCard } from '@sima-palette/ui/charts';
import { NEAT_GAUGE_FINISHES, NeatGauge, type NeatGaugeFinish } from '@sima-palette/ui/gauge';
import { NeatSegmented, type NeatSegmentedOption } from '@sima-palette/ui/segmented';
import { MEASURED_AVERAGE, MEASURED_SPEEDS, READING_MS } from './measurement-data';

const NAMES: Record<NeatGaugeFinish, string> = {
  settle: 'Settle',
  thin: 'Thin',
  lap: 'Lap',
  'thin-lap': 'Thin lap',
};

const FINISHES: NeatSegmentedOption<NeatGaugeFinish>[] = NEAT_GAUGE_FINISHES.map((finish) => ({
  value: finish,
  label: NAMES[finish],
}));

@Component({
  selector: 'app-measurement',
  imports: [NeatButton, NeatChartCard, NeatGauge, NeatSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-measurement.example.html',
  styleUrl: './measurement.example.css',
})
export class Measurement {
  protected readonly finishes = FINISHES;
  protected readonly finish = signal<NeatGaugeFinish>('thin-lap');
  /** The current speed while the reply streams. */
  protected readonly speed = signal<number | null>(null);
  /** The reply's average once it has ended, null while it streams. */
  protected readonly average = signal<number | null>(null);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    this.measure();
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  /** Streams the made-up reply from its start: a reading every `READING_MS`, then its average. */
  protected measure(): void {
    clearInterval(this.timer);
    let reading = 0;
    this.average.set(null);
    this.speed.set(MEASURED_SPEEDS[reading]);
    this.timer = setInterval(() => {
      if (++reading < MEASURED_SPEEDS.length) {
        this.speed.set(MEASURED_SPEEDS[reading]);
        return;
      }
      clearInterval(this.timer);
      this.average.set(MEASURED_AVERAGE);
    }, READING_MS);
  }
}
```

`3-measurement.example.html`

```html
<div class="measurement">
  <neat-chart-card
    heading="Reply speed"
    [caption]="average() === null ? 'While the model writes' : 'Over the whole reply'"
  >
    <neat-gauge
      label="Reply speed"
      [value]="speed()"
      [result]="average()"
      resultLabel="avg."
      [finish]="finish()"
      [max]="40"
      unit="tokens/s"
      [digits]="1"
    />
  </neat-chart-card>
  <div class="showcase-row">
    <neat-segmented label="Closing motion" [options]="finishes" [(value)]="finish" />
    <button
      neatButton
      type="button"
      variant="outlined"
      size="small"
      class="again"
      (click)="measure()"
    >
      Measure again
    </button>
  </div>
</div>
```

`measurement-data.ts`

```ts
/**
 * A made-up reply's current speed in tokens per second, a reading every `READING_MS`: it climbs as
 * the reply gets going and wanders around 24 for the 4 s the reply takes.
 */
export const MEASURED_SPEEDS: readonly number[] = [
  6.4, 14.8, 20.5, 23.1, 24.6, 23.8, 25.2, 24.1, 22.7, 23.9, 25.6, 24.8, 23.2, 24.4, 25.1, 24.0,
];

/** How often the made-up reply's current speed is read, in ms. */
export const READING_MS = 250;

/** The reply's average speed, which an app gets once the reply ends: here, the readings' mean. */
export const MEASURED_AVERAGE =
  MEASURED_SPEEDS.reduce((sum, speed) => sum + speed, 0) / MEASURED_SPEEDS.length;
```

`measurement.example.css`

```css
/* The card as wide as a column of a dashboard's grid, the controls under it. */
.measurement {
  display: grid;
  gap: var(--neat-space-4);
  justify-items: start;
}

neat-chart-card {
  width: 16rem;
  max-width: 100%;
}
```

</details>

## API

### `NeatGauge`

Component from `@sima-palette/ui/gauge`, selector `neat-gauge`.

The gauge track, thick and round-capped, turns from the bottom left clockwise to the bottom right, and the value arc covers it from the start to the value. The figure and its unit stand inside, and `min` and `max` below the track's ends. With `zones`, the value arc takes the color of the zone it has reached: the threshold lines' colors (`--neat-line-warning`, then `--neat-line-danger`) from where each zone starts, `--neat-line` below. The thresholds are not drawn ahead of the value. The color follows the arc as it eases, turning where its end crosses a threshold, while the words say the new value's zone at once; once the arc has settled, its color and the words name the same zone, also for a value past `max`.

The value arc and the figure move to a new value with [`neatEased`](../components/motion.md#neateased), by `easing`, and follow at once under reduced motion. A first value, and one after none, rises from `min`, as a dial does. The value arc holds a value outside the range to it; the figure and the words say the value itself. With no value, or one that is no finite number, there is no value arc and the figure says "–". A range with `min` not below `max` draws no value arc, and says so once in dev mode.

A gauge that measures something with an end, such as a reply's speed, shows its result: set `result` once the measurement ends, and the gauge's result phase begins. The value arc drains to `min` from where it stood, the figure eases to the result, `resultLabel` ("avg.") appears above it, and a closing motion, `finish`, marks it: `thin-lap` by default, one of [`NEAT_GAUGE_FINISHES`](../components/gauge.md#neat_gauge_finishes). `lap` and `thin-lap` send a sweep, a bright arc, once around the gauge track, and every motion but `settle` shows the figure in `resultColor`. `value` moves nothing while the result shows; `result` back to null measures again. Under reduced motion the result shows its end state at once.

```html
<neat-gauge label="Reply speed" [value]="speed()" [result]="average()" resultLabel="avg."
  [max]="40" unit="tokens/s" [digits]="1" />
```

The host is a `meter` named by `label`, with the range, the value held to it, and the value in words: "42 tokens/s of 60", with ", warning" or ", danger" while the value is in a zone. While the result shows, the meter's value is the result, with the label after the unit: "21.5 tokens/s avg. of 40", and the zone the result is in. The range's ends, there and below the track, take the figure's `digits`. A meter must have a value (ARIA 1.2 requires `aria-valuenow`), so while there is no value to show (none, one that is no finite number, or a range that is none) the host is a `group` named by `label` instead, with no `aria-value*`. Its figure and unit are read as they show, and the range as the meter's words end, "– tokens/s of 60", while it has one. An end that is no finite number shows "–". `showLabel` also shows the label as a title above the gauge, for a gauge on its own. In a [`NeatChartCard`](../components/chart-card.md#neatchartcard) the card's heading says it, so the gauge takes the chart's place.

It fills the width it is given and keeps its proportions, the text growing with it (the unit and the range no smaller than `--neat-text-xs`). A row or a centered column gives it no width of its own, so give it one there.

A part of the kit's own: Spartan 1.8 has no gauge (brain's progress is a bar), and an arc needs none of the charts' d3, so an app that shows only gauges carries none.

**Inputs**

- **`value`** `number | null`, required

  The value to show; null while there is none.

- **`min`** `number`, default `0`

  The low end of the range, where the arc starts.

- **`max`** `number`, required

  The high end of the range, where the arc ends.

- **`unit`** `string`, default `''`

  The value's unit, small beside the figure and in the words: "tokens/s".

- **`label`** `string`, required

  What the value is: the meter's accessible name, and its title with `showLabel`.

- **`showLabel`** `boolean`, default `false`, transform `booleanAttribute`

  Shows the label as a title above the gauge, for a gauge on its own.

- **`digits`** `number`, default `0`

  Digits after the decimal point, in the figure and the words.

- **`zones`** `NeatGaugeZones | null`, default `null`

  Where the warning and the danger zones start, which color the value arc; none by default.

- **`easing`** `NeatEasing`, default `'ease-in-out'`

  The curve the value arc and the figure move by: a [`NEAT_EASINGS`](../components/motion.md#neat_easings) name, or a function where none fits.

- **`result`** `number | null`, default `null`

  The result of a measurement, which ends it: null (the default) while the gauge measures.

  While it is a finite number the gauge is in its result phase: the value arc drains to `min`, the figure eases to the result, `resultLabel` shows above it and the `finish` motion closes it. `value` then moves nothing. A new result plays the motion again from what shows; null (or a number that is not finite) measures again, the arc following `value`.

- **`finish`** `NeatGaugeFinish`, default `'thin-lap'`

  The closing motion that marks the result, one of [`NEAT_GAUGE_FINISHES`](../components/gauge.md#neat_gauge_finishes); read when a result comes, so a change applies to the next one.

- **`resultLabel`** `string`, default `''`

  The word above the figure while the result shows, and after the unit in the words: "avg.".

- **`resultColor`** `NeatGaugeResultColor`, default `'line'`

  The color of the sweep, and of the figure while the result shows.

### `NeatGaugeZones`

Interface from `@sima-palette/ui/gauge`.

Where a gauge's zones start, each a value from which its zone runs up to `max`: warning to the danger start (or to `max` without one), danger to `max`. The value arc takes the color of the zone it is in.

**Members**

- **`warning`** `number`, optional

  The value from which the warning zone starts.

- **`danger`** `number`, optional

  The value from which the danger zone starts.

### `NeatGaugeFinish`

Type from `@sima-palette/ui/gauge`.

How a gauge marks its result once the measurement ends. `settle` drains the arc and shows the label; `thin` also thins the track, enlarges the figure with its unit and shows the figure in the result color; `lap` drains the arc faster and sends one bright sweep around the track into a pop of the figure with its unit; `thin-lap` thins the track while it does that.

```ts
type NeatGaugeFinish = 'settle' | 'thin' | 'lap' | 'thin-lap'
```

### `NEAT_GAUGE_FINISHES`

Constant from `@sima-palette/ui/gauge`.

The names of the gauge's closing motions, from the quietest to the liveliest: `settle`, `thin`, `lap` and `thin-lap`. For a control that lets a reader pick one.

```ts
const NEAT_GAUGE_FINISHES: readonly NeatGaugeFinish[]
```

### `NeatGaugeResultColor`

Type from `@sima-palette/ui/gauge`.

The color of a gauge's result: of the sweep, and of the figure while the result shows. `line` is the value arc's own, `--neat-line`, or with `zones` the color of the zone the result is in; `primary` is `--primary`; a number is that series' color, `--neat-series-1` to `--neat-series-5`.

Each is held to 3:1 on the page, a card and the gauge track: the sweep is a graphic, and the figure is large text once the gauge is about 140 px wide, where its size reaches 24 px. The result's label is small text, so it stays muted. Series 6 to 8 are left out: in the light scheme they are below 3:1 on the page.

```ts
type NeatGaugeResultColor = 'line' | 'primary' | 1 | 2 | 3 | 4 | 5
```
