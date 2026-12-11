import { InjectionToken } from '@angular/core';

import { MapEngine, type MapEngineOptions } from './map-engine';

/**
 * Makes the map's engine. Internal: specs give one over a fake MapLibre. A module of its own, not
 * `map.ts`, so the map's published types, which hold `map.ts`'s declarations, carry neither the
 * engine nor the MapLibre and GeoJSON types it is written in: an app compiles against the map
 * without them.
 */
export const MAP_ENGINE = new InjectionToken<(options: MapEngineOptions) => MapEngine>(
  'MAP_ENGINE',
  { providedIn: 'root', factory: () => (options) => new MapEngine(options) },
);
