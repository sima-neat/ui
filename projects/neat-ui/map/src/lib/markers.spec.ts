import { Component, NgZone, TemplateRef, viewChild, ViewContainerRef } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import type { MapMarker } from './map-engine';
import type { NeatMapMarkerContext } from './marker-template';
import { MapMarkers, onMarker } from './markers';
import type { NeatMapMarker } from './model';

@Component({
  template: `
    <ng-template #plain let-stop
      ><button class="stop">{{ stop.data }}</button></ng-template
    >
    <ng-template #twice let-stop
      ><b class="stop">{{ stop.data }}</b
      ><i class="more">and more</i></ng-template
    >
    <ng-container #outlet />
  `,
})
class Host {
  readonly plain = viewChild.required<string, TemplateRef<NeatMapMarkerContext>>('plain', {
    read: TemplateRef,
  });
  readonly twice = viewChild.required<string, TemplateRef<NeatMapMarkerContext>>('twice', {
    read: TemplateRef,
  });
  readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });
}

/** An engine that places a marker's element in its container and records its positions. */
class StubEngine {
  /** Where MapLibre would put the markers: the element the map listens on. */
  readonly container = document.createElement('div');
  readonly added: { element: HTMLElement; at: [number, number][]; removed: boolean }[] = [];

  addMarker(element: HTMLElement, lon: number, lat: number): MapMarker {
    const entry = { element, at: [[lon, lat]] as [number, number][], removed: false };
    this.added.push(entry);
    this.container.append(element);
    return {
      move: (to, at) => {
        entry.at.push([to, at]);
      },
      remove: () => {
        entry.removed = true;
        element.remove();
      },
    };
  }

  /** The markers on the map: where each is and what it shows. */
  shown(): { at: [number, number]; text: string }[] {
    return this.added
      .filter((entry) => !entry.removed)
      .map((entry) => ({ at: entry.at.at(-1)!, text: entry.element.textContent!.trim() }));
  }
}

const stop = (id: string | number, lat: number, data: string): NeatMapMarker => ({
  id,
  lat,
  lon: 9.18,
  data,
});

describe('MapMarkers', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let engine: StubEngine;
  let markers: MapMarkers;

  /** Places `given` with `template`, and refreshes the views as the map's refresh does. */
  const place = (given: readonly NeatMapMarker[], template = host.plain()) => {
    markers.place(given, template);
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    host = fixture.componentInstance;
    engine = new StubEngine();
    markers = new MapMarkers(host.outlet(), engine, document, TestBed.inject(NgZone));
  });

  afterEach(() => fixture.destroy());

  it('places each marker’s content, of any shape, in an element of its own at its position', () => {
    place([stop('a', 48.78, 'Depot')], host.twice());
    expect(engine.shown()).toEqual([{ at: [9.18, 48.78], text: 'Depotand more' }]);
    const [{ element }] = engine.added;
    expect(element.querySelector('b.stop')).not.toBeNull();
    expect(element.querySelector('i.more')).not.toBeNull();
  });

  it('keeps a marker’s content while its id stays, moving it and showing the new marker', () => {
    place([stop('a', 48.78, 'Depot'), stop('b', 48.79, 'Gate')]);
    const [depot] = engine.added;
    const button = depot.element.querySelector('button');
    place([stop('a', 48.781, 'Depot 2'), stop('c', 48.8, 'Yard')]);
    expect(engine.shown()).toEqual([
      { at: [9.18, 48.781], text: 'Depot 2' },
      { at: [9.18, 48.8], text: 'Yard' },
    ]);
    expect(depot.element.querySelector('button')).toBe(button);
    expect(engine.added[1].removed).toBe(true);
    // The same positions again move nothing.
    place([stop('a', 48.781, 'Depot 3'), stop('c', 48.8, 'Yard')]);
    expect(depot.at).toHaveLength(2);
    expect(engine.shown()[0].text).toBe('Depot 3');
  });

  it('shows the first of an id that repeats, and none for a position that is no number', () => {
    place([
      stop('a', 48.78, 'First'),
      stop('a', 48.79, 'Second'),
      stop('n', Number.NaN, 'Nowhere'),
    ]);
    expect(engine.shown()).toEqual([{ at: [9.18, 48.78], text: 'First' }]);
    place([stop('n', 48.8, 'Found')]);
    expect(engine.shown()).toEqual([{ at: [9.18, 48.8], text: 'Found' }]);
  });

  it('shows none without a template, and makes them anew for another one', () => {
    markers.place([stop('a', 48.78, 'Depot')], undefined);
    expect(engine.added).toEqual([]);
    place([stop('a', 48.78, 'Depot')]);
    place([stop('a', 48.78, 'Depot')], host.twice());
    expect(engine.added.map((entry) => entry.removed)).toEqual([true, false]);
    expect(engine.shown()).toEqual([{ at: [9.18, 48.78], text: 'Depotand more' }]);
    markers.place([stop('a', 48.78, 'Depot')], undefined);
    expect(engine.shown()).toEqual([]);
  });

  it('keeps keys and double-clicks in a marker from the map, its content hearing them', () => {
    place([stop('a', 48.78, 'Depot')]);
    const heard: string[] = [];
    for (const type of ['keydown', 'dblclick', 'click']) {
      engine.container.addEventListener(type, () => heard.push(`map ${type}`));
    }
    const button = engine.container.querySelector('button')!;
    button.addEventListener('keydown', () => heard.push('button keydown'));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true }));
    button.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    // A click still reaches the map's element, where `onMarker` leaves it to the app.
    button.click();
    expect(heard).toEqual(['button keydown', 'button keydown', 'map click']);
  });

  it('tells an event on a marker’s content from one on the map', () => {
    place([stop('a', 48.78, 'Depot')]);
    const on = (target: EventTarget) => {
      let seen = false;
      target.addEventListener('pointermove', (event) => (seen = onMarker(event)), { once: true });
      target.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
      return seen;
    };
    expect(on(engine.container.querySelector('button')!)).toBe(true);
    expect(on(engine.container)).toBe(false);
  });
});
