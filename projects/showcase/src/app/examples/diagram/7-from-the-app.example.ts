import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  type NeatDiagramPart,
  type NeatDiagramPick,
  NeatDiagramView,
} from '@sima-palette/ui/diagram';
import { COMPILE_FLOW } from './compile-flow-data';

/** The overview's blocks, for the list beside the drawing. */
const BLOCKS = COMPILE_FLOW.overview.nodes
  .filter((node) => node.role === 'block')
  .map((node) => ({ id: node.id, label: node.label }));

/**
 * The app reads the diagram and sets it.
 *
 * - `hovered` is the part in focus: the pointer's block or edge, the keyboard's block, or one the
 *   app sets.
 * - `activated` reports a click on a block or an edge. The card says the last part clicked.
 *
 * The list beside the drawing is bound to `hovered` both ways. Try pointing at a row, or tabbing to
 * it: its block is in focus in the drawing, with what it is joined to. Point at a block, and its
 * row is marked.
 *
 * @unpictured
 */
@Component({
  selector: 'app-diagram-from-the-app',
  imports: [NeatDiagramView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-from-the-app.example.html',
  styleUrls: ['./diagram-box.css', './from-the-app.example.css'],
})
export class DiagramFromTheApp {
  protected readonly flow = COMPILE_FLOW;
  protected readonly blocks = BLOCKS;
  protected readonly hovered = signal<NeatDiagramPart | null>(null);
  protected readonly picked = signal<NeatDiagramPick | null>(null);

  protected isHovered(id: string): boolean {
    const part = this.hovered();
    return part?.kind === 'block' && part.id === id;
  }

  /** Puts a block in focus in the drawing, as the pointer on it would. */
  protected show(id: string): void {
    this.hovered.set({ kind: 'block', id });
  }

  protected readonly hoveredText = computed(() => {
    const part = this.hovered();
    return part ? `${part.kind} ${part.id}` : 'Nothing';
  });

  protected readonly pickedText = computed(() => {
    const pick = this.picked();
    return pick ? `${pick.kind} ${pick.id}` : 'None yet';
  });
}
