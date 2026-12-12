/*
 * The map as the engine's custom layers (the frame's points, its objects, the objects in 3D) read it: a module
 * of its own, so that neither layer imports the other.
 */

/** What a custom layer reads of the map it is on, as MapLibre's map has it. */
export interface LayerMap {
  triggerRepaint(): void;
  getCenter(): { readonly lng: number; readonly lat: number };
  getZoom(): number;
  getCanvas(): HTMLCanvasElement;
}
