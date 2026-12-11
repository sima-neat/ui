import type { NeatMapMarkerContext, NeatMapMarkerTemplate } from './marker-template';
import type { NeatMapMarker } from './model';

describe('NeatMapMarkerTemplate', () => {
  it('types its template’s context: the marker as `let-` takes it', () => {
    type Guarded = typeof NeatMapMarkerTemplate.ngTemplateContextGuard extends (
      directive: NeatMapMarkerTemplate,
      context: unknown,
    ) => context is infer Context
      ? Context
      : never;
    expectTypeOf<Guarded>().toEqualTypeOf<NeatMapMarkerContext>();
    expectTypeOf<Guarded['$implicit']>().toEqualTypeOf<NeatMapMarker>();
  });
});
