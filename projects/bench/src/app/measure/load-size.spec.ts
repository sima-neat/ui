import { loadSizeOf } from './load-size';

const query = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });
const DEFAULTS = { objects: 100, points: 30_000 };

describe('loadSizeOf', () => {
  it('takes the defaults where the query names no size', () => {
    expect(loadSizeOf(query({}), DEFAULTS)).toEqual(DEFAULTS);
  });

  it('takes whole numbers from 0 up, and the default for anything else', () => {
    expect(loadSizeOf(query({ points: '0', objects: '400' }), DEFAULTS)).toEqual({
      objects: 400,
      points: 0,
    });
    expect(loadSizeOf(query({ points: '-1', objects: 'many' }), DEFAULTS)).toEqual(DEFAULTS);
    expect(loadSizeOf(query({ points: '1.5' }), DEFAULTS).points).toBe(30_000);
  });
});
