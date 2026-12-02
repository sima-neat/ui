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

/**
 * A diagram's `NeatDiagramView.legend` says what its colors and lines stand for. The diagram draws
 * it in its bottom-left corner, over the drawing, and a fit leaves its height free, so it never
 * covers a part.
 *
 * One `NeatDiagramLegendItem` of each kind: two series colors, a dashed and a ghost line, and an
 * item with neither a series nor a line. A series shows as its swatch, and a line as a short
 * sample of it, drawn by the edges' own rules.
 */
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
