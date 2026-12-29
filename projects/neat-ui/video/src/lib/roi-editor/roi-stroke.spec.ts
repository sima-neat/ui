import type { NeatRoiPolygon } from '../overlays/overlay-settings';
import type { NeatVideoBox } from '../tile/video-tile';
import { enclosedAreaPx, simplifyStroke } from './roi-stroke';

type Point = NeatRoiPolygon['points'][number];

const box = (width: number, height: number): NeatVideoBox => ({ x: 0, y: 0, width, height });

describe('simplifyStroke', () => {
  it('keeps only the ends of a straight run', () => {
    const run: Point[] = Array.from({ length: 50 }, (_, i) => ({ x: i / 49, y: 0.5 }));

    expect(simplifyStroke(run, box(100, 100), 1.5)).toEqual([run[0], run[49]]);
  });

  it('drops a point within the tolerance of the line between its neighbours and keeps one beyond it', () => {
    const near: Point[] = [
      { x: 0, y: 0.5 },
      { x: 0.5, y: 0.51 },
      { x: 1, y: 0.5 },
    ];
    const far: Point[] = [
      { x: 0, y: 0.5 },
      { x: 0.5, y: 0.52 },
      { x: 1, y: 0.5 },
    ];

    expect(simplifyStroke(near, box(100, 100), 1.5)).toEqual([near[0], near[2]]);
    expect(simplifyStroke(far, box(100, 100), 1.5)).toEqual(far);
  });

  it('measures the tolerance on screen, not in normalized units', () => {
    const offY: Point[] = [
      { x: 0, y: 0.5 },
      { x: 0.5, y: 0.51 },
      { x: 1, y: 0.5 },
    ];
    const offX: Point[] = [
      { x: 0.5, y: 0 },
      { x: 0.51, y: 0.5 },
      { x: 0.5, y: 1 },
    ];

    expect(simplifyStroke(offY, box(400, 100), 1.5)).toEqual([offY[0], offY[2]]);
    expect(simplifyStroke(offX, box(400, 100), 1.5)).toEqual(offX);
  });

  it('does not collapse a closed loop', () => {
    const circle: Point[] = Array.from({ length: 41 }, (_, i) => {
      const angle = (2 * Math.PI * (i % 40)) / 40;
      return { x: 0.5 + 0.4 * Math.cos(angle), y: 0.5 + 0.4 * Math.sin(angle) };
    });

    const simplified = simplifyStroke(circle, box(100, 100), 1.5);

    expect(simplified.length).toBeGreaterThanOrEqual(8);
    expect(simplified[0]).toEqual(circle[0]);
  });
});

describe('enclosedAreaPx', () => {
  it('measures the area on screen', () => {
    const square: Point[] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    const triangle: Point[] = [
      { x: 0, y: 0 },
      { x: 0.1, y: 0 },
      { x: 0, y: 0.1 },
    ];

    expect(enclosedAreaPx(square, box(200, 100))).toBeCloseTo(20000);
    expect(enclosedAreaPx(triangle, box(100, 100))).toBeCloseTo(50);
  });

  it('is the absolute shoelace area for a self-crossing outline', () => {
    const eight: Point[] = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ];

    expect(enclosedAreaPx(eight, box(100, 100))).toBeGreaterThanOrEqual(0);
  });

  it('is 0 for fewer than 3 points', () => {
    expect(enclosedAreaPx([], box(100, 100))).toBe(0);
    expect(enclosedAreaPx([{ x: 0, y: 0 }], box(100, 100))).toBe(0);
    expect(
      enclosedAreaPx(
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        box(100, 100),
      ),
    ).toBe(0);
  });
});
