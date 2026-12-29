import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  model,
  NgZone,
  output,
  Renderer2,
  signal,
  viewChild,
} from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import type { NeatRoiPolygon } from '../overlays/overlay-settings';
import { OVERLAY_ROI_COLORS } from '../theme/overlay-palette';
import { neatRoiNames } from './roi-names';
import type { RoiPoint } from './roi-stroke';
import { enclosedAreaPx, simplifyStroke } from './roi-stroke';
import type { NeatVideoBox } from '../tile/video-tile';
import { NeatVideoTile } from '../tile/video-tile';

/** What a click or a stroke draws: nothing, or an inclusion or an exclusion region. */
export type NeatRoiDrawMode = 'off' | 'inclusion' | 'exclusion';

/** Which box the editor draws on: the image while the tile plays, else the whole tile. */
type BoxSource = 'video' | 'tile' | null;

/** What a click or a stroke means and what it is drawn among; a change starts drawing over. */
interface DrawContext {
  readonly mode: NeatRoiDrawMode;
  readonly regions: readonly NeatRoiPolygon[];
  readonly boxSource: BoxSource;
}

/** A primary press in a drawing mode with no polygon open: a click until it moves far enough. */
interface Press {
  readonly pointerId: number;
  /** Where it went down, in client pixels. */
  readonly clientX: number;
  readonly clientY: number;
  /** Where it went down, normalized to the box. */
  readonly start: RoiPoint;
  /** How far it moves before it is a stroke, by its pointer's type (CSS pixels). */
  readonly strokeStartPx: number;
  /** Its points, normalized to the box, once it is a stroke; null while it is a click. */
  readonly stroke: readonly RoiPoint[] | null;
}

/** The editor's own size, in CSS pixels. */
interface Size {
  readonly width: number;
  readonly height: number;
}

/** The Delete bubble: the region it is for and where it opened, in CSS pixels from the corner. */
interface RoiMenu {
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/** A click this close to the first point closes the polygon (CSS pixels, on the screen). */
const CLOSE_DISTANCE_PX = 10;
/** A mouse press that moves farther than this from where it went down is a stroke (CSS pixels). */
const MOUSE_STROKE_START_PX = 5;
/**
 * The same for a touch or a pen, whose taps wobble more: browsers still send a click for a touch
 * that moved up to about 15 px.
 */
const TOUCH_STROKE_START_PX = 15;
/** How far a stroke's simplified outline may stray from the drawn one (CSS pixels, on screen). */
const STROKE_TOLERANCE_PX = 1.5;
/** A stroke that encloses less is dropped (square CSS pixels, on the screen). */
const MIN_STROKE_AREA_PX = 100;
const MIN_POLYGON_POINTS = 3;
const STROKE_WIDTH = 2;
/** The ring that marks where a click closes the polygon (CSS pixels). */
const CLOSE_RING_RADIUS_PX = 8;
const HIGHLIGHT_STROKE_WIDTH = 3;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** `start` moved back as far as needed for `length` to end by `limit`, but never below 0. */
function fitInto(start: number, length: number, limit: number): number {
  return Math.max(0, Math.min(start, limit - length));
}

function sameSize(a: Size | null, b: Size | null): boolean {
  if (a === null || b === null) return a === b;
  return a.width === b.width && a.height === b.height;
}

/** The distance between two normalized points as the user sees it, so a wide image is not skewed. */
function distancePx(a: RoiPoint, b: RoiPoint, box: NeatVideoBox): number {
  return Math.hypot((a.x - b.x) * box.width, (a.y - b.y) * box.height);
}

/** Whether a click at `point` closes the open `points`: three or more, and it lands on the first. */
function closesPolygon(points: readonly RoiPoint[], point: RoiPoint, box: NeatVideoBox): boolean {
  return (
    points.length >= MIN_POLYGON_POINTS && distancePx(points[0], point, box) <= CLOSE_DISTANCE_PX
  );
}

function polylinePoints(points: readonly RoiPoint[], box: NeatVideoBox): string {
  return points.map((point) => `${point.x * box.width},${point.y * box.height}`).join(' ');
}

/**
 * Draws regions of interest on a video tile's image, and lets the user add regions by clicking or
 * drawing.
 *
 * Project it into the `neat-video-tile` with `neatTileOverlay`:
 *
 * ```html
 * <neat-video-tile>
 *   <neat-roi-editor
 *     neatTileOverlay
 *     [regions]="regions"
 *     [mode]="mode"
 *     [(highlighted)]="highlighted"
 *     (regionsChange)="…"
 *   />
 * </neat-video-tile>
 * ```
 *
 * While the tile plays, the editor sits on the tile's video box. So a point is a position on the
 * image, not on the letterbox, and it stays there when the tile resizes.
 *
 * Without video, none yet or stopped, it uses the tile's full box instead. So regions can be seen
 * and drawn before a stream plays. Points are normalized to whichever box was used, which is exact
 * for a stream of the tile's shape. Until it knows either box, it draws nothing and takes no input.
 *
 * The full box is meant for a tile with `bars` off. With bars on, the no-video note and the bar
 * paint above the editor and cover what lies under them.
 *
 * With a `mode` of `inclusion` or `exclusion`, each click adds a point:
 * - A click within 10 px of the first point closes the polygon once it has three. So does a
 *   double-click. The second click of a double-click (`detail` 2 or more) is ignored, so a
 *   double-click is its first click plus a close. While a click would close it, a ring marks the
 *   first point.
 * - `regionsChange` emits when a polygon closes, with it appended to `regions`. The editor never
 *   changes `regions` itself.
 * - A right-click or Backspace removes the open polygon's last point, and the polygon with its only
 *   point.
 * - Escape cancels the whole polygon. So does a new `mode` or `regions` from outside, or the box it
 *   is drawn on changing between the image and the tile.
 *
 * In the same modes, the user can also hold the button down and draw an outline:
 * - A press that moves more than 5 px from where it went down, 15 px for a touch or a pen, is a
 *   stroke, and its release closes it. A press that moves less is a click.
 * - A stroke starts only while no polygon is open. With one open, a press places its next point.
 * - `regionsChange` emits the outline simplified, as it does a polygon. A stroke that encloses
 *   less than 100 square pixels on screen, such as a line, is dropped.
 * - Loops of an outline that wind against each other, as in a figure-eight, cancel out in that
 *   area. So such an outline may count as too small.
 * - The click the browser sends after the release adds no point.
 * - The stroke follows the pointer outside the box, clamped to its edge.
 * - Escape cancels the stroke, as it cancels a polygon, and so do the same changes from outside.
 *   A right-click or Backspace leaves it alone.
 *
 * Drawing is pointer-only, and in a drawing mode a touch on the image draws instead of panning the
 * page. A polygon or a stroke is open on the host, which takes focus on the first point or as the
 * stroke starts, so Backspace and Escape reach it.
 *
 * In every mode, `off` included, the regions themselves take the pointer:
 * - Hovering one sets `highlighted` to its index in `regions`, and leaving it sets null. Where
 *   regions overlap, it is the one drawn last, on top. A highlighted region has a stronger fill and
 *   outline.
 * - An app binds the same index to its region list, so either side can highlight.
 * - A right-click on one, while no polygon is open, opens a small bubble there with a Delete
 *   button. The button emits `regionsChange` without that region, and takes focus. Escape, a press
 *   outside the bubble, focus leaving it or new `regions` close it.
 * - The bubble is a shortcut for the pointer. An app still offers the keyboard its own way to
 *   remove regions, such as its list.
 *
 * Elsewhere, the editor leaves mode `off` to what is under it.
 */
@Component({
  selector: 'neat-roi-editor',
  imports: [NeatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // Focus is only there so Backspace and Escape arrive, so the host is out of the Tab order and
    // only while a polygon or a stroke is open; the label names what has focus.
    '[attr.tabindex]': 'drawing() ? -1 : null',
    '[attr.role]': 'drawing() ? "group" : null',
    '[attr.aria-label]': 'drawing() ? "Region drawing surface" : null',
    // On the host, not the surface: drawing is pointer-only, and the lint rules for clicks on a
    // template element ask for a keyboard path that the app's region list provides instead.
    '(pointerdown)': 'startPress($event)',
    '(pointerup)': 'endPress($event)',
    '(pointercancel)': 'cancelPress($event)',
    '(click)': 'onClick($event)',
    '(dblclick)': 'onDoubleClick($event)',
    '(keydown.escape)': 'cancelOnEscape($event)',
    '(keydown.backspace)': 'undoOnBackspace($event)',
    // Also receives the right-click of a region, which `openMenu` leaves to it while drawing.
    '(contextmenu)': 'undoOnRightClick($event)',
  },
  template: `
    @if (box(); as box) {
      <svg
        class="surface"
        aria-hidden="true"
        [attr.data-mode]="mode()"
        [style.left.px]="box.x"
        [style.top.px]="box.y"
        [style.width.px]="box.width"
        [style.height.px]="box.height"
      >
        @for (region of placed(); track region.index) {
          <polygon
            class="region"
            [attr.points]="region.points"
            [attr.fill]="region.fill"
            [attr.stroke]="region.stroke"
            [attr.stroke-width]="region.strokeWidth"
            (pointerenter)="highlighted.set(region.index)"
            (pointerleave)="leaveRegion($event)"
            (contextmenu)="openMenu($event, region.index)"
          />
        }
        @if (draft(); as draft) {
          <polyline
            [attr.points]="draft.line"
            [attr.stroke]="draft.stroke"
            [attr.stroke-width]="strokeWidth"
            fill="none"
            stroke-dasharray="4 4"
          />
          @if (draft.start; as start) {
            <circle [attr.cx]="start.x" [attr.cy]="start.y" r="4" [attr.fill]="draft.stroke" />
          }
          @if (closeRing(); as ring) {
            <circle
              class="close-ring"
              [attr.cx]="ring.x"
              [attr.cy]="ring.y"
              [attr.r]="ringRadius"
              [attr.stroke]="draft.stroke"
              [attr.stroke-width]="strokeWidth"
              fill="none"
              pointer-events="none"
            />
          }
        }
      </svg>
      @if (menuLabel(); as label) {
        <!-- A press on the card around the button must not take focus from it: focus would fall
             to the page, and Escape would no longer reach the bubble. Focus moves on mousedown,
             which browsers also send after a touch. -->
        <div #menu class="menu" (mousedown)="$event.preventDefault()">
          <button
            neatButton
            variant="text"
            size="small"
            type="button"
            [attr.aria-label]="label"
            (click)="deleteFromMenu()"
            (keydown.escape)="closeMenuOnEscape($event)"
            (focusout)="closeMenuOnFocusOut($event)"
          >
            Delete
          </button>
        </div>
      }
    }
  `,
  styleUrl: './roi-editor.css',
})
export class NeatRoiEditor {
  // The open polygon and the stroke live in component signals: the polygon changes per click, and
  // the polyline follows the pointer only while a polygon or a stroke is open, so a pointer that
  // moves over an idle editor costs no change detection beyond entering and leaving a region.

  /** The regions to draw. One being drawn is not part of it until `regionsChange` brings it. */
  readonly regions = input.required<readonly NeatRoiPolygon[]>();
  /**
   * What a click or a stroke draws; `off` leaves the tile to what is under the editor, but for the
   * regions.
   */
  readonly mode = input<NeatRoiDrawMode>('off');
  /** A new region appended to `regions`, or `regions` without a deleted one, in a new array. */
  readonly regionsChange = output<readonly NeatRoiPolygon[]>();
  /** The index in `regions` of the region to highlight, as the pointer or the app set it. */
  readonly highlighted = model<number | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly renderer = inject(Renderer2);
  private readonly document = inject(DOCUMENT);
  private readonly videoBox = inject(NeatVideoTile).videoBox;
  private readonly menuElement = viewChild<ElementRef<HTMLElement>>('menu');

  /**
   * The editor's own size, which is the tile's: its host fills the tile's overlay layer. Measured
   * here rather than asked of the tile because it is exactly the area whose clicks `locate` maps,
   * and the tile keeps its own measure in a plain field for its frame loop, not in a signal.
   */
  private readonly size = signal<Size | null>(null, { equal: sameSize });

  private readonly boxSource = computed<BoxSource>(() => {
    if (this.videoBox() !== null) return 'video';
    return this.size() === null ? null : 'tile';
  });

  protected readonly box = computed<NeatVideoBox | null>(() => {
    const video = this.videoBox();
    if (video !== null) return video;
    const size = this.size();
    return size === null ? null : { x: 0, y: 0, width: size.width, height: size.height };
  });

  private readonly drawContext = computed<DrawContext>(() => ({
    mode: this.mode(),
    regions: this.regions(),
    boxSource: this.boxSource(),
  }));

  /**
   * The open polygon's points, normalized to the box. A box that only changes size leaves it
   * alone (that is why it is normalized); anything that changes what a click would mean, or what
   * the polygon is drawn among, starts over.
   */
  private readonly open = linkedSignal<DrawContext, readonly RoiPoint[]>({
    source: this.drawContext,
    computation: () => [],
  });
  /** The press in progress, which starts over as the open polygon does. */
  private readonly press = linkedSignal<DrawContext, Press | null>({
    source: this.drawContext,
    computation: () => null,
  });
  private readonly stroke = computed(() => this.press()?.stroke ?? null);
  /** Set from a press becoming a stroke to the next press, so the click after it adds no point. */
  private swallowClick = false;
  /** The region the pointer left during the press, which the capture makes it do at once. */
  private regionLeftInPress: EventTarget | null = null;
  /** The last place the pointer was, normalized; the open polyline runs to it. */
  private readonly pointer = signal<RoiPoint | null>(null);

  /**
   * The open Delete bubble. New regions close it, since its index may name another region by
   * then, and so does a change of box, which moves the region it was opened on.
   */
  private readonly menu = linkedSignal<
    { regions: readonly NeatRoiPolygon[]; boxSource: BoxSource },
    RoiMenu | null
  >({
    source: () => ({ regions: this.regions(), boxSource: this.boxSource() }),
    computation: () => null,
  });
  /** What had focus when the bubble opened, given focus back when Escape or Delete closes it. */
  private focusBeforeMenu: HTMLElement | null = null;

  protected readonly drawing = computed(() => this.open().length > 0 || this.stroke() !== null);

  protected readonly placed = computed(() => {
    const box = this.box();
    if (box === null) return [];
    const highlighted = this.highlighted();
    return (
      this.regions()
        .map((region, index) => ({ region, index }))
        // Fewer than three points is no area; the canvas drawing skips those too.
        .filter(({ region }) => region.points.length >= MIN_POLYGON_POINTS)
        .map(({ region, index }) => {
          const colors = OVERLAY_ROI_COLORS[region.type];
          const active = index === highlighted;
          return {
            index,
            points: polylinePoints(region.points, box),
            fill: active ? colors.fillActive : colors.fill,
            stroke: colors.stroke,
            strokeWidth: active ? HIGHLIGHT_STROKE_WIDTH : STROKE_WIDTH,
          };
        })
    );
  });

  /** The dashed line of a stroke, or of the open polygon through the pointer, with a start dot. */
  protected readonly draft = computed(() => {
    const box = this.box();
    const mode = this.mode();
    if (box === null || mode === 'off') return null;
    const color = OVERLAY_ROI_COLORS[mode].stroke;
    const stroke = this.stroke();
    if (stroke !== null) return { line: polylinePoints(stroke, box), stroke: color, start: null };
    const points = this.open();
    if (points.length === 0) return null;
    const through = this.pointer() ?? points[points.length - 1];
    return {
      line: polylinePoints([...points, through], box),
      stroke: color,
      start: { x: points[0].x * box.width, y: points[0].y * box.height },
    };
  });

  /** Where the ring goes, in box pixels: the open polygon's first point while a click would close it. */
  protected readonly closeRing = computed(() => {
    const box = this.box();
    const pointer = this.pointer();
    const points = this.open();
    if (box === null || pointer === null || !closesPolygon(points, pointer, box)) return null;
    return { x: points[0].x * box.width, y: points[0].y * box.height };
  });

  protected readonly ringRadius = CLOSE_RING_RADIUS_PX;
  protected readonly strokeWidth = STROKE_WIDTH;

  /**
   * The Delete button's name, the region named as an app's list names it: "Delete Inclusion 2".
   * None for an index past the list, which `openMenu` already refuses.
   */
  protected readonly menuLabel = computed(() => {
    const menu = this.menu();
    if (menu === null) return null;
    const name = neatRoiNames(this.regions())[menu.index];
    return name === undefined ? null : `Delete ${name}`;
  });

  constructor() {
    const host = this.host.nativeElement;
    const destroyRef = inject(DestroyRef);

    // Not a template listener: those schedule change detection on every event, and a pointer
    // passing over an idle editor, or a press not yet a stroke, must not.
    const stopListening = this.renderer.listen(host, 'pointermove', (event: PointerEvent) => {
      if (this.press() !== null) {
        this.follow(event);
        return;
      }
      if (this.open().length === 0) return;
      const located = this.locate(event);
      if (located !== null) this.pointer.set(located.point);
    });
    destroyRef.onDestroy(stopListening);

    // Outside Angular, as the tile's own observer: it writes the size signal, only on a resize.
    const zone = inject(NgZone);
    afterNextRender(() => {
      const observer = zone.runOutsideAngular(
        () =>
          new ResizeObserver((entries) => {
            const { width, height } = entries[entries.length - 1].contentRect;
            this.size.set(width > 0 && height > 0 ? { width, height } : null);
          }),
      );
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    // A press anywhere but on the bubble closes it; listened for only while it is open. Capture,
    // so content that stops the press on its way up still closes it.
    effect((onCleanup) => {
      if (this.menu() === null) return;
      onCleanup(
        this.renderer.listen(
          this.document,
          'pointerdown',
          (event: Event) => {
            // Focus goes where the press puts it.
            if (!this.inMenu(event.target)) this.closeMenu(false);
          },
          { capture: true },
        ),
      );
    });
  }

  /** A press that may become a stroke: in a drawing mode, primary button, no polygon open. */
  protected startPress(event: PointerEvent): void {
    this.swallowClick = false;
    this.regionLeftInPress = null;
    if (this.mode() === 'off' || event.button !== 0 || !event.isPrimary) return;
    // With a polygon open, a press is the click that places its next point.
    if (this.open().length > 0 || this.inMenu(event.target)) return;
    const located = this.locate(event);
    if (located === null) return;
    // Captured, so the stroke goes on and closes wherever the pointer goes.
    this.host.nativeElement.setPointerCapture?.(event.pointerId);
    this.press.set({
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      start: located.point,
      strokeStartPx: event.pointerType === 'mouse' ? MOUSE_STROKE_START_PX : TOUCH_STROKE_START_PX,
      stroke: null,
    });
  }

  /** Closes a stroke, simplified, unless it is too small to be a region. */
  protected endPress(event: PointerEvent): void {
    const press = this.press();
    if (press === null || event.pointerId !== press.pointerId) return;
    this.press.set(null);
    this.settleHover(event);
    const mode = this.mode();
    const box = this.box();
    // A press that stayed a click places its point on the click that follows.
    if (press.stroke === null || mode === 'off' || box === null) return;
    const points = simplifyStroke(press.stroke, box, STROKE_TOLERANCE_PX);
    // An end back on the start would repeat it, which a clicked polygon never does.
    const end = points[points.length - 1];
    if (
      points.length > MIN_POLYGON_POINTS &&
      distancePx(points[0], end, box) <= CLOSE_DISTANCE_PX
    ) {
      points.pop();
    }
    if (points.length >= MIN_POLYGON_POINTS && enclosedAreaPx(points, box) >= MIN_STROKE_AREA_PX) {
      this.close(mode, points);
    }
  }

  protected cancelPress(event: PointerEvent): void {
    if (this.press()?.pointerId !== event.pointerId) return;
    this.press.set(null);
    this.settleHover(event);
  }

  /**
   * Ends a region's hover, but not for the leave a press's capture sends at once, wherever the
   * pointer is. The press's end settles it instead.
   */
  protected leaveRegion(event: PointerEvent): void {
    if (this.press() === null) this.highlighted.set(null);
    else this.regionLeftInPress = event.target;
  }

  /**
   * Ends the hover of the region the press left unless the pointer is still on it, since the
   * capture sends no leave after the release. A touch leaves no hover.
   */
  private settleHover(event: PointerEvent): void {
    const region = this.regionLeftInPress;
    this.regionLeftInPress = null;
    if (region === null) return;
    if (
      event.pointerType === 'touch' ||
      this.document.elementFromPoint(event.clientX, event.clientY) !== region
    ) {
      this.highlighted.set(null);
    }
  }

  protected onClick(event: MouseEvent): void {
    // The click a browser sends after a stroke's release.
    if (this.swallowClick) return;
    const mode = this.mode();
    // The second click of a double-click: the first already placed its point or closed the
    // polygon, and `dblclick` follows to close. Counting it would stack a point on the first, or
    // open a polygon right after one closed.
    if (mode === 'off' || event.button !== 0 || event.detail >= 2) return;
    // A click on the bubble is for its button, not a point on the image under it.
    if (this.inMenu(event.target)) return;
    const located = this.locate(event);
    if (located === null) return;
    const { point, box } = located;
    const points = this.open();

    if (closesPolygon(points, point, box)) {
      this.close(mode, points);
      return;
    }
    this.pointer.set(point);
    this.open.set([...points, point]);
    if (points.length === 0) this.focusOnceDrawn();
  }

  protected onDoubleClick(event: MouseEvent): void {
    const mode = this.mode();
    if (mode === 'off' || event.button !== 0 || this.inMenu(event.target)) return;
    // The clicks of the pair have placed their points (the second was ignored); close what is open.
    const points = this.open();
    if (points.length >= MIN_POLYGON_POINTS) this.close(mode, points);
  }

  protected cancelOnEscape(event: Event): void {
    // An Escape with nothing drawn belongs to whoever is around the editor (a dialog, a selection).
    if (!this.drawing()) return;
    event.stopPropagation();
    this.open.set([]);
    this.press.set(null);
  }

  protected undoOnBackspace(event: Event): void {
    // A Backspace with nothing drawn is the page's, such as a field's or a shortcut's.
    if (!this.drawing()) return;
    event.preventDefault();
    event.stopPropagation();
    // A stroke has no points to take back one by one.
    if (this.open().length > 0) this.undoPoint();
  }

  protected undoOnRightClick(event: MouseEvent): void {
    // Without an open polygon or a stroke the right-click is a region's (its own handler opens the
    // bubble) or the browser's.
    if (!this.drawing()) return;
    event.preventDefault();
    // A stroke has no points to take back one by one.
    if (this.open().length > 0) this.undoPoint();
  }

  /** Opens the Delete bubble for the region at `index` at the pointer, instead of the browser's. */
  protected openMenu(event: MouseEvent, index: number): void {
    event.preventDefault();
    // An open polygon takes the right-click as an undo, from the host it bubbles to; a stroke
    // ignores it.
    if (this.drawing()) return;
    // The index is from the last render: a right-click that arrives after `regions` shrank and
    // before the next render names a region that is gone.
    if (index >= this.regions().length) return;
    const origin = this.host.nativeElement.getBoundingClientRect();
    const active = this.document.activeElement;
    this.focusBeforeMenu = active instanceof HTMLElement ? active : null;
    const menu: RoiMenu = { index, x: event.clientX - origin.left, y: event.clientY - origin.top };
    this.menu.set(menu);
    // Placed by hand once it has rendered: keeping it inside the tile needs its own size. Not a
    // style binding, so a later render does not put it back at the pointer.
    afterNextRender(() => this.placeMenu(menu), { injector: this.injector });
  }

  protected deleteFromMenu(): void {
    const menu = this.menu();
    if (menu === null) return;
    // The region goes, and with it the element the pointer was on, which then sends no leave.
    if (this.highlighted() === menu.index) this.highlighted.set(null);
    this.closeMenu(true);
    this.regionsChange.emit(this.regions().filter((_, index) => index !== menu.index));
  }

  protected closeMenuOnEscape(event: Event): void {
    // The bubble's Escape: not the open polygon's, and not whatever is around the editor.
    event.stopPropagation();
    this.closeMenu(true);
  }

  protected closeMenuOnFocusOut(event: FocusEvent): void {
    // No related target is the window losing focus, not the user leaving the bubble.
    if (event.relatedTarget === null || this.inMenu(event.relatedTarget)) return;
    this.closeMenu(false);
  }

  /** Closes the bubble; `restoreFocus` when focus was in it and would otherwise fall to the page. */
  private closeMenu(restoreFocus: boolean): void {
    this.menu.set(null);
    const previous = this.focusBeforeMenu;
    this.focusBeforeMenu = null;
    if (restoreFocus && previous?.isConnected) previous.focus({ preventScroll: true });
  }

  /** Moves the bubble in from the tile's edges as far as its size needs, and focuses Delete. */
  private placeMenu(menu: RoiMenu): void {
    const element = this.menuElement()?.nativeElement;
    if (element === undefined || this.menu() !== menu) return;
    const size = this.size();
    const x = size === null ? menu.x : fitInto(menu.x, element.offsetWidth, size.width);
    const y = size === null ? menu.y : fitInto(menu.y, element.offsetHeight, size.height);
    this.renderer.setStyle(element, 'left', `${x}px`);
    this.renderer.setStyle(element, 'top', `${y}px`);
    element.querySelector('button')?.focus({ preventScroll: true });
  }

  private inMenu(target: EventTarget | null): boolean {
    const element = this.menuElement()?.nativeElement;
    return element !== undefined && target instanceof Node && element.contains(target);
  }

  /**
   * Feeds a move to the press: farther than its `strokeStartPx` from where it went down, it becomes
   * a stroke, whose outline then follows the pointer.
   */
  private follow(event: PointerEvent): void {
    const press = this.press();
    if (press === null || event.pointerId !== press.pointerId) return;
    const located = this.locate(event);
    if (located === null) return;
    if (press.stroke !== null) {
      this.press.set({ ...press, stroke: [...press.stroke, located.point] });
      return;
    }
    const moved = Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY);
    if (moved <= press.strokeStartPx) return;
    this.swallowClick = true;
    // The pointer left a region only as the capture made it seem to; now it really is elsewhere.
    if (this.regionLeftInPress !== null) this.highlighted.set(null);
    this.press.set({ ...press, stroke: [press.start, located.point] });
    this.focusOnceDrawn();
  }

  /** Focuses the host after the render that makes it focusable, so Backspace and Escape arrive. */
  private focusOnceDrawn(): void {
    afterNextRender(() => this.host.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  /** Drops the open polygon's last point; the polygon is gone with its only one. */
  private undoPoint(): void {
    this.open.update((points) => points.slice(0, -1));
  }

  private close(mode: 'inclusion' | 'exclusion', points: readonly RoiPoint[]): void {
    this.open.set([]);
    this.regionsChange.emit([...this.regions(), { type: mode, points }]);
  }

  /**
   * Where the pointer is on the box, 0..1 on each axis and clamped, with the box it was measured
   * against; null without a box to measure. The host fills the tile's overlay layer, so its corner
   * is the tile's.
   */
  private locate(event: MouseEvent): { point: RoiPoint; box: NeatVideoBox } | null {
    const box = this.box();
    if (box === null || box.width <= 0 || box.height <= 0) return null;
    const origin = this.host.nativeElement.getBoundingClientRect();
    return {
      point: {
        x: clamp01((event.clientX - origin.left - box.x) / box.width),
        y: clamp01((event.clientY - origin.top - box.y) / box.height),
      },
      box,
    };
  }
}
