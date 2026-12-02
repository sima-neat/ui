import { Component, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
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
      gridStyles(first, { gap: 4, columnGap: 2, areas: ['speed voice', 'ttft ttft'] }, WIDE).css,
    );
    expect(sheets.of(grids()[1]).texts.at(-1)).toBe(
      gridStyles(second, { columns: 2, rows: [1, '12rem'] }, []).css,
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

  it('keeps its sheet as cells come and go', async () => {
    const { fixture, host, grids, sheets } = await render();
    const sheet = sheets.of(grids()[0]);
    const writes = sheet.texts.length;
    host.withTtft.set(false);
    await fixture.whenStable();
    host.withTtft.set(true);
    await fixture.whenStable();
    expect(sheet.texts).toHaveLength(writes);
  });

  it('says each problem once in dev mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fixture, host } = await render((h) => h.areas.set(['speed voice', 'ttft']));
    host.layouts.set([...WIDE]);
    await fixture.whenStable();
    host.withTtft.set(false);
    await fixture.whenStable();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toBe('neat-grid: grid areas: the rows differ in length');
    host.layouts.set([{ minWidth: 'wide', columns: 1 }]);
    await fixture.whenStable();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('says a cell no arrangement shows once in dev mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fixture, host } = await render((h) => {
      h.areas.set(['speed voice']);
      h.layouts.set([]);
    });
    host.withTtft.set(false);
    await fixture.whenStable();
    host.withTtft.set(true);
    await fixture.whenStable();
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

/** The rules of a grid's sheet that reach `element`, outside the width ranges they sit in. */
function bodiesFor(text: string, element: Element): string[] {
  return text
    .replace(/@container[^{]*\{/g, '')
    .split('}')
    .map((chunk) => chunk.split('{'))
    .filter((parts) => parts.length === 2 && parts[0].trim() !== '')
    .filter(([selector]) => element.matches(selector.trim()))
    .map(([, body]) => body.trim());
}

/** An app's own part with a grid inside, which its cells reach through its `ng-content`. */
@Component({
  selector: 'neat-test-panel',
  imports: [NeatGrid],
  template: '<neat-grid [areas]="areas()"><ng-content /></neat-grid>',
})
class Panel {
  readonly areas = input.required<readonly string[]>();
}

@Component({
  imports: [Panel, NeatGridCell, NgTemplateOutlet],
  template: `
    <neat-test-panel [areas]="['a b', 'a c']">
      <div neatGridCell="a">Through the panel</div>
      <ng-container>
        <div neatGridCell="b">In a container</div>
      </ng-container>
      <ng-container *ngTemplateOutlet="cell" />
      <div neatGridCell="b">The same name again</div>
      <div neatGridCell="legend">Left out</div>
    </neat-test-panel>
    <ng-template #cell><div neatGridCell="c">From a template</div></ng-template>
  `,
})
class WrappedHost {}

describe('NeatGrid with cells it cannot see in its template', () => {
  async function renderWrapped() {
    const sheets = new Sheets();
    TestBed.configureTestingModule({
      providers: [{ provide: ADOPT_SHEET, useValue: sheets.adopt }],
    });
    const fixture = TestBed.createComponent(WrappedHost);
    await fixture.whenStable();
    const grid: HTMLElement = fixture.nativeElement.querySelector('neat-grid');
    const cells = Array.from(grid.querySelectorAll(':scope > .cells > [data-neat-grid-cell]'));
    return { sheet: sheets.of(grid).texts.at(-1)!, cells };
  }

  it("places a cell re-projected by an app's part, or in a container, in its area", async () => {
    const { sheet, cells } = await renderWrapped();
    expect(cells.map((cell) => cell.getAttribute('data-neat-grid-cell'))).toEqual([
      'a',
      'b',
      'c',
      'b',
      'legend',
    ]);
    expect(cells.map((cell) => bodiesFor(sheet, cell))).toEqual([
      ['grid-area: a;'],
      ['grid-area: b;'],
      ['grid-area: c;'],
      ['grid-area: b;'],
      ['display: none;'],
    ]);
  });

  it('says a cell no arrangement shows, read from the page', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderWrapped();
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      'neat-grid: cell "legend" is in no arrangement\'s areas, so it never shows',
    ]);
    warn.mockRestore();
  });
});
