<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Motion

_Components › Status_ · [All topics](../README.md)

A number signal that eases to each new value of `source` instead of jumping.

```ts
readonly shownFps = neatEased(this.fps);
```

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/motion/eased-number.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/motion/eased-number.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/motion/eased-number.dark.animated.webp">
<img src="../images/motion/eased-number.light.animated.webp" alt="Motion: Eased number" width="90">
</picture>

```ts
import { neatEased, NeatEasedNumber, NeatElapsed, NEAT_EASINGS } from '@sima-palette/ui';
```

## Examples

### Eased number

A frame rate that eases to each value instead of jumping. Press Next value for a step, and No value for the dash: the next value after it appears at once, as the first one did.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/motion/eased-number.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/motion/eased-number.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/motion/eased-number.dark.animated.webp">
<img src="../images/motion/eased-number.light.animated.webp" alt="Motion: Eased number" width="90">
</picture>

<details>
<summary>Code</summary>

`1-eased-number.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton, NeatEasedNumber } from '@sima-palette/ui';

/** The values the number moves through, in turn: steps up and down, small and large. */
const FPS_VALUES = [24, 29.9, 12.4, 18.2];

@Component({
  selector: 'app-eased-number',
  imports: [NeatButton, NeatEasedNumber],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-eased-number.example.html',
})
export class EasedNumber {
  protected readonly fps = signal<number | null>(FPS_VALUES[0]);
  private index = 0;

  protected next(): void {
    this.index = (this.index + 1) % FPS_VALUES.length;
    this.fps.set(FPS_VALUES[this.index]);
  }
}
```

`1-eased-number.example.html`

```html
<div class="showcase-row">
  <span><neat-eased-number [value]="fps()" [digits]="1" /> fps</span>
  <button neatButton type="button" variant="outlined" size="small" (click)="next()">
    Next value
  </button>
  <button neatButton type="button" variant="text" size="small" (click)="fps.set(null)">
    No value
  </button>
</div>
```

</details>

### Eased signal

A progress bar whose value is [`neatEased`](../components/motion.md#neateased) of a signal. The signal jumps on every press, and the bar eases to it. Nothing else in the component deals with the animation.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/motion/eased-signal.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/motion/eased-signal.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/motion/eased-signal.dark.animated.webp">
<img src="../images/motion/eased-signal.light.animated.webp" alt="Motion: Eased signal" width="380">
</picture>

<details>
<summary>Code</summary>

`2-eased-signal.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NeatButton, neatEased } from '@sima-palette/ui';
import { NeatProgress } from '@sima-palette/ui/progress';

/** The shares the bar moves through, in turn, in percent. */
const SHARES = [20, 85, 40, 100];

@Component({
  selector: 'app-eased-signal',
  imports: [NeatButton, NeatProgress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-eased-signal.example.html',
  styleUrl: './eased-signal.example.css',
})
export class EasedSignal {
  private readonly share = signal(SHARES[0]);
  private readonly eased = neatEased(this.share);
  protected readonly value = computed(() => this.eased() ?? 0);
  private index = 0;

  protected next(): void {
    this.index = (this.index + 1) % SHARES.length;
    this.share.set(SHARES[this.index]);
  }
}
```

`2-eased-signal.example.html`

```html
<neat-progress label="Share" [value]="value()" />
<button neatButton type="button" variant="outlined" size="small" (click)="next()">
  Next share
</button>
```

`eased-signal.example.css`

```css
/* The bar takes the row's width beside its button. */
:host {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--neat-space-3);
  max-width: 28rem;
}
```

</details>

### Curves

One bar per curve of the catalog, each fed [`neatEased`](../components/motion.md#neateased) of the same share with its own `easing`. So a single press moves all four side by side: - ease-in-out, the default, starts and settles gently; - ease-out starts fast; - ease-in starts slow; - linear keeps one pace.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/motion/curves.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/motion/curves.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/motion/curves.dark.animated.webp">
<img src="../images/motion/curves.light.animated.webp" alt="Motion: Curves" width="481">
</picture>

<details>
<summary>Code</summary>

`3-curves.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NEAT_EASINGS, NeatButton, type NeatEasingName, neatEased } from '@sima-palette/ui';
import { NeatProgress } from '@sima-palette/ui/progress';

/** The shares the bars move through, in turn, in percent. */
const SHARES = [0, 100];

/** The catalog's names, in the order the bars stand. */
const CURVES = Object.keys(NEAT_EASINGS) as NeatEasingName[];

@Component({
  selector: 'app-curves',
  imports: [NeatButton, NeatProgress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-curves.example.html',
  styleUrl: './curves.example.css',
})
export class Curves {
  private readonly share = signal(SHARES[0]);
  protected readonly bars = CURVES.map((curve) => {
    const eased = neatEased(this.share, { easing: curve });
    return { curve, value: computed(() => eased() ?? 0) };
  });
  private index = 0;

  protected next(): void {
    this.index = (this.index + 1) % SHARES.length;
    this.share.set(SHARES[this.index]);
  }
}
```

`3-curves.example.html`

```html
@for (bar of bars; track bar.curve) {
  <span class="name">{{ bar.curve }}</span>
  <neat-progress [label]="bar.curve" [value]="bar.value()" />
}
<button neatButton type="button" variant="outlined" size="small" (click)="next()">
  Next share
</button>
```

`curves.example.css`

```css
/* Each bar takes the row's width beside its name; the button stands under them. */
:host {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr);
  align-items: center;
  gap: var(--neat-space-3);
  max-width: 28rem;
  font-size: var(--neat-text-sm);
}

button {
  grid-column: 1 / -1;
  justify-self: start;
}
```

</details>

### Time to first

Time to a first word. Send starts the count, in seconds since the start, muted while it runs; Arrive stops it and keeps the time it took, in the text color.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/motion/time-to-first.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/motion/time-to-first.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/motion/time-to-first.dark.animated.webp">
<img src="../images/motion/time-to-first.light.animated.webp" alt="Motion: Time to first" width="209">
</picture>

<details>
<summary>Code</summary>

`4-time-to-first.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton, NeatElapsed } from '@sima-palette/ui';

@Component({
  selector: 'app-time-to-first',
  imports: [NeatButton, NeatElapsed],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-time-to-first.example.html',
})
export class TimeToFirst {
  /** When Send was pressed, on the frame clock. */
  protected readonly since = signal<number | null>(null);
  /** The seconds the wait took, once the first word arrived. */
  protected readonly took = signal<number | null>(null);

  protected send(): void {
    this.took.set(null);
    this.since.set(performance.now());
  }

  protected arrive(): void {
    const since = this.since();
    if (since !== null) this.took.set((performance.now() - since) / 1000);
  }
}
```

`4-time-to-first.example.html`

```html
<div class="showcase-row">
  <span>Time to first word: <neat-elapsed [since]="since()" [value]="took()" /></span>
  <button neatButton type="button" variant="outlined" size="small" (click)="send()">Send</button>
  <button neatButton type="button" variant="text" size="small" (click)="arrive()">Arrive</button>
</div>
```

</details>

## API

### `neatEased`

Function from `@sima-palette/ui`.

A figure that updates twice a second then reads as moving rather than flickering. Call it in an injection context.

It takes 400 ms, or `durationMs`. The curve is `easing`, `'ease-in-out'` unless told otherwise. Take a catalog name first, so apps share one way of moving, and a function only where no name fits. A signal of either may switch the curve while a value is moving, and the next frame follows the new one.

A curve that overshoots shows more than the target on the way. The last frame shows the target exactly.

The first value, and a value that follows none (null or undefined), appears at once. Null and undefined pass through as they are. Under a reduced-motion setting it follows `source` at once.

Frames are asked for only while it moves, and canceled when its injector is destroyed.

```ts
neatEased(source: Signal<number | null | undefined>, options: { durationMs?: number; easing?: NeatEasing | Signal<NeatEasing> } = {}): Signal<number | null | undefined>
```

### `NeatEasedNumber`

Component from `@sima-palette/ui`, selector `neat-eased-number`.

A figure that eases to each new value instead of jumping.

```html
<neat-eased-number [value]="fps()" [digits]="1" /> fps
```

It moves as [`neatEased`](../components/motion.md#neateased) does. Its first value shows at once, and "–" stands in while there is none. Its digits are tabular, so a moving value keeps its width.

It is the number only: the unit and the words around it are the app's.

**Inputs**

- **`value`** `number | null | undefined`

  The value to show; null or undefined while there is none.

- **`digits`** `number`, default `0`

  Digits after the decimal point.

- **`easing`** `NeatEasing`, default `'ease-in-out'`

  The curve it moves by; a catalog name, or a function where none fits.

### `NeatElapsed`

Component from `@sima-palette/ui`, selector `neat-elapsed`.

A figure that counts the seconds since a start until its moment comes, then shows the time it took: a reply's time to its first word, say.

```html
<neat-elapsed [since]="sentAt()" [value]="firstWordAfter()" />
```

While `since` is set and `value` is not, it counts, muted, written once a frame outside change detection. Once `value` is set it shows that and stops, in the text color. With neither it shows "–", without its unit. A `value` that is not a finite number of at least 0 counts as none, as does a `since` that is not a finite number, and a count never goes below 0. Its digits are tabular, so the count keeps its width. Reduced motion does not stop the count: a changing number is not motion.

In a chart card it is the card's value (`neatChartCardValue`), which draws the unit itself: there it leaves its own out with `[showUnit]="false"`.

**Inputs**

- **`since`** `number | null`, default `null`

  The start, in milliseconds on the frame clock (`performance.now()`); null while there is none.

- **`value`** `number | null`, default `null`

  The final figure in seconds. Once it is set it is shown and the count stops; it wins over `since`.

- **`digits`** `number`, default `2`

  Digits after the decimal point.

- **`showUnit`** `boolean`, default `true`, transform `booleanAttribute`

  Whether the figure ends in its unit, " s". Off where what holds it draws the unit, as a chart card does with its `unit`.

### `NEAT_EASINGS`

Constant from `@sima-palette/ui`.

The catalog: cubic curves, so they differ in where they hurry and where they settle.

```ts
const NEAT_EASINGS: Readonly<Record<NeatEasingName, (t: number) => number>>
```

### `NeatEasing`

Type from `@sima-palette/ui`.

A curve for [`neatEased`](../components/motion.md#neateased): a catalog name, or a function.

Prefer a name, so every app moves the same way. A function, from `t` to the eased share (0 at 0, 1 at 1), is for the rare motion no name fits.

```ts
type NeatEasing = NeatEasingName | ((t: number) => number)
```

### `NeatEasingName`

Type from `@sima-palette/ui`.

The kit's named easing curves: a progress `t` from 0 to 1 in, the eased share out.

```ts
type NeatEasingName = 'ease-in-out' | 'ease-out' | 'ease-in' | 'linear'
```
