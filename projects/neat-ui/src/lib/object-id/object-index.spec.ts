import { objectIndex } from './object-index';

describe('objectIndex', () => {
  it('finds an object by its id', () => {
    expect(objectIndex([{ id: 'a' }, { id: 'b' }], 'b')).toBe(1);
  });

  it('finds an object without an id by its index', () => {
    expect(objectIndex([{}, {}], 1)).toBe(1);
  });

  it('names the first object of an id that repeats', () => {
    expect(objectIndex([{ id: 'x' }, { id: 'a' }, { id: 'a' }], 'a')).toBe(1);
  });

  it('takes an id before an index where both could name an object', () => {
    // Object 2's id is 0, and object 0 has an id of its own: 0 names object 2.
    expect(objectIndex([{ id: 'a' }, {}, { id: 0 }], 0)).toBe(2);
  });

  it('names nothing for an index whose object has an id, or no object', () => {
    expect(objectIndex([{ id: 'a' }, {}], 0)).toBe(-1);
    expect(objectIndex([{}, {}], 2)).toBe(-1);
    expect(objectIndex([{}, {}], 0.5)).toBe(-1);
    expect(objectIndex([{}, {}], -1)).toBe(-1);
    expect(objectIndex([{}], 'nobody')).toBe(-1);
    expect(objectIndex([{}], null)).toBe(-1);
  });
});
