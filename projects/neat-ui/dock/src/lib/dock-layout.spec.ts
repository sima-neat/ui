import type { SerializedGridObject } from 'dockview-core';
import { dockviewLayout, panelOf, panelOptions } from './dock-layout';
import type { NeatDockPanel } from './dock-model';

const A: NeatDockPanel = { id: 'a', title: 'A', type: 'note' };
const B: NeatDockPanel = { id: 'b', title: 'B', type: 'note' };
const C: NeatDockPanel = { id: 'c', title: 'C', type: 'camera', inputs: { camera: 'down' } };

/** A grid node's shape: a group as its views, a split as its children, each with its size. */
type Shape = { size?: number; views: string[] } | { size?: number; split: Shape[] };

function shape(node: SerializedGridObject<{ views: string[] }>): Shape {
  return node.type === 'leaf'
    ? { size: node.size, views: (node.data as { views: string[] }).views }
    : {
        size: node.size,
        split: (node.data as SerializedGridObject<{ views: string[] }>[]).map(shape),
      };
}

describe('dockviewLayout', () => {
  it('sizes a row’s children by their shares, across its width', () => {
    const { grid } = dockviewLayout(
      { row: [{ tabs: [A] }, { tabs: [B] }], shares: [3, 2] },
      1000,
      500,
    );

    expect(grid.orientation).toBe('HORIZONTAL');
    expect([grid.width, grid.height]).toEqual([1000, 500]);
    expect(shape(grid.root)).toEqual({
      size: 500,
      split: [
        { size: 600, views: ['a'] },
        { size: 400, views: ['b'] },
      ],
    });
  });

  it('shares equally without shares, and nests a column in a row along the height', () => {
    const { grid } = dockviewLayout(
      { row: [{ tabs: [A] }, { column: [{ tabs: [B] }, { tabs: [C] }], shares: [1, 3] }] },
      800,
      400,
    );

    expect(shape(grid.root)).toEqual({
      size: 400,
      split: [
        { size: 400, views: ['a'] },
        {
          size: 400,
          split: [
            { size: 100, views: ['b'] },
            { size: 300, views: ['c'] },
          ],
        },
      ],
    });
  });

  it('splices a row inside a row into it, since the grid alternates rows and columns', () => {
    const { grid } = dockviewLayout(
      { row: [{ tabs: [A] }, { row: [{ tabs: [B] }, { tabs: [C] }] }] },
      1000,
      500,
    );

    expect(shape(grid.root)).toEqual({
      size: 500,
      split: [
        { size: 500, views: ['a'] },
        { size: 250, views: ['b'] },
        { size: 250, views: ['c'] },
      ],
    });
  });

  it('starts a column at the root along the height', () => {
    const { grid } = dockviewLayout({ column: [{ tabs: [A] }, { tabs: [B] }] }, 1000, 600);

    expect(grid.orientation).toBe('VERTICAL');
    expect(shape(grid.root)).toEqual({
      size: 1000,
      split: [
        { size: 300, views: ['a'] },
        { size: 300, views: ['b'] },
      ],
    });
  });

  it('makes a lone group a row of one, at a nominal size while the dock has none', () => {
    const { grid } = dockviewLayout({ tabs: [A, B] }, 0, 0);

    expect(grid.orientation).toBe('HORIZONTAL');
    expect([grid.width, grid.height]).toEqual([1000, 1000]);
    expect(shape(grid.root)).toEqual({ size: 1000, split: [{ size: 1000, views: ['a', 'b'] }] });
  });

  it('puts each group’s first panel in front, the first group active, and keeps type and inputs', () => {
    const layout = dockviewLayout({ row: [{ tabs: [A, B] }, { tabs: [C] }] }, 1000, 500);
    const groups = (layout.grid.root.data as SerializedGridObject<object>[]).map(
      (node) => node.data,
    );

    expect(groups).toEqual([
      { id: '1', views: ['a', 'b'], activeView: 'a' },
      { id: '2', views: ['c'], activeView: 'c' },
    ]);
    expect(layout.activeGroup).toBe('1');
    expect(layout.panels['c']).toEqual({
      id: 'c',
      title: 'C',
      contentComponent: 'camera',
      params: { type: 'camera', inputs: { camera: 'down' } },
    });
    expect(layout.panels['a'].params).toStrictEqual({ type: 'note' });
  });

  it('keeps a panel that cannot be closed so, and leaves the flag out where the app did', () => {
    const pinned: NeatDockPanel = { id: 'p', title: 'P', type: 'note', closable: false };
    const open: NeatDockPanel = { id: 'o', title: 'O', type: 'note', closable: true };
    const layout = dockviewLayout({ tabs: [A, pinned, open] }, 1000, 500);

    expect(layout.panels['p'].params).toStrictEqual({ type: 'note', closable: false });
    expect(layout.panels['o'].params).toStrictEqual({ type: 'note', closable: true });
    expect(layout.panels['a'].params).toStrictEqual({ type: 'note' });
    for (const panel of [A, C, pinned, open])
      expect(panelOf(panelOptions(panel))).toStrictEqual(panel);
  });

  it('reads no panel from params the dock did not write', () => {
    for (const params of [
      {},
      { type: 7 },
      { type: 'note', inputs: 'down' },
      { type: 'note', inputs: ['down'] },
      { type: 'note', inputs: null },
      { type: 'note', inputs: { camera: { name: 'down' } } },
      { type: 'note', inputs: { camera: undefined } },
      { type: 'note', closable: 'no' },
      { type: 'note', closable: null },
      'note',
      undefined,
    ]) {
      expect(panelOf({ id: 'x', title: 'X', params }), JSON.stringify(params)).toBeUndefined();
    }
    expect(
      panelOf({
        id: 'x',
        params: { type: 'note', inputs: { a: 'down', b: 2, c: false, d: null }, closable: true },
      }),
    ).toStrictEqual({
      id: 'x',
      title: 'x',
      type: 'note',
      inputs: { a: 'down', b: 2, c: false, d: null },
      closable: true,
    });
  });

  describe('in dev mode', () => {
    const twoGroups = (shares: readonly number[]) => ({
      row: [{ tabs: [A] }, { tabs: [B] }],
      shares,
    });

    it('throws for shares that are not one positive number for each child', () => {
      for (const shares of [[0, 1], [-1, 2], [1, Number.NaN], [1, Infinity], [1], [1, 2, 3]]) {
        expect(() => dockviewLayout(twoGroups(shares), 1000, 500, true), String(shares)).toThrow(
          `neat-dock: a row's shares must be one positive number for each of its 2 children, not [${shares.join(', ')}]`,
        );
      }
      expect(() =>
        dockviewLayout({ column: [{ tabs: [A] }, { tabs: [B] }], shares: [0, 0] }, 1000, 500, true),
      ).toThrow("neat-dock: a column's shares must be one positive number");
    });

    it('throws for a panel id the layout names twice', () => {
      const again = { ...A, title: 'A again' };
      expect(() =>
        dockviewLayout({ row: [{ tabs: [A] }, { tabs: [B, again] }] }, 1000, 500, true),
      ).toThrow('neat-dock: the default layout has the panel id "a" twice');
      const named = { ...A, id: 'constructor' };
      expect(() => dockviewLayout({ tabs: [named] }, 1000, 500, true)).not.toThrow();
    });
  });

  describe('outside dev mode', () => {
    it('shares equally where the shares are wrong', () => {
      const { grid } = dockviewLayout(
        { row: [{ tabs: [A] }, { tabs: [B] }], shares: [0, 1] },
        1000,
        500,
        false,
      );

      expect(shape(grid.root)).toEqual({
        size: 500,
        split: [
          { size: 500, views: ['a'] },
          { size: 500, views: ['b'] },
        ],
      });
    });

    it('leaves out a panel whose id the layout already has', () => {
      const again = { ...A, title: 'A again' };
      const layout = dockviewLayout(
        { row: [{ tabs: [A] }, { tabs: [B, again] }] },
        1000,
        500,
        false,
      );

      expect(shape(layout.grid.root)).toEqual({
        size: 500,
        split: [
          { size: 500, views: ['a'] },
          { size: 500, views: ['b'] },
        ],
      });
      expect(layout.panels['a'].title).toBe('A');
    });
  });
});
