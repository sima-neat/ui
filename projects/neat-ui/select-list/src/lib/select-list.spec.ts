import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { contrastRatio, type NeatColorScheme, type NeatTone } from '@sima-palette/ui';
import { MIN_FILL_CONTRAST, MIN_NON_TEXT_CONTRAST } from '../../../src/lib/theme/contrast-rules';
import { spartanThemeTokens } from '../../../src/lib/theme/spartan-theme';
import { stateColor } from '../../../src/lib/theme/state-colors';
import {
  type NeatActivateOn,
  NeatColumn,
  NeatSelectList,
  type NeatSelectListGroup,
} from './select-list';

interface Slot {
  readonly id: number;
  readonly name: string;
  readonly state: string;
}

const slot = (id: number, state = 'Idle'): Slot => ({ id, name: `src${id}`, state });
const SLOTS = [slot(1), slot(2, 'Live'), slot(3), slot(4), slot(5)];

@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list
      label="Streaming slots"
      emptyLabel="No slots."
      [items]="items()"
      [trackBy]="byId"
      [activateOn]="activateOn()"
      [(selected)]="selected"
      (activated)="activated.push($event.id)"
    >
      <ng-template neatColumn="name" header="Slot" let-item>{{ item.name }}</ng-template>
      <ng-template neatColumn="state" [header]="stateHeader()" width="6rem" let-item>
        <button type="button" (click)="pressed.push(item.id)">{{ item.state }}</button>
      </ng-template>
    </neat-select-list>
  `,
})
class ListHost {
  readonly items = signal<readonly Slot[]>(SLOTS);
  readonly selected = signal<Slot | null>(null);
  readonly stateHeader = signal('State');
  readonly activateOn = signal<NeatActivateOn>('click');
  readonly activated: number[] = [];
  readonly pressed: number[] = [];
  readonly byId = vi.fn((item: Slot) => item.id);
}

@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list label="Cameras" [items]="[1]" [trackBy]="id">
      <ng-template neatColumn="n" let-n>{{ n }}</ng-template>
    </neat-select-list>
  `,
})
class HeaderlessHost {
  readonly id = (n: number) => n;
}

interface Asset {
  readonly id: number;
  readonly name: string;
  readonly size: string;
}

const ASSETS: readonly Asset[] = [
  { id: 1, name: 'highway.mp4', size: '1.2 GB' },
  { id: 2, name: 'people.mp4', size: '840 MB' },
];

/** A Size column sized to its content and aligned to the end, as numbers read best. */
@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list label="Assets" [checkable]="checkable()" [items]="assets" [trackBy]="byId">
      <ng-template neatColumn="name" header="Name" let-asset>{{ asset.name }}</ng-template>
      <ng-template neatColumn="size" header="Size" width="max-content" align="end" let-asset>{{
        asset.size
      }}</ng-template>
    </neat-select-list>
  `,
})
class AlignedHost {
  readonly assets = ASSETS;
  readonly checkable = signal(false);
  readonly byId = (asset: Asset) => asset.id;
}

interface AssetType {
  readonly id: number;
  readonly name: string;
  /** A type the catalog has no files of: listed, but nothing to check. */
  readonly empty?: boolean;
}

const TYPES: readonly AssetType[] = [
  { id: 1, name: 'Cars' },
  { id: 2, name: 'People' },
  { id: 3, name: 'Drones', empty: true },
  { id: 4, name: 'Boats' },
];

@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list
      label="Asset types"
      checkable
      hint="Press Delete to hide a type."
      [items]="types"
      [trackBy]="byId"
      [canCheck]="hasFiles"
      [(checked)]="checked"
      [activateOn]="activateOn()"
      [(selected)]="selected"
      (activated)="activated.push($event.id)"
    >
      <ng-template neatColumn="name" header="Type" let-type>{{ type.name }}</ng-template>
      <ng-template neatColumn="count" header="Files" width="6rem" let-type>
        <button type="button" (click)="pressed.push(type.id)">{{ type.id * 10 }}</button>
      </ng-template>
    </neat-select-list>
  `,
})
class CheckedHost {
  readonly types = TYPES;
  readonly activateOn = signal<NeatActivateOn>('click');
  readonly checked = signal<readonly number[]>([]);
  readonly selected = signal<AssetType | null>(null);
  readonly activated: number[] = [];
  readonly pressed: number[] = [];
  readonly byId = (type: AssetType) => type.id;
  readonly hasFiles = vi.fn((type: AssetType) => !type.empty);
}

@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    @if (shown()) {
      <neat-select-list label="Streaming slots" [items]="items" [trackBy]="byId">
        <ng-template neatColumn="name" header="Slot" let-item>{{ item.name }}</ng-template>
        <ng-template neatColumn="rate" header="Rate" width="5rem" [hideBelow]="600" let-item
          >30</ng-template
        >
        <ng-template neatColumn="codec" header="Codec" width="6rem" [hideBelow]="800" let-item
          >H.264</ng-template
        >
      </neat-select-list>
    }
  `,
})
class NarrowHost {
  readonly items = SLOTS;
  readonly shown = signal(true);
  readonly byId = (item: Slot) => item.id;
}

interface Device {
  readonly id: number;
  readonly name: string;
  readonly kind: string;
}

/** Items in scan order, kinds interleaved: the list shows them grouped by kind. */
const DEVICES: readonly Device[] = [
  { id: 1, name: 'IMX219', kind: 'camera' },
  { id: 2, name: 'C920 microphone', kind: 'microphone' },
  { id: 3, name: 'Logitech C920', kind: 'camera' },
];

const KINDS: readonly NeatSelectListGroup[] = [
  { key: 'camera', label: 'Cameras · 2' },
  { key: 'microphone', label: 'Microphones · 1' },
  { key: 'lidar', label: 'LiDAR · none found', muted: true },
];

@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list
      label="Devices"
      [items]="items()"
      [trackBy]="byId"
      [groups]="groups()"
      [groupOf]="kindOf"
      [checkable]="checkable()"
      [(checked)]="checked"
      [(selected)]="selected"
      (activated)="activated.push($event.id)"
    >
      <ng-template neatColumn="name" header="Device" let-device>{{ device.name }}</ng-template>
    </neat-select-list>
  `,
})
class GroupedHost {
  readonly items = signal<readonly Device[]>(DEVICES);
  readonly groups = signal<readonly NeatSelectListGroup[] | null>(KINDS);
  readonly selected = signal<Device | null>(null);
  readonly checkable = signal(false);
  readonly checked = signal<readonly number[]>([]);
  readonly activated: number[] = [];
  readonly byId = (device: Device) => device.id;
  readonly kindOf = vi.fn((device: Device) => device.kind);
}

/** A cell with a `data-index` of its own, as a chart or a nested list in a cell may have. */
@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list label="Slots" [items]="items" [trackBy]="byId" [(selected)]="selected">
      <ng-template neatColumn="name" let-item
        ><span [attr.data-index]="items.length - 1 - item.id">{{ item.name }}</span></ng-template
      >
    </neat-select-list>
  `,
})
class CellIndexHost {
  readonly items = SLOTS;
  readonly selected = signal<Slot | null>(null);
  readonly byId = (item: Slot) => item.id;
}

async function renderGrouped(setup: (host: GroupedHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(GroupedHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  const listbox = () => element.querySelector<HTMLElement>('[role="listbox"]')!;
  return {
    fixture,
    host: fixture.componentInstance,
    element,
    listbox,
    groups: () => [...listbox().querySelectorAll<HTMLElement>('[role="group"]')],
    headings: () => [
      ...element.querySelectorAll<HTMLElement>('[data-slot="select-list-group-heading"]'),
    ],
    options: () => [...element.querySelectorAll<HTMLElement>('[role="option"]')],
    /** The names of the rows, in the order the list shows them. */
    names: () => [...element.querySelectorAll<HTMLElement>('[role="option"]')].map(cellTexts),
  };
}

interface TonedSlot extends Slot {
  readonly tone: NeatTone;
}

/** One row per tone, in the order of TONED_SLOTS, and a neutral row first. */
const TONED_SLOTS: readonly TonedSlot[] = (
  ['neutral', 'success', 'warning', 'danger', 'info', 'highlight'] as const
).map((tone, index) => ({ ...slot(index + 1), tone }));

@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list
      label="Streaming slots"
      [checkable]="checkable()"
      [items]="items()"
      [trackBy]="byId"
      [rowTone]="toneOf"
      [(selected)]="selected"
    >
      <ng-template neatColumn="name" header="Slot" let-item>{{ item.name }}</ng-template>
    </neat-select-list>
  `,
})
class TonedHost {
  readonly items = signal<readonly TonedSlot[]>(TONED_SLOTS);
  readonly selected = signal<TonedSlot | null>(null);
  readonly checkable = signal(false);
  readonly byId = (item: TonedSlot) => item.id;
  readonly toneOf = vi.fn((item: TonedSlot) => item.tone);
}

async function renderToned(setup: (host: TonedHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(TonedHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  const options = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
  /** The row of an item's tone. */
  const row = (tone: NeatTone) => options()[TONED_SLOTS.findIndex((item) => item.tone === tone)];
  return { fixture, host: fixture.componentInstance, element, options, row };
}

interface Row6 {
  readonly id: number;
}

/**
 * A checked list of six rows for the check gestures: row 3 has no box (`canCheck` false) and row 5
 * a box that cannot change (`checkBlocked` gives a reason), so a gesture that ticks rows has two
 * to skip.
 */
@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list
      label="Rows"
      checkable
      [items]="items()"
      [trackBy]="byId"
      [canCheck]="canCheck"
      [checkBlocked]="blockedReason"
      [(checked)]="checked"
      [(selected)]="selected"
      (activated)="activated.push($event.id)"
    >
      <ng-template neatColumn="id" header="Row" let-row>{{ row.id }}</ng-template>
      <ng-template neatColumn="action" header="Action" width="6rem" let-row>
        <button type="button" (click)="pressed.push(row.id)">Go {{ row.id }}</button>
      </ng-template>
    </neat-select-list>
  `,
})
class GestureHost {
  readonly items = signal<readonly Row6[]>([1, 2, 3, 4, 5, 6].map((id) => ({ id })));
  readonly checked = signal<readonly number[]>([]);
  readonly selected = signal<Row6 | null>(null);
  readonly activated: number[] = [];
  readonly pressed: number[] = [];
  readonly byId = (row: Row6) => row.id;
  readonly canCheck = (row: Row6) => row.id !== 3;
  readonly blockedReason = (row: Row6): string | null => (row.id === 5 ? 'Not this one.' : null);
}

/**
 * A ResizeObserver whose callbacks the spec calls, with the list's width: jsdom lays nothing out.
 * `instances` holds every observer made, newest last.
 */
/** The reason a capped list gives for a row that cannot be ticked while the cap is reached. */
const AT_CAP = 'At most 2 types can be compared.';

/** A checked list with a cap, as a run comparison has: at the cap, an unticked row is blocked. */
@Component({
  imports: [NeatSelectList, NeatColumn],
  template: `
    <neat-select-list
      label="Asset types"
      [checkable]="checkable()"
      [items]="types"
      [trackBy]="byId"
      [canCheck]="hasFiles"
      [checkBlocked]="atCap"
      [(checked)]="checked"
      [(selected)]="selected"
      (activated)="activated.push($event.id)"
    >
      <ng-template neatColumn="name" header="Type" let-type>{{ type.name }}</ng-template>
    </neat-select-list>
  `,
})
class CappedHost {
  readonly types = TYPES;
  readonly checkable = signal(true);
  readonly checked = signal<readonly number[]>([1, 2]);
  readonly selected = signal<AssetType | null>(null);
  readonly activated: number[] = [];
  readonly byId = (type: AssetType) => type.id;
  readonly hasFiles = (type: AssetType) => !type.empty;
  readonly atCap = vi.fn((type: AssetType): string | null =>
    this.checked().length >= 2 && !this.checked().includes(type.id) ? AT_CAP : null,
  );
}

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly observed: Element[] = [];
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(element: Element): void {
    this.observed.push(element);
  }

  disconnect(): void {
    this.disconnected = true;
  }

  /** Reports the observed element at `width` CSS pixels. */
  resize(width: number): void {
    const entry = { contentRect: { width } } as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
}

/** The elements the list asked to bring into view, in order. */
let scrolled: HTMLElement[];

beforeEach(() => {
  scrolled = [];
  // The list scrolls its own area and never calls scrollIntoView, which would move the page too.
  Element.prototype.scrollIntoView = vi.fn();
  const proto = NeatSelectList.prototype as unknown as {
    reveal(element: HTMLElement | null): void;
  };
  const reveal = proto.reveal;
  vi.spyOn(proto, 'reveal').mockImplementation(function (this: unknown, element) {
    if (element) scrolled.push(element);
    return reveal.call(this, element);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

async function render(setup: (host: ListHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(ListHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  return {
    fixture,
    host: fixture.componentInstance,
    element,
    list: element.querySelector<HTMLElement>('neat-select-list')!,
    listbox: () => element.querySelector<HTMLElement>('[role="listbox"]')!,
    options: () => [...element.querySelectorAll<HTMLElement>('[role="option"]')],
    header: () => element.querySelector<HTMLElement>('[data-slot="select-list-header"]'),
    scroller: () => element.querySelector<HTMLElement>('neat-select-list .overflow-y-auto')!,
    selectedNames: () =>
      [...element.querySelectorAll<HTMLElement>('[role="option"][aria-selected="true"]')].map(
        cellTexts,
      ),
  };
}

/** A row’s cells’ texts, joined by a space. */
function cellTexts(element: Element): string {
  return [...element.children].map((cell) => cell.textContent!.trim()).join(' ');
}

function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe('NeatSelectList', () => {
  describe('structure', () => {
    it('is a listbox named by label, with one option per item and the column templates in its cells', async () => {
      const { listbox, options } = await render();

      expect(listbox().getAttribute('aria-label')).toBe('Streaming slots');
      expect(options()).toHaveLength(5);
      expect(options()[1].textContent).toContain('src2');
      expect(options()[1].querySelector('button')!.textContent).toBe('Live');
    });

    it('lays each row out on the columns’ widths, the first filling what is left', async () => {
      const { list, options } = await render();

      expect(list.style.getPropertyValue('--neat-select-list-columns')).toBe('1fr 6rem');
      expect(options()[0].children).toHaveLength(2);
    });

    it('shows a header row from the columns’ headers, hidden from assistive technology', async () => {
      const { element } = await render();

      const header = element.querySelector<HTMLElement>('[data-slot="select-list-header"]')!;
      expect(cellTexts(header)).toBe('Slot State');
      expect(header.getAttribute('aria-hidden')).toBe('true');
      expect(element.querySelector('[role="listbox"] [data-slot="select-list-header"]')).toBeNull();
    });

    it('has no header row when no column has a header', async () => {
      const fixture = TestBed.createComponent(HeaderlessHost);
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector('[role="option"]')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('[data-slot="select-list-header"]')).toBeNull();
    });

    it('says why it is empty, and keeps the (empty) listbox so focus has somewhere to stay', async () => {
      const { fixture, host, element, listbox } = await render();

      host.items.set([]);
      await fixture.whenStable();

      expect(listbox().querySelectorAll('[role="option"]')).toHaveLength(0);
      const message = element.querySelector<HTMLElement>('[data-slot="select-list-empty"]')!;
      expect(message.textContent!.trim()).toBe('No slots.');
      expect(listbox().getAttribute('aria-describedby')).toBe(message.id);
    });
  });

  describe('one grid', () => {
    /** The classes that put an element on every track of the one grid, laid out on its tracks. */
    const ON_THE_GRID = ['col-span-full', 'grid', 'grid-cols-subgrid'];

    it('lays the header line and every row on one grid: each spans all tracks on grid-cols-subgrid', async () => {
      const { header, listbox, options, scroller } = await render();

      // jsdom has no layout: the structure is what makes a content-sized track fit the widest of
      // the heading and the cells, since every line sizes the same tracks.
      const grid = scroller().querySelector<HTMLElement>('[data-slot="select-list-grid"]')!;
      expect([...grid.classList]).toEqual(
        expect.arrayContaining(['grid', 'grid-cols-(--neat-select-list-columns)']),
      );
      expect(header()!.parentElement).toBe(grid);
      expect(listbox().parentElement).toBe(grid);
      for (const line of [header()!, listbox(), ...options()]) {
        expect([...line.classList], line.getAttribute('role') ?? 'header').toEqual(
          expect.arrayContaining(ON_THE_GRID),
        );
        // No line has tracks of its own, which would size apart from the others.
        expect(line.classList).not.toContain('grid-cols-(--neat-select-list-columns)');
      }
      expect(options().every((option) => option.parentElement === listbox())).toBe(true);
    });

    it('keeps the full width of a fixed edge track for its cells: each line’s inline margins cancel its border and padding', async () => {
      const fixture = TestBed.createComponent(CheckedHost);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;

      // A subgrid's margin, border and padding at an edge become margin on the cells in that edge's
      // track, so uncanceled they would leave the 1rem box track 2px for the box (jsdom has no
      // layout, so the classes are what holds it). The grid's padding makes the room.
      const grid = element.querySelector('[data-slot="select-list-grid"]')!;
      expect([...grid.classList]).toEqual(
        expect.arrayContaining(['ps-[calc(var(--neat-space-3)+2px)]', 'pe-(--neat-space-3)']),
      );
      const lines = [
        element.querySelector('[data-slot="select-list-header"]')!,
        ...element.querySelectorAll('[role="option"]'),
      ];
      for (const line of lines) {
        expect([...line.classList]).toEqual(
          expect.arrayContaining([
            '-ms-[calc(var(--neat-space-3)+2px)]',
            'border-s-2',
            'px-(--neat-space-3)',
            '-me-(--neat-space-3)',
          ]),
        );
      }
    });

    it('places the empty note across every track of the one grid', async () => {
      const { fixture, host, element, scroller } = await render();

      host.items.set([]);
      await fixture.whenStable();

      const note = element.querySelector<HTMLElement>('[data-slot="select-list-empty"]')!;
      expect(note.parentElement).toBe(scroller().querySelector('[data-slot="select-list-grid"]'));
      expect(note.classList).toContain('col-span-full');
      // The grid's padding is the inset the header labels and the cells have; a padding of the
      // note's own on top would set its text in from theirs.
      const inline = [...note.classList].filter((name) => /^(px|ps|pe|pl|pr|mx|ms|me)-/.test(name));
      expect(inline).toEqual([]);
    });

    it('keeps the header inside the scrolling area, sticky at its top, filled with --neat-surface and aria-hidden', async () => {
      const { header, scroller } = await render();

      expect(scroller().contains(header())).toBe(true);
      expect([...header()!.classList]).toEqual(
        expect.arrayContaining(['sticky', 'top-0', 'bg-(--neat-surface)']),
      );
      expect(header()!.getAttribute('aria-hidden')).toBe('true');
      // One scrolling area, so no scrollbar gutter has to be matched between two.
      expect(scroller().className).not.toContain('scrollbar-gutter');
    });

    it('keeps a row scrolled into view at the top out from under the header: the area’s top padding is the header’s height', async () => {
      const { header, scroller } = await render();

      // ArrowUp and Home scroll the row to the area's top edge (`block: 'nearest'`), which the
      // sticky header covers; scroll padding of its height stops the scroll below it.
      expect(header()!.classList).toContain('h-7');
      expect(scroller().classList).toContain('scroll-pt-7');

      const fixture = TestBed.createComponent(HeaderlessHost);
      await fixture.whenStable();
      const headerless = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
        'neat-select-list .overflow-y-auto',
      )!;
      expect(headerless.classList).not.toContain('scroll-pt-7');
    });

    it('is the containing block of what the rows position, so a row scrolled out of the list takes it along', async () => {
      const { scroller } = await render();

      // A row's visually hidden text (the file browser's "Folder") is absolutely positioned. Were
      // the area not positioned, its containing block would be the list's box, outside the
      // scrolling area, and a row scrolled past the bottom would make the page scroll.
      expect(scroller().classList).toContain('relative');
    });

    it('stacks the header over what the rows draw, and the focus ring over the header', async () => {
      const { list, header, scroller } = await render();

      // A positioned element in a cell (a chip, a badge) would paint over a sticky header in
      // document order; the header's z-index, kept inside the area by its isolation, puts it on
      // top.
      expect(header()!.classList).toContain('z-1');
      expect(scroller().classList).toContain('isolate');
      // A child layer such as the sticky header paints over an outline of the area or of the list,
      // so the ring is drawn by the list's own pseudo-element, which comes after the area.
      expect([...list.classList]).toEqual(
        expect.arrayContaining([
          'relative',
          'after:pointer-events-none',
          'after:absolute',
          'after:inset-0',
          'has-[[role=listbox]:focus-visible]:after:outline-2',
          'has-[[role=listbox]:focus-visible]:after:-outline-offset-2',
          'has-[[role=listbox]:focus-visible]:after:outline-ring',
        ]),
      );
    });
  });

  describe('column alignment', () => {
    async function renderAligned(setup: (host: AlignedHost) => void = () => undefined) {
      const fixture = TestBed.createComponent(AlignedHost);
      setup(fixture.componentInstance);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      const header = element.querySelector<HTMLElement>('[data-slot="select-list-header"]')!;
      const options = [...element.querySelectorAll<HTMLElement>('[role="option"]')];
      return { element, header, options };
    }

    it('an end-aligned column aligns its header label and its cells to the end', async () => {
      const { element, header, options } = await renderAligned();

      expect(
        element
          .querySelector<HTMLElement>('neat-select-list')!
          .style.getPropertyValue('--neat-select-list-columns'),
      ).toBe('1fr max-content');
      const [nameLabel, sizeLabel] = [...header.children];
      expect(sizeLabel.textContent!.trim()).toBe('Size');
      expect(sizeLabel.classList).toContain('text-end');
      expect(nameLabel.classList).not.toContain('text-end');
      for (const option of options) {
        const [name, size] = [...option.children];
        expect(size.classList).toContain('text-end');
        expect(name.classList).not.toContain('text-end');
      }
    });

    it('aligns the same cells to the end in checked mode, after the box’s column', async () => {
      const { header, options } = await renderAligned((host) => host.checkable.set(true));

      expect([...header.children].map((label) => label.classList.contains('text-end'))).toEqual([
        false,
        false,
        true,
      ]);
      for (const option of options) {
        expect([...option.children].map((cell) => cell.classList.contains('text-end'))).toEqual([
          false,
          false,
          true,
        ]);
      }
    });
  });

  describe('selection', () => {
    it('marks the selected item’s row aria-selected and names it as the listbox’s active descendant', async () => {
      const { host, fixture, options, listbox, selectedNames } = await render();
      expect(selectedNames()).toEqual([]);
      expect(listbox().hasAttribute('aria-activedescendant')).toBe(false);

      host.selected.set(SLOTS[2]);
      await fixture.whenStable();

      expect(selectedNames()).toEqual(['src3 Idle']);
      expect(listbox().getAttribute('aria-activedescendant')).toBe(options()[2].id);
      expect(options().map((o) => o.getAttribute('aria-selected'))).toEqual([
        'false',
        'false',
        'true',
        'false',
        'false',
      ]);
    });

    it('marks the selected row active, which draws its look, and offers no boxes and no multiple selection', async () => {
      const { host, fixture, options, listbox, element } = await render();

      host.selected.set(SLOTS[1]);
      await fixture.whenStable();

      expect(options().map((o) => o.hasAttribute('data-active'))).toEqual([
        false,
        true,
        false,
        false,
        false,
      ]);
      expect(listbox().hasAttribute('aria-multiselectable')).toBe(false);
      expect(element.querySelector('[data-slot="select-list-check"]')).toBeNull();
    });

    it('selects a row on click and tells activated, but not for a click on a control in the row', async () => {
      const { host, fixture, options } = await render();

      options()[3].click();
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[3]);
      expect(host.activated).toEqual([4]);

      options()[1].querySelector('button')!.click();
      await fixture.whenStable();
      expect(host.pressed).toEqual([2]);
      expect(host.selected()).toBe(SLOTS[3]);
      expect(host.activated).toEqual([4]);
    });

    it('follows an item by its key when the list is replaced by new objects', async () => {
      const { host, fixture, options, selectedNames } = await render();
      host.selected.set(SLOTS[1]);
      await fixture.whenStable();
      const before = options()[1];

      host.items.set([slot(1), slot(2, 'Stopping'), slot(3), slot(4), slot(5)]);
      await fixture.whenStable();

      expect(options()[1]).toBe(before);
      expect(selectedNames()).toEqual(['src2 Stopping']);
      expect(options()[1].querySelector('button')!.textContent).toBe('Stopping');
    });

    it('selects nothing visible when the selected item is no longer in the list', async () => {
      const { host, fixture, selectedNames, listbox } = await render();
      host.selected.set(SLOTS[4]);
      await fixture.whenStable();

      host.items.set(SLOTS.slice(0, 3));
      await fixture.whenStable();

      expect(selectedNames()).toEqual([]);
      expect(listbox().hasAttribute('aria-activedescendant')).toBe(false);
    });
  });

  describe('keyboard', () => {
    it('is one tab stop: the listbox, which holds the focus while the arrow keys move the selection', async () => {
      const { listbox, options } = await render();

      expect(listbox().tabIndex).toBe(0);
      expect(options().every((o) => o.tabIndex === -1 || !o.hasAttribute('tabindex'))).toBe(true);
    });

    it('moves the selection with arrow keys and Home/End and scrolls it into view', async () => {
      const { host, fixture, listbox, options } = await render();
      host.selected.set(SLOTS[1]);
      await fixture.whenStable();
      scrolled.length = 0;

      expect(press(listbox(), 'ArrowDown').defaultPrevented).toBe(true);
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[2]);
      expect(scrolled.at(-1)).toBe(options()[2]);
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();

      press(listbox(), 'ArrowUp');
      press(listbox(), 'ArrowUp');
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[0]);
      expect(scrolled.at(-1)).toBe(options()[0]);

      press(listbox(), 'End');
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[4]);
      expect(scrolled.at(-1)).toBe(options()[4]);
      expect(listbox().getAttribute('aria-activedescendant')).toBe(options()[4].id);

      press(listbox(), 'Home');
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[0]);
      expect(scrolled.at(-1)).toBe(options()[0]);
    });

    it('stops at the ends instead of wrapping', async () => {
      const { host, fixture, listbox } = await render();
      host.selected.set(SLOTS[4]);
      await fixture.whenStable();

      press(listbox(), 'ArrowDown');
      expect(host.selected()).toBe(SLOTS[4]);

      press(listbox(), 'Home');
      press(listbox(), 'ArrowUp');
      expect(host.selected()).toBe(SLOTS[0]);
    });

    it('starts from the ends when nothing is selected: Down picks the first, Up the last', async () => {
      const { host, fixture, listbox } = await render();

      press(listbox(), 'ArrowDown');
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[0]);

      host.selected.set(null);
      await fixture.whenStable();
      press(listbox(), 'ArrowUp');
      expect(host.selected()).toBe(SLOTS[4]);
    });

    it('does not scroll again to a selected row that only moved when the list was replaced', async () => {
      const { host, fixture } = await render();
      host.selected.set(SLOTS[3]);
      await fixture.whenStable();
      scrolled.length = 0;

      host.items.set([slot(9), ...SLOTS]);
      await fixture.whenStable();

      expect(scrolled).toEqual([]);
    });

    it('scrolls to a selection that was set before its item arrived', async () => {
      const { host, fixture, options } = await render((host) => {
        host.items.set([]);
        host.selected.set(SLOTS[3]);
      });
      scrolled.length = 0;

      host.items.set(SLOTS);
      await fixture.whenStable();

      expect(scrolled).toEqual([options()[3]]);
    });

    it('also scrolls a selection the app sets into view', async () => {
      const { host, fixture, options } = await render();
      scrolled.length = 0;

      host.selected.set(SLOTS[3]);
      await fixture.whenStable();

      expect(scrolled).toEqual([options()[3]]);
    });

    it('tells activated on Enter for the selected row, and on nothing when none is selected', async () => {
      const { host, fixture, listbox } = await render();

      expect(press(listbox(), 'Enter').defaultPrevented).toBe(false);
      expect(host.activated).toEqual([]);

      host.selected.set(SLOTS[2]);
      await fixture.whenStable();
      expect(press(listbox(), 'Enter').defaultPrevented).toBe(true);
      expect(host.activated).toEqual([3]);
    });

    it('leaves the keys of a control in a cell to the control', async () => {
      const { host, fixture, options } = await render();
      host.selected.set(SLOTS[1]);
      await fixture.whenStable();
      const button = options()[1].querySelector('button')!;

      for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter']) {
        expect(press(button, key).defaultPrevented, key).toBe(false);
      }
      expect(host.selected()).toBe(SLOTS[1]);
      expect(host.activated).toEqual([]);
    });

    it('keeps Space from scrolling the area, and does nothing else with it', async () => {
      const { host, fixture, listbox } = await render();
      host.selected.set(SLOTS[1]);
      await fixture.whenStable();

      expect(press(listbox(), ' ').defaultPrevented).toBe(true);
      expect(host.selected()).toBe(SLOTS[1]);
      expect(host.activated).toEqual([]);

      const button = fixture.nativeElement.querySelector('button') as HTMLElement;
      expect(press(button, ' ').defaultPrevented).toBe(false);
    });

    it('ignores arrow keys with a modifier, which belong to the browser and the system', async () => {
      const { host, listbox } = await render();

      for (const modifier of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey']) {
        press(listbox(), 'ArrowDown', { [modifier]: true });
      }

      expect(host.selected()).toBeNull();
    });

    it('does nothing on an empty list', async () => {
      const { fixture, host, listbox } = await render();
      host.items.set([]);
      await fixture.whenStable();

      expect(press(listbox(), 'ArrowDown').defaultPrevented).toBe(false);
      expect(press(listbox(), 'End').defaultPrevented).toBe(false);
      expect(host.selected()).toBeNull();
    });

    it('focus() puts the focus on the listbox', async () => {
      const { fixture, listbox } = await render();
      document.body.append(fixture.nativeElement);
      const list = fixture.debugElement.children[0].componentInstance as NeatSelectList<Slot>;

      list.focus();

      expect(document.activeElement).toBe(listbox());
      fixture.nativeElement.remove();
    });
  });

  describe('scrolling back', () => {
    const listOf = (fixture: { debugElement: { children: { componentInstance: unknown }[] } }) =>
      fixture.debugElement.children[0].componentInstance as NeatSelectList<Slot>;

    it('resetScroll returns the scrolling area to the top', async () => {
      const { fixture, list } = await render();
      const scroller = list.querySelector<HTMLElement>('.overflow-y-auto')!;
      scroller.scrollTop = 120;
      expect(scroller.scrollTop).toBe(120);

      listOf(fixture).resetScroll();

      expect(scroller.scrollTop).toBe(0);
    });

    it('resetScroll then brings the selected row into view, wherever it is', async () => {
      const { fixture, host, options } = await render();
      host.selected.set(SLOTS[3]);
      await fixture.whenStable();
      scrolled.length = 0;

      listOf(fixture).resetScroll();

      expect(scrolled).toEqual([options()[3]]);
    });

    it('resetScroll leaves nothing to reveal when no row is selected', async () => {
      const { fixture } = await render();
      scrolled.length = 0;

      listOf(fixture).resetScroll();

      expect(scrolled).toEqual([]);
    });
  });

  describe('revealing the selected row', () => {
    const HEADER = 28;
    const ROW = 36;
    const VIEW = 108;
    const boxes = new Map<string, PropertyDescriptor | undefined>();

    /**
     * jsdom lays nothing out: a row sits at the header's height plus its index times ROW, and the
     * scroller shows VIEW pixels. A group's heading sits where the test puts it, in `headingTop`.
     */
    let headingTop = 0;
    beforeEach(() => {
      const element = HTMLElement.prototype;
      for (const name of ['offsetTop', 'offsetHeight', 'clientHeight']) {
        boxes.set(name, Object.getOwnPropertyDescriptor(element, name));
      }
      const define = (name: string, value: (el: HTMLElement) => number) =>
        Object.defineProperty(element, name, {
          configurable: true,
          get(this: HTMLElement) {
            return value(this);
          },
        });
      define('offsetTop', (el) =>
        el.matches('[data-slot="select-list-group-heading"]')
          ? headingTop
          : HEADER + ROW * Number(el.getAttribute('data-index') ?? 0),
      );
      define('offsetHeight', (el) =>
        el.matches('[data-slot="select-list-header"]') ? HEADER : ROW,
      );
      define('clientHeight', () => VIEW);
    });
    afterEach(() => {
      for (const [name, descriptor] of boxes) {
        if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
        else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
      }
    });

    it('scrolls only the list’s own area to a row selected on first render, never the page', async () => {
      const { scroller } = await render((host) => host.selected.set(SLOTS[3]));

      // Row 3 spans 136…172; the view ends at 108, so the row's bottom meets the view's.
      expect(scroller().scrollTop).toBe(64);
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });

    it('scrolls up to a row above the view, below the sticky header, and down to one below it', async () => {
      const { host, fixture, scroller } = await render((host) => host.selected.set(SLOTS[3]));

      host.selected.set(SLOTS[4]);
      await fixture.whenStable();
      expect(scroller().scrollTop).toBe(100);

      host.selected.set(SLOTS[0]);
      await fixture.whenStable();
      // Row 0 starts at 28, the header's height: its top lies just under the header.
      expect(scroller().scrollTop).toBe(0);
    });

    it('leaves the scroll position alone for a row inside the view', async () => {
      const { host, fixture, scroller } = await render((host) => host.selected.set(SLOTS[3]));

      host.selected.set(SLOTS[2]);
      await fixture.whenStable();

      expect(scroller().scrollTop).toBe(64);
    });

    it('brings a group’s heading into view with its first row', async () => {
      const { fixture, host, element } = await renderGrouped();
      headingTop = 70;
      const scroller = element.querySelector<HTMLElement>('neat-select-list .overflow-y-auto')!;
      scroller.scrollTop = 300;

      host.selected.set(DEVICES[1]);
      await fixture.whenStable();

      // The microphone is the second group's first row (top 100); its heading, above it, comes
      // into view below the sticky header too.
      expect(scroller.scrollTop).toBe(70 - HEADER);
    });
  });

  describe('activating on a double click', () => {
    const doubleClick = (target: HTMLElement) => {
      for (const detail of [1, 2]) {
        target.dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail }),
        );
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
      }
      target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
    };

    it('selects on a click and emits nothing, and emits once on the double click', async () => {
      const { host, fixture, options } = await render((host) =>
        host.activateOn.set('double-click'),
      );

      options()[1].click();
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[1]);
      expect(host.activated).toEqual([]);

      options()[2].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await fixture.whenStable();
      expect(host.activated).toEqual([3]);
    });

    it('emits on Enter in both modes', async () => {
      const { host, fixture, listbox } = await render((host) => host.selected.set(SLOTS[0]));

      press(listbox(), 'Enter');
      host.activateOn.set('double-click');
      await fixture.whenStable();
      press(listbox(), 'Enter');

      expect(host.activated).toEqual([1, 1]);
    });

    it('does not select the text of a row on the second press of a double click', async () => {
      const { options } = await render((host) => host.activateOn.set('double-click'));
      const press = (detail: number) => {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail });
        options()[0].dispatchEvent(event);
        return event.defaultPrevented;
      };

      expect(press(1)).toBe(false);
      expect(press(2)).toBe(true);
    });

    it('leaves a control in a cell its own double click', async () => {
      const { host, fixture, element } = await render((host) =>
        host.activateOn.set('double-click'),
      );

      element.querySelector('button')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await fixture.whenStable();

      expect(host.activated).toEqual([]);
    });

    it('activates nothing on a double click with Ctrl or Shift held', async () => {
      const { host, options } = await render((host) => host.activateOn.set('double-click'));

      options()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true, ctrlKey: true }));
      options()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true, shiftKey: true }));

      expect(host.activated).toEqual([]);
    });

    describe('in checked mode', () => {
      async function renderChecked() {
        const fixture = TestBed.createComponent(CheckedHost);
        fixture.componentInstance.activateOn.set('double-click');
        await fixture.whenStable();
        const options = () => [
          ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
            '[role="option"]',
          ),
        ];
        return { fixture, host: fixture.componentInstance, options };
      }

      it('checks the selected row on a second separate click, and unchecks it on the next', async () => {
        const { host, fixture, options } = await renderChecked();
        const first = options()[0];
        first.click();
        await fixture.whenStable();
        expect(host.checked()).toEqual([]);

        first.click();
        await fixture.whenStable();
        expect(host.checked()).toEqual([host.types[0].id]);
        expect(host.activated).toEqual([]);

        first.click();
        await fixture.whenStable();
        expect(host.checked()).toEqual([]);
      });

      it('never checks on the second click of a double click, and a dblclick activates once', async () => {
        const { host, fixture, options } = await renderChecked();
        const first = options()[0];
        first.click();
        await fixture.whenStable();

        first.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
        await fixture.whenStable();
        expect(host.checked()).toEqual([]);

        first.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
        await fixture.whenStable();
        expect(host.activated).toEqual([host.types[0].id]);
      });

      it('checks nothing on a double click on a row that is not selected yet', async () => {
        const { host, fixture, options } = await renderChecked();

        doubleClick(options()[1]);
        await fixture.whenStable();

        expect(host.checked()).toEqual([]);
        expect(host.activated).toEqual([host.types[1].id]);
      });

      it('toggles on a double click on the box and activates nothing', async () => {
        const { host, fixture, options } = await renderChecked();
        const box = options()[0].querySelector<HTMLElement>('[data-slot="select-list-check"]')!;

        box.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        box.click();
        await fixture.whenStable();

        expect(host.activated).toEqual([]);
        expect(host.checked()).toEqual([host.types[0].id]);
      });
    });
  });

  describe('description', () => {
    it('hint describes the listbox, with the empty message, and is not shown', async () => {
      @Component({
        imports: [NeatSelectList, NeatColumn],
        template: `
          <neat-select-list
            label="Files"
            hint="Press Delete to remove a slot."
            emptyLabel="None."
            [items]="[]"
            [trackBy]="id"
          >
            <ng-template neatColumn="n" let-n>{{ n }}</ng-template>
          </neat-select-list>
        `,
      })
      class HintHost {
        readonly id = (n: number) => n;
      }
      const fixture = TestBed.createComponent(HintHost);
      await fixture.whenStable();
      const el: HTMLElement = fixture.nativeElement;
      const ids = el
        .querySelector('[role="listbox"]')!
        .getAttribute('aria-describedby')!
        .split(' ');

      expect(ids.map((id) => el.querySelector(`#${id}`)!.textContent!.trim())).toEqual([
        'None.',
        'Press Delete to remove a slot.',
      ]);
      expect(el.querySelector(`#${ids[1]}`)!.classList).toContain('sr-only');
    });

    it('has no description by default', async () => {
      const { listbox } = await render();
      expect(listbox().hasAttribute('aria-describedby')).toBe(false);
    });
  });

  describe('a long list', () => {
    const files = Array.from({ length: 1000 }, (_, index) => slot(index + 1));

    it('derives each row’s key once per list, not once per change detection or selection change', async () => {
      const { fixture, host, listbox, options } = await render((host) => host.items.set(files));
      expect(options()).toHaveLength(1000);
      expect(host.byId).toHaveBeenCalledTimes(1000);
      host.byId.mockClear();

      press(listbox(), 'ArrowDown');
      press(listbox(), 'ArrowDown');
      press(listbox(), 'End');
      await fixture.whenStable();
      fixture.detectChanges();

      // The selected item’s key is read; the other 999 rows’ are not.
      expect(host.byId.mock.calls.length).toBeLessThanOrEqual(3);
      expect(host.selected()).toBe(files[999]);
    });

    it('reads its columns a few times per render, not once per row', async () => {
      const { fixture, host, options } = await render();
      // The columns come from a content query, and each row is a view of a column template, so
      // every row added marks the query changed: a read of the columns after it collects them
      // anew, walking every row. Read once per row, a thousand rows took a thousand collections of
      // up to a thousand rows each.
      const list = fixture.debugElement.query(By.directive(NeatSelectList)).componentInstance as {
        visibleColumns: () => readonly NeatColumn[];
      };
      const columns = list.visibleColumns;
      let reads = 0;
      Object.defineProperty(list, 'visibleColumns', {
        value: Object.assign(() => (reads++, columns()), columns),
      });

      host.items.set(files);
      await fixture.whenStable();

      expect(options()).toHaveLength(1000);
      expect(reads).toBeGreaterThan(0);
      expect(reads).toBeLessThanOrEqual(10);
    });

    it('keeps the rows and their cells when only the selection changes', async () => {
      const { fixture, host, listbox, options } = await render((host) => host.items.set(files));
      const before = options();

      press(listbox(), 'ArrowDown');
      await fixture.whenStable();

      expect(options().every((option, index) => option === before[index])).toBe(true);
      expect(host.selected()).toBe(files[0]);
    });
  });

  describe('columns that hide when narrow', () => {
    let width = 0;

    beforeEach(() => {
      FakeResizeObserver.instances = [];
      vi.stubGlobal('ResizeObserver', FakeResizeObserver);
      width = 0;
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        () => ({ width }) as DOMRect,
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    async function renderNarrow(initialWidth: number) {
      width = initialWidth;
      const fixture = TestBed.createComponent(NarrowHost);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      const list = () => element.querySelector<HTMLElement>('neat-select-list')!;
      return {
        fixture,
        list,
        header: () => element.querySelector<HTMLElement>('[data-slot="select-list-header"]')!,
        headers: () => cellTexts(element.querySelector('[data-slot="select-list-header"]')!),
        firstRow: () => cellTexts(element.querySelector('[role="option"]')!),
        tracks: () => list().style.getPropertyValue('--neat-select-list-columns'),
        async resize(to: number) {
          width = to;
          FakeResizeObserver.instances.at(-1)!.resize(to);
          await fixture.whenStable();
        },
      };
    }

    it('shows every column while the list is at least as wide as each one’s hideBelow', async () => {
      const { headers, firstRow, tracks } = await renderNarrow(900);

      expect(headers()).toBe('Slot Rate Codec');
      expect(firstRow()).toBe('src1 30 H.264');
      expect(tracks()).toBe('1fr 5rem 6rem');
    });

    it('takes a column and its header out of the layout below its hideBelow, and back above it', async () => {
      const { headers, firstRow, tracks, resize } = await renderNarrow(900);

      await resize(799);
      expect(headers()).toBe('Slot Rate');
      expect(firstRow()).toBe('src1 30');
      expect(tracks()).toBe('1fr 5rem');

      await resize(599);
      expect(headers()).toBe('Slot');
      expect(tracks()).toBe('1fr');

      await resize(800);
      expect(headers()).toBe('Slot Rate Codec');
      expect(tracks()).toBe('1fr 5rem 6rem');
    });

    it('hideBelow still removes a column and its header from the one grid', async () => {
      const { fixture, header, tracks, resize } = await renderNarrow(900);

      await resize(799);

      // The heading, every row and the tracks lose the same column, so the rest stay aligned.
      expect(tracks()).toBe('1fr 5rem');
      expect(header().children).toHaveLength(2);
      expect(header().parentElement!.getAttribute('data-slot')).toBe('select-list-grid');
      const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="option"]');
      for (const row of rows) expect(row.children).toHaveLength(2);
    });

    it('lays the first render out at the width the list has, before any resize is reported', async () => {
      const { headers } = await renderNarrow(640);

      expect(headers()).toBe('Slot Rate');
    });

    it('shows every column while the list has no width, not being laid out', async () => {
      const { headers, resize } = await renderNarrow(0);
      expect(headers()).toBe('Slot Rate Codec');

      await resize(500);
      expect(headers()).toBe('Slot');
      await resize(0);
      expect(headers()).toBe('Slot Rate Codec');
    });

    it('watches its own width, and stops when it goes', async () => {
      const { fixture, list } = await renderNarrow(900);
      const [observer] = FakeResizeObserver.instances;

      expect(FakeResizeObserver.instances).toHaveLength(1);
      expect(observer.observed).toEqual([list()]);

      fixture.componentInstance.shown.set(false);
      await fixture.whenStable();
      expect(observer.disconnected).toBe(true);
    });

    it('watches nothing when no column hides', async () => {
      await render();

      expect(FakeResizeObserver.instances).toHaveLength(0);
    });
  });

  describe('checked mode', () => {
    async function renderChecked(setup: (host: CheckedHost) => void = () => undefined) {
      const fixture = TestBed.createComponent(CheckedHost);
      setup(fixture.componentInstance);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      const options = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
      return {
        fixture,
        host: fixture.componentInstance,
        element,
        list: element.querySelector<HTMLElement>('neat-select-list')!,
        listbox: () => element.querySelector<HTMLElement>('[role="listbox"]')!,
        options,
        box: (index: number) =>
          options()[index].querySelector<HTMLElement>('[data-slot="select-list-check"]'),
        async press(key: string) {
          const event = press(element.querySelector<HTMLElement>('[role="listbox"]')!, key);
          await fixture.whenStable();
          return event;
        },
      };
    }

    it('is a multi-select listbox whose checkable rows say whether they are checked', async () => {
      const { fixture, host, listbox, options } = await renderChecked();

      expect(listbox().getAttribute('aria-multiselectable')).toBe('true');
      expect(options().map((o) => o.getAttribute('aria-selected'))).toEqual([
        'false',
        'false',
        null,
        'false',
      ]);

      host.checked.set([2, 4]);
      await fixture.whenStable();
      expect(options().map((o) => o.getAttribute('aria-selected'))).toEqual([
        'false',
        'true',
        null,
        'true',
      ]);
    });

    it('keeps the row the keyboard is on apart from the checked ones: active, and the active descendant', async () => {
      const { fixture, host, listbox, options } = await renderChecked((host) =>
        host.checked.set([1]),
      );

      host.selected.set(TYPES[1]);
      await fixture.whenStable();

      expect(options().map((o) => o.hasAttribute('data-active'))).toEqual([
        false,
        true,
        false,
        false,
      ]);
      expect(listbox().getAttribute('aria-activedescendant')).toBe(options()[1].id);
      expect(options()[1].getAttribute('aria-selected')).toBe('false');
    });

    it('draws a box before the cells of each checkable row, in a column of its own with an empty header', async () => {
      const { element, list, options, box, fixture, host } = await renderChecked();

      expect(list.style.getPropertyValue('--neat-select-list-columns')).toBe('1rem 1fr 6rem');
      const header = element.querySelector('[data-slot="select-list-header"]')!;
      expect([...header.children].map((cell) => cell.textContent!.trim())).toEqual([
        '',
        'Type',
        'Files',
      ]);
      expect(options().map((o) => o.children.length)).toEqual([3, 3, 3, 3]);
      expect(box(2)).toBeNull();
      expect(box(0)!.getAttribute('aria-hidden')).toBe('true');
      // Not a tab stop, nor focusable by a click: the focus stays on the listbox.
      expect(box(0)!.hasAttribute('tabindex')).toBe(false);
      expect(box(0)!.hasAttribute('data-checked')).toBe(false);
      expect(box(0)!.querySelector('neat-icon')).toBeNull();

      host.checked.set([1]);
      await fixture.whenStable();
      expect(box(0)!.hasAttribute('data-checked')).toBe(true);
      expect(box(0)!.querySelector('neat-icon')).not.toBeNull();
    });

    it('asks canCheck once per item when the items change, not per check or selection', async () => {
      const { host, press } = await renderChecked();
      const calls = host.hasFiles.mock.calls.length;

      await press('ArrowDown');
      await press(' ');

      expect(host.hasFiles.mock.calls.length).toBe(calls);
    });

    it('checks and unchecks the row the keyboard is on with Space, which the arrow keys move without checking', async () => {
      const { host, press } = await renderChecked();

      await press('ArrowDown');
      expect(host.checked()).toEqual([]);
      expect((await press(' ')).defaultPrevented).toBe(true);
      expect(host.checked()).toEqual([1]);
      expect(host.selected()).toBe(TYPES[0]);

      await press('End');
      await press(' ');
      expect(host.checked()).toEqual([1, 4]);

      await press('Home');
      await press(' ');
      expect(host.checked()).toEqual([4]);
    });

    it('does nothing on Space over a row it cannot check, or with no row active', async () => {
      const { host, press } = await renderChecked();

      expect((await press(' ')).defaultPrevented).toBe(true);
      await press('ArrowDown');
      await press('ArrowDown');
      await press('ArrowDown');
      expect(host.selected()).toBe(TYPES[2]);
      await press(' ');

      expect(host.checked()).toEqual([]);
    });

    it('toggles a row with a click on its box, and nothing else: no selection, no activation', async () => {
      const { fixture, host, box } = await renderChecked();

      box(1)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([2]);
      expect(host.selected()).toBeNull();
      expect(host.activated).toEqual([]);

      box(1)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([]);
    });

    it('selects and activates a row with a click elsewhere on it, without checking it', async () => {
      const { fixture, host, options } = await renderChecked();

      options()[0].click();
      await fixture.whenStable();

      expect(host.selected()).toBe(TYPES[0]);
      expect(host.activated).toEqual([1]);
      expect(host.checked()).toEqual([]);
    });

    it('leaves a click on a control in a cell to the control', async () => {
      const { fixture, host, options } = await renderChecked();

      options()[0].querySelector('button')!.click();
      await fixture.whenStable();

      expect(host.pressed).toEqual([1]);
      expect(host.checked()).toEqual([]);
      expect(host.selected()).toBeNull();
    });

    it('holds keys, keeping the ones it does not list, and appends a newly checked one', async () => {
      const { fixture, host, box } = await renderChecked((host) => host.checked.set([99, 4]));

      box(0)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([99, 4, 1]);

      box(3)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([99, 1]);
    });

    it('describes the listbox by a hint the app gives, as in the single mode', async () => {
      const { listbox, element } = await renderChecked();

      const hint = element.querySelector(`#${listbox().getAttribute('aria-describedby')}`);
      expect(hint?.textContent).toBe('Press Delete to hide a type.');
    });
  });

  describe('blocked checks', () => {
    async function renderCapped(setup: (host: CappedHost) => void = () => undefined) {
      const fixture = TestBed.createComponent(CappedHost);
      setup(fixture.componentInstance);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      const options = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
      const listbox = () => element.querySelector<HTMLElement>('[role="listbox"]')!;
      return {
        fixture,
        host: fixture.componentInstance,
        element,
        listbox,
        options,
        box: (index: number) =>
          options()[index].querySelector<HTMLElement>('[data-slot="select-list-check"]'),
        /** The text of the elements that describe an option, by its aria-describedby. */
        description: (index: number) =>
          (options()[index].getAttribute('aria-describedby') ?? '')
            .split(' ')
            .filter(Boolean)
            .map((id) => element.querySelector(`#${id}`)?.textContent?.trim()),
        async press(key: string) {
          const event = press(listbox(), key);
          await fixture.whenStable();
          return event;
        },
      };
    }

    // TYPES: Cars (1), People (2), Drones (3, no box), Boats (4). Cars and People are checked, at
    // the cap of two, so Boats is blocked.

    it('keeps a blocked row unticked: Space on it and a click on its box change nothing', async () => {
      const { fixture, host, box, press } = await renderCapped();

      await press('End');
      expect(host.selected()).toBe(TYPES[3]);
      expect((await press(' ')).defaultPrevented, 'Space still never scrolls the area').toBe(true);
      expect(host.checked()).toEqual([1, 2]);

      box(3)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([1, 2]);
    });

    it('leaves a blocked row reachable and usable: the keys land on it and Enter and a click activate it', async () => {
      const { fixture, host, listbox, options, press } = await renderCapped();

      await press('End');
      expect(listbox().getAttribute('aria-activedescendant')).toBe(options()[3].id);
      expect(options()[3].hasAttribute('data-active')).toBe(true);
      await press('Enter');
      expect(host.activated).toEqual([4]);

      host.selected.set(null);
      await fixture.whenStable();
      options()[3].click();
      await fixture.whenStable();
      expect(host.selected()).toBe(TYPES[3]);
      expect(host.activated).toEqual([4, 4]);
    });

    it('says why to assistive technology: the option is disabled, keeps its checked state and is described by the reason', async () => {
      const { options, description, element } = await renderCapped();

      const boats = options()[3];
      // aria-selected is the check here, so a disabled option says Space will not check it; the
      // row stays the active descendant, and aria-disabled blocks no events.
      expect(boats.getAttribute('aria-selected')).toBe('false');
      expect(boats.getAttribute('aria-disabled')).toBe('true');
      expect(
        options().map((option) => option.getAttribute('aria-disabled')),
        'only the blocked row is disabled',
      ).toEqual([null, null, null, 'true']);
      expect(description(3)).toEqual([AT_CAP]);
      // The reason is hidden, so it describes the option without becoming part of its name.
      const reason = element.querySelector(`#${boats.getAttribute('aria-describedby')}`)!;
      expect(reason.hasAttribute('hidden')).toBe(true);
      expect(boats.contains(reason)).toBe(true);

      expect(
        options().map((option) => option.hasAttribute('aria-describedby')),
        'only the blocked row has a description',
      ).toEqual([false, false, false, true]);
    });

    it('draws a blocked box disabled, still hidden from assistive technology and no tab stop', async () => {
      const { box } = await renderCapped();

      const blocked = box(3)!;
      expect(blocked.hasAttribute('data-blocked')).toBe(true);
      expect(blocked.getAttribute('aria-hidden')).toBe('true');
      expect(blocked.hasAttribute('tabindex')).toBe(false);
      expect([...blocked.classList]).toEqual(
        expect.arrayContaining(['cursor-not-allowed', 'opacity-50']),
      );
      expect(blocked.classList).not.toContain('cursor-pointer');

      const open = box(0)!;
      expect(open.hasAttribute('data-blocked')).toBe(false);
      expect(open.classList).toContain('cursor-pointer');
      expect(open.classList).not.toContain('cursor-not-allowed');
      expect(open.classList).not.toContain('opacity-50');
    });

    it('shows the reason in a tooltip on the blocked box on hover', async () => {
      const { fixture, box } = await renderCapped();
      const blocked = box(3)!;
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
      blocked.getBoundingClientRect = () => new DOMRect(10, 100, 16, 16);

      try {
        blocked.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
        // The tooltip opens after a zero delay, then renders its text.
        await new Promise((resolve) => setTimeout(resolve));
        await fixture.whenStable();
        expect(document.querySelector('[role="tooltip"]')?.textContent?.trim()).toBe(AT_CAP);
      } finally {
        vi.restoreAllMocks();
        document
          .querySelectorAll('.cdk-overlay-container')
          .forEach((container) => container.remove());
      }
    });

    it('follows the checks: unticking a row lifts the block, and ticking up to the cap brings it back', async () => {
      const { fixture, host, box, description, options } = await renderCapped();

      box(0)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([2]);
      expect(box(3)!.hasAttribute('data-blocked')).toBe(false);
      expect(description(3)).toEqual([]);
      expect(options()[3].hasAttribute('aria-disabled')).toBe(false);

      box(3)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([2, 4]);
      expect(box(0)!.hasAttribute('data-blocked')).toBe(true);
      expect(description(0)).toEqual([AT_CAP]);
    });

    it('blocks on an empty reason too: only null leaves a row free', async () => {
      const { fixture, host, box, options } = await renderCapped((host) =>
        host.atCap.mockImplementation((type: AssetType) => (type.id === 4 ? '' : null)),
      );

      expect(box(3)!.hasAttribute('data-blocked')).toBe(true);
      expect(options()[3].getAttribute('aria-disabled')).toBe('true');
      box(3)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([1, 2]);
    });

    it('lets a checked row be unticked at the cap: only the rows the app blocks are blocked', async () => {
      const { fixture, host, box } = await renderCapped();

      box(1)!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([1]);
    });

    it('asks checkBlocked about the rows with a box only, as the checks change, not as the selection moves', async () => {
      const { host, press } = await renderCapped();
      expect(host.atCap.mock.calls.map(([type]) => type.id)).not.toContain(3);

      host.atCap.mockClear();
      await press('ArrowDown');
      await press('ArrowDown');
      expect(host.atCap).not.toHaveBeenCalled();
    });

    it('blocks nothing outside checked mode', async () => {
      const { options, element } = await renderCapped((host) => host.checkable.set(false));

      expect(options().some((option) => option.hasAttribute('aria-describedby'))).toBe(false);
      expect(options().some((option) => option.hasAttribute('aria-disabled'))).toBe(false);
      expect(element.querySelector('[data-blocked]')).toBeNull();
    });

    it('blocks nothing by default', async () => {
      const fixture = TestBed.createComponent(CheckedHost);
      fixture.componentInstance.checked.set([1, 2, 4]);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;

      expect(element.querySelector('[data-blocked]')).toBeNull();
      expect(element.querySelector('[role="option"][aria-describedby]')).toBeNull();
      expect(element.querySelector('[role="option"][aria-disabled]')).toBeNull();
    });
  });

  describe('check gestures', () => {
    async function renderGestures(setup: (host: GestureHost) => void = () => undefined) {
      const fixture = TestBed.createComponent(GestureHost);
      setup(fixture.componentInstance);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      const options = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
      const listbox = () => element.querySelector<HTMLElement>('[role="listbox"]')!;
      return {
        fixture,
        host: fixture.componentInstance,
        /** Sets what the host passes in and lets the list take it, as a click would find it. */
        async set(change: (host: GestureHost) => void) {
          change(fixture.componentInstance);
          await fixture.whenStable();
        },
        listbox,
        options,
        /** Clicks the row with this id on its text cell, as a pointer would, with modifiers. */
        async click(id: number, init: MouseEventInit = {}) {
          // The box has the first cell; the row's own text is the second.
          const cell = options()
            .map((o) => o.children[1])
            .find((c) => c.textContent!.trim() === `${id}`)!;
          cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
          await fixture.whenStable();
        },
        async press(key: string, init: KeyboardEventInit = {}) {
          const event = press(listbox(), key, init);
          await fixture.whenStable();
          return event;
        },
      };
    }

    const CTRL = { ctrlKey: true };
    const META = { metaKey: true };
    const SHIFT = { shiftKey: true };

    it('toggles the box of the selected row on a plain click on it, outside the box, and activates nothing', async () => {
      const { host, click } = await renderGestures((host) => host.selected.set(host.items()[0]));

      await click(1);
      expect(host.checked()).toEqual([1]);
      expect(host.activated).toEqual([]);

      await click(1);
      expect(host.checked()).toEqual([]);
      expect(host.activated).toEqual([]);
    });

    it('still only selects and activates a plain click on a row that is not selected', async () => {
      const { host, click } = await renderGestures((host) => host.checked.set([2]));

      await click(4);
      expect(host.selected()).toBe(host.items()[3]);
      expect(host.activated).toEqual([4]);
      expect(host.checked(), 'nothing ticked or unticked').toEqual([2]);

      await click(2);
      expect(host.selected()).toBe(host.items()[1]);
      expect(host.activated).toEqual([4, 2]);
      expect(host.checked()).toEqual([2]);
    });

    it('keeps a plain click on a selected row that cannot be ticked as before: select and activate', async () => {
      const { host, click, set } = await renderGestures((host) =>
        host.selected.set(host.items()[2]),
      );

      await click(3);
      expect(host.activated, 'no box: the click activates it').toEqual([3]);

      await set((h) => h.selected.set(h.items()[4]));
      await click(5);
      expect(host.activated, 'blocked box: the click activates it').toEqual([3, 5]);
      expect(host.checked()).toEqual([]);
    });

    it('toggles a row with Ctrl-click or Cmd-click, moves the selection to it and activates nothing', async () => {
      const { host, click } = await renderGestures();

      await click(2, CTRL);
      expect(host.checked()).toEqual([2]);
      expect(host.selected()).toBe(host.items()[1]);

      await click(4, META);
      expect(host.checked()).toEqual([2, 4]);
      expect(host.selected()).toBe(host.items()[3]);

      await click(2, CTRL);
      expect(host.checked()).toEqual([4]);
      expect(host.activated).toEqual([]);
    });

    it('moves the selection on a Ctrl-click on a row that cannot be ticked, without ticking or activating', async () => {
      const { host, click } = await renderGestures();

      await click(3, CTRL);
      expect(host.selected()).toBe(host.items()[2]);
      await click(5, CTRL);
      expect(host.selected()).toBe(host.items()[4]);

      expect(host.checked()).toEqual([]);
      expect(host.activated).toEqual([]);
    });

    it('ticks the rows from the last plainly clicked one to the Shift-clicked one, inclusive, selecting the last', async () => {
      const { host, click } = await renderGestures();

      await click(1);
      await click(4, SHIFT);

      expect(host.checked(), 'row 3 has no box').toEqual([1, 2, 4]);
      expect(host.selected()).toBe(host.items()[3]);
      expect(host.activated, 'only the first, plain click activated').toEqual([1]);
    });

    it('ticks upwards as well, keeps the ticks it finds and never unticks one in the range', async () => {
      const { host, click } = await renderGestures((host) => host.checked.set([99, 2]));

      await click(6);
      await click(1, SHIFT);

      expect([...host.checked()].sort((a, b) => a - b)).toEqual([1, 2, 4, 6, 99]);
    });

    it('skips a row with no box and a row whose box is blocked, in a range and at its ends', async () => {
      const { host, click, set } = await renderGestures();

      await click(3);
      await click(6, SHIFT);
      expect(host.checked(), 'the anchor has no box, the blocked row 5 is skipped').toEqual([4, 6]);

      await set((h) => h.checked.set([]));
      await click(5);
      await click(2, SHIFT);
      expect(host.checked(), 'the anchor is blocked').toEqual([2, 4]);
    });

    it('takes the anchor from the last Ctrl-click, box click or Space, whichever came last', async () => {
      const { host, options, click, press, set } = await renderGestures();

      await click(2, CTRL);
      await click(4, SHIFT);
      expect(host.checked()).toEqual([2, 4]);

      await set((h) => h.checked.set([]));
      options()[5].querySelector<HTMLElement>('[data-slot="select-list-check"]')!.click();
      await click(4, SHIFT);
      expect(host.checked(), 'the box of row 6 was the anchor').toEqual([6, 4]);

      await set((h) => h.checked.set([]));
      await set((h) => h.selected.set(h.items()[0]));
      await press(' ');
      await press('ArrowDown');
      await press('ArrowDown');
      await click(2, SHIFT);
      expect(host.checked(), 'Space on row 1 was, the arrows are not').toEqual([1, 2]);
    });

    it('keeps its anchor across Shift-clicks, so that a range can be redrawn from the same row', async () => {
      const { host, click } = await renderGestures();

      await click(1);
      await click(2, SHIFT);
      await click(4, SHIFT);

      expect(host.checked()).toEqual([1, 2, 4]);
    });

    it('anchors a Shift-click on the selected row when no row was clicked, then on the clicked row alone', async () => {
      const { host, click } = await renderGestures((host) => host.selected.set(host.items()[1]));

      await click(4, SHIFT);
      expect(host.checked(), 'from the selected row 2 to 4').toEqual([2, 4]);

      const none = await renderGestures();
      await none.click(4, SHIFT);
      expect(none.host.checked(), 'nothing to anchor on').toEqual([4]);
      expect(none.host.selected()).toBe(none.host.items()[3]);
    });

    it('forgets an anchor whose row left the list', async () => {
      const { host, click, set } = await renderGestures();

      await click(1);
      await set((h) => h.items.set(h.items().slice(1)));
      await click(4, SHIFT);

      expect(host.checked(), 'the selected row is gone too: only the clicked one').toEqual([4]);
    });

    it('leaves a Shift-click or Ctrl-click on a control in a cell to the control', async () => {
      const { host, options, fixture } = await renderGestures();

      options()[1]
        .querySelector('button')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true, ctrlKey: true }));
      await fixture.whenStable();

      expect(host.pressed).toEqual([2]);
      expect(host.checked()).toEqual([]);
      expect(host.selected()).toBeNull();
    });

    it('ticks every row that can be ticked on Ctrl+A or Cmd+A, keeping the keys of unlisted rows, and keeps the browser from selecting the page', async () => {
      const { host, press, set } = await renderGestures((host) => host.checked.set([99, 2]));

      const event = await press('a', CTRL);
      expect(event.defaultPrevented).toBe(true);
      expect(host.checked(), 'not row 3 (no box) or 5 (blocked)').toEqual([99, 2, 1, 4, 6]);

      await set((h) => h.checked.set([]));
      expect((await press('A', META)).defaultPrevented).toBe(true);
      expect(host.checked()).toEqual([1, 2, 4, 6]);
      expect(host.activated).toEqual([]);
    });

    it('finds Ctrl+A by the letter the layout types, and by the key\u2019s place where no Latin letter is typed', async () => {
      const { host, press, set } = await renderGestures();

      // Cyrillic: the A key types a Cyrillic letter, so only its place, KeyA, makes it Ctrl+A.
      expect((await press('\u0444', { ...CTRL, code: 'KeyA' })).defaultPrevented).toBe(true);
      expect(host.checked()).toEqual([1, 2, 4, 6]);

      // AZERTY: A sits where QWERTY has Q, and the key there types A; KeyA types Q there.
      await set((h) => h.checked.set([]));
      expect((await press('a', { ...CTRL, code: 'KeyQ' })).defaultPrevented).toBe(true);
      expect(host.checked()).toEqual([1, 2, 4, 6]);
      await set((h) => h.checked.set([]));
      expect((await press('q', { ...CTRL, code: 'KeyA' })).defaultPrevented).toBe(false);
      expect(host.checked()).toEqual([]);
    });

    it('leaves a blocked row ticked on Ctrl+A: it is neither ticked nor unticked', async () => {
      const { host, press } = await renderGestures((host) => host.checked.set([5]));

      await press('a', CTRL);

      expect(host.checked()).toEqual([5, 1, 2, 4, 6]);
    });

    it('leaves Ctrl+A with other modifiers, and a Ctrl+A on a control in a cell, alone', async () => {
      const { host, options, press: pressOnList } = await renderGestures();

      expect((await pressOnList('a', { ctrlKey: true, shiftKey: true })).defaultPrevented).toBe(
        false,
      );
      expect((await pressOnList('a', { ctrlKey: true, altKey: true })).defaultPrevented).toBe(
        false,
      );
      expect((await pressOnList('a')).defaultPrevented).toBe(false);
      expect(
        press(options()[0].querySelector<HTMLElement>('button')!, 'a', CTRL).defaultPrevented,
      ).toBe(false);

      expect(host.checked()).toEqual([]);
    });

    it('changes nothing in a list that is not checkable: a modified click selects and activates, Ctrl+A is the browser’s', async () => {
      const { fixture, host, options, listbox } = await render();

      options()[1].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
      options()[2].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();
      expect(host.selected()).toBe(SLOTS[2]);
      expect(host.activated).toEqual([2, 3]);

      expect(press(listbox(), 'a', CTRL).defaultPrevented).toBe(false);
    });
  });

  describe('groups', () => {
    it('renders each listed group as a labeled group under its heading, in order, rows in item order within it', async () => {
      const { element, groups, names } = await renderGrouped();

      expect(groups()).toHaveLength(3);
      const labels = groups().map((group) => {
        const heading = element.querySelector(`#${group.getAttribute('aria-labelledby')}`)!;
        // The heading is the group's first child: the group's name, not one of its options.
        expect(heading.parentElement).toBe(group);
        expect(heading.getAttribute('role')).toBe('presentation');
        return heading.textContent!.trim();
      });
      expect(labels).toEqual(['Cameras · 2', 'Microphones · 1', 'LiDAR · none found']);
      expect(
        groups().map((group) => [...group.querySelectorAll('[role="option"]')].map(cellTexts)),
      ).toEqual([['IMX219', 'Logitech C920'], ['C920 microphone'], []]);
      expect(names()).toEqual(['IMX219', 'Logitech C920', 'C920 microphone']);
    });

    it('keeps groups and headings on the one grid: each spans all tracks, a group on grid-cols-subgrid', async () => {
      const { groups, headings, options } = await renderGrouped();

      for (const group of groups()) {
        expect([...group.classList]).toEqual(
          expect.arrayContaining(['col-span-full', 'grid', 'grid-cols-subgrid']),
        );
      }
      for (const heading of headings()) expect(heading.classList).toContain('col-span-full');
      // A row inside a group is still a line of the grid.
      for (const option of options()) {
        expect(option.parentElement!.getAttribute('role')).toBe('group');
        expect(option.classList).toContain('grid-cols-subgrid');
      }
    });

    it('shows an empty group as its heading alone, muted when asked', async () => {
      const { groups, headings } = await renderGrouped();

      const lidar = groups()[2];
      expect([...lidar.children]).toEqual([headings()[2]]);
      for (const heading of headings()) expect(heading.classList).toContain('bg-muted');
      expect([...headings()[0].classList]).toEqual(
        expect.arrayContaining(['text-xs', 'font-medium', 'uppercase', 'text-foreground']),
      );
      expect(headings()[0].classList).not.toContain('text-muted-foreground');
      expect([...headings()[2].classList]).toEqual(
        expect.arrayContaining(['text-xs', 'font-medium', 'uppercase', 'text-muted-foreground']),
      );
      expect(headings()[2].classList).not.toContain('text-foreground');
    });

    it('draws each heading on a muted band from edge to edge of the area, its text where the cells’ starts', async () => {
      const { headings } = await renderGrouped();

      // The heading reaches into the grid's padding as a row does (the same negative margins), and
      // pads its text back by the same amount: the band spans the area, the text sits on the inset.
      for (const heading of headings()) {
        expect([...heading.classList]).toEqual(
          expect.arrayContaining([
            'bg-muted',
            '-ms-[calc(var(--neat-space-3)+2px)]',
            '-me-(--neat-space-3)',
            'ps-[calc(var(--neat-space-3)+2px)]',
            'pe-(--neat-space-3)',
          ]),
        );
        // In the flow under the sticky header, whose z-index covers it as it scrolls under.
        expect(
          [...heading.classList].filter((name) => /^(relative|sticky|absolute|z-)/.test(name)),
        ).toEqual([]);
      }
    });

    it('arrow keys, Home and End cross groups and never land on a heading; a click on a heading selects nothing', async () => {
      const { fixture, host, listbox, options, headings } = await renderGrouped();
      const shown = () => host.selected()?.name;
      const calls = host.kindOf.mock.calls.length;

      press(listbox(), 'ArrowDown');
      expect(shown()).toBe('IMX219');
      press(listbox(), 'ArrowDown');
      expect(shown()).toBe('Logitech C920');
      press(listbox(), 'ArrowDown');
      expect(shown()).toBe('C920 microphone');
      // The last group is empty: there is nothing below the microphone to move to.
      press(listbox(), 'ArrowDown');
      expect(shown()).toBe('C920 microphone');
      press(listbox(), 'Home');
      expect(shown()).toBe('IMX219');
      press(listbox(), 'End');
      expect(shown()).toBe('C920 microphone');
      press(listbox(), 'ArrowUp');
      await fixture.whenStable();
      expect(shown()).toBe('Logitech C920');
      expect(listbox().getAttribute('aria-activedescendant')).toBe(options()[1].id);
      // groupOf is asked as items change, not as the selection moves.
      expect(host.kindOf.mock.calls.length).toBe(calls);

      headings()[1].click();
      await fixture.whenStable();
      expect(shown()).toBe('Logitech C920');
      expect(host.activated).toEqual([]);
    });

    it('the selected row scrolls into view, and a click selects it, when rows sit inside groups', async () => {
      const { fixture, host, options } = await renderGrouped();
      scrolled.length = 0;

      // The Logitech camera is the third item but the second row shown: rows are found by
      // data-index, not by their place among their parent's children or in items.
      host.selected.set(DEVICES[2]);
      await fixture.whenStable();
      expect(scrolled).toEqual([options()[1]]);
      expect(options()[1].getAttribute('data-index')).toBe('1');

      options()[2].click();
      await fixture.whenStable();
      expect(host.selected()).toBe(DEVICES[1]);
      expect(host.activated).toEqual([2]);
    });

    it('brings a group’s heading into view with the group’s first row', async () => {
      const { fixture, host, listbox, options, headings } = await renderGrouped();
      host.selected.set(DEVICES[2]);
      await fixture.whenStable();
      scrolled.length = 0;

      // Up onto the first camera puts it under the sticky header; its heading follows, so the row
      // does not show without its kind. The row goes first, so that a move down needs no scroll.
      press(listbox(), 'ArrowUp');
      await fixture.whenStable();
      expect(scrolled).toEqual([options()[0], headings()[0]]);
    });

    it('brings the empty groups after the last row into view with it', async () => {
      const { fixture, listbox, options, headings } = await renderGrouped();
      press(listbox(), 'ArrowDown');
      await fixture.whenStable();
      scrolled.length = 0;

      // End: the microphone is the last row, first of its group, and LiDAR (empty, "none found")
      // follows it; that heading is content, so it comes into view too.
      press(listbox(), 'End');
      await fixture.whenStable();
      expect(scrolled).toEqual([options()[2], headings()[1], headings()[2]]);
    });

    it('scrolls to the row, not to an element in a cell that has a data-index of its own', async () => {
      const fixture = TestBed.createComponent(CellIndexHost);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      scrolled.length = 0;

      fixture.componentInstance.selected.set(SLOTS[3]);
      await fixture.whenStable();

      expect(scrolled).toEqual([element.querySelectorAll('[role="option"]')[3]]);
    });

    it('checks a row inside a group by its box, and with Space, by the row it is', async () => {
      const { fixture, host, listbox, options, headings } = await renderGrouped((host) =>
        host.checkable.set(true),
      );

      // The box takes the first track; the heading still spans every one.
      expect(options()[0].children).toHaveLength(2);
      expect(headings()[0].classList).toContain('col-span-full');
      options()[1].querySelector<HTMLElement>('[data-slot="select-list-check"]')!.click();
      await fixture.whenStable();
      expect(host.checked()).toEqual([3]);

      host.selected.set(DEVICES[1]);
      await fixture.whenStable();
      press(listbox(), ' ');
      await fixture.whenStable();
      expect(host.checked()).toEqual([3, 2]);
    });

    it('asks groupOf once per item when the items change', async () => {
      const { fixture, host } = await renderGrouped();
      expect(host.kindOf).toHaveBeenCalledTimes(DEVICES.length);

      host.items.set([...DEVICES]);
      await fixture.whenStable();
      expect(host.kindOf).toHaveBeenCalledTimes(DEVICES.length * 2);
    });

    it('draws no separator when every item is in a listed group, or when there are no groups', async () => {
      const { element } = await renderGrouped();
      const separators = (root: Element) =>
        root.querySelectorAll('[data-slot="select-list-group-separator"]');
      expect(separators(element)).toHaveLength(0);

      const plain = TestBed.createComponent(ListHost);
      await plain.whenStable();
      expect(separators(plain.nativeElement)).toHaveLength(0);
    });

    it('without groups the list renders no group elements and no headings', async () => {
      const { listbox, groups, headings, options, host } = await renderGrouped((host) =>
        host.groups.set(null),
      );

      expect(groups()).toEqual([]);
      expect(headings()).toEqual([]);
      expect(options().map(cellTexts)).toEqual(['IMX219', 'C920 microphone', 'Logitech C920']);
      expect(options().every((option) => option.parentElement === listbox())).toBe(true);
      expect(host.kindOf).not.toHaveBeenCalled();
    });

    it('throws in dev mode for an item in an unlisted group', async () => {
      const fixture = TestBed.createComponent(GroupedHost);
      fixture.componentInstance.items.set([...DEVICES, { id: 4, name: 'Radar', kind: 'radar' }]);
      // Angular's ErrorHandler logs the error as well as rejecting; asserted, not left in the
      // test output.
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const message = 'neat-select-list: an item is in the unlisted group "radar"';
      try {
        await expect(fixture.whenStable()).rejects.toThrow(message);
        expect(error).toHaveBeenCalledWith('ERROR', expect.objectContaining({ message }));
      } finally {
        error.mockRestore();
      }
    });

    it('throws in dev mode for a group listed twice', async () => {
      const fixture = TestBed.createComponent(GroupedHost);
      fixture.componentInstance.groups.set([...KINDS, { key: 'camera', label: 'Cameras again' }]);
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const message = 'neat-select-list: the group "camera" is listed twice';
      try {
        await expect(fixture.whenStable()).rejects.toThrow(message);
        expect(error).toHaveBeenCalledWith('ERROR', expect.objectContaining({ message }));
      } finally {
        error.mockRestore();
      }
    });

    it('in production keeps the first listing of a group listed twice, each row shown once', async () => {
      const global = globalThis as { ngDevMode?: unknown };
      const devMode = global.ngDevMode;
      global.ngDevMode = false;
      try {
        const { groups, headings, names } = await renderGrouped((host) =>
          host.groups.set([...KINDS, { key: 'camera', label: 'Cameras again' }]),
        );

        expect(groups()).toHaveLength(3);
        expect(headings().map((heading) => heading.textContent!.trim())).toEqual([
          'Cameras · 2',
          'Microphones · 1',
          'LiDAR · none found',
        ]);
        expect(names()).toEqual(['IMX219', 'Logitech C920', 'C920 microphone']);
      } finally {
        global.ngDevMode = devMode;
      }
    });

    it('in production shows an item of an unlisted group after the groups, under no heading, never dropping it', async () => {
      const global = globalThis as { ngDevMode?: unknown };
      const devMode = global.ngDevMode;
      global.ngDevMode = false;
      try {
        const { listbox, groups, names, host, fixture } = await renderGrouped((host) =>
          host.items.set([{ id: 4, name: 'Radar', kind: 'radar' }, ...DEVICES]),
        );

        expect(groups()).toHaveLength(3);
        const radar = listbox().lastElementChild!;
        expect(radar.getAttribute('role')).toBe('option');
        expect(cellTexts(radar)).toBe('Radar');
        expect(names()).toEqual(['IMX219', 'Logitech C920', 'C920 microphone', 'Radar']);
        // The empty LiDAR heading is the last group's: a row straight under it would read as
        // its member, so a rule of its own stands between, hidden from assistive technology.
        const separator = radar.previousElementSibling!;
        expect(separator.getAttribute('data-slot')).toBe('select-list-group-separator');
        expect(separator.getAttribute('aria-hidden')).toBe('true');
        expect(separator.classList).toContain('col-span-full');
        expect(separator.previousElementSibling).toBe(groups().at(-1));
        press(listbox(), 'End');
        await fixture.whenStable();
        expect(host.selected()?.name).toBe('Radar');
      } finally {
        global.ngDevMode = devMode;
      }
    });
  });

  describe('row tones', () => {
    it('tints a toned row with its tone, hovered and selected with more of it; a neutral row keeps the plain fills', async () => {
      const { row } = await renderToned();

      expect([...row('success').classList]).toEqual(
        expect.arrayContaining([
          'bg-neat-tint-success',
          'hover:bg-neat-tint-success-accent',
          'data-active:bg-neat-tint-success-accent',
        ]),
      );
      expect([...row('highlight').classList]).toContain('bg-neat-tint-highlight');
      const neutral = [...row('neutral').classList];
      expect(neutral).toEqual(expect.arrayContaining(['hover:bg-accent', 'data-active:bg-accent']));
      expect(neutral.filter((name) => name.includes('neat-tint'))).toEqual([]);
    });

    it('states each row’s fills once: a toned row has none of the plain row’s', async () => {
      const { row } = await renderToned();

      for (const tone of ['success', 'warning', 'danger', 'info', 'highlight'] as const) {
        const fills = [...row(tone).classList].filter((name) => /(^|:)bg-/.test(name));
        expect(fills.sort(), tone).toEqual(
          [
            `bg-neat-tint-${tone}`,
            `hover:bg-neat-tint-${tone}-accent`,
            `data-active:bg-neat-tint-${tone}-accent`,
          ].sort(),
        );
      }
    });

    it('keeps the primary bar on a selected toned row', async () => {
      const { fixture, host, row } = await renderToned();

      host.selected.set(TONED_SLOTS[1]);
      await fixture.whenStable();

      expect(row('success').hasAttribute('data-active')).toBe(true);
      expect([...row('success').classList]).toContain('data-active:border-primary');
    });

    it('tints no row by default', async () => {
      const { options } = await render();

      for (const option of options()) {
        expect([...option.classList].filter((name) => name.includes('neat-tint'))).toEqual([]);
      }
    });

    it('asks rowTone once per item when the items change, not per selection', async () => {
      const { fixture, host } = await renderToned();
      expect(host.toneOf).toHaveBeenCalledTimes(TONED_SLOTS.length);

      host.selected.set(TONED_SLOTS[2]);
      await fixture.whenStable();
      expect(host.toneOf).toHaveBeenCalledTimes(TONED_SLOTS.length);

      host.items.set(TONED_SLOTS.map((item) => ({ ...item, tone: 'danger' })));
      await fixture.whenStable();
      expect(host.toneOf).toHaveBeenCalledTimes(TONED_SLOTS.length * 2);
    });

    it('follows a row’s new tone when the items are replaced', async () => {
      const { fixture, host, options } = await renderToned();

      host.items.set(TONED_SLOTS.map((item) => ({ ...item, tone: 'info' })));
      await fixture.whenStable();

      for (const option of options()) {
        expect([...option.classList]).toContain('bg-neat-tint-info');
      }
    });
  });

  describe('contrast, from the emitted theme tokens', () => {
    const SCHEMES: NeatColorScheme[] = ['light', 'dark'];
    const SURFACES = ['background', 'card'] as const;
    const VOCABULARY = {
      dark: 'dark',
      hover: 'hover',
      'data-active': 'selected',
      'data-checked': 'checked',
    };

    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      const on = (...states: string[]) => (scheme === 'dark' ? ['dark', ...states] : states);
      const q = (on: string[]) => ({ tokens, vocabulary: VOCABULARY, on });

      it(`${scheme}: a row’s text reaches 4.5:1 at rest, hovered and selected`, async () => {
        const { options } = await render();
        const classes = [...options()[0].classList];
        for (const state of [on(), on('hover'), on('selected')]) {
          for (const surface of SURFACES) {
            const under = tokens[surface];
            const fill = stateColor(classes, 'bg', q(state), under);
            const text = stateColor(classes, 'text', q(state), fill, tokens['foreground']);
            expect(
              contrastRatio(text, fill),
              `${scheme}, [${state.join(', ')}] ${text} on ${fill} (--${surface})`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
      });

      it(`${scheme}: the selected row shows against the surface by a fill (${MIN_FILL_CONTRAST}:1) and by a bar on its start edge (${MIN_NON_TEXT_CONTRAST}:1, against the fill and the surface)`, async () => {
        const { options } = await render();
        const classes = [...options()[0].classList];
        for (const surface of SURFACES) {
          const under = tokens[surface];
          const fill = stateColor(classes, 'bg', q(on('selected')), under);
          const bar = stateColor(classes, 'border', q(on('selected')), fill);
          expect(contrastRatio(fill, under), `fill ${fill} on --${surface}`).toBeGreaterThanOrEqual(
            MIN_FILL_CONTRAST,
          );
          expect(contrastRatio(bar, fill), `bar ${bar} on ${fill}`).toBeGreaterThanOrEqual(
            MIN_NON_TEXT_CONTRAST,
          );
          expect(contrastRatio(bar, under), `bar ${bar} on --${surface}`).toBeGreaterThanOrEqual(
            MIN_NON_TEXT_CONTRAST,
          );
        }
      });

      it(`${scheme}: an unselected row’s start edge shows no bar`, async () => {
        const { options } = await render();
        const classes = [...options()[0].classList];
        const under = tokens['background'];
        expect(stateColor(classes, 'border', q(on()), under)).toBe(under);
      });

      it(`${scheme}: a row’s box shows against the surface and the row’s fills (3:1), unchecked by its border and checked by its fill, and its tick reaches 4.5:1`, async () => {
        const fixture = TestBed.createComponent(CheckedHost);
        fixture.componentInstance.checked.set([1]);
        await fixture.whenStable();
        const box = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
          '[data-slot="select-list-check"]',
        )!;
        const classes = [...box.classList];
        for (const under of [...SURFACES, 'accent'].map((name) => tokens[name])) {
          const border = stateColor(classes, 'border', q(on()), under);
          expect(
            contrastRatio(border, under),
            `unchecked border ${border} on ${under}`,
          ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
          const fill = stateColor(classes, 'bg', q(on('checked')), under);
          expect(
            contrastRatio(fill, under),
            `checked fill ${fill} on ${under}`,
          ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
        }
        const tick = [...box.querySelector('neat-icon')!.classList];
        const tickOn = tokens['primary'];
        const tickColor = stateColor(tick, 'text', q(on()), tickOn);
        expect(
          contrastRatio(tickColor, tickOn),
          `tick ${tickColor} on ${tickOn}`,
        ).toBeGreaterThanOrEqual(4.5);
      });

      it(`${scheme}: the header’s text reaches 4.5:1 on its fill, whichever surface --neat-surface names`, async () => {
        const { header } = await render();
        const classes = [...header()!.classList];
        // The fill is `--neat-surface`: the page's background, a dialog's or popover's surface, or
        // an app's card that sets it.
        for (const surface of ['background', 'popover', 'card']) {
          const fill = tokens[surface];
          const text = stateColor(classes, 'text', q(on()), fill, tokens['foreground']);
          expect(contrastRatio(text, fill), `${text} on --${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      });

      describe(`${scheme}: toned rows, on the content background`, () => {
        const TINTED: NeatTone[] = ['success', 'warning', 'danger', 'info', 'highlight'];
        const under = tokens['background'];

        it('keep body and muted text at 4.5:1 at rest, hovered and selected', async () => {
          const { row } = await renderToned();
          for (const tone of TINTED) {
            const classes = [...row(tone).classList];
            for (const state of [on(), on('hover'), on('selected')]) {
              const fill = stateColor(classes, 'bg', q(state), under);
              for (const text of ['foreground', 'muted-foreground']) {
                expect(
                  contrastRatio(tokens[text], fill),
                  `${tone}, [${state.join(', ')}] --${text} on ${fill}`,
                ).toBeGreaterThanOrEqual(4.5);
              }
            }
          }
        });

        it(`show hover and selection on the tint (${MIN_FILL_CONTRAST}:1), and the selected row's bar (${MIN_NON_TEXT_CONTRAST}:1, against its fill and the surface)`, async () => {
          const { row } = await renderToned();
          for (const tone of TINTED) {
            const classes = [...row(tone).classList];
            const rest = stateColor(classes, 'bg', q(on()), under);
            expect(rest, `${tone} is tinted`).not.toBe(under);
            for (const state of ['hover', 'selected']) {
              const fill = stateColor(classes, 'bg', q(on(state)), under);
              expect(
                contrastRatio(fill, rest),
                `${tone}, ${state}: ${fill} on ${rest}`,
              ).toBeGreaterThanOrEqual(MIN_FILL_CONTRAST);
            }
            const fill = stateColor(classes, 'bg', q(on('selected')), under);
            const bar = stateColor(classes, 'border', q(on('selected')), fill);
            expect(
              contrastRatio(bar, fill),
              `${tone}: bar ${bar} on ${fill}`,
            ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
            expect(
              contrastRatio(bar, under),
              `${tone}: bar ${bar} on --background`,
            ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
            expect(stateColor(classes, 'border', q(on()), rest), `${tone}: no bar at rest`).toBe(
              rest,
            );
          }
        });

        it('show a checked row’s box on every tint (3:1), unchecked by its border and checked by its fill', async () => {
          const { row } = await renderToned((host) => host.checkable.set(true));
          for (const tone of TINTED) {
            const rowClasses = [...row(tone).classList];
            const box = [
              ...row(tone).querySelector<HTMLElement>('[data-slot="select-list-check"]')!.classList,
            ];
            for (const state of [on(), on('hover'), on('selected')]) {
              const fill = stateColor(rowClasses, 'bg', q(state), under);
              const border = stateColor(box, 'border', q(on()), fill);
              expect(
                contrastRatio(border, fill),
                `${tone}, [${state.join(', ')}]: border ${border} on ${fill}`,
              ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
              const checked = stateColor(box, 'bg', q(on('checked')), fill);
              expect(
                contrastRatio(checked, fill),
                `${tone}, [${state.join(', ')}]: checked ${checked} on ${fill}`,
              ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
            }
          }
        });
      });

      it(`${scheme}: group headings reach 4.5:1 on their band, muted ones too`, async () => {
        const { headings } = await renderGrouped();
        for (const heading of [headings()[0], headings()[2]]) {
          const classes = [...heading.classList];
          // The band is opaque, so whatever the list sits on, the text is on the band.
          for (const surface of ['background', 'popover', 'card']) {
            const band = stateColor(classes, 'bg', q(on()), tokens[surface]);
            expect(band).toBe(tokens['muted']);
            const text = stateColor(classes, 'text', q(on()), band, tokens['foreground']);
            expect(contrastRatio(text, band), `${text} on ${band}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      });

      it(`${scheme}: the empty message reaches 4.5:1 on the surfaces`, async () => {
        const { fixture, host, element } = await render();
        host.items.set([]);
        await fixture.whenStable();
        const classes = [
          ...element.querySelector<HTMLElement>('[data-slot="select-list-empty"]')!.classList,
        ];
        for (const surface of SURFACES) {
          const under = tokens[surface];
          const text = stateColor(classes, 'text', q(on()), under, tokens['foreground']);
          expect(contrastRatio(text, under), `${text} on --${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });
});
