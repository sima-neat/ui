import type { EmbeddedViewRef, NgZone, TemplateRef, ViewContainerRef } from '@angular/core';
import type { MapEngine, MapMarker } from './map-engine';
import type { NeatMapMarkerContext } from './marker-template';
import type { NeatMapMarker } from './model';

/*
 * The app's markers on the map: each marker's content, rendered from the app's template once per
 * id, in an element of the kit's own that the engine places at the marker's position. MapLibre puts
 * that element inside the element the map listens on, so the map's own pointer handling asks
 * `onMarker` and leaves events on a marker to the app's content.
 */

/** The class of the element around each marker's content. */
const MARKER_CLASS = 'neat-map-marker';

/*
 * MapLibre's canvas container takes keys and double-clicks as they bubble, so an arrow key or `+`
 * on a button in a marker would pan or zoom the map, and a double-click would zoom it. A marker
 * keeps those from the map, and only those: every other key goes on to the page, whose shortcuts
 * (Ctrl K for the search palette) must still hear it.
 */

/**
 * The keys MapLibre's keyboard handler (`KeyboardHandler.keydown`, MapLibre 6.22) acts on, by the
 * `keyCode` it reads: the arrows, which pan (with Shift, turn and tilt), and its zoom keys, `=` and
 * `+` in each layout and on the number pad, `-` likewise. It acts on none with Alt, Ctrl or Meta
 * held.
 */
const MAP_KEY_CODES: ReadonlySet<number> = new Set([
  37, 38, 39, 40, 61, 107, 171, 187, 109, 173, 189,
]);

/** Keeps a key the map would move by from the map. */
function keepMapKey(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  // `keyCode` is deprecated, but it is what MapLibre's handler reads, so the two match exactly.
  if (MAP_KEY_CODES.has(event.keyCode)) event.stopPropagation();
}

const stop = (event: Event): void => event.stopPropagation();

/** Whether `event` happened on a marker's content: the app's, not the map under it. */
export function onMarker(event: Event): boolean {
  return event.target instanceof Element && event.target.closest(`.${MARKER_CLASS}`) !== null;
}

/** A marker on the map: its template's view, the engine's handle, and where it is. */
interface Placed {
  readonly template: TemplateRef<NeatMapMarkerContext>;
  readonly view: EmbeddedViewRef<NeatMapMarkerContext>;
  /** The view's context, which takes the marker given anew under the same id. */
  readonly context: { $implicit: NeatMapMarker };
  readonly handle: MapMarker;
  lat: number;
  lon: number;
}

/** The markers of one map, kept by id. */
export class MapMarkers {
  private readonly placed = new Map<NeatMapMarker['id'], Placed>();

  /**
   * `views` is where the markers' views are made (their content moves to the map at once); the
   * engine's calls run outside Angular through `zone`.
   */
  constructor(
    private readonly views: ViewContainerRef,
    private readonly engine: Pick<MapEngine, 'addMarker'>,
    private readonly document: Document,
    private readonly zone: NgZone,
  ) {}

  /**
   * Makes the markers on the map those of `markers`: a new id's content rendered and placed, a kept
   * id's moved and given its new marker, a gone id's taken off. A marker whose position is no
   * finite number is not shown, and of an id that repeats, the first marker is. None without a
   * template, and all made anew for another one.
   */
  place(
    markers: readonly NeatMapMarker[],
    template: TemplateRef<NeatMapMarkerContext> | undefined,
  ): void {
    const wanted = new Map<NeatMapMarker['id'], NeatMapMarker>();
    for (const marker of template ? markers : []) {
      const shown = Number.isFinite(marker.lat) && Number.isFinite(marker.lon);
      if (shown && !wanted.has(marker.id)) wanted.set(marker.id, marker);
    }
    for (const [id, placed] of this.placed) {
      if (wanted.has(id) && placed.template === template) continue;
      placed.handle.remove();
      placed.view.destroy();
      this.placed.delete(id);
    }
    if (!template) return;
    for (const [id, marker] of wanted) {
      const placed = this.placed.get(id);
      if (!placed) {
        this.placed.set(id, this.placeNew(template, marker));
        continue;
      }
      if (placed.context.$implicit !== marker) {
        placed.context.$implicit = marker;
        placed.view.markForCheck();
      }
      if (placed.lat === marker.lat && placed.lon === marker.lon) continue;
      placed.lat = marker.lat;
      placed.lon = marker.lon;
      this.zone.runOutsideAngular(() => placed.handle.move(marker.lon, marker.lat));
    }
  }

  /**
   * Renders `template` for `marker` and puts its content on the map, in an element of its own, so
   * that content of any shape (several elements, an `@if`) is placed as one, and the keys the map
   * moves by and double-clicks in it stay with it.
   */
  private placeNew(template: TemplateRef<NeatMapMarkerContext>, marker: NeatMapMarker): Placed {
    const context = { $implicit: marker };
    const view = this.views.createEmbeddedView(template, context);
    const element = this.document.createElement('div');
    element.className = MARKER_CLASS;
    element.addEventListener('keydown', keepMapKey);
    element.addEventListener('dblclick', stop);
    element.append(...view.rootNodes);
    const handle = this.zone.runOutsideAngular(() =>
      this.engine.addMarker(element, marker.lon, marker.lat),
    );
    return { template, view, context, handle, lat: marker.lat, lon: marker.lon };
  }
}
