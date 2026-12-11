/*
 * The readout of the object under the pointer in a view that draws objects (the bird's-eye view's,
 * the map's): its lines in a box beside the object. Written straight to the DOM from the frame
 * that draws the object, outside change detection, and only what changed, since the object may
 * move on every frame. Its look is `READOUT_CLASSES` and its markup its owner's template, where the
 * swatch of the object's color beside the label is a `neat-swatch` bound to a signal that changes
 * only when another object is read out. Internal to the kit; the primary exports it `ɵ` for the
 * entries.
 */

/** How far the box stands from the object's center, CSS px. */
const GAP = 12;

/**
 * Where the box's top left goes, for a box `width` × `height` beside the point (`x`, `y`) in a
 * view `boxWidth` × `boxHeight`: right of the point, or left of it where it would leave the view
 * on the right, and inside the view at the top and the bottom.
 */
export function readoutPlace(
  x: number,
  y: number,
  width: number,
  height: number,
  boxWidth: number,
  boxHeight: number,
): { left: number; top: number } {
  let left = x + GAP;
  if (left + width > boxWidth) left = x - GAP - width;
  const top = Math.min(Math.max(0, y - GAP - height / 2), Math.max(0, boxHeight - height));
  return { left: Math.max(0, left), top };
}

/**
 * The box and its lines, each an element of the owner's template, named by `Line`. A line without
 * text is hidden.
 */
export class ReadoutBox<Line extends string> {
  private shown = false;
  /** What each line holds; a line not written yet has none. */
  private readonly written = new Map<Line, string>();

  constructor(
    private readonly box: HTMLElement,
    private readonly lines: Readonly<Record<Line, HTMLElement>>,
  ) {}

  /** Writes `text` into `line`, when it changed; an empty one hides the line. */
  line(line: Line, text: string): void {
    if (this.written.get(line) === text) return;
    this.written.set(line, text);
    const element = this.lines[line];
    element.textContent = text;
    element.hidden = text === '';
  }

  /** Shows the box beside the point (`x`, `y`), CSS px, in a view `width` × `height` px. */
  show(x: number, y: number, width: number, height: number): void {
    if (!this.shown) {
      this.shown = true;
      this.box.hidden = false;
    }
    const { left, top } = readoutPlace(
      x,
      y,
      this.box.offsetWidth,
      this.box.offsetHeight,
      width,
      height,
    );
    this.box.style.transform = `translate(${left}px, ${top}px)`;
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.box.hidden = true;
  }
}
