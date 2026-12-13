/*
 * A WebGL program as the map's custom layers build theirs (the frame's points, its objects): both
 * shaders compiled, linked, and where its uniforms are. A failure is said through `fail` with
 * WebGL's log, unless the context is lost, where nothing compiles and there is nothing to say.
 */

/** A linked program and the place of each of its uniforms (null for one the GLSL compiler dropped). */
export interface LayerProgram<U extends string> {
  readonly handle: WebGLProgram;
  readonly uniforms: Readonly<Record<U, WebGLUniformLocation | null>>;
}

/** The program of `vertex` and `fragment`, or null where it cannot be built. */
export function buildProgram<U extends string>(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
  uniforms: readonly U[],
  fail: (log: string) => void,
): LayerProgram<U> | null {
  const said = (log: string | null) => {
    if (!gl.isContextLost()) fail(log ?? '');
  };
  const vertexShader = shader(gl, gl.VERTEX_SHADER, vertex, said);
  const fragmentShader = vertexShader && shader(gl, gl.FRAGMENT_SHADER, fragment, said);
  const handle = fragmentShader && gl.createProgram();
  if (!vertexShader || !fragmentShader || !handle) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }
  gl.attachShader(handle, vertexShader);
  gl.attachShader(handle, fragmentShader);
  gl.linkProgram(handle);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    said(gl.getProgramInfoLog(handle));
    gl.deleteProgram(handle);
    return null;
  }
  const places = Object.fromEntries(
    uniforms.map((name) => [name, gl.getUniformLocation(handle, name)]),
  ) as Record<U, WebGLUniformLocation | null>;
  return { handle, uniforms: places };
}

function shader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
  said: (log: string | null) => void,
): WebGLShader | null {
  const made = gl.createShader(type);
  if (!made) return null;
  gl.shaderSource(made, source);
  gl.compileShader(made);
  if (gl.getShaderParameter(made, gl.COMPILE_STATUS)) return made;
  said(gl.getShaderInfoLog(made));
  gl.deleteShader(made);
  return null;
}

/**
 * The device px per CSS px the map draws at: the device's pixel ratio, unless MapLibre lowered it
 * to keep a large canvas within its largest size (`maxCanvasSize`), as its own layers then draw.
 * Read from the drawing buffer and the canvas's CSS width, which MapLibre 6 writes on the canvas,
 * so reading it lays nothing out. Should a MapLibre version stop writing it, the canvas's laid-out
 * width stands in (it reads the layout), and with no width at all 1, so the points and objects
 * never take a size that is no number.
 */
export function drawnPixelRatio(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): number {
  const width = parseFloat(canvas.style.width) || canvas.clientWidth;
  return width > 0 ? gl.drawingBufferWidth / width : 1;
}
