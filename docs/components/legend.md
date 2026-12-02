<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Legend

_Components › Diagram_ · [All topics](../README.md)

One entry of a diagram's legend ([`NeatDiagramView.legend`](../components/diagram.md#neatdiagramview)): what a series color or a line look stands for.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/legend/edge-colors.dark.webp">
<img src="../images/legend/edge-colors.light.webp" alt="Legend: Edge colors" width="872">
</picture>

## Examples

### Edge colors

A diagram's [`NeatDiagramView.legend`](../components/diagram.md#neatdiagramview) says what its colors and lines stand for. The diagram draws it in its bottom-left corner, over the drawing, and a fit leaves its height free, so it never covers a part.

One [`NeatDiagramLegendItem`](../components/legend.md#neatdiagramlegenditem) of each kind: two series colors, a dashed and a ghost line, and an item with neither a series nor a line. A series shows as its swatch, and a line as a short sample of it, drawn by the edges' own rules.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/legend/edge-colors.dark.webp">
<img src="../images/legend/edge-colors.light.webp" alt="Legend: Edge colors" width="872">
</picture>

<details>
<summary>Code</summary>

`1-edge-colors.example.ts`

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  type NeatDiagramLegendItem,
  type NeatDiagramSet,
  NeatDiagramView,
} from '@sima-palette/ui/diagram';

/**
 * Two rows of blocks, each edge in one of the legend's colors or lines: the camera's image and the
 * detector's results in series colors, a preview on request dashed, an archive not run here as a
 * ghost, and the settings in the muted line.
 */
const PIPELINE: NeatDiagramSet = {
  overview: {
    nodes: [
      { id: 'camera', role: 'block', label: 'Camera', x: 0, y: 0, w: 130, h: 46 },
      { id: 'detector', role: 'block', label: 'Detector', x: 220, y: 0, w: 130, h: 46 },
      { id: 'tracker', role: 'block', label: 'Tracker', x: 440, y: 0, w: 130, h: 46 },
      {
        id: 'settings',
        role: 'block',
        look: 'muted',
        label: 'Settings',
        x: 0,
        y: 110,
        w: 130,
        h: 46,
      },
      {
        id: 'archive',
        role: 'block',
        look: 'ghost',
        label: 'Archive',
        x: 220,
        y: 110,
        w: 130,
        h: 46,
      },
      { id: 'preview', role: 'block', label: 'Preview', x: 440, y: 110, w: 130, h: 46 },
    ],
    edges: [
      { id: 'camera-detector', from: 'camera', to: 'detector', series: 1 },
      { id: 'detector-tracker', from: 'detector', to: 'tracker', series: 4 },
      { id: 'tracker-preview', from: 'tracker', to: 'preview', line: 'dashed' },
      { id: 'detector-archive', from: 'detector', to: 'archive', line: 'ghost' },
      { id: 'settings-camera', from: 'settings', to: 'camera' },
    ],
  },
};

/** What each color and line of the pipeline stands for, one item of each kind. */
const LEGEND: readonly NeatDiagramLegendItem[] = [
  { series: 1, label: 'image' },
  { series: 4, label: 'results' },
  { line: 'dashed', label: 'on request' },
  { line: 'ghost', label: 'not run here' },
  { label: 'control' },
];

@Component({
  selector: 'app-edge-colors',
  imports: [NeatDiagramView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-edge-colors.example.html',
  styleUrl: './edge-colors.example.css',
})
export class EdgeColors {
  protected readonly pipeline = PIPELINE;
  protected readonly legend = LEGEND;
}
```

`1-edge-colors.example.html`

```html
<neat-diagram
  class="diagram"
  [diagram]="pipeline"
  label="A pipeline with its legend"
  [legend]="legend"
/>
```

`edge-colors.example.css`

```css
:host {
  display: block;
}

/*
 * A diagram has no height of its own: the app gives it a bounded box, here 2:1 up to 30rem, wide
 * for the two rows of blocks, so a phone's narrow box does not stand tall and empty around a
 * drawing its width shrinks.
 */
.diagram {
  /* The card's whole width: the ratio would otherwise size the width from the capped height. */
  width: 100%;
  aspect-ratio: 2 / 1;
  max-height: 30rem;
}
```

</details>

## API

### `NeatDiagramLegendItem`

Interface from `@sima-palette/ui/diagram`.

**Members**

- **`series`** `number`, optional

  The series (1 to 8) whose color it names, as an edge's `series`; unset, muted.

- **`line`** `NeatDiagramLine`, optional

  The line look it names, as an edge's `line`; unset, the series' swatch instead.

- **`label`** `string`

  What the color or the line stands for, in words.

### `NeatDiagramLegend`

Component from `@sima-palette/ui/diagram`, selector `neat-diagram-legend`.

**Deprecated.** Give the diagram its legend: `neat-diagram`'s `legend` input.

What a diagram's colors and lines stand for, as a list of its own outside the diagram.

```html
<neat-diagram-legend [items]="legend" />
```

The diagram draws its legend itself, in its bottom-left corner, from its `legend`: the legend is part of the diagram. This component draws the same list, and is kept for one release so apps that use it keep working.

**Inputs**

- **`items`** `readonly NeatDiagramLegendItem[]`, required

  The entries, in the order shown.
