import type { SerializedDockview } from 'dockview-core';
import { layoutStore, savedLayoutOf } from './layout-store';

const KEY = 'test.layout-store';

/** A layout as dockview's `toJSON()` gives it: what the store keeps, without looking inside. */
const LAYOUT = {
  grid: {
    root: { type: 'branch', data: [] },
    width: 100,
    height: 100,
    orientation: 'HORIZONTAL',
  },
  panels: {},
} as unknown as SerializedDockview;

describe('savedLayoutOf', () => {
  it('reads the saved format', () => {
    expect(savedLayoutOf({ version: 1, layout: LAYOUT })).toStrictEqual({
      version: 1,
      layout: LAYOUT,
    });
  });

  it('leaves out pop-out groups, which the dock never opens', () => {
    const popoutGroups = [{ data: { id: '9', views: ['p'] }, position: null }];

    expect(savedLayoutOf({ version: 1, layout: { ...LAYOUT, popoutGroups } })).toStrictEqual({
      version: 1,
      layout: LAYOUT,
    });
  });

  it('refuses another version, a layout that is not an object, and what is not the format', () => {
    for (const stored of [
      { version: 2, layout: LAYOUT },
      { layout: LAYOUT },
      { version: '1', layout: LAYOUT },
      { version: 1, layout: 42 },
      { version: 1, layout: null },
      { version: 1, layout: [] },
      { version: 1 },
      LAYOUT,
      42,
      'layout',
      null,
      [],
    ]) {
      expect(savedLayoutOf(stored), JSON.stringify(stored)).toBeUndefined();
    }
  });
});

describe('layoutStore', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('keeps nothing until it saves', () => {
    expect(layoutStore(KEY).saved).toBeUndefined();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('saves the layout with its version, and reads it back', () => {
    layoutStore(KEY).save(LAYOUT);

    expect(JSON.parse(localStorage.getItem(KEY)!)).toStrictEqual({ version: 1, layout: LAYOUT });
    expect(layoutStore(KEY).saved).toStrictEqual(LAYOUT);
  });

  it('reads nothing from a value it cannot read', () => {
    for (const text of ['{', '{"version":2,"layout":{}}', '{"version":1,"layout":42}']) {
      localStorage.setItem(KEY, text);
      expect(layoutStore(KEY).saved, text).toBeUndefined();
    }
  });

  it('reads nothing and keeps nothing where storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    });
    const store = layoutStore(KEY);

    expect(store.saved).toBeUndefined();
    expect(() => store.save(LAYOUT)).not.toThrow();
  });
});
