<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Tabs

_Components › Forms_ · [All topics](../README.md)

Tabs that show one panel at a time, for views inside one page.

```html
<neat-tabs label="Channel settings" [(value)]="tab">
  <neat-tab label="Metadata" value="metadata">
    <ng-template>…</ng-template>
  </neat-tab>
  <neat-tab label="General" value="general">
    <ng-template>…</ng-template>
  </neat-tab>
</neat-tabs>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/tabs/channel-settings.dark.webp">
<img src="../images/tabs/channel-settings.light.webp" alt="Tabs: Channel settings" width="344">
</picture>

```ts
import { NeatTabs, NeatTab } from '@sima-palette/ui/tabs';
```

## Examples

### Channel settings

Three tabs, the third disabled: the arrow keys wrap between the first two and skip it.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/tabs/channel-settings.dark.webp">
<img src="../images/tabs/channel-settings.light.webp" alt="Tabs: Channel settings" width="344">
</picture>

<details>
<summary>Code</summary>

`1-channel-settings.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatTab, NeatTabs } from '@sima-palette/ui/tabs';

@Component({
  selector: 'app-channel-settings',
  imports: [NeatTab, NeatTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-channel-settings.example.html',
})
export class ChannelSettings {
  protected readonly tab = signal('metadata');
}
```

`1-channel-settings.example.html`

```html
<neat-tabs label="Channel settings" [(value)]="tab">
  <neat-tab label="Metadata" value="metadata">
    <ng-template>
      <p class="showcase-muted">Overlay types, confidence thresholds and tracking.</p>
    </ng-template>
  </neat-tab>
  <neat-tab label="General" value="general">
    <ng-template>
      <p class="showcase-muted">Video sync buffer, metadata retention and line width.</p>
    </ng-template>
  </neat-tab>
  <neat-tab label="ROI" value="roi" disabled>
    <ng-template><p class="showcase-muted">Regions of interest.</p></ng-template>
  </neat-tab>
</neat-tabs>
```

</details>

### Kept views

Two tabs with `keepViews`: a tab that has been open keeps its view, so the gauge on the first does not start over when you come back to it. Without it, the gauge is made anew on every visit and rises from zero again.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/tabs/kept-views.dark.webp">
<img src="../images/tabs/kept-views.light.webp" alt="Tabs: Kept views" width="900">
</picture>

<details>
<summary>Code</summary>

`2-kept-views.example.ts`

```ts
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NeatGauge } from '@sima-palette/ui/gauge';
import { NeatTab, NeatTabs } from '@sima-palette/ui/tabs';

/** The readings the gauge takes in turn, in tokens per second. */
export const READINGS = [22, 41, 35, 52, 28] as const;

@Component({
  selector: 'app-kept-views',
  imports: [NeatGauge, NeatTab, NeatTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-kept-views.example.html',
})
export class KeptViews {
  protected readonly tab = signal('speed');
  protected readonly speed = signal<number>(READINGS[0]);

  constructor() {
    let step = 0;
    const timer = setInterval(() => this.speed.set(READINGS[++step % READINGS.length]), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
```

`2-kept-views.example.html`

```html
<neat-tabs label="Reply" [(value)]="tab" keepViews>
  <neat-tab label="Speed" value="speed">
    <ng-template>
      <neat-gauge label="Reply speed" [value]="speed()" [max]="60" unit="tokens/s" />
    </ng-template>
  </neat-tab>
  <neat-tab label="Notes" value="notes">
    <ng-template>
      <p class="showcase-muted">The gauge on the first tab keeps running while this one is open.</p>
    </ng-template>
  </neat-tab>
</neat-tabs>
```

</details>

## API

### `NeatTabs`

Component from `@sima-palette/ui/tabs`, selector `neat-tabs`.

Use tabs for views that are not addresses, such as a dialog's sections. A page's route-linked views are its rail item's `children` or links in its page nav, never tabs.

The open tab is underlined. The tab list is named by `label`. When `value` names no tab or a disabled one, or is unset, the first enabled tab is open, so the list stays reachable. `value` stays as it is: the tab it names opens once it is there and enabled, unless the user has opened another. While every tab is disabled, none is open.

Focus in the tabs, on a tab or in its view, goes to the tab that opens, whoever opened it. Outside the tabs it stays where it is.

The arrow keys move to the next or previous tab and open it, skipping disabled tabs and wrapping. Home and End jump to the ends. The open tab is the only tab stop.

Every tab has a panel element, so each tab's `aria-controls` names one that exists. Only the open tab's panel holds its content: the others are empty and `hidden`. With `keepViews`, a tab that has been open keeps its content in its `hidden` panel.

A panel taller than the space it has is for the surrounding page or pane to scroll, which keeps one scroll context. The tab list is the one part that scrolls itself. Tabs that do not fit their container's width, such as an aside's, scroll sideways and never wrap. The open tab is brought into view when it changes.

Two tab sets with the same values do not share element ids. A value with spaces ("Board 1") works as any other, so `value` stays in the app's terms.

**Inputs**

- **`label`** `string`, required

  The tab list's accessible name.

- **`keepViews`** `boolean`, default `false`, transform `booleanAttribute`

  Keeps a tab's view once the tab has been open: it stays rendered, in its `hidden` panel, while another tab is open, and shows again as it was. Use it for tabs that one switches back and forth and whose parts hold state or motion, such as gauges or charts, which would otherwise start over on every visit. A tab not yet opened has no view, and a tab that leaves the set forgets that it was opened. Which tabs have been open is tracked whether or not this is on, so turning it on later keeps the tabs visited before: their views are made again, fresh, and kept from then on. The views of kept tabs keep running while hidden, so leave it off for a view that is costly to keep.

**Models (two-way)**

- **`value`** `string`

  The open tab's `value`.

### `NeatTab`

Component from `@sima-palette/ui/tabs`, selector `neat-tab`.

One tab of a `neat-tabs`, its panel in an `<ng-template>`.

```html
<neat-tab label="General" value="general">
  <ng-template>…</ng-template>
</neat-tab>
```

The panel's content is created only while the tab is open, and destroyed when another one opens, unless the `neat-tabs` has `keepViews`.

**Inputs**

- **`label`** `string`, required

  The text on the tab's trigger, which names the tab.

- **`value`** `string`, required

  Identifies the tab in `neat-tabs`' `value`; unique within one `neat-tabs`.

- **`disabled`** `boolean`, default `false`, transform `booleanAttribute`

  Turns the tab off: it is shown dimmed and cannot be opened, and the arrow keys skip it. The open tab, turned off, gives way to the first enabled one.
