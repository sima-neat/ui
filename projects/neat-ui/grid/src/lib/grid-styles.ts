import type {
  NeatGridArrangement,
  NeatGridGap,
  NeatGridLayout,
  NeatGridTrack,
  NeatGridTracks,
} from './grid-model';

/** The stylesheet for one grid, and what is wrong with the arrangements it was made from. */
export interface GridStyles {
  /** The rules, scoped to the grid with the given id; the fallback if there are `problems`. */
  readonly css: string;
  /** One message for each thing wrong, for the grid to say once in dev mode. */
  readonly problems: string[];
  /**
   * The cells that no arrangement shows: every arrangement has areas and none uses their name.
   * Empty while there are `problems`, since the fallback shows every cell.
   */
  readonly unshown: string[];
}

const LENGTH = /^\d+(\.\d+)?(rem|px)$/;
const NAME = /^[A-Za-z_][\w-]*$/;
const GAPS: readonly unknown[] = [0, 2, 3, 4, 6];
const DEFAULT_GAP: NeatGridGap = 3;
const PX_PER_REM = 16;
const SHARE = 'minmax(0, 1fr)';

/** What an arrangement comes to once its defaults are in. */
interface Resolved {
  columns: string[];
  rows: string[];
  areas: readonly (readonly string[])[] | null;
  rowGap: NeatGridGap;
  columnGap: NeatGridGap;
}

/** The one place a gap, a step of the spacing scale, becomes CSS. */
function gapValue(gap: NeatGridGap): string {
  return gap === 0 ? '0' : `var(--neat-space-${gap})`;
}

function trackValue(track: NeatGridTrack, problems: string[], where: string): string {
  if (typeof track === 'number') {
    if (Number.isFinite(track) && track > 0) return `minmax(0, ${track}fr)`;
  } else if (track === 'auto' || LENGTH.test(track)) {
    return track;
  }
  problems.push(
    `${where}: "${String(track)}" is no track; use a share above 0, "<n>rem", "<n>px" or "auto"`,
  );
  return SHARE;
}

function tracksValue(
  tracks: NeatGridTracks | undefined,
  problems: string[],
  where: string,
): string[] | null {
  if (tracks === undefined) return null;
  if (typeof tracks === 'number') {
    if (Number.isInteger(tracks) && tracks >= 1) return Array<string>(tracks).fill(SHARE);
    problems.push(`${where}: ${tracks} is no number of tracks; use a whole number from 1`);
    return [SHARE];
  }
  if (tracks.length === 0) {
    problems.push(`${where}: the list of tracks is empty`);
    return [SHARE];
  }
  return tracks.map((track) => trackValue(track, problems, where));
}

/** The areas as rows of names, or null with a problem said. */
function parseAreas(areas: readonly string[], problems: string[]): string[][] | null {
  if (areas.length === 0) {
    problems.push('areas: the list is empty');
    return null;
  }
  const rows = areas.map((row) => (typeof row === 'string' ? row.trim().split(/\s+/) : ['']));
  let ok = true;
  const bad = rows.flat().find((name) => name !== '.' && !NAME.test(name));
  if (bad !== undefined) {
    problems.push(
      `areas: "${bad}" is no area name; use letters, digits, "_" and "-", or "." for none`,
    );
    ok = false;
  }
  if (rows.some((row) => row.length !== rows[0].length)) {
    problems.push('areas: the rows differ in length');
    ok = false;
  }
  if (!ok) return null;
  for (const name of new Set(rows.flat())) {
    if (name === '.') continue;
    const places = rows.flatMap((row, r) => row.flatMap((n, c) => (n === name ? [{ r, c }] : [])));
    const rs = places.map((p) => p.r);
    const cs = places.map((p) => p.c);
    const height = Math.max(...rs) - Math.min(...rs) + 1;
    const width = Math.max(...cs) - Math.min(...cs) + 1;
    if (height * width !== places.length) {
      problems.push(`areas: "${name}" is not one rectangle`);
      ok = false;
    }
  }
  return ok ? rows : null;
}

function gapOf(value: unknown, problems: string[], where: string): NeatGridGap | undefined {
  if (value === undefined) return undefined;
  if (GAPS.includes(value)) return value as NeatGridGap;
  problems.push(`${where}: ${String(value)} is off the scale; use 0, 2, 3, 4 or 6`);
  return undefined;
}

/**
 * Resolves what a layout (or the grid's own arrangement, `inherited` unset) comes to. A layout that
 * sets any of `columns`, `rows` and `areas` sets the shape anew; its gaps fall back to `inherited`.
 */
function resolve(
  arrangement: NeatGridArrangement,
  inherited: Resolved | null,
  problems: string[],
  where: string,
): Resolved {
  const sets = (key: 'columns' | 'rows' | 'areas') => arrangement[key] !== undefined;
  const shapeOwn = inherited === null || sets('columns') || sets('rows') || sets('areas');
  const source = shapeOwn ? arrangement : null;
  const areas = source?.areas ? parseAreas(source.areas, problems) : null;
  const width = areas?.[0].length ?? 1;
  const columns = tracksValue(source?.columns, problems, `${where} columns`);
  if (areas && columns && columns.length !== width)
    problems.push(`${where}: columns has ${columns.length} tracks but areas are ${width} wide`);
  const rows = tracksValue(source?.rows, problems, `${where} rows`);
  const gap = gapOf(arrangement.gap, problems, `${where} gap`);
  const rowGap = gapOf(arrangement.rowGap, problems, `${where} rowGap`);
  const columnGap = gapOf(arrangement.columnGap, problems, `${where} columnGap`);
  return {
    columns: shapeOwn ? (columns ?? Array<string>(width).fill(SHARE)) : inherited.columns,
    rows: shapeOwn ? (rows ?? []) : inherited.rows,
    areas: shapeOwn ? areas : inherited.areas,
    rowGap: rowGap ?? gap ?? inherited?.rowGap ?? DEFAULT_GAP,
    columnGap: columnGap ?? gap ?? inherited?.columnGap ?? DEFAULT_GAP,
  };
}

/** The rules of one arrangement, each selector scoped to the grid's own cells. */
function rules(scope: string, arrangement: Resolved, cells: readonly string[]): string[] {
  const grid = [
    `grid-template-columns: ${arrangement.columns.join(' ')};`,
    arrangement.rows.length ? `grid-template-rows: ${arrangement.rows.join(' ')};` : '',
    arrangement.areas
      ? `grid-template-areas: ${arrangement.areas.map((row) => `"${row.join(' ')}"`).join(' ')};`
      : '',
    `row-gap: ${gapValue(arrangement.rowGap)};`,
    `column-gap: ${gapValue(arrangement.columnGap)};`,
  ].filter(Boolean);
  const used = new Set(arrangement.areas?.flat());
  return [
    `${scope} { ${grid.join(' ')} }`,
    ...cells.map((name) => {
      const body = !arrangement.areas
        ? 'grid-area: auto;'
        : used.has(name)
          ? `grid-area: ${name};`
          : 'display: none;';
      return `${scope} > [data-neat-grid-cell="${name}"] { ${body} }`;
    }),
  ];
}

const inContainer = (container: string, condition: string, body: string[]) =>
  `@container ${container} ${condition} {\n${body.map((rule) => `  ${rule}`).join('\n')}\n}`;

/**
 * The stylesheet of one grid: its own arrangement and each layout, every one applying in a width
 * range of its own (the grid's below the smallest `minWidth`, a layout from its `minWidth` to the
 * next one's), so no rule has to undo another's. The grid element is the host's `.cells` child,
 * and the host is the container, named `neat-grid-<id>`, whose width the ranges read. Anything
 * wrong in the input gives `problems` and a stylesheet of one column with every cell in order.
 *
 * @param id scopes every selector and names the container; the grid makes it, of letters, digits,
 *   `_` and `-`, and it is written into the rules unchecked, so it never comes from an app
 * @param own the grid's own arrangement
 * @param layouts the arrangements from given widths, in any order
 * @param cells the names of the cells the grid's children carry
 */
export function gridStyles(
  id: string,
  own: NeatGridArrangement,
  layouts: readonly NeatGridLayout[],
  cells: readonly string[],
): GridStyles {
  const scope = `[data-neat-grid="${id}"] > .cells`;
  const container = `neat-grid-${id}`;
  const problems: string[] = [];

  const bad = cells.find((name) => !NAME.test(name));
  if (bad !== undefined) problems.push(`neatGridCell: "${bad}" is no area name`);

  const ordered = layouts
    .map((layout, index) => ({ layout, index, px: lengthInPx(layout.minWidth) }))
    .filter(({ layout, px }) => {
      if (px === null)
        problems.push(`layouts: minWidth "${String(layout.minWidth)}" is no rem or px length`);
      return px !== null;
    })
    .sort((a, b) => a.px! - b.px!);
  ordered.forEach(({ layout, px }, i) => {
    if (i > 0 && ordered[i - 1].px === px)
      problems.push(`layouts: two layouts start at ${layout.minWidth}`);
  });

  const base = resolve(own, null, problems, 'grid');
  const resolved = ordered.map(({ layout }) =>
    resolve(layout, base, problems, `layout ${layout.minWidth}`),
  );

  if (problems.length > 0) {
    const fallback: Resolved = {
      columns: [SHARE],
      rows: [],
      areas: null,
      rowGap: DEFAULT_GAP,
      columnGap: DEFAULT_GAP,
    };
    const safeCells = cells.filter((name) => NAME.test(name));
    return { css: rules(scope, fallback, safeCells).join('\n'), problems, unshown: [] };
  }

  const arrangements = [base, ...resolved];
  const unshown = arrangements.every((arrangement) => arrangement.areas)
    ? cells.filter((name) => !arrangements.some(({ areas }) => areas!.flat().includes(name)))
    : [];

  if (ordered.length === 0) return { css: rules(scope, base, cells).join('\n'), problems, unshown };

  const parts = [
    inContainer(
      container,
      `not (min-width: ${ordered[0].layout.minWidth})`,
      rules(scope, base, cells),
    ),
    ...ordered.map(({ layout }, i) => {
      const next = ordered[i + 1];
      const from = `(min-width: ${layout.minWidth})`;
      const condition = next ? `${from} and (not (min-width: ${next.layout.minWidth}))` : from;
      return inContainer(container, condition, rules(scope, resolved[i], cells));
    }),
  ];
  return { css: parts.join('\n'), problems, unshown };
}

function lengthInPx(value: string): number | null {
  if (typeof value !== 'string' || !LENGTH.test(value)) return null;
  const n = parseFloat(value);
  return value.endsWith('rem') ? n * PX_PER_REM : n;
}
