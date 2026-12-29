import { afterEveryRender, Component, inject, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { NeatRoiPolygon } from '../overlays/overlay-settings';
import { OVERLAY_ROI_COLORS } from '../theme/overlay-palette';
import type { NeatVideoBox } from '../tile/video-tile';
import { NeatVideoTile } from '../tile/video-tile';
import type { NeatRoiDrawMode } from './roi-editor';
import { NeatRoiEditor } from './roi-editor';
import type { RoiPoint } from './roi-stroke';

/** A 200×100 image with a 50 px and 30 px margin inside its tile. */
const BOX: NeatVideoBox = { x: 50, y: 30, width: 200, height: 100 };
/** The tile around BOX, which the editor covers: its own measured size. */
const TILE = { width: 300, height: 160 };

const EXISTING: NeatRoiPolygon = {
  type: 'exclusion',
  points: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
  ],
};

const INCLUSION: NeatRoiPolygon = {
  type: 'inclusion',
  points: [
    { x: 0.25, y: 0.5 },
    { x: 0.5, y: 0 },
    { x: 0.75, y: 0.5 },
  ],
};

/** A ResizeObserver that reports only when a test says so. */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly observed: Element[] = [];
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.push(target);
  }

  disconnect(): void {
    this.observed.length = 0;
    this.disconnected = true;
  }

  resize(width: number, height: number): void {
    const entry = { target: this.observed[0], contentRect: { width, height } };
    this.callback([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}

/**
 * Stands in for the tile the editor sits in: the editor reads only `videoBox`, and the test sets
 * it. The host element sits at the origin in jsdom, so client coordinates are tile coordinates.
 */
@Component({
  imports: [NeatRoiEditor],
  providers: [{ provide: NeatVideoTile, useFactory: () => ({ videoBox: inject(Host).box }) }],
  template: `
    <neat-roi-editor
      [regions]="regions()"
      [mode]="mode()"
      [(highlighted)]="highlighted"
      (regionsChange)="emitted.push($event)"
    />
  `,
})
class Host {
  readonly box = signal<NeatVideoBox | null>(null);
  readonly highlighted = signal<number | null>(null);
  readonly regions = signal<readonly NeatRoiPolygon[]>([]);
  readonly mode = signal<NeatRoiDrawMode>('inclusion');
  readonly emitted: (readonly NeatRoiPolygon[])[] = [];
}

describe('NeatRoiEditor', () => {
  let fixture: ComponentFixture<Host>;

  const host = () => fixture.componentInstance;
  const editor = (): HTMLElement => fixture.nativeElement.querySelector('neat-roi-editor');
  const surface = (): SVGSVGElement => editor().querySelector('svg') as SVGSVGElement;
  const draft = (): SVGPolylineElement | null => editor().querySelector('polyline');
  const polygons = (): SVGPolygonElement[] => Array.from(editor().querySelectorAll('polygon'));

  /** The observer that measures the editor's own host, which covers the tile. */
  const hostObserver = (): FakeResizeObserver => {
    const observer = FakeResizeObserver.instances.find((instance) =>
      instance.observed.includes(editor()),
    );
    if (observer === undefined) throw new Error('the editor does not measure its host');
    return observer;
  };

  async function resizeTile(width: number, height: number): Promise<void> {
    hostObserver().resize(width, height);
    await fixture.whenStable();
  }

  /** With `size` null, the editor's measure of itself has not arrived. */
  async function create(
    box: NeatVideoBox | null = BOX,
    size: { width: number; height: number } | null = TILE,
  ): Promise<void> {
    fixture = TestBed.createComponent(Host);
    host().box.set(box);
    await fixture.whenStable();
    if (size !== null) await resizeTile(size.width, size.height);
  }

  /** Dispatches a mouse event at tile coordinates; the box offsets are the caller's business. */
  async function mouse(type: string, x: number, y: number, button = 0, detail = 1): Promise<void> {
    surface().dispatchEvent(
      new MouseEvent(type, {
        clientX: x,
        clientY: y,
        button,
        detail,
        bubbles: true,
        cancelable: true,
      }),
    );
    await fixture.whenStable();
  }

  /** A click; `detail` is the browser's click count, 2 for the second click of a double-click. */
  const click = (x: number, y: number, button = 0, detail = 1) =>
    mouse('click', x, y, button, detail);

  /**
   * What a browser delivers for a double-click: click (detail 1), click (detail 2), dblclick. The
   * second click may land `drift` px right of the first, as it does when the hand moves.
   */
  async function doubleClick(x: number, y: number, drift = 0): Promise<void> {
    await click(x, y);
    await click(x + drift, y, 0, 2);
    await mouse('dblclick', x + drift, y, 0, 2);
  }

  /** `doubleClick` at fractions of the box. */
  const doubleClickAt = (box: NeatVideoBox, x: number, y: number, drift = 0) =>
    doubleClick(box.x + x * box.width, box.y + y * box.height, drift);

  /** Clicks at fractions of the current box. */
  async function clickAt(box: NeatVideoBox, x: number, y: number): Promise<void> {
    await click(box.x + x * box.width, box.y + y * box.height);
  }

  async function press(key: string): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    editor().dispatchEvent(event);
    await fixture.whenStable();
    return event;
  }

  /** Three corners of the box, at 10%/10%, 90%/10% and 90%/90%. */
  async function drawOpenTriangle(): Promise<void> {
    await clickAt(BOX, 0.1, 0.1);
    await clickAt(BOX, 0.9, 0.1);
    await clickAt(BOX, 0.9, 0.9);
  }

  beforeEach(() => {
    FakeResizeObserver.instances = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders nothing while it has neither a video box nor a size of its own', async () => {
    await create(null, null);

    expect(surface()).toBeNull();

    host().box.set(BOX);
    await fixture.whenStable();

    expect(surface()).not.toBeNull();

    host().box.set(null);
    await fixture.whenStable();

    expect(surface()).toBeNull();
  });

  it("renders each region as a polygon with its type's fill and stroke, positioned on the video box", async () => {
    await create();
    host().regions.set([
      EXISTING,
      {
        type: 'inclusion',
        points: [
          { x: 0.25, y: 0.5 },
          { x: 0.5, y: 0 },
          { x: 0.75, y: 0.5 },
        ],
      },
    ]);
    await fixture.whenStable();

    expect(surface().style.left).toBe('50px');
    expect(surface().style.top).toBe('30px');
    expect(surface().style.width).toBe('200px');
    expect(surface().style.height).toBe('100px');
    expect(polygons().map((polygon) => polygon.getAttribute('points'))).toEqual([
      '0,0 200,0 200,100',
      '50,50 100,0 150,50',
    ]);
    expect(polygons().map((polygon) => polygon.getAttribute('fill'))).toEqual([
      OVERLAY_ROI_COLORS.exclusion.fill,
      OVERLAY_ROI_COLORS.inclusion.fill,
    ]);
    expect(polygons().map((polygon) => polygon.getAttribute('stroke'))).toEqual([
      OVERLAY_ROI_COLORS.exclusion.stroke,
      OVERLAY_ROI_COLORS.inclusion.stroke,
    ]);
    expect(polygons().map((polygon) => polygon.getAttribute('stroke-width'))).toEqual(['2', '2']);
  });

  it('skips regions with fewer than three points, as the canvas drawing does', async () => {
    await create();
    host().regions.set([
      {
        type: 'inclusion',
        points: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
      },
      EXISTING,
    ]);
    await fixture.whenStable();

    expect(polygons().map((polygon) => polygon.getAttribute('points'))).toEqual([
      '0,0 200,0 200,100',
    ]);
  });

  it('hides its drawing from assistive technology', async () => {
    await create();

    expect(surface().getAttribute('aria-hidden')).toBe('true');
  });

  it('three clicks and a click on the first point emit one inclusion polygon with normalized points', async () => {
    await create();
    host().regions.set([EXISTING]);
    await fixture.whenStable();

    await drawOpenTriangle();

    expect(host().emitted, 'nothing is emitted before the polygon closes').toEqual([]);

    // 4 px right and 3 px down of the first point: 5 px away.
    await click(BOX.x + 0.1 * BOX.width + 4, BOX.y + 0.1 * BOX.height + 3);

    expect(host().emitted).toHaveLength(1);
    const [regions] = host().emitted;
    expect(regions).not.toBe(host().regions());
    expect(regions).toEqual([
      EXISTING,
      {
        type: 'inclusion',
        points: [
          { x: 0.1, y: 0.1 },
          { x: 0.9, y: 0.1 },
          { x: 0.9, y: 0.9 },
        ],
      },
    ]);
    expect(draft(), 'the closed polygon is no longer drawn as a draft').toBeNull();
  });

  it('closes an exclusion polygon in exclusion mode', async () => {
    await create();
    host().mode.set('exclusion');
    await fixture.whenStable();

    await drawOpenTriangle();
    await clickAt(BOX, 0.1, 0.1);

    expect(host().emitted[0].map((region) => region.type)).toEqual(['exclusion']);
  });

  it('does not close on a click more than 10 px from the first point', async () => {
    await create();
    await drawOpenTriangle();

    await click(BOX.x + 0.1 * BOX.width + 11, BOX.y + 0.1 * BOX.height);

    expect(host().emitted).toEqual([]);
  });

  it('a double-click closes a polygon of three or more points; its second click adds no point', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);
    await clickAt(BOX, 0.9, 0.1);
    await doubleClickAt(BOX, 0.9, 0.9);

    expect(host().emitted).toHaveLength(1);
    expect(host().emitted[0][0].points).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.9, y: 0.1 },
      { x: 0.9, y: 0.9 },
    ]);
    expect(draft()).toBeNull();
  });

  it('a second click that drifted a few px adds no point either', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);
    await clickAt(BOX, 0.9, 0.1);
    await doubleClickAt(BOX, 0.9, 0.9, 4);

    expect(host().emitted[0][0].points).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.9, y: 0.1 },
      { x: 0.9, y: 0.9 },
    ]);
  });

  it('a double-click whose first click closes the polygon emits one region and starts no new one', async () => {
    await create();
    await drawOpenTriangle();

    // 3 px from the first point: the first click closes, the second must not open a polygon.
    await doubleClick(BOX.x + 0.1 * BOX.width + 3, BOX.y + 0.1 * BOX.height);

    expect(host().emitted).toHaveLength(1);
    expect(host().emitted[0][0].points).toHaveLength(3);
    expect(draft()).toBeNull();
    expect(editor().hasAttribute('tabindex'), 'no polygon is open').toBe(false);

    // A later single click starts a fresh polygon with one point.
    await clickAt(BOX, 0.5, 0.5);

    expect(draft()?.getAttribute('points')).toBe('100,50 100,50');
    expect(editor().getAttribute('tabindex')).toBe('-1');
  });

  it('a double-click on fewer than three points does not close and adds no point', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);
    await doubleClickAt(BOX, 0.9, 0.1, 4);

    expect(host().emitted).toEqual([]);
    // Two points and the pointer, which the ignored second click did not move.
    expect(draft()?.getAttribute('points')).toBe('20,10 180,10 180,10');

    // The polygon is still open with its two points: one more corner and a close complete it.
    await clickAt(BOX, 0.9, 0.9);
    await clickAt(BOX, 0.1, 0.1);

    expect(host().emitted[0][0].points).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.9, y: 0.1 },
      { x: 0.9, y: 0.9 },
    ]);
  });

  it('a click near the first point with two points adds a point instead of closing', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);
    await clickAt(BOX, 0.9, 0.1);
    await click(BOX.x + 0.1 * BOX.width + 5, BOX.y + 0.1 * BOX.height);

    expect(host().emitted).toEqual([]);

    // Now there are three points, so a click near the first closes with all three.
    await click(BOX.x + 0.1 * BOX.width + 3, BOX.y + 0.1 * BOX.height);

    expect(host().emitted).toHaveLength(1);
    expect(host().emitted[0][0].points).toHaveLength(3);
  });

  it('clicks outside the video box are clamped to 0..1', async () => {
    await create();
    await click(0, 0);
    await click(1000, 1000);
    await clickAt(BOX, 0.5, 0.5);
    // Back at the first point, which was clamped to the image's top-left corner.
    await click(BOX.x + 1, BOX.y + 1);

    expect(host().emitted[0][0].points).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 0.5, y: 0.5 },
    ]);
  });

  it('ignores a click of any button but the primary', async () => {
    await create();

    await click(100, 60, 2);
    await click(100, 60, 1);

    expect(draft()).toBeNull();
  });

  it('draws the open polygon as a dashed polyline in the stroke color, through the pointer', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);
    await clickAt(BOX, 0.9, 0.1);
    await mouse('pointermove', BOX.x + 100, BOX.y + 80);

    expect(draft()?.getAttribute('points')).toBe('20,10 180,10 100,80');
    expect(draft()?.getAttribute('stroke-dasharray')).toBe('4 4');
    expect(draft()?.getAttribute('stroke')).toBe(OVERLAY_ROI_COLORS.inclusion.stroke);
    expect(draft()?.getAttribute('stroke-width')).toBe('2');
    expect(draft()?.getAttribute('fill')).toBe('none');
  });

  it('marks the first point', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.2);
    await clickAt(BOX, 0.9, 0.1);

    const marker = editor().querySelector('circle') as SVGCircleElement;
    expect(marker.getAttribute('cx')).toBe('20');
    expect(marker.getAttribute('cy')).toBe('20');
    expect(marker.getAttribute('fill')).toBe(OVERLAY_ROI_COLORS.inclusion.stroke);
  });

  it('does not stretch the polyline to an old pointer position after a click without a move', async () => {
    await create();
    await mouse('pointermove', BOX.x + 190, BOX.y + 90);
    await clickAt(BOX, 0.5, 0.5);

    expect(draft()?.getAttribute('points')).toBe('100,50 100,50');
  });

  describe('Escape', () => {
    it('cancels the open polygon and stops propagation', async () => {
      await create();
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);
      await clickAt(BOX, 0.1, 0.1);

      expect(draft()).not.toBeNull();

      await press('Escape');

      expect(draft()).toBeNull();
      expect(outside).not.toHaveBeenCalled();

      // The canceled points are gone: a click near the old first point starts a polygon.
      await clickAt(BOX, 0.1, 0.1);
      await clickAt(BOX, 0.9, 0.1);
      await clickAt(BOX, 0.1, 0.1);

      expect(host().emitted).toEqual([]);
    });

    it('propagates when no polygon is open', async () => {
      await create();
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);

      await press('Escape');

      expect(outside).toHaveBeenCalledTimes(1);
    });

    it('lets other keys through while a polygon is open', async () => {
      await create();
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);
      await clickAt(BOX, 0.1, 0.1);

      await press('a');

      expect(outside).toHaveBeenCalledTimes(1);
      expect(draft()).not.toBeNull();
    });
  });

  describe('mode off', () => {
    beforeEach(async () => {
      await create();
      host().mode.set('off');
      await fixture.whenStable();
    });

    it('sets pointer-events none on the surface and ignores clicks', async () => {
      expect(getComputedStyle(surface()).pointerEvents).toBe('none');

      await drawOpenTriangle();
      await clickAt(BOX, 0.1, 0.1);
      await mouse('dblclick', 100, 60);

      expect(draft()).toBeNull();
      expect(host().emitted).toEqual([]);
      expect(editor().hasAttribute('tabindex')).toBe(false);
    });

    it('still renders the regions', async () => {
      host().regions.set([EXISTING]);
      await fixture.whenStable();

      expect(polygons()).toHaveLength(1);
    });
  });

  it('shows a crosshair and takes pointer events while a mode is on', async () => {
    await create();

    expect(getComputedStyle(surface()).pointerEvents).toBe('auto');
    expect(getComputedStyle(surface()).cursor).toBe('crosshair');
    expect(
      getComputedStyle(editor()).pointerEvents,
      'the host itself leaves the tile to what is under it',
    ).toBe('none');
  });

  it('takes focus on the first point so Escape reaches it, and labels itself while drawing', async () => {
    await create();

    expect(editor().hasAttribute('tabindex')).toBe(false);
    expect(editor().hasAttribute('aria-label')).toBe(false);

    await clickAt(BOX, 0.1, 0.1);

    expect(editor().getAttribute('tabindex'), 'focusable by script, not by Tab').toBe('-1');
    expect(editor().getAttribute('aria-label')).toBe('Region drawing surface');
    expect(editor().getAttribute('role')).toBe('group');
    expect(document.activeElement).toBe(editor());

    await press('Escape');

    expect(editor().hasAttribute('tabindex')).toBe(false);
    expect(editor().hasAttribute('aria-label')).toBe(false);
    expect(editor().hasAttribute('role')).toBe(false);
  });

  it('cancels the open polygon when the mode changes from outside', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);
    await clickAt(BOX, 0.9, 0.1);

    host().mode.set('exclusion');
    await fixture.whenStable();

    expect(draft()).toBeNull();

    // A new polygon starts from nothing, in the new mode.
    await clickAt(BOX, 0.5, 0.1);
    await clickAt(BOX, 0.9, 0.9);
    await clickAt(BOX, 0.1, 0.9);
    await clickAt(BOX, 0.5, 0.1);

    expect(host().emitted[0][0]).toEqual({
      type: 'exclusion',
      points: [
        { x: 0.5, y: 0.1 },
        { x: 0.9, y: 0.9 },
        { x: 0.1, y: 0.9 },
      ],
    });
  });

  it('cancels the open polygon when the regions change from outside', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);

    host().regions.set([EXISTING]);
    await fixture.whenStable();

    expect(draft()).toBeNull();
    expect(editor().hasAttribute('tabindex')).toBe(false);
  });

  it('cancels the open polygon when the video box goes away', async () => {
    await create();
    await clickAt(BOX, 0.1, 0.1);

    host().box.set(null);
    await fixture.whenStable();
    host().box.set(BOX);
    await fixture.whenStable();

    expect(draft(), 'the polygon is not back after the image returns').toBeNull();
  });

  it('points stay on the image when the video box changes between clicks', async () => {
    await create();
    const resized: NeatVideoBox = { x: 100, y: 50, width: 400, height: 200 };

    await clickAt(BOX, 0.1, 0.1);
    host().box.set(resized);
    await fixture.whenStable();

    expect(draft()?.getAttribute('points'), 'the drawn point follows the image').toMatch(/^40,20 /);

    await clickAt(resized, 0.9, 0.1);
    await clickAt(resized, 0.9, 0.9);
    await click(resized.x + 0.1 * resized.width + 3, resized.y + 0.1 * resized.height + 2);

    expect(host().emitted[0][0].points).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.9, y: 0.1 },
      { x: 0.9, y: 0.9 },
    ]);
  });

  it('closes by the distance on screen when the box is not square', async () => {
    await create();
    const wide: NeatVideoBox = { x: 0, y: 0, width: 1000, height: 100 };
    host().box.set(wide);
    await fixture.whenStable();
    await clickAt(wide, 0.1, 0.5);
    await clickAt(wide, 0.5, 0.1);
    await clickAt(wide, 0.5, 0.9);

    // 0.005 of the width is 5 px; the same step in y would be 0.5 px.
    await click(100 + 11, 50);
    expect(host().emitted, '11 px away').toEqual([]);
    await click(100 + 5, 50);
    expect(host().emitted, '5 px away').toHaveLength(1);
  });

  it('writes nothing to the console', async () => {
    const calls = (['log', 'warn', 'error', 'info', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    await create();
    await drawOpenTriangle();
    await mouse('pointermove', 100, 60);
    await clickAt(BOX, 0.1, 0.1);
    await press('Escape');

    for (const spy of calls) expect(spy).not.toHaveBeenCalled();
  });

  describe('without a video box', () => {
    /** The tile's full box, which the editor covers; the tile is 16:9. */
    const FULL: NeatVideoBox = { x: 0, y: 0, width: 320, height: 180 };

    it("without a video box the editor draws regions on the tile's full box and takes clicks there", async () => {
      await create(null, FULL);
      host().regions.set([INCLUSION]);
      await fixture.whenStable();

      expect(surface().style.left).toBe('0px');
      expect(surface().style.top).toBe('0px');
      expect(surface().style.width).toBe('320px');
      expect(surface().style.height).toBe('180px');
      expect(polygons().map((polygon) => polygon.getAttribute('points'))).toEqual([
        '80,90 160,0 240,90',
      ]);

      await clickAt(FULL, 0.1, 0.1);
      await clickAt(FULL, 0.9, 0.1);
      await clickAt(FULL, 0.9, 0.9);
      await clickAt(FULL, 0.1, 0.1);

      expect(host().emitted).toEqual([
        [
          INCLUSION,
          {
            type: 'inclusion',
            points: [
              { x: 0.1, y: 0.1 },
              { x: 0.9, y: 0.1 },
              { x: 0.9, y: 0.9 },
            ],
          },
        ],
      ]);
    });

    it('follows its own size as the tile resizes', async () => {
      await create(null, FULL);
      host().regions.set([INCLUSION]);
      await fixture.whenStable();

      await resizeTile(640, 360);

      expect(surface().style.width).toBe('640px');
      expect(polygons()[0].getAttribute('points')).toBe('160,180 320,0 480,180');
    });

    it('moves to the image once the tile has a video box, and back when it goes', async () => {
      await create(null, FULL);

      host().box.set(BOX);
      await fixture.whenStable();

      expect(surface().style.left).toBe('50px');
      expect(surface().style.width).toBe('200px');

      host().box.set(null);
      await fixture.whenStable();

      expect(surface().style.left).toBe('0px');
      expect(surface().style.width).toBe('320px');
    });

    it('cancels the open polygon when the box it was drawn on changes to the image or back', async () => {
      await create(null, FULL);
      await clickAt(FULL, 0.1, 0.1);

      host().box.set(BOX);
      await fixture.whenStable();

      expect(draft(), 'points on the tile box mean something else on the image').toBeNull();

      await clickAt(BOX, 0.1, 0.1);
      host().box.set(null);
      await fixture.whenStable();

      expect(draft(), 'and the other way round').toBeNull();
    });

    it('disconnects its observer when destroyed', async () => {
      await create(null, FULL);
      const observer = hostObserver();

      fixture.destroy();

      expect(observer.disconnected).toBe(true);
    });
  });

  describe('highlight', () => {
    /** Overlaps INCLUSION, and comes after it in the list, so it is drawn above it. */
    const OVER: NeatRoiPolygon = {
      type: 'exclusion',
      points: [
        { x: 0.4, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    };

    const pointer = async (type: 'pointerenter' | 'pointerleave', target: Element) => {
      target.dispatchEvent(new PointerEvent(type, { bubbles: false }));
      await fixture.whenStable();
    };

    it('hovering a region sets highlighted to its index, the topmost of overlapping ones; leaving clears it', async () => {
      await create();
      host().regions.set([INCLUSION, OVER]);
      await fixture.whenStable();

      // The list's order is the drawing order, so where the two overlap the browser hits the later.
      const [under, over] = polygons();
      expect(
        under.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the later region is drawn above the earlier',
      ).not.toBe(0);

      await pointer('pointerenter', over);
      expect(host().highlighted()).toBe(1);

      // On to the part of the lower region that the upper one does not cover.
      await pointer('pointerleave', over);
      await pointer('pointerenter', under);
      expect(host().highlighted()).toBe(0);

      await pointer('pointerleave', under);
      expect(host().highlighted()).toBeNull();
    });

    it('a highlighted region gets the stronger fill and a 3px stroke', async () => {
      await create();
      host().regions.set([INCLUSION, OVER]);
      host().highlighted.set(1);
      await fixture.whenStable();

      expect(polygons().map((polygon) => polygon.getAttribute('fill'))).toEqual([
        OVERLAY_ROI_COLORS.inclusion.fill,
        OVERLAY_ROI_COLORS.exclusion.fillActive,
      ]);
      expect(polygons().map((polygon) => polygon.getAttribute('stroke-width'))).toEqual(['2', '3']);

      host().highlighted.set(0);
      await fixture.whenStable();

      expect(polygons().map((polygon) => polygon.getAttribute('fill'))).toEqual([
        OVERLAY_ROI_COLORS.inclusion.fillActive,
        OVERLAY_ROI_COLORS.exclusion.fill,
      ]);
    });

    it('highlights by the index into regions, counting regions it does not draw', async () => {
      await create();
      host().regions.set([{ type: 'inclusion', points: [{ x: 0, y: 0 }] }, INCLUSION]);
      host().highlighted.set(1);
      await fixture.whenStable();

      expect(polygons()).toHaveLength(1);
      expect(polygons()[0].getAttribute('stroke-width')).toBe('3');

      await pointer('pointerleave', polygons()[0]);
      await pointer('pointerenter', polygons()[0]);
      expect(host().highlighted()).toBe(1);
    });

    it('regions take hover and right-click in mode off while the surface ignores other pointer input', async () => {
      await create();
      host().mode.set('off');
      host().regions.set([INCLUSION]);
      await fixture.whenStable();

      expect(getComputedStyle(surface()).pointerEvents).toBe('none');
      expect(getComputedStyle(polygons()[0]).pointerEvents).toBe('auto');

      await pointer('pointerenter', polygons()[0]);
      expect(host().highlighted()).toBe(0);

      const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      polygons()[0].dispatchEvent(menu);
      await fixture.whenStable();
      expect(menu.defaultPrevented).toBe(true);
      expect(editor().querySelector('button')).not.toBeNull();

      // A left click on the region still draws nothing.
      polygons()[0].dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }),
      );
      await fixture.whenStable();
      expect(draft()).toBeNull();
    });
  });

  describe('undo', () => {
    /** A right-click on the surface, or on `target` when given, as a browser sends it. */
    async function rightClickAt(x: number, y: number, target?: Element): Promise<MouseEvent> {
      const event = new MouseEvent('contextmenu', {
        clientX: x,
        clientY: y,
        button: 2,
        bubbles: true,
        cancelable: true,
      });
      (target ?? surface()).dispatchEvent(event);
      await fixture.whenStable();
      return event;
    }

    const draftPoints = () => draft()?.getAttribute('points');

    it('a right-click removes the last point of the open polygon and stops the browser menu', async () => {
      await create();
      await clickAt(BOX, 0.1, 0.1);
      await clickAt(BOX, 0.9, 0.1);
      await clickAt(BOX, 0.9, 0.9);

      const event = await rightClickAt(BOX.x + 50, BOX.y + 50);

      expect(event.defaultPrevented).toBe(true);
      // Two points remain: the polyline runs through them to the pointer.
      expect(draftPoints()?.split(' ')).toHaveLength(3);
      expect(draftPoints()?.startsWith('20,10 180,10')).toBe(true);
    });

    it('cancels the polygon on its only point, and a right-click after that leaves the browser menu', async () => {
      await create();
      await clickAt(BOX, 0.1, 0.1);

      const first = await rightClickAt(BOX.x + 50, BOX.y + 50);

      expect(first.defaultPrevented).toBe(true);
      expect(draft()).toBeNull();
      expect(editor().getAttribute('tabindex')).toBeNull();

      const second = await rightClickAt(BOX.x + 50, BOX.y + 50);

      expect(second.defaultPrevented, 'nothing is open: the browser menu is not ours').toBe(false);
    });

    it('over an existing region it undoes the point and opens no bubble', async () => {
      await create();
      host().regions.set([INCLUSION]);
      await fixture.whenStable();
      await clickAt(BOX, 0.1, 0.1);
      await clickAt(BOX, 0.9, 0.1);

      const event = await rightClickAt(120, 70, polygons()[0]);

      expect(event.defaultPrevented).toBe(true);
      expect(editor().querySelector('button')).toBeNull();
      expect(draftPoints()?.split(' ')).toHaveLength(2);

      // One undo for one right-click, though the event bubbles from the polygon to the host.
      await rightClickAt(120, 70, polygons()[0]);
      expect(draft()).toBeNull();
      expect(editor().querySelector('button')).toBeNull();
    });

    it('Backspace does the same and stops propagation', async () => {
      await create();
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);
      await clickAt(BOX, 0.1, 0.1);
      await clickAt(BOX, 0.9, 0.1);

      const event = await press('Backspace');

      expect(event.defaultPrevented, 'no browser back-navigation').toBe(true);
      expect(outside).not.toHaveBeenCalled();
      expect(draftPoints()?.split(' ')).toHaveLength(2);

      await press('Backspace');

      expect(draft()).toBeNull();
    });

    it('Backspace with nothing open belongs to whoever is around the editor', async () => {
      await create();
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);

      const event = await press('Backspace');

      expect(outside).toHaveBeenCalledTimes(1);
      expect(event.defaultPrevented).toBe(false);
    });

    it('lets the polygon be closed after an undo and a new point', async () => {
      await create();
      await clickAt(BOX, 0.1, 0.1);
      await clickAt(BOX, 0.9, 0.1);
      await clickAt(BOX, 0.5, 0.5);
      await press('Backspace');
      await doubleClickAt(BOX, 0.9, 0.9);

      expect(host().emitted).toHaveLength(1);
      expect(host().emitted[0][0].points).toEqual([
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.1 },
        { x: 0.9, y: 0.9 },
      ]);
    });
  });

  describe('right-click Delete', () => {
    /** Regions numbered per type: Inclusion 1, Exclusion 1, Inclusion 2. */
    const LIST: readonly NeatRoiPolygon[] = [INCLUSION, EXISTING, INCLUSION];

    const deleteButton = (): HTMLButtonElement | null => editor().querySelector('button');
    const bubble = (): HTMLElement | null => deleteButton()?.parentElement ?? null;

    async function rightClick(target: Element, x: number, y: number): Promise<MouseEvent> {
      target.dispatchEvent(
        new MouseEvent('pointerdown', { clientX: x, clientY: y, button: 2, bubbles: true }),
      );
      const event = new MouseEvent('contextmenu', {
        clientX: x,
        clientY: y,
        button: 2,
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    }

    async function createWithList(): Promise<void> {
      await create();
      host().regions.set(LIST);
      await fixture.whenStable();
    }

    it('right-click on a region opens a Delete bubble; Delete emits regions without it; Escape and an outside click close it', async () => {
      await createWithList();

      const event = await rightClick(polygons()[2], 120, 70);

      expect(event.defaultPrevented, 'no browser menu').toBe(true);
      expect(deleteButton()?.textContent?.trim()).toBe('Delete');
      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Inclusion 2');
      expect(deleteButton()?.type).toBe('button');
      expect(document.activeElement, 'focus goes to Delete').toBe(deleteButton());

      deleteButton()?.click();
      await fixture.whenStable();

      expect(host().emitted).toEqual([[INCLUSION, EXISTING]]);
      expect(host().regions(), 'the editor never changes regions itself').toBe(LIST);
      expect(deleteButton(), 'the bubble closes').toBeNull();

      // Escape closes it, and goes no further: it does not close what is around the editor.
      await rightClick(polygons()[1], 120, 70);
      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Exclusion 1');
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      deleteButton()?.dispatchEvent(escape);
      await fixture.whenStable();

      expect(deleteButton()).toBeNull();
      expect(outside).not.toHaveBeenCalled();

      // A press outside the bubble closes it; one inside does not.
      await rightClick(polygons()[0], 120, 70);
      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Inclusion 1');
      deleteButton()?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      await fixture.whenStable();
      expect(deleteButton(), 'a press on the bubble keeps it').not.toBeNull();
      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      await fixture.whenStable();
      expect(deleteButton()).toBeNull();
      expect(host().emitted, 'only the Delete emitted').toHaveLength(1);
    });

    it('opens at the pointer, kept inside the tile', async () => {
      await createWithList();
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(80);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40);

      await rightClick(polygons()[0], 120, 70);

      expect(bubble()?.style.left).toBe('120px');
      expect(bubble()?.style.top).toBe('70px');

      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      await fixture.whenStable();
      // Near the tile's bottom-right corner (300×160): the bubble moves in by its own size.
      await rightClick(polygons()[0], 290, 150);

      expect(bubble()?.style.left).toBe('220px');
      expect(bubble()?.style.top).toBe('120px');
    });

    it('a new right-click on another region moves the bubble to it', async () => {
      await createWithList();
      await rightClick(polygons()[0], 120, 70);
      await rightClick(polygons()[1], 60, 40);

      expect(editor().querySelectorAll('button')).toHaveLength(1);
      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Exclusion 1');
      expect(bubble()?.style.left).toBe('60px');
    });

    it('closes when the regions change from outside', async () => {
      await createWithList();
      await rightClick(polygons()[0], 120, 70);

      host().regions.set([EXISTING]);
      await fixture.whenStable();

      expect(deleteButton()).toBeNull();
    });

    it('closes when the box it was opened on changes', async () => {
      await createWithList();
      await rightClick(polygons()[0], 120, 70);

      // The tile stops: the editor moves from the image to the whole tile, and the region with it.
      host().box.set(null);
      await fixture.whenStable();

      expect(deleteButton()).toBeNull();
    });

    it('leaves the browser menu to a right-click off a region', async () => {
      await createWithList();

      // Below the triangles, on the surface a drawing mode makes take the pointer.
      const event = await rightClick(surface(), BOX.x + 10, BOX.y + 95);

      expect(event.defaultPrevented).toBe(false);
      expect(deleteButton()).toBeNull();
    });

    it('in a drawing mode with no polygon open, a right-click on a region opens the bubble', async () => {
      await createWithList();
      host().mode.set('exclusion');
      await fixture.whenStable();
      expect(draft()).toBeNull();

      const event = await rightClick(polygons()[1], 120, 70);

      expect(event.defaultPrevented).toBe(true);
      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Exclusion 1');
    });

    it('in mode off a right-click on a region opens the bubble', async () => {
      await createWithList();
      host().mode.set('off');
      await fixture.whenStable();

      await rightClick(polygons()[0], 120, 70);

      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Inclusion 1');
    });

    it('a press on the bubble outside its button keeps focus on Delete and the bubble open', async () => {
      await createWithList();
      await rightClick(polygons()[0], 120, 70);

      bubble()?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      bubble()?.dispatchEvent(press);
      await fixture.whenStable();

      // Without it the browser would move focus to the page, and the next Escape would miss.
      expect(press.defaultPrevented, 'the press does not take focus').toBe(true);
      expect(document.activeElement).toBe(deleteButton());
      expect(deleteButton()).not.toBeNull();
    });

    it('opens nothing for a region that is gone before the editor rendered again', async () => {
      await createWithList();
      const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const stale = polygons()[2];

      // The list shrinks, and a right-click reaches the old element before the next render.
      host().regions.set([INCLUSION]);
      stale.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(deleteButton()).toBeNull();
      expect(errors).not.toHaveBeenCalled();

      // The editor still works for the regions it has.
      await rightClick(polygons()[0], 120, 70);
      expect(deleteButton()?.getAttribute('aria-label')).toBe('Delete Inclusion 1');
    });

    it('closes when focus moves out of it, but not when the window loses focus', async () => {
      await createWithList();
      await rightClick(polygons()[0], 120, 70);

      deleteButton()?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await fixture.whenStable();
      expect(deleteButton(), 'no relatedTarget: the window lost focus').not.toBeNull();

      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);
      deleteButton()?.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: elsewhere }),
      );
      await fixture.whenStable();
      elsewhere.remove();

      expect(deleteButton()).toBeNull();
    });

    it('gives focus back to what had it when Escape or Delete closes the bubble', async () => {
      await createWithList();
      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);
      elsewhere.focus();

      await rightClick(polygons()[0], 120, 70);
      expect(document.activeElement).toBe(deleteButton());

      deleteButton()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('clears the highlight of the region it deletes', async () => {
      await createWithList();
      host().highlighted.set(2);
      await rightClick(polygons()[2], 120, 70);

      deleteButton()?.click();
      await fixture.whenStable();

      expect(host().highlighted()).toBeNull();
    });

    it('a click on the bubble draws no point', async () => {
      await createWithList();
      await rightClick(polygons()[0], 120, 70);

      bubble()?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, button: 0 }),
      );
      await fixture.whenStable();

      expect(draft()).toBeNull();
    });

    it('left-clicks on a region in a drawing mode still place points', async () => {
      await createWithList();

      polygons()[0].dispatchEvent(
        new MouseEvent('click', { clientX: 150, clientY: 80, bubbles: true, detail: 1 }),
      );
      await fixture.whenStable();

      expect(draft()?.getAttribute('points')).toBe('100,50 100,50');
      expect(deleteButton()).toBeNull();
    });
  });

  describe('strokes', () => {
    type At = readonly [number, number];

    interface PointerOptions {
      readonly button?: number;
      readonly target?: Element;
      readonly pointerType?: string;
      readonly pointerId?: number;
      readonly isPrimary?: boolean;
    }

    /** Dispatches a pointer event at tile coordinates: the mouse's, on the surface, by default. */
    async function pointer(
      type: string,
      x: number,
      y: number,
      {
        button = 0,
        target = surface(),
        pointerType = 'mouse',
        pointerId = 1,
        isPrimary = true,
      }: PointerOptions = {},
    ): Promise<PointerEvent> {
      const event = new PointerEvent(type, {
        clientX: x,
        clientY: y,
        button,
        pointerType,
        pointerId,
        isPrimary,
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    }

    /** A press at the first point that moves through the rest; it stays down. */
    async function pressAndMove(points: readonly At[]): Promise<void> {
      const [[x, y], ...moves] = points;
      await pointer('pointerdown', x, y);
      for (const [moveX, moveY] of moves) await pointer('pointermove', moveX, moveY);
    }

    /** Releases the press at `[x, y]` and sends the click a browser sends after it. */
    async function release([x, y]: At): Promise<void> {
      await pointer('pointerup', x, y);
      await click(x, y);
    }

    /** What a browser sends for a press that moves through `points` and is released at the last. */
    async function stroke(points: readonly At[]): Promise<void> {
      await pressAndMove(points);
      await release(points[points.length - 1]);
    }

    /** A click as a browser sends it, with the press before it. */
    async function realClick(x: number, y: number): Promise<void> {
      await stroke([[x, y]]);
    }

    /** `count` evenly spaced points from `from` to `to`, `to` included and `from` not. */
    function steps(from: At, to: At, count: number): At[] {
      return Array.from({ length: count }, (_, i): At => {
        const t = (i + 1) / count;
        return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      });
    }

    /** The box's corners at 20% and 80%, in tile coordinates. */
    const CORNERS: readonly At[] = [
      [90, 50],
      [210, 50],
      [210, 110],
      [90, 110],
    ];
    /** Round the corners and back to the first, in 20 moves. */
    const RECTANGLE: readonly At[] = [
      CORNERS[0],
      ...CORNERS.flatMap((corner, i) => steps(corner, CORNERS[(i + 1) % 4], 5)),
    ];
    /** RECTANGLE's region: its corners, the first not repeated at the end. */
    const RECTANGLE_REGION: readonly RoiPoint[] = [
      { x: 0.2, y: 0.2 },
      { x: 0.8, y: 0.2 },
      { x: 0.8, y: 0.8 },
      { x: 0.2, y: 0.8 },
    ];

    /** The last region emitted, the one a stroke appended. */
    const drawn = (): NeatRoiPolygon | undefined => host().emitted.at(-1)?.at(-1);

    it('a press that moves round an outline and is released emits it, simplified, as a region of the mode', async () => {
      await create();
      host().regions.set([EXISTING]);
      await fixture.whenStable();

      await stroke(RECTANGLE);

      expect(host().emitted).toHaveLength(1);
      const [regions] = host().emitted;
      expect(regions[0]).toBe(EXISTING);
      expect(regions).toHaveLength(2);
      const region = regions[1];
      expect(region.type).toBe('inclusion');
      expect(region.points.length).toBeGreaterThanOrEqual(4);
      expect(region.points.length).toBeLessThan(20);
      for (const point of region.points) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(1);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(1);
      }
      expect(draft(), 'nothing is left open').toBeNull();
    });

    it('emits an exclusion region in exclusion mode', async () => {
      await create();
      host().mode.set('exclusion');
      await fixture.whenStable();

      await stroke(RECTANGLE);

      expect(drawn()?.type).toBe('exclusion');
    });

    it('a press that moves 5 px stays a click and places a point', async () => {
      await create();

      // 4 px right and 3 px down: 5 px, to the box's 25%/25%.
      await stroke([
        [96, 52],
        [100, 55],
      ]);

      expect(host().emitted).toEqual([]);
      expect(draft()?.getAttribute('points')).toBe('50,25 50,25');
    });

    it('a press that moves 6 px and back is a stroke too small to keep, and places no point', async () => {
      await create();

      await stroke([
        [100, 55],
        [106, 55],
        [100, 55],
      ]);

      expect(host().emitted).toEqual([]);
      expect(draft()).toBeNull();
      expect(editor().hasAttribute('tabindex'), 'no polygon is open').toBe(false);
    });

    for (const pointerType of ['touch', 'pen']) {
      it(`a ${pointerType} press that moves 12 px stays a tap and places a point`, async () => {
        await create();

        await pointer('pointerdown', 88, 55, { pointerType });
        await pointer('pointermove', 100, 55, { pointerType });

        expect(draft(), 'no stroke yet').toBeNull();

        await pointer('pointerup', 100, 55, { pointerType });
        await click(100, 55);

        expect(draft()?.getAttribute('points')).toBe('50,25 50,25');
      });

      it(`a ${pointerType} press that moves 16 px is a stroke`, async () => {
        await create();

        await pointer('pointerdown', 84, 55, { pointerType });
        await pointer('pointermove', 100, 55, { pointerType });

        expect(draft(), 'the stroke is drawn').not.toBeNull();
        expect(editor().querySelector('circle'), 'without the start dot of a polygon').toBeNull();

        await pointer('pointerup', 100, 55, { pointerType });
        await click(100, 55);

        expect(draft(), 'a line is dropped, and its tap places no point').toBeNull();
      });
    }

    it('starts no press for a button but the primary, or for a pointer that is not the primary one', async () => {
      await create();

      await pointer('pointerdown', ...RECTANGLE[0], { button: 2 });
      for (const at of RECTANGLE.slice(1, 10)) await pointer('pointermove', ...at);

      expect(draft(), 'a right-button drag draws nothing').toBeNull();

      await pointer('pointerup', ...RECTANGLE[9], { button: 2 });
      const finger = { pointerType: 'touch', pointerId: 2, isPrimary: false };
      await pointer('pointerdown', ...RECTANGLE[0], finger);
      for (const at of RECTANGLE.slice(1, 10)) await pointer('pointermove', ...at, finger);

      expect(draft(), 'nor does a second finger').toBeNull();
    });

    describe('and the highlight', () => {
      /** The editor's own `highlighted`, whose emissions the host's two-way binding would see. */
      const highlights = (): (number | null)[] => {
        const seen: (number | null)[] = [];
        const instance = fixture.debugElement.query(By.directive(NeatRoiEditor))
          .componentInstance as NeatRoiEditor;
        instance.highlighted.subscribe((index) => seen.push(index));
        return seen;
      };

      async function boundary(type: 'pointerenter' | 'pointerleave', target: Element) {
        target.dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: false }));
        await fixture.whenStable();
      }

      async function hoverRegion(): Promise<SVGPolygonElement> {
        await create();
        host().regions.set([INCLUSION]);
        await fixture.whenStable();
        const region = polygons()[0];
        await boundary('pointerenter', region);
        expect(host().highlighted()).toBe(0);
        return region;
      }

      it('a click on a region keeps it highlighted through the boundary events of the capture', async () => {
        const region = await hoverRegion();
        const seen = highlights();
        vi.spyOn(document, 'elementFromPoint').mockReturnValue(region);

        // What a browser sends for a captured click: the pointer leaves the region for the host
        // and comes back after the release.
        await pointer('pointerdown', 150, 60, { target: region });
        await boundary('pointerleave', region);
        await pointer('pointerup', 150, 60, { target: editor() });
        await click(150, 60);
        await boundary('pointerenter', region);

        expect(host().highlighted()).toBe(0);
        expect(seen, 'no flicker').not.toContain(null);
        expect(document.elementFromPoint).toHaveBeenCalledWith(150, 60);
      });

      it('a click released off the region takes its highlight away', async () => {
        const region = await hoverRegion();
        vi.spyOn(document, 'elementFromPoint').mockReturnValue(surface());

        // Less than a stroke off the region's edge; no boundary event follows the release.
        await pointer('pointerdown', 150, 60, { target: region });
        await boundary('pointerleave', region);
        await pointer('pointerup', 150, 64, { target: editor() });
        await click(150, 64);

        expect(host().highlighted()).toBeNull();
      });

      it('a tap on a region takes its highlight away, as a touch leaves no hover', async () => {
        const region = await hoverRegion();
        const touch = { pointerType: 'touch' };
        // The finger lifts on the region, but leaves no hover there.
        vi.spyOn(document, 'elementFromPoint').mockReturnValue(region);

        // What Chromium sends for a captured tap: the leave while the press is live, none after.
        await pointer('pointerdown', 150, 60, { ...touch, target: region });
        await boundary('pointerleave', region);
        await pointer('pointerup', 150, 60, { ...touch, target: editor() });
        await click(150, 60);

        expect(host().highlighted()).toBeNull();
      });

      it('a canceled press on a region takes its highlight away once the pointer is off it', async () => {
        const region = await hoverRegion();
        vi.spyOn(document, 'elementFromPoint').mockReturnValue(null);

        await pointer('pointerdown', 150, 60, { target: region });
        await boundary('pointerleave', region);
        await pointer('pointercancel', 150, 60, { target: editor() });

        expect(host().highlighted()).toBeNull();
      });

      it('a stroke that starts on a region takes its highlight away', async () => {
        const region = await hoverRegion();

        await pointer('pointerdown', 150, 60, { target: region });
        await boundary('pointerleave', region);

        expect(host().highlighted(), 'still a click').toBe(0);

        await pointer('pointermove', 170, 60, { target: editor() });

        expect(host().highlighted()).toBeNull();
      });
    });

    it('a loop that ends where it began, and a figure-eight with unequal lobes, each emit one region', async () => {
      await create();

      await stroke(RECTANGLE);

      expect(drawn()?.points).toEqual(RECTANGLE_REGION);

      // An outline whose end stops 6 px short of its start ends on its last corner, too.
      await stroke([...RECTANGLE.slice(0, 16), ...steps(CORNERS[3], [90, 56], 5)]);

      expect(drawn()?.points).toEqual(RECTANGLE_REGION);

      // A figure-eight: round a large lobe right of (150, 80), then a small one left of it.
      const around = (cx: number, r: number, from: number, turn: number, count: number): At[] =>
        Array.from({ length: count }, (_, i): At => {
          const angle = from + (turn * (i + 1)) / count;
          return [cx + r * Math.cos(angle), 80 + r * Math.sin(angle)];
        });
      await stroke([
        [150, 80],
        ...around(190, 40, Math.PI, 2 * Math.PI, 16),
        ...around(130, 20, 0, -2 * Math.PI, 12),
      ]);

      expect(host().emitted).toHaveLength(3);
      expect(drawn()?.points.length).toBeGreaterThanOrEqual(3);
    });

    it('a stroke that leaves the box and is released outside it closes, its points clamped to 0..1', async () => {
      await create();
      const capture = vi.fn();
      editor().setPointerCapture = capture;

      await pressAndMove([
        [100, 55],
        [300, 55],
        [300, 200],
        [100, 200],
      ]);
      // The captured pointer's release goes to the host, wherever it is.
      await pointer('pointerup', 100, 200, { target: editor() });
      await click(100, 200);

      expect(capture).toHaveBeenCalledWith(1);
      expect(host().emitted).toHaveLength(1);
      expect(drawn()?.points).toEqual([
        { x: 0.25, y: 0.25 },
        { x: 1, y: 0.25 },
        { x: 1, y: 1 },
        { x: 0.25, y: 1 },
      ]);
    });

    it('swallows the click and double-click after a stroke once: a second stroke and a later click work', async () => {
      await create();

      await stroke(RECTANGLE);
      await mouse('dblclick', ...RECTANGLE[RECTANGLE.length - 1]);

      expect(host().emitted).toHaveLength(1);
      expect(draft(), 'the click after the stroke placed no point').toBeNull();

      await stroke(RECTANGLE);

      expect(host().emitted).toHaveLength(2);
      expect(drawn()?.points).toEqual(RECTANGLE_REGION);

      await realClick(100, 55);

      expect(draft()?.getAttribute('points')).toBe('50,25 50,25');
    });

    it('drops a stroke that encloses less than 100 px², such as a line 3 px wide', async () => {
      await create();

      // 30 by 3 px: 90 px².
      await stroke([
        [100, 55],
        [115, 55],
        [130, 55],
        [130, 58],
        [115, 58],
        [100, 58],
      ]);
      // A straight line simplifies to its two ends.
      await stroke([
        [100, 55],
        [125, 55],
        [150, 55],
      ]);

      expect(host().emitted).toEqual([]);
      expect(draft()).toBeNull();
    });

    it('starts no stroke while a clicked polygon is open: the drag ends in one point', async () => {
      await create();
      await drawOpenTriangle();

      await stroke([[100, 55], ...steps([100, 55], [150, 55], 5)]);

      expect(host().emitted).toEqual([]);
      expect(draft()?.getAttribute('points')).toBe('20,10 180,10 180,90 100,25 100,25');
    });

    it('draws the stroke as the dashed draft line without the start dot, and takes focus', async () => {
      await create();

      await pressAndMove([
        [90, 50],
        [100, 50],
        [150, 50],
        [200, 55],
      ]);

      expect(draft()?.getAttribute('points')).toBe('40,20 50,20 100,20 150,25');
      expect(draft()?.getAttribute('stroke-dasharray')).toBe('4 4');
      expect(draft()?.getAttribute('stroke')).toBe(OVERLAY_ROI_COLORS.inclusion.stroke);
      expect(editor().querySelector('circle')).toBeNull();
      expect(editor().getAttribute('tabindex')).toBe('-1');
      expect(document.activeElement, 'so Escape reaches it').toBe(editor());
    });

    it('Escape cancels a stroke and stops propagation; the release and its click add nothing', async () => {
      await create();
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);
      await pressAndMove(RECTANGLE.slice(0, 10));

      expect(draft()).not.toBeNull();

      await press('Escape');

      expect(outside).not.toHaveBeenCalled();
      expect(draft()).toBeNull();

      await pointer('pointermove', ...RECTANGLE[10]);
      await release(RECTANGLE[10]);

      expect(host().emitted).toEqual([]);
      expect(draft()).toBeNull();
    });

    it('pointercancel cancels a stroke', async () => {
      await create();
      await pressAndMove(RECTANGLE.slice(0, 15));

      expect(draft()).not.toBeNull();

      await pointer('pointercancel', ...RECTANGLE[14]);

      expect(draft()).toBeNull();

      await pointer('pointermove', ...RECTANGLE[20]);
      await pointer('pointerup', ...RECTANGLE[20]);

      expect(host().emitted).toEqual([]);
      expect(draft()).toBeNull();
    });

    it('a right-click or Backspace during a stroke leaves it alone and opens no bubble', async () => {
      await create();
      host().regions.set([INCLUSION]);
      await fixture.whenStable();
      await pressAndMove(RECTANGLE.slice(0, 10));

      for (const target of [polygons()[0], surface()]) {
        const menu = new MouseEvent('contextmenu', { button: 2, bubbles: true, cancelable: true });
        target.dispatchEvent(menu);
        await fixture.whenStable();
        expect(menu.defaultPrevented, 'no browser menu mid-stroke').toBe(true);
      }
      const outside = vi.fn();
      fixture.nativeElement.addEventListener('keydown', outside);
      const backspace = await press('Backspace');

      expect(backspace.defaultPrevented, 'no browser back-navigation').toBe(true);
      expect(outside, 'the page does not get it either').not.toHaveBeenCalled();
      expect(editor().querySelector('button'), 'no Delete bubble').toBeNull();

      for (const at of RECTANGLE.slice(10)) await pointer('pointermove', ...at);
      await release(RECTANGLE[20]);

      expect(drawn()?.points).toEqual(RECTANGLE_REGION);
    });

    it('in mode off a drag draws nothing', async () => {
      await create();
      host().mode.set('off');
      await fixture.whenStable();

      await stroke(RECTANGLE);

      expect(host().emitted).toEqual([]);
      expect(draft()).toBeNull();
    });

    it('stops the page from panning under a touch, and a drag from selecting text, only while a mode is on', async () => {
      await create();

      expect(getComputedStyle(surface()).touchAction).toBe('none');
      expect(getComputedStyle(surface()).userSelect).toBe('none');

      host().mode.set('off');
      await fixture.whenStable();

      expect(getComputedStyle(surface()).touchAction).not.toBe('none');
      expect(getComputedStyle(surface()).userSelect).not.toBe('none');
    });

    describe('is canceled by', () => {
      const changes: [string, () => void][] = [
        ['a new mode', () => host().mode.set('exclusion')],
        ['new regions', () => host().regions.set([EXISTING])],
        ['the box changing from the image to the tile', () => host().box.set(null)],
      ];

      for (const [name, change] of changes) {
        it(name, async () => {
          await create();
          await pressAndMove(RECTANGLE.slice(0, 10));

          change();
          await fixture.whenStable();

          expect(draft()).toBeNull();

          for (const at of RECTANGLE.slice(10)) await pointer('pointermove', ...at);
          await release(RECTANGLE[20]);

          expect(host().emitted).toEqual([]);
          expect(draft(), 'neither a new stroke nor a point from the click').toBeNull();
        });
      }
    });

    it('costs no change detection for the moves of a press that is still a click', async () => {
      await create();
      await pointer('pointerdown', 100, 55);
      let ticks = 0;
      TestBed.runInInjectionContext(() => afterEveryRender(() => ticks++));
      await fixture.whenStable();
      const before = ticks;

      surface().dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: 103,
          clientY: 55,
          pointerId: 1,
          isPrimary: true,
          bubbles: true,
        }),
      );
      await fixture.whenStable();

      expect(ticks - before).toBe(0);
    });
  });

  describe('close ring', () => {
    const ring = (): SVGCircleElement | null => editor().querySelector('circle.close-ring');
    /** The open triangle's first point, in tile coordinates. */
    const FIRST = { x: BOX.x + 0.1 * BOX.width, y: BOX.y + 0.1 * BOX.height };

    it('marks the first point while the pointer is within a closing click of it', async () => {
      await create();
      await drawOpenTriangle();
      expect(ring()).toBeNull();

      await mouse('pointermove', FIRST.x + 8, FIRST.y);

      const element = ring();
      expect(element).not.toBeNull();
      expect(element?.getAttribute('fill')).toBe('none');
      expect(element?.getAttribute('stroke')).toBe(OVERLAY_ROI_COLORS.inclusion.stroke);
      expect(element?.getAttribute('stroke-width')).toBe('2');
      expect(Number(element?.getAttribute('cx'))).toBe(0.1 * BOX.width);
      expect(Number(element?.getAttribute('cy'))).toBe(0.1 * BOX.height);
      expect(Number(element?.getAttribute('r'))).toBeGreaterThan(
        Number(editor().querySelector('circle:not(.close-ring)')?.getAttribute('r')),
      );
    });

    it('takes the color of the mode', async () => {
      await create();
      host().mode.set('exclusion');
      await fixture.whenStable();
      await drawOpenTriangle();
      await mouse('pointermove', FIRST.x, FIRST.y);

      expect(ring()?.getAttribute('stroke')).toBe(OVERLAY_ROI_COLORS.exclusion.stroke);
    });

    it('leaves the pointer events to what is under it', async () => {
      await create();
      await drawOpenTriangle();
      await mouse('pointermove', FIRST.x, FIRST.y);

      expect(ring()?.getAttribute('pointer-events')).toBe('none');
    });

    it('goes when the pointer moves out of reach and comes back when it returns', async () => {
      await create();
      await drawOpenTriangle();

      await mouse('pointermove', FIRST.x + 8, FIRST.y);
      expect(ring()).not.toBeNull();

      await mouse('pointermove', FIRST.x + 12, FIRST.y);
      expect(ring()).toBeNull();

      await mouse('pointermove', FIRST.x + 8, FIRST.y);
      expect(ring()).not.toBeNull();
    });

    it('is there exactly where a click closes the polygon', async () => {
      await create();
      await drawOpenTriangle();

      await mouse('pointermove', FIRST.x + 10, FIRST.y);
      expect(ring()).not.toBeNull();
      await mouse('pointermove', FIRST.x + 10.5, FIRST.y);
      expect(ring()).toBeNull();
    });

    it('is not there with two points, where a click could not close', async () => {
      await create();
      await clickAt(BOX, 0.1, 0.1);
      await clickAt(BOX, 0.9, 0.1);

      await mouse('pointermove', FIRST.x, FIRST.y);

      expect(ring()).toBeNull();
    });

    it('measures the distance on screen, not as a share of the box', async () => {
      const wide: NeatVideoBox = { x: 0, y: 0, width: 400, height: 100 };
      await create(wide);
      await clickAt(wide, 0.1, 0.1);
      await clickAt(wide, 0.9, 0.1);
      await clickAt(wide, 0.9, 0.9);

      await mouse('pointermove', 0.1 * wide.width + 8, 0.1 * wide.height);

      expect(ring()).not.toBeNull();

      await mouse('pointermove', 0.1 * wide.width, 0.1 * wide.height + 12);

      expect(ring()).toBeNull();
    });

    it('goes with the draft when the closing click lands', async () => {
      await create();
      await drawOpenTriangle();
      await mouse('pointermove', FIRST.x + 8, FIRST.y);

      await click(FIRST.x + 8, FIRST.y);

      expect(host().emitted).toHaveLength(1);
      expect(ring()).toBeNull();
      expect(draft()).toBeNull();
    });

    it('is not there during a stroke', async () => {
      await create();
      const start = { x: 90, y: 50 };
      for (const [type, x, y] of [
        ['pointerdown', start.x, start.y],
        ['pointermove', start.x + 40, start.y],
        ['pointermove', start.x + 40, start.y + 40],
        ['pointermove', start.x + 4, start.y + 2],
      ] as const) {
        surface().dispatchEvent(
          new PointerEvent(type, {
            clientX: x,
            clientY: y,
            pointerId: 1,
            isPrimary: true,
            bubbles: true,
          }),
        );
        await fixture.whenStable();
      }

      expect(draft()).not.toBeNull();
      expect(ring()).toBeNull();
    });
  });

  describe('change detection', () => {
    /** Moves the pointer and returns how many application ticks that caused. */
    async function ticksForPointerMove(): Promise<number> {
      let ticks = 0;
      TestBed.runInInjectionContext(() => afterEveryRender(() => ticks++));
      await fixture.whenStable();
      const before = ticks;
      surface().dispatchEvent(
        new MouseEvent('pointermove', { clientX: 90, clientY: 50, bubbles: true }),
      );
      await fixture.whenStable();
      return ticks - before;
    }

    it('does not run for pointer moves while no polygon is open', async () => {
      await create();

      expect(await ticksForPointerMove()).toBe(0);
    });

    it('runs for pointer moves while a polygon is open, to move the polyline', async () => {
      await create();
      await clickAt(BOX, 0.1, 0.1);

      expect(await ticksForPointerMove()).toBeGreaterThan(0);
    });
  });

  it("sits in a real tile's overlay layer, whose element injector provides the video box", async () => {
    @Component({
      imports: [NeatVideoTile, NeatRoiEditor],
      template: `
        <neat-video-tile>
          <neat-roi-editor neatTileOverlay [regions]="[]" />
        </neat-video-tile>
      `,
    })
    class InTile {}

    const inTile = TestBed.createComponent(InTile);
    await inTile.whenStable();

    const roiEditor = inTile.nativeElement.querySelector('neat-roi-editor') as HTMLElement;
    expect(roiEditor.parentElement?.classList.contains('overlay-slot')).toBe(true);
  });

  describe('in a real tile, whose overlay layer passes pointer input through', () => {
    @Component({
      imports: [NeatVideoTile, NeatRoiEditor],
      template: `
        <neat-video-tile>
          <neat-roi-editor
            neatTileOverlay
            mode="inclusion"
            [regions]="regions()"
            [(highlighted)]="highlighted"
            (regionsChange)="emitted.push($event)"
          />
        </neat-video-tile>
      `,
    })
    class InTile {
      readonly regions = signal<readonly NeatRoiPolygon[]>([INCLUSION]);
      readonly highlighted = signal<number | null>(null);
      readonly emitted: (readonly NeatRoiPolygon[])[] = [];
    }

    let tile: ComponentFixture<InTile>;

    beforeEach(async () => {
      tile = TestBed.createComponent(InTile);
      await tile.whenStable();
      // No video here, so the editor draws on the tile; its own measure of it arrives.
      const observer = FakeResizeObserver.instances.find((instance) =>
        instance.observed.includes(tile.nativeElement.querySelector('neat-roi-editor')),
      );
      observer?.resize(TILE.width, TILE.height);
      await tile.whenStable();
    });

    const root = (): HTMLElement => tile.nativeElement;
    const slot = (): HTMLElement => root().querySelector('.overlay-slot') as HTMLElement;
    const inTileSurface = (): SVGSVGElement => root().querySelector('svg') as SVGSVGElement;
    const inTilePolygon = (): SVGPolygonElement =>
      root().querySelector('polygon') as SVGPolygonElement;

    it('has no pointer-events of its own, so the empty layer does not catch hits meant for the video', () => {
      expect(getComputedStyle(slot()).pointerEvents).toBe('none');
      expect(
        getComputedStyle(root().querySelector('neat-roi-editor') as Element).pointerEvents,
      ).toBe('none');
    });

    it('still takes pointer input where it draws: the surface, the regions and the bubble', async () => {
      expect(getComputedStyle(inTileSurface()).pointerEvents).toBe('auto');
      expect(getComputedStyle(inTilePolygon()).pointerEvents).toBe('auto');

      inTilePolygon().dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
      );
      await tile.whenStable();
      const bubble = root().querySelector('button') as HTMLButtonElement;
      expect(getComputedStyle(bubble.parentElement as Element).pointerEvents).toBe('auto');
    });

    it('receives the click, the hover and the right-click through the layer', async () => {
      inTilePolygon().dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
      await tile.whenStable();
      expect(tile.componentInstance.highlighted()).toBe(0);

      const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      inTilePolygon().dispatchEvent(menu);
      await tile.whenStable();
      expect(menu.defaultPrevented).toBe(true);
      expect(root().querySelector('button')).not.toBeNull();

      (root().querySelector('button') as HTMLButtonElement).click();
      await tile.whenStable();
      expect(tile.componentInstance.emitted).toEqual([[]]);

      // A click on the surface adds the first point of a polygon.
      inTileSurface().dispatchEvent(
        new MouseEvent('click', {
          clientX: TILE.width / 2,
          clientY: TILE.height / 2,
          bubbles: true,
          cancelable: true,
          detail: 1,
        }),
      );
      await tile.whenStable();
      expect(root().querySelector('polyline')).not.toBeNull();
    });
  });
});
