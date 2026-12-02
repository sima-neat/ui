<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Live dot

_Components › Status_ · [All topics](../README.md)

A small red dot that says something is live or recording.

```html
<neat-live-dot pulse /> Recording 0:34
```

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/live-dot/badges.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/live-dot/badges.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/live-dot/badges.dark.animated.webp">
<img src="../images/live-dot/badges.light.animated.webp" alt="Live dot: Badges" width="289">
</picture>

```ts
import { NeatLiveDot } from '@sima-palette/ui';
```

## Examples

### Badges

A still dot, a pulsing one before "Recording 0:34", and one in a live badge ([`NeatLiveBadge`](../components/live-badge.md#neatlivebadge)) on the video scrim.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/live-dot/badges.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/live-dot/badges.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/live-dot/badges.dark.animated.webp">
<img src="../images/live-dot/badges.light.animated.webp" alt="Live dot: Badges" width="289">
</picture>

<details>
<summary>Code</summary>

`1-badges.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatLiveBadge, NeatLiveDot } from '@sima-palette/ui';

@Component({
  selector: 'app-badges',
  imports: [NeatLiveBadge, NeatLiveDot],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-badges.example.html',
})
export class Badges {}
```

`1-badges.example.html`

```html
<div class="showcase-row">
  <span class="showcase-row"><neat-live-dot /> Still</span>
  <span class="showcase-row"><neat-live-dot pulse /> Recording 0:34</span>
  <neat-live-badge live onPicture>Live</neat-live-badge>
</div>
```

</details>

## API

### `NeatLiveDot`

Component from `@sima-palette/ui`, selector `neat-live-dot`.

It is hidden from assistive technology. The text beside it carries the meaning, so give it text.

With `pulse`, the dot beats and a ring grows out of it and fades, once in 1.6 s. Without it, or under a reduced-motion setting, it is a still dot. The ring is drawn outside the dot's 0.625rem box and does not move the layout. An ancestor that clips its overflow clips the ring too.

The color is the theme's `--neat-live`, a red that reads at 3:1 on the page and on the video scrim, over black to mid-gray video, so a badge over video can use it: [`NeatLiveBadge`](../components/live-badge.md#neatlivebadge) does.

**Inputs**

- **`pulse`** `boolean`, default `false`, transform `booleanAttribute`

  Beat and send out a ring, for a state that is running now.
