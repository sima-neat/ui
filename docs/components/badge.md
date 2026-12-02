<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Badge

_Components › Status_ · [All topics](../README.md)

A short status or fact in a small pill, such as Live, Idle or HW.

```html
<neat-badge tone="success">Live</neat-badge>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/badge/tones.dark.webp">
<img src="../images/badge/tones.light.webp" alt="Badge: Tones" width="900">
</picture>

```ts
import { NeatBadge, NeatBadgeButton } from '@sima-palette/ui/badge';
```

## Examples

### Tones

The six tones on the page and on a card, each worded as a stream's slot states are. The words carry the state, and the color repeats it on a tint of itself. The gray of `neutral` shows on both surfaces.

The last badge is a [`NeatBadgeButton`](../components/badge.md#neatbadgebutton). It looks the same, and opens more about the status, here a video tile's "Metadata late".

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/badge/tones.dark.webp">
<img src="../images/badge/tones.light.webp" alt="Badge: Tones" width="900">
</picture>

<details>
<summary>Code</summary>

`1-tones.example.ts`

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatBadge, NeatBadgeButton } from '@sima-palette/ui/badge';
import { BADGES, SURFACES } from './badges';

@Component({
  selector: 'app-tones',
  imports: [NeatBadge, NeatBadgeButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-tones.example.html',
  styleUrl: './surfaces.css',
})
export class Tones {
  protected readonly surfaces = SURFACES;
  protected readonly badges = BADGES;
  protected readonly opened = signal(false);
}
```

`1-tones.example.html`

```html
@for (surface of surfaces; track surface) {
  <div class="showcase-row" [class.card]="surface === 'card'">
    @for (badge of badges; track badge.tone) {
      <neat-badge [tone]="badge.tone">{{ badge.label }}</neat-badge>
    }
    <button neatBadge type="button" tone="warning" (click)="opened.set(true)">Metadata late</button>
  </div>
}
@if (opened()) {
  <p class="showcase-muted">The late notice would open here.</p>
}
```

`badges.ts`

```ts
/** The surfaces a badge is shown on: the page, and a card. */
export const SURFACES = ['page', 'card'] as const;

/** One badge per tone, each worded as a stream's slot states are. */
export const BADGES = [
  { tone: 'neutral', label: 'Idle' },
  { tone: 'success', label: 'Live' },
  { tone: 'warning', label: 'Unreachable' },
  { tone: 'danger', label: 'Auth failed' },
  { tone: 'info', label: 'Connecting' },
  { tone: 'highlight', label: 'External' },
] as const;
```

`surfaces.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

/*
 * A card as an app draws one: its own surface, so each badge is seen on it as well as on the
 * page.
 */
.card {
  --neat-surface: var(--card);

  padding: var(--neat-space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--card);
  color: var(--card-foreground);
}
```

</details>

### Solid

`variant="solid"` fills each badge with its tone's status color, for the rare badge that must stand out, such as a video tile's notice over the picture, or a badge in a toned list row, whose selected fill is the soft badge's tint. `neutral` is the same gray as in the soft variant.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/badge/solid.dark.webp">
<img src="../images/badge/solid.light.webp" alt="Badge: Solid" width="900">
</picture>

<details>
<summary>Code</summary>

`2-solid.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatBadge, NeatBadgeButton } from '@sima-palette/ui/badge';
import { BADGES, SURFACES } from './badges';

@Component({
  selector: 'app-solid',
  imports: [NeatBadge, NeatBadgeButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-solid.example.html',
  styleUrl: './surfaces.css',
})
export class Solid {
  protected readonly surfaces = SURFACES;
  protected readonly badges = BADGES;
}
```

`2-solid.example.html`

```html
@for (surface of surfaces; track surface) {
  <div class="showcase-row" [class.card]="surface === 'card'">
    @for (badge of badges; track badge.tone) {
      <neat-badge [tone]="badge.tone" variant="solid">{{ badge.label }}</neat-badge>
    }
    <button neatBadge type="button" tone="warning" variant="solid">Metadata late</button>
  </div>
}
```

`badges.ts`

```ts
/** The surfaces a badge is shown on: the page, and a card. */
export const SURFACES = ['page', 'card'] as const;

/** One badge per tone, each worded as a stream's slot states are. */
export const BADGES = [
  { tone: 'neutral', label: 'Idle' },
  { tone: 'success', label: 'Live' },
  { tone: 'warning', label: 'Unreachable' },
  { tone: 'danger', label: 'Auth failed' },
  { tone: 'info', label: 'Connecting' },
  { tone: 'highlight', label: 'External' },
] as const;
```

`surfaces.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

/*
 * A card as an app draws one: its own surface, so each badge is seen on it as well as on the
 * page.
 */
.card {
  --neat-surface: var(--card);

  padding: var(--neat-space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--card);
  color: var(--card-foreground);
}
```

</details>

### Narrow column

A badge in a column narrower than its text. It cuts its text and keeps the column's width, where a list's cell or a bar would otherwise grow.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/badge/narrow-column.dark.webp">
<img src="../images/badge/narrow-column.light.webp" alt="Badge: Narrow column" width="160">
</picture>

<details>
<summary>Code</summary>

`3-narrow-column.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatBadge } from '@sima-palette/ui/badge';

@Component({
  selector: 'app-narrow-column',
  imports: [NeatBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-narrow-column.example.html',
  styleUrl: './narrow-column.example.css',
})
export class NarrowColumn {}
```

`3-narrow-column.example.html`

```html
<div class="column">
  <neat-badge tone="highlight">External publisher on a very narrow column</neat-badge>
</div>
```

`narrow-column.example.css`

```css
.column {
  width: 8rem;
}
```

</details>

### Crowded row

Badges in a row narrower than they are, as in a video tile's bar beside the stream's name. Each badge gives up width and cuts its text, so the row keeps its width.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/badge/crowded-row.dark.webp">
<img src="../images/badge/crowded-row.light.webp" alt="Badge: Crowded row" width="224">
</picture>

<details>
<summary>Code</summary>

`4-crowded-row.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatBadge } from '@sima-palette/ui/badge';

@Component({
  selector: 'app-crowded-row',
  imports: [NeatBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-crowded-row.example.html',
  styleUrl: './crowded-row.example.css',
})
export class CrowdedRow {}
```

`4-crowded-row.example.html`

```html
<div class="crowded">
  <neat-badge tone="success">Live</neat-badge>
  <neat-badge>H.264 1920×1080</neat-badge>
  <neat-badge tone="highlight">External publisher</neat-badge>
</div>
```

`crowded-row.example.css`

```css
/* A row narrower than its badges, as a tile's bar can be. */
.crowded {
  display: flex;
  gap: var(--neat-space-2);
  width: 12rem;
}
```

</details>

### With an icon

A [`NeatIcon`](../theme/icons.md#neaticon) before the words, at Spartan's badge icon size, `[size]="12"`. The badge lays the icon and the words out in a row with a small gap. The icon repeats the words; the words still say the state.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/badge/with-an-icon.dark.webp">
<img src="../images/badge/with-an-icon.light.webp" alt="Badge: With an icon" width="398">
</picture>

<details>
<summary>Code</summary>

`5-with-an-icon.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatIcon } from '@sima-palette/ui';
import { NeatBadge } from '@sima-palette/ui/badge';

@Component({
  selector: 'app-with-an-icon',
  imports: [NeatBadge, NeatIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-with-an-icon.example.html',
})
export class WithAnIcon {}
```

`5-with-an-icon.example.html`

```html
<div class="showcase-row">
  <neat-badge tone="success"><neat-icon name="check" [size]="12" />Live</neat-badge>
  <neat-badge tone="warning"><neat-icon name="warning" [size]="12" />Metadata late</neat-badge>
  <neat-badge tone="danger"><neat-icon name="error" [size]="12" />Auth failed</neat-badge>
  <neat-badge><neat-icon name="pause" [size]="12" />Paused</neat-badge>
</div>
```

</details>

## API

### `NeatBadge`

Component from `@sima-palette/ui/badge`, selector `neat-badge`.

Use it for a state in a list's cell or over a panel: Live, Idle, External. Or use it for a fact beside a value, such as a codec that cannot be decoded, or where a part runs. The words are the app's. The color repeats them and is never the only way a state is told.

`highlight` is for a state that is none of the statuses but should stand out, such as a stream that someone else publishes. A `neat-select-list` row can take the same tone as its badge, with `rowTone`. A soft badge's fill is the toned row's selected fill, so on a `rowTone` row use `variant="solid"`.

It is Spartan's badge in the kit's tones. A badge is never wider than the cell or bar that holds it, and cuts its text at that width. In a crowded row it gives up width as well, and cuts its text there rather than run past the row.

An icon may lead the words, at Spartan's badge icon size, 12 px:

```html
<neat-badge tone="success"><neat-icon name="check" [size]="12" />Live</neat-badge>
```

The badge then lays the icon and the words out in a row with a small gap.

**Inputs**

- **`tone`** `NeatTone`, default `'neutral'`

  The status the badge states, which sets its colors; `neutral` for a plain label.

- **`variant`** `NeatBadgeVariant`, default `'soft'`

  `soft` (the default) shows the tone on a light tint; `solid` fills the badge with it. A soft badge's fill is the toned row's selected fill, so on a `rowTone` row use `solid`.

### `NeatBadgeButton`

Directive from `@sima-palette/ui/badge`, selector `button[neatBadge]`.

The badge as a button, for a status that opens more about itself.

```html
<button neatBadge tone="warning" type="button" (click)="showWhy()">Metadata late</button>
```

A video tile's "Metadata late", which shows why when pressed, is one. It looks like the badge of its tone, with a pointer and a focus ring. It stays a native button, with its focus, Enter and Space, and `disabled`. Its name is its text. Unlike the badge, it keeps its width in a crowded row, so a control's name is never cut.

**Inputs**

- **`tone`** `NeatTone`, default `'neutral'`

  The status the badge states, which sets its colors; `neutral` for a plain label.

- **`variant`** `NeatBadgeVariant`, default `'soft'`

  `soft` (the default) shows the tone on a light tint; `solid` fills the badge with it. A soft badge's fill is the toned row's selected fill, so on a `rowTone` row use `solid`.

### `NeatBadgeVariant`

Type from `@sima-palette/ui/badge`.

How a badge carries its tone: `soft` (the default) or `solid`.

`soft` is the tone's color on a light tint of itself, quiet enough for several badges side by side, such as a diagram block's. `solid` fills the badge with the tone's status color, for the rare badge that must stand out, such as a notice over video. Neutral is the same gray in both.

```ts
type NeatBadgeVariant = 'soft' | 'solid'
```

### `NeatStatusChip`

Component from `@sima-palette/ui/status-chip`, selector `neat-status-chip`.

**Deprecated.** Use [`NeatBadge`](../components/badge.md#neatbadge) (`neat-badge`) from `@sima-palette/ui/badge`; this name goes in a later release.

The old name of `neat-badge`, kept so apps that use it keep working. It keeps 0.43's colors and its default, `solid`, where the badge defaults to `soft`; its shape is the badge's, a 20 px pill.

**Inputs**

- **`tone`** `NeatTone`, default `'neutral'`

  The status the chip states, which sets its colors; `neutral` for a plain label.

- **`variant`** `NeatStatusChipVariant`, default `'solid'`

  `solid` (the default) fills the chip with the tone; `tinted` shows it on a light tint.

### `NeatStatusChipButton`

Directive from `@sima-palette/ui/status-chip`, selector `button[neatStatusChip]`.

**Deprecated.** Use [`NeatBadgeButton`](../components/badge.md#neatbadgebutton) (`button[neatBadge]`) from `@sima-palette/ui/badge`; this name goes in a later release.

The old name of `button[neatBadge]`, kept so apps that use it keep working. It keeps 0.43's colors and its default, `solid`, where the badge defaults to `soft`; its shape is the badge's, a 20 px pill with helm's focus ring at full `--ring`.

**Inputs**

- **`tone`** `NeatTone`, default `'neutral'`

  The status the chip states, which sets its colors; `neutral` for a plain label.

- **`variant`** `NeatStatusChipVariant`, default `'solid'`

  `solid` (the default) fills the chip with the tone; `tinted` shows it on a light tint.

### `NeatStatusChipVariant`

Type from `@sima-palette/ui/status-chip`.

**Deprecated.** Use [`NeatBadgeVariant`](../components/badge.md#neatbadgevariant) from `@sima-palette/ui/badge`, where `tinted` is `soft`; this name goes in a later release.

How a chip carries its tone: `solid` (the default) or `tinted`.

The colors are 0.43's; the shape is the badge's.

```ts
type NeatStatusChipVariant = 'solid' | 'tinted'
```
