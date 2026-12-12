/*
 * jsdom has no WebGL, so the 3D layer's specs give it a stand-in for three.js's renderer that
 * records what the layer asks of it, keeps the scene and camera of each render, and fails where
 * the real one would harm MapLibre: `setSize` and `setPixelRatio` resize MapLibre's canvas (the
 * second through the first), so both throw.
 */
import type { Camera, Scene, WebGLRenderer } from 'three';

/** One call to the renderer, with its arguments. */
export interface RendererCall {
  readonly name: string;
  readonly args: readonly unknown[];
}

export class FakeRenderer {
  /** three.js's default; the layer turns it off. */
  autoClear = true;
  /** Every call, in order. */
  readonly calls: RendererCall[] = [];
  /** The camera's projection matrix as each render saw it. */
  readonly projections: number[][] = [];
  /** The scene of the last render. */
  scene: Scene | null = null;
  disposed = false;

  constructor(
    readonly gl: WebGLRenderingContext | WebGL2RenderingContext,
    readonly canvas: HTMLCanvasElement,
  ) {}

  resetState(): void {
    this.calls.push({ name: 'resetState', args: [] });
  }

  setViewport(x: number, y: number, width: number, height: number): void {
    this.calls.push({ name: 'setViewport', args: [x, y, width, height] });
  }

  render(scene: Scene, camera: Camera): void {
    this.calls.push({ name: 'render', args: [scene, camera] });
    this.scene = scene;
    this.projections.push(camera.projectionMatrix.toArray());
  }

  dispose(): void {
    this.calls.push({ name: 'dispose', args: [] });
    this.disposed = true;
  }

  setSize(): never {
    throw new Error('setSize would resize MapLibre’s canvas');
  }

  setPixelRatio(): never {
    throw new Error('setPixelRatio would resize MapLibre’s canvas');
  }

  /** The names of the calls, in order. */
  names(): string[] {
    return this.calls.map((call) => call.name);
  }
}

export const asRenderer = (fake: FakeRenderer): WebGLRenderer => fake as unknown as WebGLRenderer;
