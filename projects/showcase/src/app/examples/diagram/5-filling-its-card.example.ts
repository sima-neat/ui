import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { NeatDiagramView } from '@sima/neat-ui/diagram';
import { PIPELINE, PIPELINE_LEGEND } from './pipeline-data';

/**
 * The pipeline filling its card to the edges, as a page like the demo's System page shows it.
 *
 * The box rule is the other examples', so the drawing takes the card's whole width. The legend is
 * the diagram's own, in its bottom-left corner, clear of the bar a level opens in the top left.
 *
 * The card clips the drawing to its rounded corners. The top bar's Fit still fits it
 * (`NeatDiagramView.fit`).
 *
 * @unpadded
 * @gallery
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
