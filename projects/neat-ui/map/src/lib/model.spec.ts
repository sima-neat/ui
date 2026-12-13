import type { Feature, FeatureCollection, Geometry } from 'geojson';

import type { NeatMapFeature, NeatMapFeatureCollection, NeatMapGeometry } from './model';

describe('the model’s GeoJSON types', () => {
  it('take GeoJSON’s own types without a cast, as their docs promise', () => {
    expectTypeOf<FeatureCollection>().toExtend<NeatMapFeatureCollection>();
    expectTypeOf<Feature>().toExtend<NeatMapFeature>();
    expectTypeOf<Geometry>().toExtend<NeatMapGeometry>();
  });
});
