/*
 * Public API surface of @sima-palette/ui/map: a map in the kit's look, drawn with MapLibre. A
 * secondary entry point, so an app's main bundle carries it only if a page it loads imports it. It
 * imports the primary entry point by package name. MapLibre and pmtiles are this entry's alone and
 * no MapLibre type appears in what it exports. No entry imports it. Every export added here is a
 * promise to consumers.
 */
export { neatMapObjectsFromBev, neatMapTransformFromBev } from './lib/from-bev';
export { NEAT_MAP_SEDAN } from './lib/kit-models';
export { NeatMap } from './lib/map';
export { NeatMapMarkerTemplate } from './lib/marker-template';
export type {
  NeatMapBasemap,
  NeatMapBasemapLabels,
  NeatMapBuildings,
  NeatMapBounds,
  NeatMapFeature,
  NeatMapFeatureCollection,
  NeatMapFollowControl,
  NeatMapFollowState,
  NeatMapFrame,
  NeatMapGeometry,
  NeatMapGrid,
  NeatMapLayer,
  NeatMapLine,
  NeatMapMarker,
  NeatMapModels,
  NeatMapNavigationChevron,
  NeatMapNorthControl,
  NeatMapObject,
  NeatMapObjectId,
  NeatMapPick,
  NeatMapPicture,
  NeatMapPictureFailure,
  NeatMapPin,
  NeatMapPinShape,
  NeatMapPinStyle,
  NeatMapPoints,
  NeatMapPose,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapRouteId,
  NeatMapTerrain,
  NeatMapTiles,
  NeatMapTransform,
  NeatMapWaypoint,
  NeatMapWheel,
} from './lib/model';
export { NEAT_MAP_MAPTERHORN, NEAT_MAP_OPENFREEMAP } from './lib/tiles';
