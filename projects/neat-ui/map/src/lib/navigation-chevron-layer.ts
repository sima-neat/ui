import type { CustomLayerInterface, CustomRenderMethodInput, Map as LibreMap } from 'maplibre-gl';
import type { Camera, Group, Matrix4, Scene, Vector3, Vector4, WebGLRenderer } from 'three';
import { heightPerMeter, holdLatitude, mercatorX, mercatorY, nearestLongitude } from './mercator';
import type { NeatMapNavigationChevron } from './model';
import type { ThreeModules } from './three-modules';

const DEFAULT_SIZE = 38;

/** Whether the chevron has a position and direction the map can draw. */
export function hasNavigationPose(
  pose: NeatMapNavigationChevron | null | undefined,
): pose is NeatMapNavigationChevron {
  return !!pose && Number.isFinite(pose.lon) && Number.isFinite(pose.lat) &&
    Number.isFinite(pose.bearing);
}

/** The same mesh at every pitch, drawn in the map's depth buffer. */
export class NavigationChevronLayer implements CustomLayerInterface {
  readonly id = 'neat-navigation-chevron';
  readonly type = 'custom';
  readonly renderingMode = '3d';
  private readonly camera: Camera;
  private readonly scene: Scene;
  private readonly worldToClip: Matrix4;
  private readonly placement: Matrix4;
  private readonly scale: Vector3;
  private readonly right: Vector3;
  private readonly up: Vector3;
  private readonly forward: Vector3;
  private readonly point: Vector4;
  private vertices: Vector3[] = [];
  private screen = new Float64Array(0);
  private renderer: WebGLRenderer | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private map: LibreMap | null = null;
  private pose: NeatMapNavigationChevron | null = null;
  private size = DEFAULT_SIZE;
  private model: Group | null = null;
  private address: string | null = null;
  private request: object | null = null;
  private destroyed = false;
  private readonly loader: InstanceType<ThreeModules['GLTFLoader']>;

  constructor(
    private readonly modules: ThreeModules,
    private readonly report: (message: string) => void,
  ) {
    const { three, GLTFLoader } = modules;
    this.loader = new GLTFLoader();
    this.camera = new three.Camera();
    this.scene = new three.Scene();
    this.worldToClip = new three.Matrix4();
    this.placement = new three.Matrix4();
    this.scale = new three.Vector3();
    this.right = new three.Vector3();
    this.up = new three.Vector3(0, 0, 1);
    this.forward = new three.Vector3();
    this.point = new three.Vector4();
  }

  setPose(pose: NeatMapNavigationChevron | null, address: string): void {
    this.pose = pose;
    const size = pose?.size;
    this.size = size !== undefined && Number.isFinite(size) && size > 0 ? size : DEFAULT_SIZE;
    if (pose && this.address !== address) {
      this.address = address;
      this.clearModel();
      void this.loadModel(address);
    }
    this.map?.triggerRepaint();
  }

  onAdd(map: LibreMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    if (this.renderer && this.gl === gl) return;
    this.renderer?.dispose();
    this.renderer = null;
    this.gl = gl;
    try {
      this.renderer = new this.modules.three.WebGLRenderer({ canvas: map.getCanvas(), context: gl });
      this.renderer.autoClear = false;
    } catch (error) {
      this.report(`The navigation chevron could not be drawn: ${error}`);
    }
  }

  onRemove(): void {
    this.renderer?.dispose();
    this.renderer = null;
    this.gl = null;
    this.map = null;
  }

  destroy(): void {
    this.destroyed = true;
    this.clearModel();
    this.onRemove();
  }

  render(gl: WebGL2RenderingContext, input: CustomRenderMethodInput): void {
    const { pose, map, renderer } = this;
    if (!pose || !map || !renderer || !this.vertices.length) return;
    const { clientWidth, clientHeight } = map.getCanvas();
    if (!clientWidth || !clientHeight) return;

    const center = map.getCenter();
    const lon = nearestLongitude(pose.lon, center.lng);
    const lat = holdLatitude(pose.lat);
    const elevation = map.queryTerrainElevation([lon, lat]) ?? 0;
    const bearing = ((pose.bearing % 360) * Math.PI) / 180;
    const cos = Math.cos(bearing);
    const sin = Math.sin(bearing);
    this.placement
      .makeBasis(this.right.set(cos, sin, 0), this.up, this.forward.set(sin, -cos, 0))
      .setPosition(mercatorX(lon), mercatorY(lat), elevation * heightPerMeter(center.lat));
    this.worldToClip.fromArray(input.defaultProjectionData.mainMatrix).multiply(this.placement);

    // Clip-space w falls to zero at the eye plane. At close zoom a meter-sized trial mesh can
    // cross it, so start with its vertices close to the anchor and keep them in front of the eye.
    const matrix = this.worldToClip.elements;
    const anchorW = matrix[15];
    if (!(anchorW > 0)) return;
    let approaching = 0;
    for (const { x, y, z } of this.vertices) {
      approaching = Math.max(approaching, -(matrix[3] * x + matrix[7] * y + matrix[11] * z));
    }
    const nearLimit = approaching > 0 ? (0.99 * anchorW) / approaching : Infinity;
    let scale = Math.min(heightPerMeter(lat), nearLimit / 8);
    let lower = 0;
    let upper = nearLimit;
    // Measure after foreshortening. Proportional steps converge quickly for small indicators.
    // The projected hulls nest as the scale grows, so bisect the bracket for large indicators.
    for (let attempt = 0; attempt < 18; attempt++) {
      const span = this.projectedSpan(scale, clientWidth, clientHeight);
      if (!Number.isFinite(span) || span === 0) return;
      if (Math.abs(span - this.size) < 0.05 || (scale === nearLimit && span < this.size)) break;
      if (span < this.size) lower = scale;
      else upper = scale;
      const proportional = (scale * this.size) / span;
      scale = attempt < 3 || !Number.isFinite(upper)
        ? Math.min(upper, Math.max(lower, proportional))
        : (lower + upper) / 2;
    }
    if (!Number.isFinite(scale)) return;
    this.camera.projectionMatrix.copy(this.worldToClip).scale(this.scale.setScalar(scale));
    renderer.resetState();
    renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    renderer.render(this.scene, this.camera);
  }

  private async loadModel(address: string): Promise<void> {
    // A caller can switch assets folders while the request is in flight, then switch back.
    const request = (this.request = {});
    try {
      const { scene } = await this.loader.loadAsync(address);
      if (this.destroyed || this.request !== request) {
        this.disposeModel(scene);
        return;
      }
      this.model = scene;
      this.scene.add(scene);
      scene.updateMatrixWorld(true);
      const unique = new Map<string, Vector3>();
      const { Mesh, Vector3 } = this.modules.three;
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.frustumCulled = false;
        const positions = object.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
          const point = new Vector3(positions.getX(i), positions.getY(i), positions.getZ(i));
          point.applyMatrix4(object.matrixWorld);
          unique.set(point.toArray().join(','), point);
        }
      });
      this.vertices = [...unique.values()];
      this.screen = new Float64Array(2 * this.vertices.length);
      this.map?.triggerRepaint();
    } catch (error) {
      if (!this.destroyed && this.request === request) {
        this.clearModel();
        this.report(`The navigation chevron model could not be loaded: ${error}`);
      }
    }
  }

  private clearModel(): void {
    if (this.model) {
      this.scene.remove(this.model);
      this.disposeModel(this.model);
      this.model = null;
    }
    this.vertices = [];
  }

  private disposeModel(model: Group): void {
    const { Mesh } = this.modules.three;
    model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    });
  }

  private projectedSpan(scale: number, width: number, height: number): number {
    const { screen } = this;
    let spanSquared = 0;
    for (let i = 0; i < this.vertices.length; i++) {
      const { x, y, z } = this.vertices[i];
      const point = this.point.set(x * scale, y * scale, z * scale, 1).applyMatrix4(this.worldToClip);
      if (point.w <= 0) return 0;
      const sx = (point.x * width) / (2 * point.w);
      const sy = (point.y * height) / (2 * point.w);
      screen[2 * i] = sx;
      screen[2 * i + 1] = sy;
      for (let j = 0; j < i; j++) {
        const dx = sx - screen[2 * j];
        const dy = sy - screen[2 * j + 1];
        spanSquared = Math.max(spanSquared, dx * dx + dy * dy);
      }
    }
    return Math.sqrt(spanSquared);
  }
}
