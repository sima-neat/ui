// The map region command's terrain (projects/neat-ui/bin/map-region/terrain.mjs): Mapterhorn's
// list of archives and the tiles cut from them, read by byte ranges from fixture archives through a
// fake `fetch`; nothing is downloaded.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { tileIdToZxy } from 'pmtiles';
import { RegionError } from '../projects/neat-ui/bin/map-region/args.mjs';
import { formatSize } from '../projects/neat-ui/bin/map-region/download.mjs';
import { tileRange } from '../projects/neat-ui/bin/map-region/geo.mjs';
import { openArchive } from '../projects/neat-ui/bin/map-region/pmtiles-file.mjs';
import {
  cutTerrain,
  MAPTERHORN_LIST,
  terrainArchives,
} from '../projects/neat-ui/bin/map-region/terrain.mjs';
import { rangeServer, scratch, terrainArchive, webpTile } from './map-region-fixtures.mjs';

const folders = scratch();
afterEach(() => folders.cleanup());

const PLANET = 'https://download.example/planet.pmtiles';
/** The area archive of zoom 6 tile 33/22, which holds Stuttgart. */
const AREA = 'https://download.example/6-33-22.pmtiles';

/** A shape inside tile 6/33/22. */
const STUTTGART = {
  label: '--box 9.17,48.76,9.2,48.78',
  west: 9.17,
  south: 48.76,
  east: 9.2,
  north: 48.78,
};
/** A shape in a zoom 6 tile that has no area archive. */
const DESERT = { label: '--box 50,30,50.03,30.02', west: 50, south: 30, east: 50.03, north: 30.02 };

/** A list item as Mapterhorn's `download_urls.json` gives it. */
const item = (name, url, min_zoom, max_zoom) => ({
  name,
  url,
  md5sum: '0'.repeat(32),
  size: 1,
  min_lon: -180,
  min_lat: -85,
  max_lon: 180,
  max_lat: 85,
  min_zoom,
  max_zoom,
});

const LIST = {
  version: '0.0.13',
  items: [
    item('planet.pmtiles', PLANET, 0, 12),
    item('6-33-22.pmtiles', AREA, 13, 15),
    item('attribution.json', 'https://download.example/attribution.json', 0, 0),
  ],
};

/**
 * Mapterhorn as a fake server: its list, a planet with the tiles of both shapes at zoom 0 to 12
 * and the area archive 6/33/22 with Stuttgart's at zoom 13 to 15.
 */
async function mapterhorn() {
  const dir = folders.dir();
  const files = new Map([
    [MAPTERHORN_LIST, { data: Buffer.from(JSON.stringify(LIST)) }],
    [
      PLANET,
      {
        etag: '"planet-1"',
        data: await terrainArchive(join(dir, 'planet.pmtiles'), {
          shapes: [STUTTGART, DESERT],
          minZoom: 0,
          maxZoom: 12,
          label: 'planet',
        }),
      },
    ],
    [
      AREA,
      {
        etag: '"area-1"',
        data: await terrainArchive(join(dir, 'area.pmtiles'), {
          shapes: [STUTTGART],
          minZoom: 13,
          maxZoom: 15,
          label: 'area',
        }),
      },
    ],
  ]);
  return { files, ...rangeServer(files), out: folders.dir() };
}

/** The tiles of an archive on disk: `{ 'z/x/y': text }`. */
async function tilesOf(path) {
  const archive = await openArchive(path);
  try {
    const tiles = {};
    for await (const entry of archive.entries()) {
      const text = Buffer.from(await archive.tile(entry)).toString('latin1');
      for (let i = 0; i < entry.runLength; i++)
        tiles[tileIdToZxy(entry.tileId + i).join('/')] = text;
    }
    return { header: archive.header, metadata: archive.metadata, tiles };
  } finally {
    await archive.close();
  }
}

/** What the tiles of `shape` from `minZoom` to `maxZoom` hold when read from `label`'s archive. */
function expected(shape, minZoom, maxZoom, label) {
  const tiles = {};
  for (let zoom = minZoom; zoom <= maxZoom; zoom++) {
    const { x0, y0, x1, y1 } = tileRange(shape, zoom);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        tiles[`${zoom}/${x}/${y}`] = webpTile(`${zoom}/${x}/${y} ${label}`).toString('latin1');
      }
    }
  }
  return tiles;
}

const offline = async () => {
  throw new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND') });
};

test("Mapterhorn's list gives the planet and the area archives, each with its tile and zooms", async () => {
  const { fetch } = await mapterhorn();
  assert.deepEqual(await terrainArchives({ fetch }), {
    planet: { url: PLANET, tile: { zoom: 0, x: 0, y: 0 }, minzoom: 0, maxzoom: 12 },
    areas: [{ url: AREA, tile: { zoom: 6, x: 33, y: 22 }, minzoom: 13, maxzoom: 15 }],
  });
});

test('a list without the planet, or no JSON, is refused', async () => {
  const files = new Map([[MAPTERHORN_LIST, { data: Buffer.from(JSON.stringify({ items: [] })) }]]);
  await assert.rejects(terrainArchives(rangeServer(files)), (error) => {
    assert.ok(error instanceof RegionError);
    assert.match(error.message, /lists no planet archive; try again later, or leave out --terrain/);
    return true;
  });
  files.set(MAPTERHORN_LIST, { data: Buffer.from('<html>') });
  await assert.rejects(terrainArchives(rangeServer(files)), (error) => {
    assert.ok(error instanceof RegionError);
    assert.match(error.message, /is no JSON; try again later, or leave out --terrain/);
    return true;
  });
});

test('with no network the list says to try again or leave out --terrain', async () => {
  await assert.rejects(terrainArchives({ fetch: offline }), (error) => {
    assert.ok(error instanceof RegionError);
    assert.equal(
      error.message,
      `cannot download ${MAPTERHORN_LIST} (getaddrinfo ENOTFOUND); try again, or leave out --terrain`,
    );
    return true;
  });
});

test("a shape's tiles come from the planet to zoom 12 and from its area archive above, byte for byte", async () => {
  const { fetch, asked, out } = await mapterhorn();
  const sources = await terrainArchives({ fetch });
  const output = join(out, 'terrain.pmtiles');
  const lines = [];
  const result = await cutTerrain({
    shapes: [STUTTGART],
    minzoom: 10,
    maxzoom: 15,
    sources,
    fetch,
    output,
    log: (line) => lines.push(line),
  });

  const { header, metadata, tiles } = await tilesOf(output);
  const want = { ...expected(STUTTGART, 10, 12, 'planet'), ...expected(STUTTGART, 13, 15, 'area') };
  assert.deepEqual(tiles, want);
  assert.equal(header.tileType, 4);
  assert.equal(header.tileCompression, 1);
  assert.equal(header.minZoom, 10);
  assert.equal(header.maxZoom, 15);
  assert.deepEqual(metadata, { encoding: 'terrarium', minzoom: 10, maxzoom: 15 });

  const bytes = Object.values(want).reduce((sum, text) => sum + text.length, 0);
  assert.deepEqual(result, { tiles: Object.keys(want).length, maxzoom: 15, bytes });
  assert.deepEqual(lines, [
    `Reading ${result.tiles} terrain tiles (${formatSize(bytes)}) at zoom 10 to 15 from Mapterhorn`,
  ]);
  // Only ranges of the archives are read, never a whole archive.
  assert.ok(asked.filter(({ url }) => url !== MAPTERHORN_LIST).every(({ range }) => range));
});

test('a shape with no area archive is cut to zoom 12, and the log says so', async () => {
  const { fetch, out } = await mapterhorn();
  const output = join(out, 'terrain.pmtiles');
  const lines = [];
  const result = await cutTerrain({
    shapes: [DESERT],
    minzoom: 11,
    maxzoom: 15,
    sources: await terrainArchives({ fetch }),
    fetch,
    output,
    log: (line) => lines.push(line),
  });

  const { header, metadata, tiles } = await tilesOf(output);
  assert.deepEqual(tiles, expected(DESERT, 11, 12, 'planet'));
  assert.equal(header.maxZoom, 12);
  assert.deepEqual(metadata, { encoding: 'terrarium', minzoom: 11, maxzoom: 12 });
  assert.equal(result.maxzoom, 12);
  assert.ok(
    lines.includes(
      `Mapterhorn's terrain for ${DESERT.label} goes up to zoom 12, not 15: above it, MapLibre enlarges the zoom 12 tiles`,
    ),
    lines.join('\n'),
  );
});

test("an area archive that ends below --maxzoom cuts its shape at its own last zoom; each shape's is said", async () => {
  const { fetch, out } = await mapterhorn();
  const output = join(out, 'terrain.pmtiles');
  const lines = [];
  const result = await cutTerrain({
    shapes: [STUTTGART, DESERT],
    minzoom: 12,
    maxzoom: 16,
    sources: await terrainArchives({ fetch }),
    fetch,
    output,
    log: (line) => lines.push(line),
  });

  const { tiles } = await tilesOf(output);
  assert.deepEqual(tiles, {
    ...expected(STUTTGART, 12, 12, 'planet'),
    ...expected(DESERT, 12, 12, 'planet'),
    ...expected(STUTTGART, 13, 15, 'area'),
  });
  assert.equal(result.maxzoom, 15);
  assert.deepEqual(lines.slice(1), [
    `Mapterhorn's terrain for ${STUTTGART.label} goes up to zoom 15, not 16: above it, MapLibre enlarges the zoom 15 tiles`,
    `Mapterhorn's terrain for ${DESERT.label} goes up to zoom 12, not 16: above it, MapLibre enlarges the zoom 12 tiles`,
  ]);
});

test('a shape with no terrain at these zooms beside one with some is said, and the rest is cut', async () => {
  const { fetch, out } = await mapterhorn();
  const output = join(out, 'terrain.pmtiles');
  const lines = [];
  const result = await cutTerrain({
    shapes: [STUTTGART, DESERT],
    minzoom: 13,
    maxzoom: 15,
    sources: await terrainArchives({ fetch }),
    fetch,
    output,
    log: (line) => lines.push(line),
  });
  assert.deepEqual((await tilesOf(output)).tiles, expected(STUTTGART, 13, 15, 'area'));
  assert.equal(result.maxzoom, 15);
  assert.deepEqual(lines.slice(1), [`Mapterhorn has no terrain for ${DESERT.label}`]);
});

/** Cuts zoom 13 of Stuttgart from `fetch`'s Mapterhorn into `out`, as the refusals need. */
const cutWith = async (fetch, out) =>
  cutTerrain({
    shapes: [STUTTGART],
    minzoom: 13,
    maxzoom: 13,
    sources: await terrainArchives({ fetch }),
    fetch,
    output: join(out, 'terrain.pmtiles'),
    log: () => {},
  });

test('a file that is no PMTiles archive is refused by its address, not by the package’s words', async () => {
  const { files, fetch, out } = await mapterhorn();
  files.get(AREA).data = Buffer.from('<html>Not here</html>'.padEnd(200, ' '));
  await assert.rejects(cutWith(fetch, out), (error) => {
    assert.ok(error instanceof RegionError);
    assert.match(error.message, new RegExp(`^${AREA} is no PMTiles archive the command reads \\(`));
    return true;
  });
  assert.equal(existsSync(join(out, 'terrain.pmtiles')), false);
});

test('a whole file answered without its length, for a range, is refused as no range answer', async () => {
  const { fetch: serve, out } = await mapterhorn();
  const fetch = async (url, init) => {
    const response = await serve(url, init);
    if (!url.startsWith(AREA)) return response;
    // A server that ignores the range and sends the file whole, its length not said.
    const whole = await serve(url);
    return new Response(whole.body, { status: 200 });
  };
  await assert.rejects(cutWith(fetch, out), (error) => {
    assert.ok(error instanceof RegionError);
    assert.equal(
      error.message,
      `${AREA} answers no range requests; try again later, or leave out --terrain`,
    );
    return true;
  });
});

test('an archive of other tiles than uncompressed WebP is refused', async () => {
  const { files, fetch, out } = await mapterhorn();
  files.get(AREA).data = await terrainArchive(join(out, 'png.pmtiles'), {
    shapes: [STUTTGART],
    minZoom: 13,
    maxZoom: 15,
    label: 'area',
    tileType: 2,
  });
  await assert.rejects(
    cutTerrain({
      shapes: [STUTTGART],
      minzoom: 13,
      maxzoom: 13,
      sources: await terrainArchives({ fetch }),
      fetch,
      output: join(out, 'terrain.pmtiles'),
      log: () => {},
    }),
    (error) => {
      assert.ok(error instanceof RegionError);
      assert.equal(
        error.message,
        `${AREA} holds no uncompressed WebP tiles (tile type 2, compression 1), which the command reads`,
      );
      return true;
    },
  );
});

test('shapes Mapterhorn has no terrain for are refused, and no file is written', async () => {
  const { fetch, out } = await mapterhorn();
  const output = join(out, 'terrain.pmtiles');
  await assert.rejects(
    cutTerrain({
      shapes: [DESERT],
      minzoom: 13,
      maxzoom: 15,
      sources: await terrainArchives({ fetch }),
      fetch,
      output,
      log: () => {},
    }),
    (error) => {
      assert.ok(error instanceof RegionError);
      assert.equal(
        error.message,
        `Mapterhorn has no terrain for ${DESERT.label} at zoom 13 to 15; leave out --terrain`,
      );
      return true;
    },
  );
  assert.equal(existsSync(output), false);
});

test('with no network the cut says to try again or leave out --terrain', async () => {
  const { fetch, out } = await mapterhorn();
  const sources = await terrainArchives({ fetch });
  await assert.rejects(
    cutTerrain({
      shapes: [STUTTGART],
      minzoom: 12,
      maxzoom: 13,
      sources,
      fetch: offline,
      output: join(out, 'terrain.pmtiles'),
      log: () => {},
    }),
    (error) => {
      assert.ok(error instanceof RegionError);
      assert.equal(
        error.message,
        `cannot download ${PLANET} (getaddrinfo ENOTFOUND); try again, or leave out --terrain`,
      );
      return true;
    },
  );
});

test('an archive that changes while it is read is refused', async () => {
  const { files, fetch, out } = await mapterhorn();
  const sources = await terrainArchives({ fetch });
  let reads = 0;
  const changing = (url, init) => {
    if (url === AREA && ++reads === 2) files.get(AREA).etag = '"area-2"';
    return fetch(url, init);
  };
  await assert.rejects(
    cutTerrain({
      shapes: [STUTTGART],
      minzoom: 13,
      maxzoom: 15,
      sources,
      fetch: changing,
      output: join(out, 'terrain.pmtiles'),
      log: () => {},
    }),
    (error) => {
      assert.ok(error instanceof RegionError);
      assert.equal(error.message, `${AREA} changed while it was read; try again`);
      return true;
    },
  );
});

test('a server that answers a range with the whole file, or an error, is refused', async () => {
  const { fetch, out } = await mapterhorn();
  const sources = await terrainArchives({ fetch });
  const cut = (fake) =>
    cutTerrain({
      shapes: [STUTTGART],
      minzoom: 12,
      maxzoom: 12,
      sources,
      fetch: fake,
      output: join(out, 'terrain.pmtiles'),
      log: () => {},
    });
  const whole = (url, init) => fetch(url, { ...init, headers: {} });
  await assert.rejects(cut(whole), (error) => {
    assert.ok(error instanceof RegionError);
    assert.equal(
      error.message,
      `${PLANET} answers no range requests; try again later, or leave out --terrain`,
    );
    return true;
  });
  const failing = async () => new Response('busy', { status: 503 });
  await assert.rejects(cut(failing), (error) => {
    assert.ok(error instanceof RegionError);
    assert.equal(
      error.message,
      `cannot download ${PLANET}: HTTP 503; try again, or leave out --terrain`,
    );
    return true;
  });
});
