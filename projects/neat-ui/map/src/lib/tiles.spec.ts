import {
  NEAT_MAP_MAPTERHORN,
  NEAT_MAP_OPENFREEMAP,
  isPmtiles,
  terrainExaggeration,
  terrainSource,
} from './tiles';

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

describe('terrainSource', () => {
  it('sends a .pmtiles file through the pmtiles protocol, resolved against the base', () => {
    expect(terrainSource({ tiles: 'map/t.pmtiles' }, 'https://h/ui/')).toEqual({
      type: 'raster-dem',
      url: 'pmtiles://https://h/ui/map/t.pmtiles',
      encoding: 'terrarium',
      tileSize: 512,
    });
  });

  it('leaves a TileJSON address as resolved', () => {
    expect(terrainSource({ tiles: NEAT_MAP_MAPTERHORN }, 'https://h/ui/').url).toBe(
      NEAT_MAP_MAPTERHORN,
    );
  });
});

describe('terrainExaggeration', () => {
  it('is 1 when unset or not a finite number', () => {
    for (const exaggeration of [undefined, NaN, Infinity, -Infinity]) {
      expect(terrainExaggeration({ tiles: 'a', exaggeration })).toBe(1);
    }
  });

  it('holds the value to 0..5 and keeps one inside', () => {
    expect(terrainExaggeration({ tiles: 'a', exaggeration: -1 })).toBe(0);
    expect(terrainExaggeration({ tiles: 'a', exaggeration: 9 })).toBe(5);
    expect(terrainExaggeration({ tiles: 'a', exaggeration: 1.5 })).toBe(1.5);
  });
});
