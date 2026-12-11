import { Directive, inject, TemplateRef } from '@angular/core';
import type { NeatMapMarker } from './model';

/*
 * The app's content at its markers: one template for every marker, given the marker it renders
 * for, so the app decides per marker (by id, by its `data`) what it shows. One template rather
 * than one per marker keeps `markers` plain data an app can recompute, as the diagram's templates
 * do.
 */

/** What a marker's template is given: the marker. */
export interface NeatMapMarkerContext {
  readonly $implicit: NeatMapMarker;
}

/**
 * The content of the map's markers, placed with its middle at each marker's position and kept
 * there as the view moves:
 *
 * ```html
 * <neat-map [tiles]="tiles" label="The depot" [(center)]="center" [markers]="stops">
 *   <ng-template neatMapMarker let-stop>
 *     <span class="stop">{{ stop.data }}</span>
 *   </ng-template>
 * </neat-map>
 * ```
 *
 * The map renders it once for each marker's id and keeps it while the id stays: a marker given
 * anew with the same id moves, and its template sees the new marker. The content is the app's to
 * style, and its own: a button in it is clicked as any other, and the map takes no click, hover or
 * readout from what lies under it.
 */
@Directive({ selector: 'ng-template[neatMapMarker]' })
export class NeatMapMarkerTemplate {
  /**
   * @internal The template the map renders; apps never read it.
   */
  readonly template = inject<TemplateRef<NeatMapMarkerContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: NeatMapMarkerTemplate,
    // Only its type is read: the guard tells the template compiler what `let-` variables hold.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    context: unknown,
  ): context is NeatMapMarkerContext {
    return true;
  }
}
