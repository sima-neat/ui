import { describe, expect, it } from 'vitest';

import { asWebGL, FakeGL } from './webgl.testing';
import { drawnPixelRatio } from './webgl-program';

describe('drawnPixelRatio', () => {
  const canvas = (style: string, laidOut = 0): HTMLCanvasElement => {
    const element = document.createElement('canvas');
    element.style.width = style;
    Object.defineProperty(element, 'clientWidth', { value: laidOut });
    return element;
  };
  const gl = (width: number) => {
    const fake = new FakeGL();
    fake.drawingBufferWidth = width;
    return asWebGL(fake);
  };

  it('reads the drawing buffer against the CSS width MapLibre writes on the canvas', () => {
    expect(drawnPixelRatio(gl(2000), canvas('1000px'))).toBe(2);
    // MapLibre lowered the ratio for a large canvas: the drawing buffer says so.
    expect(drawnPixelRatio(gl(1500), canvas('1000px'))).toBe(1.5);
  });

  it('takes the laid-out width where no CSS width is written, and 1 where there is none', () => {
    expect(drawnPixelRatio(gl(1600), canvas('', 800))).toBe(2);
    expect(drawnPixelRatio(gl(1600), canvas('', 0))).toBe(1);
  });
});
