import { NEAT_MAP_OPENFREEMAP, isPmtiles } from './tiles';

describe('isPmtiles', () => {
  it('knows a .pmtiles file, relative or absolute, in any case, before ? or #', () => {
    expect(isPmtiles('map/area.pmtiles')).toBe(true);
    expect(isPmtiles('https://x/a.PMTILES?v=2')).toBe(true);
    expect(isPmtiles('/a.pmtiles#z')).toBe(true);
  });

  it('takes any other address for a TileJSON address', () => {
    expect(isPmtiles(NEAT_MAP_OPENFREEMAP)).toBe(false);
    expect(isPmtiles('https://x/pmtiles/tiles.json')).toBe(false);
    expect(isPmtiles('https://x/a.pmtiles.json?f=a.pmtiles')).toBe(false);
  });
});
