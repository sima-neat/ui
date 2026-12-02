import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { NeatDiagramView } from '@sima-palette/ui/diagram';
import { PIPELINE, PIPELINE_LEGEND } from './pipeline-data';

/**
 * The pipeline filling its card to the edges, as a page like the demo's System page shows it.
 *
 * The box rule is the other examples', so the drawing takes the card's whole width. The legend is
 * the diagram's own, in its bottom-left corner, clear of the bar a level opens in the top left.
 *
 * Its own buttons sit in the top-right corner and show while the pointer is over the drawing.
 * Expand (`expandControl`) shows the drawing over the page's body (`region="body"`), with Close to
 * put it back. Fit (`fitControl="auto"`) comes once the drawing has been dragged or zoomed. The top
 * bar's Fit still fits it too (`NeatDiagramView.fit`).
 *
 * The card clips the drawing to its rounded corners.
 *
 * @unpadded
 * @gallery
 * @play hover neat-diagram
 */
@Component({
  selector: 'app-filling-its-card',
  imports: [NeatDiagramView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-filling-its-card.example.html',
  styleUrl: './diagram-box.css',
})
export class FillingItsCard {
  protected readonly pipeline = PIPELINE;
  protected readonly legend = PIPELINE_LEGEND;
  private readonly diagram = viewChild.required(NeatDiagramView);

  /** Fits the drawing to its box again, as a toolbar's Fit button does. */
  fit(): void {
    this.diagram().fit();
  }
}
