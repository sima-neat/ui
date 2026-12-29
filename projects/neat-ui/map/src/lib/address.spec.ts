import { resolveAddress } from './address';

describe('resolveAddress', () => {
  it('resolves an address against the base, a relative one under its sub-path', () => {
    expect(resolveAddress('map/a.webp', 'https://h/ui/')).toBe('https://h/ui/map/a.webp');
    expect(resolveAddress('/a.webp', 'https://h/ui/')).toBe('https://h/a.webp');
    expect(resolveAddress('https://x.org/t.json?v=2', 'https://h/ui/')).toBe(
      'https://x.org/t.json?v=2',
    );
  });

  it('gives the parser’s words for a malformed address, never a throw', () => {
    for (const malformed of ['http://[', 'https://a b.org/', 'http://:80']) {
      const resolved = resolveAddress(malformed, 'https://h/ui/');
      expect(resolved, malformed).toEqual({ error: expect.any(String) });
      expect((resolved as { error: string }).error, malformed).not.toBe('');
    }
  });
});
