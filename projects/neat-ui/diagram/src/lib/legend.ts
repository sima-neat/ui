import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NeatSeriesSwatch } from '@sima/neat-ui';
import { lineColor, seriesIndex } from './drawing';
import type { NeatDiagramLine } from './model';

/**
 * One entry of a diagram's legend (`NeatDiagramView.legend`): what a series color or a line look
 * stands for.
 */
export interface NeatDiagramLegendItem {
  /** The series (1 to 8) whose color it names, as an edge's `series`; unset, muted. */
  readonly series?: number;
  /** The line look it names, as an edge's `line`; unset, the series' swatch instead. */
  readonly line?: NeatDiagramLine;
  /** What the color or the line stands for, in words. */
  readonly label: string;
}

/**
 * The legend's list: what a diagram's colors and lines stand for, as the Autoware demo's legend
 * chip. The diagram draws it from its `legend`, and the deprecated `neat-diagram-legend` draws the
 * same, so there is one legend.
 *
 * A series without a `line` shows the kit's `NeatSeriesSwatch` for it, as the charts' legends do.
 * Any other item shows a short sample of its line, solid when unset. The sample is drawn by the
 * edges' own rules, in the color its edges take. It is muted for a ghost, without a series, or for
 * a series that is not 1 to 8. Samples and swatches are `aria-hidden`: the label names what they
 * stand for, and a color alone is not a name.
 */
@Component({
  selector: 'neat-diagram-legend-list',
  imports: [NeatSeriesSwatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul aria-label="Legend">
      @for (item of drawn(); track $index) {
        <li [style.--edge]="item.color">
          @if (item.swatch !== null) {
            <neat-series-swatch [index]="item.swatch" />
          } @else {
            <svg
              class="sample"
              [attr.data-line]="item.line"
              viewBox="0 0 24 4"
              aria-hidden="true"
              focusable="false"
            >
              <line class="line" x1="0" y1="2" x2="24" y2="2" />
            </svg>
          }
          {{ item.label }}
        </li>
      }
    </ul>
  `,
  styleUrls: ['./lines.css', './legend.css'],
})
export class DiagramLegendList {
  /** The entries, in the order shown. */
  readonly items = input.required<readonly NeatDiagramLegendItem[]>();

  protected readonly drawn = computed(() =>
    this.items().map((item) => {
      const part = `legend item "${item.label}"`;
      const swatch =
        item.line === undefined && item.series !== undefined
          ? seriesIndex(item.series, part)
          : null;
      return {
        label: item.label,
        swatch,
        line: item.line ?? 'solid',
        color: swatch === null ? lineColor(item.series, item.line, part) : null,
      };
    }),
  );
}

/**
 * What a diagram's colors and lines stand for, as a list of its own outside the diagram.
 *
 * ```html
 * <neat-diagram-legend [items]="legend" />
 * ```
 *
 * The diagram now draws its legend itself, in its bottom-left corner, from its `legend`: the legend
 * is part of the diagram. This component draws the same list, and is kept for one release so apps
 * that use it keep working.
 *
 * @deprecated Give the diagram its legend: `neat-diagram`'s `legend` input.
 */
@Component({
  selector: 'neat-diagram-legend',
  imports: [DiagramLegendList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A flex box, so the list in it is as wide as its items, not as its container.
  host: { class: 'flex' },
  template: `<neat-diagram-legend-list [items]="items()" />`,
})
export class NeatDiagramLegend {
  /** The entries, in the order shown. */
  readonly items = input.required<readonly NeatDiagramLegendItem[]>();
}
