import {
  type ApplicationRef,
  type ComponentRef,
  createComponent,
  type EnvironmentInjector,
  type Injector,
  type Type,
} from '@angular/core';

/** What the dock's renderers need of it to make a component inside dockview's elements. */
export interface ComponentHost {
  readonly document: Document;
  readonly environmentInjector: EnvironmentInjector;
  /** The dock's own injector, so a component made in dockview injects what the dock's place provides. */
  readonly elementInjector: Injector;
  readonly appRef: ApplicationRef;
}

/**
 * Makes a component of `type` inside `parent`, one of dockview's elements, with the dock's
 * injectors and `inputs` set through `setInput`, so signal inputs take them. It is attached to the
 * application, so change detection reaches it wherever dockview moves the element; destroying it
 * detaches it again.
 */
export function mountComponent<T>(
  host: ComponentHost,
  type: Type<T>,
  parent: HTMLElement,
  inputs: Readonly<Record<string, unknown>> = {},
): ComponentRef<T> {
  const component = createComponent(type, {
    environmentInjector: host.environmentInjector,
    elementInjector: host.elementInjector,
  });
  for (const [name, value] of Object.entries(inputs)) component.setInput(name, value);
  parent.append(component.location.nativeElement);
  host.appRef.attachView(component.hostView);
  return component;
}
