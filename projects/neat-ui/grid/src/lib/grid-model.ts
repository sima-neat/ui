/**
 * One track of a grid: a number is a share of the room the tracks have, a string is a fixed
 * length (`'12rem'`, `'240px'`) or `'auto'`, which takes its content's size.
 */
export type NeatGridTrack = number | string;

/**
 * The columns or the rows of a grid: a number is that many equal tracks, a list gives each track.
 */
export type NeatGridTracks = number | readonly NeatGridTrack[];

/**
 * A step of the kit's spacing scale for the space between a grid's cells: `0`, or `2`, `3`, `4`
 * and `6` for `--neat-space-2` to `--neat-space-6`.
 */
export type NeatGridGap = 0 | 2 | 3 | 4 | 6;

/**
 * How a grid places its cells: the tracks, the named areas and the gaps. Anything left out takes
 * its default: as many equal columns as the areas are wide (or one), rows that fit their content
 * and a gap of 3.
 */
export interface NeatGridArrangement {
  /** The columns. */
  columns?: NeatGridTracks;
  /** The rows. */
  rows?: NeatGridTracks;
  /**
   * The cells' places as a list of rows, each the names of its cells separated by spaces and `.`
   * for an empty place. A name written in neighboring places spans them, and must form a rectangle.
   */
  areas?: readonly string[];
  /** The space between rows and between columns. */
  gap?: NeatGridGap;
  /** The space between rows, in place of `gap`. */
  rowGap?: NeatGridGap;
  /** The space between columns, in place of `gap`. */
  columnGap?: NeatGridGap;
}

/**
 * A grid layout: an arrangement that takes effect from a width of the grid on. It replaces the
 * grid's own arrangement, which a layout that sets any of `columns`, `rows` and `areas` does for
 * the shape as a whole; a gap it leaves out stays the grid's own.
 */
export interface NeatGridLayout extends NeatGridArrangement {
  /**
   * The grid's width from which the layout applies, a length in `rem` or `px`. Give all of a grid's
   * layouts the same unit: they are put in order at 16 px a rem, so `px` and `rem` mixed could
   * come out of order where the root font size is not 16 px.
   */
  minWidth: string;
}
