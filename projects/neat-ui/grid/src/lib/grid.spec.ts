import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AdoptedSheet } from './adopted-sheet';
import { ADOPT_SHEET, NeatGrid, NeatGridCell } from './grid';
import type { NeatGridLayout } from './grid-model';
import { gridStyles } from './grid-styles';

interface Sheet {
  readonly texts: string[];
  removed: boolean;
}

/** The sheets the grids adopted, each with every text it was given and whether it was removed. */
class Sheets {
  readonly made: Sheet[] = [];
  readonly adopt = (): AdoptedSheet => {
    const sheet: Sheet = { texts: [], removed: false };
    this.made.push(sheet);
    return {
      replace: (css) => sheet.texts.push(css),
      remove: () => (sheet.removed = true),
    };
  };

  /** The sheet of the grid with this id, found by the scope its rules name. */
  of(grid: HTMLElement): Sheet {
    const scope = `[data-neat-grid="${grid.getAttribute('data-neat-grid')}"]`;
    return this.made.find((sheet) => sheet.texts[0]?.includes(scope))!;
  }
}

const WIDE: NeatGridLayout[] = [{ minWidth: '36rem', areas: ['speed voice ttft'] }];

@Component({
  imports: [NeatGrid, NeatGridCell],
  template: `
    <neat-grid gap="4" columnGap="2" [areas]="areas()" [layouts]="layouts()">
      <div neatGridCell="speed">Speed</div>
      <div neatGridCell="voice">Voice</div>
      @if (withTtft()) {
        <div neatGridCell="ttft">TTFT</div>
      }
      <div neatGridCell>Unnamed</div>
      <section>
        <div neatGridCell="inner">Not the grid's own child</div>
      </section>
    </neat-grid>
    @if (second()) {
      <neat-grid columns="2" [rows]="[1, '12rem']"><div>One</div></neat-grid>
    }
  `,
})
class GridHost {
  readonly areas = signal<readonly string[]>(['speed voice', 'ttft ttft']);
  readonly layouts = signal<readonly NeatGridLayout[]>(WIDE);
  readonly withTtft = signal(true);
  readonly second = signal(true);
}

async function render(setup: (host: GridHost) => void = () => undefined) {
  const sheets = new Sheets();
  TestBed.configureTestingModule({ providers: [{ provide: ADOPT_SHEET, useValue: sheets.adopt }] });
  const fixture = TestBed.createComponent(GridHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const grids = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('neat-grid'));
  return { fixture, host: fixture.componentInstance, sheets, grids };
}

describe('NeatGrid', () => {
  it('gives each grid its own id', async () => {
    const { grids } = await render();
    const [first, second] = grids().map((grid) => grid.getAttribute('data-neat-grid'));
    expect(first).toMatch(/^[\w-]+$/);
    expect(second).toMatch(/^[\w-]+$/);
    expect(first).not.toBe(second);
    expect(grids()[0].style.getPropertyValue('container-name')).toBe(`neat-grid-${first}`);
    expect(grids()[1].style.getPropertyValue('container-name')).toBe(`neat-grid-${second}`);
  });

  it('puts its cells in an element of its own', async () => {
    const { grids } = await render();
    const cells = grids()[0].querySelector(':scope > .cells')!;
    expect(cells.querySelector(':scope > [data-neat-grid-cell="speed"]')).not.toBeNull();
  });

  it('names its cells', async () => {
    const { grids } = await render();
    const names = Array.from(grids()[0].querySelectorAll('.cells > div')).map((cell) =>
      cell.getAttribute('data-neat-grid-cell'),
    );
    expect(names).toEqual(['speed', 'voice', 'ttft', null]);
  });

  it('writes the arrangement from its inputs and layouts', async () => {
    const { grids, sheets } = await render();
    const [first, second] = grids().map((grid) => grid.getAttribute('data-neat-grid')!);
    expect(sheets.made).toHaveLength(2);
    expect(sheets.of(grids()[0]).texts.at(-1)).toBe(
      gridStyles(first, { gap: 4, columnGap: 2, areas: ['speed voice', 'ttft ttft'] }, WIDE, [
        'speed',
        'voice',
        'ttft',
      ]).css,
    );
    expect(sheets.of(grids()[1]).texts.at(-1)).toBe(
      gridStyles(second, { columns: 2, rows: [1, '12rem'] }, [], []).css,
    );
  });

  it('writes its sheet anew only when the text changes', async () => {
    const { fixture, host, sheets, grids } = await render();
    const sheet = sheets.of(grids()[0]);
    const writes = sheet.texts.length;
    host.areas.set(['speed voice', 'ttft ttft']);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(sheet.texts).toHaveLength(writes);
    host.layouts.set([]);
    await fixture.whenStable();
    expect(sheet.texts).toHaveLength(writes + 1);
    expect(sheet.texts.at(-1)).not.toContain('@container');
  });

  it('follows its cells as they come and go', async () => {
    const { fixture, host, grids, sheets } = await render();
    const id = grids()[0].getAttribute('data-neat-grid')!;
    host.withTtft.set(false);
    await fixture.whenStable();
    expect(sheets.of(grids()[0]).texts.at(-1)).toBe(
      gridStyles(id, { gap: 4, columnGap: 2, areas: ['speed voice', 'ttft ttft'] }, WIDE, [
        'speed',
        'voice',
      ]).css,
    );
  });

  it('says each problem once in dev mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fixture, host } = await render((h) => h.areas.set(['speed voice', 'ttft']));
    host.layouts.set([...WIDE]);
    await fixture.whenStable();
    host.withTtft.set(false);
    await fixture.whenStable();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toBe('neat-grid: areas: the rows differ in length');
    host.layouts.set([{ minWidth: 'wide', columns: 1 }]);
    await fixture.whenStable();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('says a cell no arrangement shows once in dev mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await render((h) => {
      h.areas.set(['speed voice']);
      h.layouts.set([]);
    });
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      'neat-grid: cell "ttft" is in no arrangement\'s areas, so it never shows',
    ]);
    warn.mockRestore();
  });

  it('removes its sheet when destroyed', async () => {
    const { fixture, host, sheets, grids } = await render();
    const [first, second] = grids().map((grid) => sheets.of(grid));
    host.second.set(false);
    await fixture.whenStable();
    expect([first.removed, second.removed]).toEqual([false, true]);
    fixture.destroy();
    expect(first.removed).toBe(true);
  });
});
