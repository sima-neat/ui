import { type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TwoColumns } from './1-two-columns.example';
import { Areas } from './2-areas.example';
import { Shares } from './3-shares.example';
import { ByWidth } from './4-by-width.example';
import { Nested } from './5-nested.example';
import { RowsShareAHeight } from './6-rows-share-a-height.example';
import { AreasByWidth } from './7-areas-by-width.example';

/** jsdom has no ResizeObserver; these specs check what the examples declare, not sizes. */
class NoopResizeObserver {
  observe = vi.fn();
  disconnect = vi.fn();
}

/**
 * jsdom lays nothing out, so each grid is held to its arrangement by the rules it adopted into the
 * document: the stylesheet whose rules are scoped to the grid's id.
 */
async function render(example: Type<unknown>) {
  const fixture = TestBed.createComponent(example);
  await fixture.whenStable();
  const host = fixture.nativeElement as HTMLElement;
  const grids = Array.from(host.querySelectorAll<HTMLElement>('neat-grid'));
  const rulesOf = (grid: HTMLElement) => {
    const scope = `[data-neat-grid="${grid.getAttribute('data-neat-grid')}"]`;
    const sheet = document.adoptedStyleSheets.find((s) =>
      Array.from(s.cssRules).some((rule) => rule.cssText.includes(scope)),
    );
    return Array.from(sheet?.cssRules ?? [])
      .map((rule) => rule.cssText)
      .join('\n')
      .replace(/\s+/g, ' ');
  };
  const cells = (grid: HTMLElement) =>
    Array.from(grid.querySelectorAll(':scope > .cells > *')).map((cell) =>
      cell.getAttribute('data-neat-grid-cell'),
    );
  return { host, grids, rulesOf, cells };
}

describe('the grid examples', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', NoopResizeObserver));
  afterEach(() => vi.unstubAllGlobals());

  it('two columns: four cards in two equal columns', async () => {
    const { grids, rulesOf, cells } = await render(TwoColumns);
    expect(cells(grids[0])).toHaveLength(4);
    expect(rulesOf(grids[0])).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);');
  });

  it('areas: the chart spans two columns and the board two rows', async () => {
    const { grids, rulesOf, cells } = await render(Areas);
    expect(cells(grids[0])).toEqual(['chart', 'side', 'power', 'temperature']);
    const rules = rulesOf(grids[0]);
    expect(rules).toContain('grid-template-areas: "chart chart side" "power temperature side";');
    expect(rules).toContain('[data-neat-grid-cell="side"] { grid-area: side; }');
  });

  it('shares: two shares, one share and a fixed 12rem', async () => {
    const { grids, rulesOf } = await render(Shares);
    expect(rulesOf(grids[0])).toContain(
      'grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 12rem;',
    );
  });

  it('by width: one column, two from 24rem and four from 40rem', async () => {
    const { host, grids, rulesOf } = await render(ByWidth);
    const rules = rulesOf(grids[0]);
    expect(host.querySelector('.box > neat-grid')).toBe(grids[0]);
    expect(rules).toMatch(
      /not \(min-width: 24rem\) \{ \S+ > \.cells \{ grid-template-columns: minmax\(0, 1fr\);/,
    );
    expect(rules).toMatch(
      /\(min-width: 24rem\) and \(not \(min-width: 40rem\)\) \{ \S+ > \.cells \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/,
    );
    expect(rules).toContain('(min-width: 40rem) { ');
    expect(rules).toContain(Array(4).fill('minmax(0, 1fr)').join(' '));
  });

  it('a nested grid keeps its own arrangement', async () => {
    const { grids, rulesOf } = await render(Nested);
    const [outer, inner] = grids;
    expect(outer.querySelector(':scope > .cells > neat-grid')).toBe(inner);
    const innerId = inner.getAttribute('data-neat-grid');
    const outerId = outer.getAttribute('data-neat-grid');
    const named = (rules: string) =>
      [...rules.matchAll(/data-neat-grid="([^"]+)"/g)].map((m) => m[1]);
    const containers = (rules: string) => [...rules.matchAll(/@container (\S+)/g)].map((m) => m[1]);
    expect(new Set(named(rulesOf(inner)))).toEqual(new Set([innerId]));
    expect(new Set(containers(rulesOf(inner)))).toEqual(new Set([`neat-grid-${innerId}`]));
    expect(new Set(named(rulesOf(outer)))).toEqual(new Set([outerId]));
    expect(rulesOf(outer)).toContain('(min-width: 40rem)');
    expect(rulesOf(inner)).toContain('(min-width: 28rem)');
  });

  it('rows share a height: one share and two shares', async () => {
    const { grids, rulesOf } = await render(RowsShareAHeight);
    expect(rulesOf(grids[0])).toContain('grid-template-rows: minmax(0, 1fr) minmax(0, 2fr);');
  });

  it('areas by width: the board is left out below 32rem, beside the others from it', async () => {
    const { grids, rulesOf, cells } = await render(AreasByWidth);
    expect(cells(grids[0])).toEqual(['chart', 'power', 'board']);
    const rules = rulesOf(grids[0]);
    const split = rules.lastIndexOf('@container');
    const narrow = rules.slice(0, split);
    const wide = rules.slice(split);
    expect(narrow).toContain('grid-template-areas: "chart" "power";');
    expect(narrow).toContain(
      '> [data-neat-grid-cell]:not([data-neat-grid-cell="chart"], ' +
        '[data-neat-grid-cell="power"]) { display: none; }',
    );
    expect(wide).toContain('grid-template-areas: "chart board" "power board";');
    expect(wide).toContain('[data-neat-grid-cell="board"] { grid-area: board; }');
    expect(wide).toContain(
      ':not([data-neat-grid-cell="chart"], [data-neat-grid-cell="board"], ' +
        '[data-neat-grid-cell="power"]) { display: none; }',
    );
  });
});
