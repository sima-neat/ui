import {
  afterEveryRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  Directive,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  InjectionToken,
  input,
  isDevMode,
} from '@angular/core';
import { type AdoptedSheet, adoptSheet } from './adopted-sheet';
import type { NeatGridGap, NeatGridLayout, NeatGridTracks } from './grid-model';
import { gridStyles } from './grid-styles';

/**
 * How a grid adds its stylesheet to the document. Internal: a spec provides one that records what
 * the grid writes, since jsdom lays nothing out.
 */
export const ADOPT_SHEET = new InjectionToken<(doc: Document) => AdoptedSheet>('ADOPT_SHEET', {
  factory: () => adoptSheet,
});

/** Where the grid's ids come from: one count for the page, so no two grids share one. */
let count = 0;

/** `columns="2"` as an attribute: a number written as text is that number. */
function tracksAttribute(
  value: NeatGridTracks | `${number}` | undefined,
): NeatGridTracks | undefined {
  return typeof value === 'string' ? Number(value) : value;
}

/** `gap="3"` as an attribute: a step written as text is that step. */
function gapAttribute(value: NeatGridGap | `${NeatGridGap}` | undefined): NeatGridGap | undefined {
  return typeof value === 'string' ? (Number(value) as NeatGridGap) : value;
}

/**
 * Names a child of `neat-grid`, so the grid can place it in the area of that name:
 *
 * ```html
 * <neat-grid [areas]="['chart side']">
 *   <neat-card neatGridCell="chart" title="Throughput">…</neat-card>
 *   <neat-card neatGridCell="side" title="Status">…</neat-card>
 * </neat-grid>
 * ```
 *
 * A cell must be the grid's own child on the page: written in the grid's element (inside an
 * `@if`, a `@for` or an `ng-container` there too), or projected into it through a part of the
 * app's own whose template puts its `ng-content` in a `neat-grid`. An element deeper inside one of
 * the grid's children is that child's content. A child needs no `neatGridCell` to be placed:
 * without a name, or in a grid without areas, it takes the next free place, one track wide.
 *
 * In an arrangement with areas, a named cell those areas do not use is not shown, so a narrow
 * arrangement can leave out a part (a legend). An arrangement without areas shows every child.
 * Two cells of one name both take its area, one over the other, so give each cell a name of its
 * own.
 */
@Directive({
  selector: '[neatGridCell]',
  host: { '[attr.data-neat-grid-cell]': 'neatGridCell() || null' },
})
export class NeatGridCell {
  /**
   * The name of the area this cell takes: letters, digits, `_` and `-`, starting with a letter or
   * `_`. Empty for a cell that takes the next free place.
   */
  readonly neatGridCell = input('');
}

/**
 * Lays its children out in columns and rows, and arranges them anew from widths of its own:
 *
 * ```html
 * <neat-grid columns="2">
 *   <neat-card title="CPU">…</neat-card>
 *   <neat-card title="Memory">…</neat-card>
 * </neat-grid>
 * ```
 *
 * For a page's or a panel's parts side by side: cards on a dashboard, gauges in a side panel. Its
 * own inputs are its arrangement at any width, and `layouts` gives other arrangements from given
 * widths of the grid on:
 *
 * ```html
 * <neat-grid [areas]="['speed voice', 'ttft ttfa']" rowGap="6" [layouts]="wide">
 *   <neat-gauge neatGridCell="speed" … />
 *   <neat-gauge neatGridCell="voice" … />
 *   <neat-chart-card neatGridCell="ttft" … />
 *   <neat-chart-card neatGridCell="ttfa" … />
 * </neat-grid>
 * ```
 *
 * ```ts
 * readonly wide: NeatGridLayout[] = [{ minWidth: '36rem', areas: ['speed voice ttft ttfa'] }];
 * ```
 *
 * **Tracks.** `columns` and `rows` each take a `NeatGridTracks`: a number is that many equal
 * tracks; a list gives each track, where a number is a share (`[2, 1]`: two thirds and one third),
 * a length is fixed (`'12rem'`, `'240px'`) and `'auto'` takes its content's size. A share may
 * shrink to nothing, so a cell shrinks with its track instead of pushing the grid wider than its
 * container. Without `columns`, the grid has as many equal columns as its areas are wide, or one.
 * Without `rows`, each row takes its content's height. Rows with shares split the height the grid
 * is given; a grid with no height of its own sizes them to their content.
 *
 * **Areas.** `areas` names the places of the cells, a row at a time (`NeatGridCell`). A name
 * written in neighboring places spans them, which is the one way a cell covers several tracks.
 *
 * **Gaps.** The grid owns the space between its cells and nothing around itself: the page, the
 * side panel or the card it sits in owns its inset, so grids inside grids add nothing up. `gap` is
 * a step of the kit's spacing scale (`NeatGridGap`), 3 by default.
 *
 * **Widths.** The arrangement in effect is the grid's own, or the one layout with the largest
 * `minWidth` the grid's width reaches. That width is the grid's own, not the window's: the grid is
 * a container (`container-type: inline-size`), so a grid in a side panel or in another grid's cell
 * follows the room it has. It fills its container's width as a block does, also in a flex row or
 * column, and shrinks beside its siblings there; give it a width to make it narrower.
 *
 * A grid inside another grid's cell follows its own width. Give the track it sits in a share or a
 * length, not `'auto'`: the inner grid takes no width from its content (it is a container), so
 * beside shares an `'auto'` track holding it comes to nothing.
 *
 * Its cells must be its own children (`NeatGridCell`). What is wrong in an arrangement (areas rows
 * of different lengths, an area that is not a rectangle, a track that is no share, length or
 * `'auto'`) is said once in dev mode, and the grid shows its children in one column instead.
 */
@Component({
  selector: 'neat-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<div class="cells"><ng-content /></div>',
  styleUrl: './grid.css',
  host: {
    '[attr.data-neat-grid]': 'id',
    '[style.container-name]': '"neat-grid-" + id',
  },
})
export class NeatGrid {
  /**
   * The columns: a number for that many equal columns (`columns="2"`), or a list of tracks, each a
   * share, a length in `rem` or `px` or `'auto'` (`[columns]="[2, 1, '12rem']"`). By default as
   * many equal columns as the areas are wide, or one.
   */
  readonly columns = input<NeatGridTracks | undefined, NeatGridTracks | `${number}` | undefined>(
    undefined,
    { transform: tracksAttribute },
  );
  /**
   * The rows, as `columns` takes them. By default each row takes its content's height; rows with
   * shares split the height the grid is given.
   */
  readonly rows = input<NeatGridTracks | undefined, NeatGridTracks | `${number}` | undefined>(
    undefined,
    { transform: tracksAttribute },
  );
  /**
   * Where the named cells go: a list of rows, each the names of its cells separated by spaces, `.`
   * for an empty place (`['chart chart side', 'power temperature side']`). A name written in
   * neighboring places spans them, and must form a rectangle; every row has the same number of
   * places. A name is letters, digits, `_` and `-`, and no word CSS reserves there, such as auto or
   * span.
   */
  readonly areas = input<readonly string[]>();
  /** The space between rows and between columns: a step of the spacing scale, 3 by default. */
  readonly gap = input<NeatGridGap | undefined, NeatGridGap | `${NeatGridGap}` | undefined>(
    undefined,
    { transform: gapAttribute },
  );
  /** The space between rows, in place of `gap`. */
  readonly rowGap = input<NeatGridGap | undefined, NeatGridGap | `${NeatGridGap}` | undefined>(
    undefined,
    { transform: gapAttribute },
  );
  /** The space between columns, in place of `gap`. */
  readonly columnGap = input<NeatGridGap | undefined, NeatGridGap | `${NeatGridGap}` | undefined>(
    undefined,
    { transform: gapAttribute },
  );
  /**
   * Other arrangements, each from a width of the grid on (`NeatGridLayout`), in any order. The one
   * with the largest `minWidth` the grid reaches replaces the grid's own inputs; one that sets any
   * of `columns`, `rows` and `areas` sets the whole shape anew, and a gap it leaves out stays the
   * grid's own.
   */
  readonly layouts = input<readonly NeatGridLayout[]>([]);

  /** Scopes the grid's rules and names its container; never an app's text. */
  protected readonly id = String(++count);

  private readonly styles = computed(() =>
    gridStyles(
      this.id,
      {
        columns: this.columns(),
        rows: this.rows(),
        areas: this.areas(),
        gap: this.gap(),
        rowGap: this.rowGap(),
        columnGap: this.columnGap(),
      },
      this.layouts(),
    ),
  );
  private readonly css = computed(() => this.styles().css);

  constructor() {
    const adopt = inject(ADOPT_SHEET);
    const doc = inject(DOCUMENT);
    let sheet: AdoptedSheet | undefined;
    afterRenderEffect({
      write: () => {
        const css = this.css();
        sheet ??= adopt(doc);
        sheet.replace(css);
      },
    });
    inject(DestroyRef).onDestroy(() => sheet?.remove());

    if (isDevMode()) {
      const said = new Set<string>();
      const say = (message: string) => {
        if (said.has(message)) return;
        said.add(message);
        console.warn(`neat-grid: ${message}`);
      };
      effect(() => this.styles().problems.forEach(say));
      // The cells are read from the page, not from a content query, which misses a cell that an
      // app's own part re-projects or that sits in an `ng-container`; dev mode only, after every
      // render, since a cell may come with any part's render.
      const host: HTMLElement = inject(ElementRef).nativeElement;
      afterEveryRender({
        read: () => {
          const { shown } = this.styles();
          if (shown === null) return;
          for (const cell of host.querySelectorAll(':scope > .cells > [data-neat-grid-cell]')) {
            const name = cell.getAttribute('data-neat-grid-cell')!;
            if (!shown.includes(name))
              say(`cell "${name}" is in no arrangement's areas, so it never shows`);
          }
        },
      });
    }
  }
}
