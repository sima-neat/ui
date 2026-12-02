import type { NeatGridArrangement, NeatGridLayout } from './grid-model';
import { gridStyles } from './grid-styles';

const SELECTOR = '[data-neat-grid="g1"] > .cells';
const LAYOUT_36 = '@container neat-grid-g1 (min-width: 36rem) {';

function styles(own: NeatGridArrangement, layouts: readonly NeatGridLayout[] = []) {
  const { css, problems, shown } = gridStyles('g1', own, layouts);
  return { css: css.replace(/\s+/g, ' ').trim(), problems, shown };
}

describe('gridStyles', () => {
  it('two equal columns', () => {
    const { css, problems } = styles({ columns: 2 });
    expect(problems).toEqual([]);
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
  });

  it('shares, a fixed track and auto', () => {
    expect(styles({ columns: [2, 1, '12rem', 'auto'] }).css).toContain(
      'grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 12rem auto',
    );
  });

  it('rows take the same tracks', () => {
    expect(styles({ rows: [1, '240px'] }).css).toContain(
      'grid-template-rows: minmax(0, 1fr) 240px',
    );
  });

  it('areas set the columns and the template', () => {
    const { css, problems } = styles({ areas: ['speed voice', 'ttft ttfa'] });
    expect(problems).toEqual([]);
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
    expect(css).toContain('grid-template-areas: "speed voice" "ttft ttfa"');
    for (const name of ['speed', 'voice', 'ttft', 'ttfa'])
      expect(css).toContain(
        `${SELECTOR} > [data-neat-grid-cell="${name}"] { grid-area: ${name}; }`,
      );
  });

  it('a span is a name written twice', () => {
    const { css, problems } = styles({ areas: ['chart chart', 'a b'] });
    expect(problems).toEqual([]);
    expect(css.match(/grid-area: chart;/g)).toHaveLength(1);
    expect(styles({ areas: ['a b', 'c b'] }).problems).toEqual([]);
  });

  it('an empty place names no area', () => {
    const { css } = styles({ areas: ['a .'] });
    expect(css).toContain('grid-template-areas: "a ."');
    expect(css).not.toContain('"."');
    expect(css).not.toContain('grid-area: .');
  });

  it('gaps from the scale', () => {
    const { css } = styles({ gap: 3, rowGap: 6 });
    expect(css).toContain('row-gap: var(--neat-space-6)');
    expect(css).toContain('column-gap: var(--neat-space-3)');
    const plain = styles({ columns: 2 }).css;
    expect(plain).toContain('row-gap: var(--neat-space-3)');
    expect(plain).toContain('column-gap: var(--neat-space-3)');
    expect(styles({ gap: 0 }).css).toContain('row-gap: 0;');
  });

  it('each arrangement applies in its own width range', () => {
    const one = styles({ columns: 1 }, [{ minWidth: '36rem', columns: 2 }]).css;
    expect(one).toContain('@container neat-grid-g1 not (min-width: 36rem)');
    expect(one).toContain('@container neat-grid-g1 (min-width: 36rem)');
    const two = styles({ columns: 1 }, [
      { minWidth: '40rem', columns: 3 },
      { minWidth: '500px', columns: 2 },
    ]).css;
    expect(two).toContain('@container neat-grid-g1 not (min-width: 500px)');
    expect(two).toContain(
      '@container neat-grid-g1 (min-width: 500px) and (not (min-width: 40rem))',
    );
    expect(two).toContain('@container neat-grid-g1 (min-width: 40rem) {');
  });

  it('a grid with no layouts has plain rules', () => {
    expect(styles({ columns: 2 }).css).not.toContain('@container');
  });

  it('a layout with a shape starts the shape anew', () => {
    const { css, problems } = styles({ columns: 3 }, [{ minWidth: '36rem', areas: ['a b'] }]);
    expect(problems).toEqual([]);
    const layout = css.slice(css.indexOf(LAYOUT_36));
    expect(layout).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);');
    expect(layout).not.toContain('1fr) minmax(0, 1fr) minmax(0, 1fr)');
  });

  it("a layout without a shape keeps the grid's", () => {
    const { css } = styles({ columns: 3 }, [{ minWidth: '36rem', gap: 6 }]);
    const layout = css.slice(css.indexOf(LAYOUT_36));
    expect(layout).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)');
  });

  it("a layout keeps the grid's gaps unless it sets its own", () => {
    const { css } = styles({ gap: 4, rowGap: 6 }, [{ minWidth: '36rem', columnGap: 2 }]);
    const layout = css.slice(css.indexOf(LAYOUT_36));
    expect(layout).toContain('row-gap: var(--neat-space-6)');
    expect(layout).toContain('column-gap: var(--neat-space-2)');
    const own = css.slice(0, css.indexOf(LAYOUT_36));
    expect(own).toContain('column-gap: var(--neat-space-4)');
  });

  it('hides every named cell its areas leave out, whatever its name', () => {
    const { css, problems } = styles({ columns: 1 }, [
      { minWidth: '36rem', areas: ['a b', 'a .'] },
    ]);
    expect(problems).toEqual([]);
    const split = css.indexOf(LAYOUT_36);
    const own = css.slice(0, split);
    const layout = css.slice(split);
    expect(layout).toContain(
      `${SELECTOR} > [data-neat-grid-cell]:not([data-neat-grid-cell="a"], ` +
        '[data-neat-grid-cell="b"]) { display: none; }',
    );
    expect(own).not.toContain('display');
    expect(own).not.toContain('grid-area');
  });

  it('areas of empty places alone hide every named cell', () => {
    expect(styles({ areas: ['. .'] }).css).toContain(
      `${SELECTOR} > [data-neat-grid-cell] { display: none; }`,
    );
  });

  it('an arrangement without areas hides nothing and places nothing', () => {
    const { css } = styles({ columns: 2 });
    expect(css).not.toContain('display');
    expect(css).not.toContain('data-neat-grid-cell');
  });

  it('names the areas some arrangement shows, or none when one shows every cell', () => {
    const layouts = [{ minWidth: '36rem', areas: ['a b'] }];
    expect(styles({ areas: ['a', 'c'] }, layouts).shown).toEqual(['a', 'c', 'b']);
    expect(styles({ columns: 1 }, layouts).shown).toBeNull();
    expect(styles({ areas: ['a b', 'c'] }).shown).toBeNull();
  });

  it.each([
    ['a word', 'red'],
    ['an injection', '12rem; } body {'],
    ['a function', 'calc(1px)'],
    ['a negative share', -1],
    ['NaN', NaN],
    ['an empty list', []],
  ])('refuses %s as a track', (_, track) => {
    const tracks = Array.isArray(track) ? track : [track];
    const { css, problems } = styles({ columns: tracks as never });
    expect(problems).toHaveLength(1);
    if (!Array.isArray(track)) expect(css).not.toContain(String(track));
    expect(css).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(css).not.toContain('display');
  });

  it('refuses a minWidth that is no rem or px length', () => {
    const { css, problems } = styles({ columns: 2 }, [{ minWidth: '1em', columns: 1 }]);
    expect(problems).toHaveLength(1);
    expect(css).not.toContain('1em');
    expect(css).not.toContain('@container');
  });

  it('refuses a name that is no identifier', () => {
    expect(styles({ areas: ['a b;'] }).problems).toHaveLength(1);
    expect(styles({ areas: ['a"]'] }).problems).toHaveLength(1);
  });

  it.each([
    'auto',
    'span',
    'inherit',
    'initial',
    'unset',
    'revert',
    'revert-layer',
    'default',
    'Auto',
  ])('refuses the keyword %s as an area name', (name) => {
    const { css, problems } = styles({ areas: [`a ${name}`] });
    expect(problems).toEqual([`grid areas: "${name}" is a CSS keyword, no area name`]);
    expect(css).not.toContain('grid-template-areas');
  });

  it('reports uneven rows', () => {
    expect(styles({ areas: ['a b', 'c'] }).problems).toHaveLength(1);
  });

  it('says which arrangement an area problem comes from', () => {
    expect(styles({ areas: ['a b', 'c'] }).problems).toEqual([
      'grid areas: the rows differ in length',
    ]);
    expect(styles({}, [{ minWidth: '36rem', areas: ['a a', 'a b'] }]).problems).toEqual([
      'layout 36rem areas: "a" is not one rectangle',
    ]);
    expect(styles({}, [{ minWidth: '20rem', areas: [] }]).problems).toEqual([
      'layout 20rem areas: the list is empty',
    ]);
    expect(styles({ areas: ['a b;'] }).problems[0]).toMatch(/^grid areas: "b;" is no area name/);
  });

  it('reports a non-rectangular area', () => {
    expect(styles({ areas: ['a a', 'a b'] }).problems).toHaveLength(1);
    expect(styles({ areas: ['a b a'] }).problems).toHaveLength(1);
  });

  it('reports columns that do not match the areas', () => {
    expect(styles({ columns: 3, areas: ['a b'] }).problems).toHaveLength(1);
    expect(styles({ columns: [1, 2], areas: ['a b'] }).problems).toEqual([]);
  });

  it('reports a gap off the scale', () => {
    expect(styles({ gap: 5 as never }).problems).toHaveLength(1);
  });

  it('reports a duplicate minWidth', () => {
    const { problems } = styles({}, [
      { minWidth: '32rem', columns: 1 },
      { minWidth: '512px', columns: 2 },
    ]);
    expect(problems).toHaveLength(1);
  });

  it("rules reach only the grid's own cells", () => {
    const { css } = styles({ columns: 1 }, [{ minWidth: '36rem', areas: ['a b'] }]);
    // Every prelude before a `{`, whatever it starts with: a rule that leaks fails here.
    const selectors = css
      .split('}')
      .flatMap((chunk) => chunk.split('{').slice(0, -1))
      .map((prelude) => prelude.trim())
      .filter((prelude) => !prelude.startsWith('@container'));
    expect(selectors.length).toBeGreaterThan(4);
    for (const selector of selectors) {
      expect(selector.startsWith(SELECTOR), selector).toBe(true);
      if (selector !== SELECTOR)
        expect(selector.startsWith(`${SELECTOR} > [`), selector).toBe(true);
    }
  });
});
