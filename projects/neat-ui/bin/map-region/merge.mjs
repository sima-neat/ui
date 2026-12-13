// Merging the cuts of several extracts into one archive: their tiles side by side, never one
// tile's content merged with another's. Two cuts with the same tile are refused, naming the shapes
// of each, since a vector tile cut from one extract holds nothing of the other's ground.
import { tileIdToZxy } from 'pmtiles';
import { RegionError } from './args.mjs';
import { centerOf, unionBounds } from './geo.mjs';
import { openArchive, writeArchive } from './pmtiles-file.mjs';

/**
 * Two `vector_layers` entries of one id as one: their fields together, their zooms' extent, and no
 * zoom where neither has one (JSON would write an infinite one as null).
 */
function mergeLayer(a, b) {
  const extent = (pick, values) => {
    const given = values.filter(Number.isFinite);
    return given.length ? { value: pick(...given) } : null;
  };
  const min = extent(Math.min, [a.minzoom, b.minzoom]);
  const max = extent(Math.max, [a.maxzoom, b.maxzoom]);
  return {
    ...a,
    fields: { ...b.fields, ...a.fields },
    ...(min && { minzoom: min.value }),
    ...(max && { maxzoom: max.value }),
  };
}

/**
 * The metadata of the merged archive: one `vector_layers` list (each layer once, its fields and
 * zooms those of all), and every other key the archives agree on. A key they differ in (the
 * extract's replication time, say) describes one extract alone and is left out.
 */
export function mergeMetadata(list) {
  const layers = new Map();
  for (const metadata of list) {
    for (const layer of metadata.vector_layers ?? []) {
      layers.set(layer.id, layers.has(layer.id) ? mergeLayer(layers.get(layer.id), layer) : layer);
    }
  }
  const merged = {};
  for (const key of Object.keys(list[0])) {
    if (key === 'vector_layers') continue;
    const value = JSON.stringify(list[0][key]);
    if (list.every((metadata) => JSON.stringify(metadata[key]) === value))
      merged[key] = list[0][key];
  }
  return { vector_layers: [...layers.values()], ...merged };
}

/** An archive header's bounds as a rectangle. */
const headerBounds = (header) => ({
  west: header.minLon,
  south: header.minLat,
  east: header.maxLon,
  north: header.maxLat,
});

/**
 * Merges the archives `inputs` (`[{ path, label }]`, `label` naming the extract and its shapes for
 * messages) into a new archive at `output`. Returns the written header's counts.
 */
export async function mergeArchives(inputs, output) {
  const archives = [];
  try {
    for (const input of inputs) archives.push({ ...input, archive: await openArchive(input.path) });
    const [first] = archives;
    for (const { archive, label } of archives.slice(1)) {
      for (const field of ['tileType', 'tileCompression']) {
        if (archive.header[field] !== first.archive.header[field]) {
          throw new RegionError(
            `the cuts of ${first.label} and ${label} differ in their ${field}; they cannot be merged`,
          );
        }
      }
    }

    const tiles = [];
    for (const item of archives) {
      for await (const entry of item.archive.entries()) {
        for (let i = 0; i < entry.runLength; i++)
          tiles.push({ tileId: entry.tileId + i, item, entry });
      }
    }
    tiles.sort((a, b) => a.tileId - b.tileId);
    for (let i = 1; i < tiles.length; i++) {
      if (tiles[i].tileId === tiles[i - 1].tileId) {
        throw new RegionError(
          `tile ${tileIdToZxy(tiles[i].tileId).join('/')} is in both the cut of ` +
            `${tiles[i - 1].item.label} and that of ${tiles[i].item.label}. Shapes from different ` +
            `extracts must not share a tile: move them apart, or raise --minzoom.`,
        );
      }
    }

    async function* contents() {
      for (const { tileId, item, entry } of tiles)
        yield { tileId, data: await item.archive.tile(entry) };
    }
    const headers = archives.map(({ archive }) => archive.header);
    const bounds = unionBounds(headers.map(headerBounds));
    const minZoom = Math.min(...headers.map((header) => header.minZoom));
    const maxZoom = Math.max(...headers.map((header) => header.maxZoom));
    return await writeArchive(output, contents(), {
      metadata: mergeMetadata(archives.map(({ archive }) => archive.metadata)),
      tileType: first.archive.header.tileType,
      tileCompression: first.archive.header.tileCompression,
      minZoom,
      maxZoom,
      bounds,
      center: centerOf(bounds),
      // The first cut's center zoom, Planetiler's choice, within the merged zooms.
      centerZoom: Math.min(Math.max(minZoom, first.archive.header.centerZoom), maxZoom),
    });
  } finally {
    for (const { archive } of archives) await archive.close();
  }
}
