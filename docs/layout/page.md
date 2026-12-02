<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Page

_Layout_ · [All topics](../README.md)

A page in the shell's content area: it fills the area and owns at most one scroll context.

```html
<neat-page>
  <app-recordings />
</neat-page>
```

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/page/overview.dark.webp">
<img src="../images/page/overview.light.webp" alt="Page: Overview" width="1224">
</picture>

```ts
import { NeatPage, NeatPageNav, NeatPageToolbar, NeatPageToolbarDivider, NeatViewport } from '@sima-palette/ui';
```

## Examples

### Overview

A page that fills the shell's content area and owns the one scroll context below it.

It is longer than any screen on purpose. The shell, the top bar and the rail stay put, while only the body scrolls.

Its tools are in the top bar (`*neatPageToolbar`), a line between its two groups of them (`neatPageToolbarDivider`). In kiosk mode they float beside the exit control.

Its page nav (`nav[neatPageNav]`) links its views. It is a column of its own beside the body, which stays put while the body scrolls. A filter sits over its links at the top: a long list wants one, and this short one has it to show it.

Try making the window narrow: the list folds into a section above the body.

_This example needs a page of its own: it runs in the showcase._

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/page/overview.dark.webp">
<img src="../images/page/overview.light.webp" alt="Page: Overview" width="1224">
</picture>

<details>
<summary>Code</summary>

`1-overview.example.ts`

```ts
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  NeatButton,
  NeatPage,
  NeatPageNav,
  type NeatPageNavGroup,
  NeatPageToolbar,
  NeatPageToolbarDivider,
  NeatViewport,
} from '@sima-palette/ui';

const PAGE_NAV: readonly NeatPageNavGroup[] = [
  {
    label: 'Views',
    items: [
      { label: 'Overview', path: '/demo/page/overview' },
      { label: 'Details', path: '/demo/page/details' },
    ],
  },
  {
    label: 'Details',
    items: [
      { label: 'Network', path: '/demo/page/details/network' },
      { label: 'Storage', path: '/demo/page/details/storage' },
    ],
  },
];

@Component({
  selector: 'app-overview',
  imports: [NeatButton, NeatPage, NeatPageNav, NeatPageToolbar, NeatPageToolbarDivider],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-overview.example.html',
})
export class Overview {
  protected readonly pageNav = PAGE_NAV;
  protected readonly narrow = inject(NeatViewport).narrow;
  protected readonly many = signal(true);
  protected readonly sections = computed(() =>
    Array.from({ length: this.many() ? 20 : 3 }, (_, index) => index + 1),
  );
}
```

`1-overview.example.html`

```html
<ng-container *neatPageToolbar>
  <button neatButton type="button" variant="text" size="small" (click)="many.set(!many())">
    {{ many() ? 'Fewer' : 'More' }} sections
  </button>
  <hr neatPageToolbarDivider />
  <button neatButton type="button" variant="text" size="small" (click)="many.set(true)">
    Reset
  </button>
</ng-container>

<neat-page>
  <nav neatPageNav aria-label="Page example" [groups]="pageNav" filterLabel="Filter views"></nav>
  <div class="showcase-page">
    <section class="showcase-section">
      <h2>Page</h2>
      <p>
        Content like this belongs to the page, not to the shell. It never measures the shell's size
        and never sets a height, so the same page works in a small window, on a wall display and in
        kiosk mode, where the rail and the top bar are gone and the page gets the whole viewport.
      </p>
      <p class="showcase-muted">The screen is {{ narrow() ? 'narrow, below 48rem' : 'wide' }}.</p>
    </section>
    @for (section of sections(); track section) {
      <section class="showcase-section">
        <h3>Section {{ section }}</h3>
        <p class="showcase-muted">More of the body, which is all that scrolls.</p>
      </section>
    }
  </div>
</neat-page>
```

</details>

### Details

The second view of the page nav: a route of its own, so the list is declared again, and its open link follows the route.

Network and Storage are routes nested under this one, which keep this example rendered. Of the links whose path the route is under, the longest is the open one. So on `…/details/network` it is Network, not Details.

The list stays where it is when the view changes, beside the body. It has no filter here, which is the default.

_This example needs a page of its own: it runs in the showcase._

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/page/details.dark.webp">
<img src="../images/page/details.light.webp" alt="Page: Details" width="1224">
</picture>

<details>
<summary>Code</summary>

`2-details.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatPage, NeatPageNav, type NeatPageNavGroup } from '@sima-palette/ui';

const PAGE_NAV: readonly NeatPageNavGroup[] = [
  {
    label: 'Views',
    items: [
      { label: 'Overview', path: '/demo/page/overview' },
      { label: 'Details', path: '/demo/page/details' },
    ],
  },
  {
    label: 'Details',
    items: [
      { label: 'Network', path: '/demo/page/details/network' },
      { label: 'Storage', path: '/demo/page/details/storage' },
    ],
  },
];

@Component({
  selector: 'app-details',
  imports: [NeatPage, NeatPageNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-details.example.html',
})
export class Details {
  protected readonly pageNav = PAGE_NAV;
}
```

`2-details.example.html`

```html
<neat-page>
  <nav neatPageNav aria-label="Page example" [groups]="pageNav"></nav>
  <div class="showcase-page">
    <section class="showcase-section">
      <h2>Details</h2>
      <p>The same list as the overview's, on a route of its own.</p>
    </section>
  </div>
</neat-page>
```

</details>

### Full bleed

Content that reaches the page's edges. `padding="none"` drops the page's inset, and `scroll="none"` leaves nothing to scroll. So the grid sizes itself to the page, as a video grid that fits the screen does.

_This example needs a page of its own: it runs in the showcase._

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/page/full-bleed.dark.webp">
<img src="../images/page/full-bleed.light.webp" alt="Page: Full bleed" width="1224">
</picture>

<details>
<summary>Code</summary>

`3-full-bleed.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatPage } from '@sima-palette/ui';

@Component({
  selector: 'app-full-bleed',
  imports: [NeatPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-full-bleed.example.html',
  styleUrl: './full-bleed.example.css',
})
export class FullBleed {
  protected readonly tiles = Array.from({ length: 6 }, (_, index) => index + 1);
}
```

`3-full-bleed.example.html`

```html
<neat-page padding="none" scroll="none">
  <div class="grid">
    @for (tile of tiles; track tile) {
      <div class="tile">Tile {{ tile }}</div>
    }
  </div>
</neat-page>
```

`full-bleed.example.css`

```css
/* A grid that takes the whole page and divides it between its tiles. */
.grid {
  display: grid;
  height: 100%;
  gap: 1px;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  grid-auto-rows: 1fr;
  background: var(--border);
}

.tile {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--muted);
  color: var(--muted-foreground);
}
```

</details>

### Links to sections

A page of sections and a list of links to them. [`NeatPage`](../layout/page.md#neatpage) scrolls its body to the element a URL's fragment names, so the links need nothing of their own.

The contents are plain in-page links (`href="#run"`); the link under each section is a `routerLink` with a `fragment`. Both keep the page's route and add a history entry, so Back returns to where the reader was. Follow a link, then press Back.

_This example needs a page of its own: it runs in the showcase._

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/page/links-to-sections.dark.webp">
<img src="../images/page/links-to-sections.light.webp" alt="Page: Links to sections" width="1224">
</picture>

<details>
<summary>Code</summary>

`4-links-to-sections.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NeatPage } from '@sima-palette/ui';

/** The page's sections, each with the id its link names. */
const SECTIONS = [
  { id: 'install', title: 'Install' },
  { id: 'configure', title: 'Configure' },
  { id: 'run', title: 'Run' },
  { id: 'troubleshoot', title: 'Troubleshoot' },
];

@Component({
  selector: 'app-links-to-sections',
  imports: [NeatPage, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-links-to-sections.example.html',
})
export class LinksToSections {
  protected readonly sections = SECTIONS;
}
```

`4-links-to-sections.example.html`

```html
<neat-page>
  <div class="showcase-page">
    <section class="showcase-section">
      <h2 id="contents">Contents</h2>
      <ul>
        @for (section of sections; track section.id) {
          <li>
            <a [href]="'#' + section.id">{{ section.title }}</a>
          </li>
        }
      </ul>
    </section>
    @for (section of sections; track section.id) {
      <section class="showcase-section">
        <h2 [id]="section.id">{{ section.title }}</h2>
        @for (paragraph of [1, 2, 3, 4, 5, 6]; track paragraph) {
          <p class="showcase-muted">
            More of {{ section.title.toLowerCase() }}, long enough that the body scrolls.
          </p>
        }
        <p><a [routerLink]="[]" fragment="contents">Back to the contents</a></p>
      </section>
    }
  </div>
</neat-page>
```

</details>

## API

### `NeatPage`

Component from `@sima-palette/ui`, selector `neat-page`.

With `scroll="body"` (the default) its body is the single scroll container. With `scroll="none"` nothing scrolls, and the content sizes itself to the page, such as a grid that fits the screen.

The content takes its size from the page, and never measures the shell or sets a height. So the same page works in a small window, on a wall display and in kiosk mode, where the rail and the top bar are gone and the page gets the whole viewport.

With `padding="page"` (the default), the content keeps the kit's page inset from the content area's edges, so every app's pages line up. `padding="none"` lets full-bleed content, such as a video grid or a map, reach the edges.

**The page nav.** A `nav[neatPageNav]` (see [`NeatPageNav`](../layout/page.md#neatpagenav)) as a direct child is the page nav. It is the body's start column, as high as the page, with the aside at the other end. It scrolls on its own, whatever `scroll` says. On a narrow screen it is a closed section above the body, under which the floating panel opens. Without one, the body starts at the page's edge.

**The aside.** Elements marked `neatPageAside` form the page's aside, such as an inspector. It shows on the right while `aside="open"`. The panel is `--neat-aside-width` wide and scrolls on its own. The body narrows beside it rather than being covered, and keeps its own scroll setting.

The aside and the page nav are a page's supported other scroll contexts. A page that needs another region of its own that scrolls independently is a kit change. So the layout becomes a supported component, not a workaround.

Closed, the panel and its content are out of the DOM. Projected content is still instantiated, though, since content projection always creates it. Gate expensive content with an `@if` of your own.

On a narrow screen ([`NeatViewport`](../layout/page.md#neatviewport)), the panel floats over the right of the page instead. It is `--neat-aside-width` wide, but never wider than the page, and the body keeps the whole width.

There is no scrim and no Escape handling: the page owns the open state, and the toolbar's `neat-aside-toggle` closes it. A page that keeps its panel's state should use [`neatAsideOpen`](../layout/aside.md#neatasideopen). It starts the panel closed on a narrow screen, without overwriting the choice remembered for a wide one.

**Resizing.** Beside the body, the panel can be resized by a separator on its inline-start edge:

- Drag it with a pointer.
- Move it with the arrow keys, 16 px a step, left widening. Home and End go to the bounds.
- Double-click it to return to the default.

`asideWidth` is the width in pixels, `null` for the default `--neat-aside-width`. The page only exposes the model. So an app that wants the width kept binds `[(asideWidth)]`, and stores it where it likes. A drag writes it on release, a key press at once.

The panel is shown between 18rem and the page's width less 20rem, which leaves the body 20rem. A width outside that is shown clamped, and the model left alone. So a remembered width returns when the window is wide enough again.

**Links to a section.** A navigation whose URL has a fragment scrolls the page to the element of that id, in the body or the aside, once the page has rendered. The app turns nothing on:

```html
<a routerLink="/guide" fragment="setup">Set up</a>
<a href="#setup">Set up</a>
<h2 id="setup">Set up</h2>
```

The router's own `anchorScrolling` scrolls the window, which never scrolls in a kit app, so the page does it. It scrolls only its own box, never what is around it. The element stops at the box's inset (its `scroll-padding-top`), or as far below it as its own `scroll-margin-top` says.

An in-page link (`href="#setup"`) becomes such a navigation, so it keeps the route and adds a history entry. With hash routing (`HashLocationStrategy`) the page leaves it alone. A link to the fragment the URL already has scrolls again. The scroll is smooth for a link on the page and a jump when the page opens at a fragment, or for a user who asked for reduced motion. The element must be there once the page has rendered: one that arrives later is not waited for.

**Inputs**

- **`scroll`** `'body' | 'none'`, default `'body'`

  Which part scrolls: `body` (the default) makes the body the page's one scroll container; `none` clips it, for content that sizes itself to the page.

- **`padding`** `'page' | 'none'`, default `'page'`

  The inset around the content: `page` (the default) keeps the kit's page padding, which scrolls with the content; `none` lets full-bleed content reach the edges.

- **`aside`** `'open' | 'closed'`, default `'closed'`

  Whether the aside (the elements marked `neatPageAside`) is shown: `closed` (the default) or `open`. The page owns no state: bind it to yours, or to [`neatAsideOpen`](../layout/aside.md#neatasideopen).

**Models (two-way)**

- **`asideWidth`** `number | null`, default `null`

  The panel's width in pixels, `null` for the default `--neat-aside-width`.

### `NeatPageNav`

Component from `@sima-palette/ui`, selector `nav[neatPageNav]`.

The page nav: a list of a page's links, beside its body, for the third level of navigation.

```html
<neat-page>
  <nav neatPageNav aria-label="Components" [groups]="groups" filterLabel="Filter"></nav>
  …
</neat-page>
```

Pages are rail items, and a page's sub-pages are its item's `children`. Anything more is this list, as a direct child of `neat-page`: more than a few links, groups of them, or a level below a sub-page.

`groups` is data, not content: each group's links under its heading. A group without a `label` has no heading.

The open link is the one whose `path` the URL is under, the longest such path winning. The query and fragment are never judged. The open link carries `aria-current="page"`, and has the rail's current-page look in the page's tokens: the accent fill and weight. The other links are muted until hovered.

With `filterLabel`, a [`NeatSearch`](../components/search.md#neatsearch) at the top, named and hinted by that text, filters the links. It keeps those whose label holds what was typed, ignoring case, and a group's heading while any of its links is kept. When none is kept, it says "Nothing matches".

The landmark is the app's: a screen reader hears a navigation landmark of links, so it needs a name, which only the app knows. A nav without an `aria-label` (or `aria-labelledby`) throws in dev mode. The name is read once, when the list is first drawn.

On a wide screen, the page draws it as its body's start column, as high as the page, with the aside at the other end. It scrolls on its own, whatever the page's `scroll`, so it stays in view while the body scrolls. The filter stays fixed at its top.

Whenever a navigation leaves the open link out of view, the list scrolls itself to show it. It never uses `scrollIntoView`, which would scroll the page around it too.

On a narrow screen ([`NeatViewport`](../layout/page.md#neatviewport)), it is a closed section above the body instead, with the look of [`NeatCollapsible`](../components/collapsible.md#neatcollapsible). The landmark's name is its label, and the open link its summary. Opened, its list scrolls inside it up to the page's height. Choosing a link closes it, with the focus on its button, as a link followed in the shell's drawer closes the drawer.

**Inputs**

- **`groups`** `readonly NeatPageNavGroup[]`, required

  The links, in groups, in the order they are listed.

- **`filterLabel`** `string`

  The name and placeholder of a filter over the links' labels at the top of the list ("Filter components"); no filter without it.

### `NeatPageNavGroup`

Interface from `@sima-palette/ui`.

A group of the page nav's links, under a heading when it has a `label`.

**Members**

- **`label`** `string`, optional

  The group's heading; a group without one shows its links with no heading above them.

- **`items`** `readonly NeatPageNavLink[]`

### `NeatPageNavLink`

Interface from `@sima-palette/ui`.

One link of the page nav.

**Members**

- **`label`** `string`

  The link's text, which the filter matches.

- **`path`** `string`

  Absolute app path, for example `/settings/network`.

  The link is the open one on this path and every route nested under it, whatever the query and fragment. Where two links match, the one with the longer path is open.

### `NeatPageToolbar`

Structural directive from `@sima-palette/ui`, selector `[neatPageToolbar]`.

The page's toolbar, rendered in the shell's top bar while the page exists.

```html
<div *neatPageToolbar>
  <button neatButton type="button" variant="text" (click)="refresh()">Refresh</button>
</div>
```

It sits at the top bar's right end, just before the end slot and the kiosk button. In kiosk mode, where the top bar is hidden, it renders in a floating bar beside the exit control, which shows while the pointer moves.

The content stays the page's: its bindings and injection context are those of the page's template. The tools are the row's items, so a page with dividers places them with `ng-container *neatPageToolbar` (a `div` makes one item of them, fine without dividers).

One page toolbar at a time: a second one throws in dev mode.

### `NeatPageToolbarDivider`

Directive from `@sima-palette/ui`, selector `hr[neatPageToolbarDivider]`.

A short vertical line between groups of tools in the page toolbar.

```html
<ng-container *neatPageToolbar>
  <button neatButton type="button" variant="text">Refresh</button>
  <hr neatPageToolbarDivider />
  <button neatButton type="button" variant="text">Export</button>
</ng-container>
```

Put it between the tools, placed with `ng-container *neatPageToolbar`. It is Spartan's separator, vertical: a line 1px wide of `--border`. It takes the height of the row it stands in, less `--neat-space-3` at top and bottom, so it looks the same in the top bar, in kiosk mode's floating bar and in a phone's second row. The toolbar's gap spaces it, so it has no margin along the row.

It is decorative (`role="none"`, so it exposes nothing). The page tools are a group, not an ARIA toolbar, and the tools' names say what they are, so a separator announced between them would only be noise.

### `NeatViewport`

Service from `@sima-palette/ui`.

Whether the screen is narrow, a phone's width: below 48rem.

```ts
readonly narrow = inject(NeatViewport).narrow;
```

`narrow` follows the browser's media query live, so turning a phone or resizing a window changes it at once. Where the browser has no `matchMedia`, as in a test environment, it stays `false`, a wide screen.

Inject it rather than asking the browser, so the kit and the app share one answer. A test can provide `{ narrow: signal(true) }` in its place.

**Properties**

- **`narrow`** `Signal<boolean>`

  `true` while the viewport is narrower than 48rem.
