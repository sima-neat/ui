import * as map from './public-api';

describe('the map entry', () => {
  it('exports the map, its marker template, the adapters from a vehicle’s frame and the addresses', () => {
    expect(Object.keys(map).sort()).toEqual([
      'NEAT_MAP_MAPTERHORN',
      'NEAT_MAP_OPENFREEMAP',
      'NEAT_MAP_SEDAN',
      'NeatMap',
      'NeatMapMarkerTemplate',
      'neatMapObjectsFromBev',
      'neatMapTransformFromBev',
    ]);
  });
});

// The model's types are exported. Nothing is checked at run time: this fails to compile, and with
// it `npm test` and `npm run build`, if one of them is dropped from the entry.
export type ExportedTypes = [
  map.NeatMapBasemap,
  map.NeatMapBasemapLabels,
  map.NeatMapBounds,
  map.NeatMapBuildings,
  map.NeatMapFeature,
  map.NeatMapFeatureCollection,
  map.NeatMapFollowControl,
  map.NeatMapFollowState,
  map.NeatMapFrame,
  map.NeatMapGeometry,
  map.NeatMapGrid,
  map.NeatMapLayer,
  map.NeatMapLine,
  map.NeatMapMarker,
  map.NeatMapModels,
  map.NeatMapNavigationChevron,
  map.NeatMapNorthControl,
  map.NeatMapObject,
  map.NeatMapObjectId,
  map.NeatMapPick,
  map.NeatMapPicture,
  map.NeatMapPictureFailure,
  map.NeatMapPin,
  map.NeatMapPinShape,
  map.NeatMapPinStyle,
  map.NeatMapPoints,
  map.NeatMapPose,
  map.NeatMapPosition,
  map.NeatMapRoute,
  map.NeatMapRouteId,
  map.NeatMapTerrain,
  map.NeatMapTiles,
  map.NeatMapTransform,
  map.NeatMapWaypoint,
  map.NeatMapWheel,
];
