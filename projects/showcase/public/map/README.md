# The showcase's map tiles

`showcase.pmtiles` is the tile source of the map's examples: vector tiles of an area of 2 km ×
2 km of a city, at zoom 12 to 16. The examples show it from zoom 16 up, where MapLibre enlarges the
zoom 16 tiles. `showcase-extras.pmtiles` holds the extras of the same area, the details the
OpenMapTiles schema leaves out (single trees, tree rows, hedges, fences, walls), at zoom 15 and 16.
`showcase-terrain.pmtiles` holds the terrain, the elevation around the area (4 km × 4 km, zoom 12
to 14, Terrarium-encoded 512 px tiles from Mapterhorn). Each is one file that the showcase serves as
a static asset, read with HTTP range requests, so the docs and their pictures need no tile server
and no network. `showcase-picture.webp` is a base picture of the middle of the area, drawn from
`showcase.pmtiles`, which the Base picture example lays under its track as an aerial photo would
lie.

## How it was made

With the kit's map region command, over the OpenStreetMap extract of the Regierungsbezirk
Stuttgart from Geofabrik (`stuttgart-regbez-latest.osm.pbf`, downloaded on 2026-12-12, MD5
`cdf9325bcc892bf1203cbf2c87af75aa`) and Planetiler 0.11.2:

```sh
npx neat-map-region --name showcase --box 9.17374,48.76485,9.20112,48.78285 \
  --osm stuttgart-regbez-latest.osm.pbf
```

It runs Planetiler twice over the area: its `openmaptiles` profile for the base map (zoom 12 to
16, no simplification at zoom 16, `--building_hide_outlines_with_parts`), and the kit's extras
profile (`projects/neat-ui/planetiler/neat-map-extras.yml`, in the package as
`planetiler/neat-map-extras.yml`) from zoom 15. Planetiler fetches the few side sources it needs
(water polygons, Natural Earth) itself. Without `--osm`, the command downloads the extract itself.

The base tiles are 2.5 MB: 54 tiles in the OpenMapTiles schema 3.16. Without simplification at zoom
16, the roads keep every point OpenStreetMap has. `--building_hide_outlines_with_parts` marks a
building's outline `hide_3d` where its `building:part`s cover more than half of it, so a tilted map
stands the parts alone; without it, an outline whose parts OpenStreetMap does not tie to it by a
relation stands with them, and their shared walls flicker in stripes. The extras are 80 kB, in 43
tiles, hedges mapped as areas among them. Both were cut on 2026-12-12; the command makes them tile
for tile. A new cut replaces a file whole; keep all three under 6 MB together, since git keeps every
version.

The terrain is cut over a wider box than the base tiles, so the slopes beyond the city show on a
tilted map and its edge, where the ground drops to 0 m, stays beyond what the examples let the view
reach. It was cut with a second run of the kit's map region command, which reads the elevation from
Mapterhorn over the network:

```sh
npx neat-map-region --name showcase --around 9.187424,48.773854,4000x4000 \
  --terrain --terrain-maxzoom 14 --osm stuttgart-regbez-latest.osm.pbf
```

That run also cuts a base map and extras of the wider box with Planetiler, as every run does; they
were discarded, and only its `showcase-terrain.pmtiles` is kept: 2.1 MB, 17 tiles at zoom 12 to 14,
cut on 2026-12-13. Its heights are smoothed by the command's default blur of 5 m
(`--terrain-smooth`), which took out the bumps a tram's platforms and walls made on a
tilted map; as Mapterhorn has them (`--terrain-smooth 0`) the file was 1.9 MB. It stops at zoom 14
because zoom 15 made the file 5.9 MB, and a zoom 14 pixel (about 5 m) is finer than most of
Mapterhorn's sources, which MapLibre enlarges above it.

## The picture

`showcase-picture.webp` is the base picture of the Base picture example: the showcase's own map,
drawn once from `showcase.pmtiles` and saved as one file. Make it again with the kit's tool, which
needs the showcase's dev server:

```sh
npx ng serve showcase              # in one terminal, until it serves at http://localhost:4200
node tools/map-picture.mjs         # in another: writes showcase-picture.webp, prints its bounds
```

`tools/map-picture.mjs` opens the Looks example's capture route in Chrome, in the light scheme. It
gives the example one look, `full` with `basemapLabels` `none` (the street and place names would
name the area, which the examples never do), centered on the middle of the area (9.187424,
48.773854), and sets the map's `zoom` to 15.178. These are the map's public inputs and models,
reached through the example's bindings and Angular's dev-mode `ng` API, which a production build
leaves out; that is why it needs the dev server. It sizes the map to 1024 × 1024 CSS px at a device
pixel ratio of 1, waits until the map is no longer `aria-busy`, takes it with its attribution
hidden, and encodes it with sharp (libwebp) as lossy WebP, quality 75 at effort 6: 177 kB, about
1.4 m a pixel. It prints the bounds of that view, computed as MapLibre lays it out and rounded to
six decimals (about 0.1 m): west 9.177713, south 48.767454, east 9.197135, north 48.780254.
`AREA_PICTURE` in the examples' `area.ts` holds them. The tool's test fails when the two differ,
and when this section's view, look, encoding or bounds are not the tool's. Drawn on 2026-12-27;
drawn again by the tool, it came out byte for byte the same. A picture of a map compresses poorly as
WebP, so keep it near 200 kB: a larger one needs fewer pixels or a smaller area.

## License

The map data is © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright) (ODbL). The tiles follow the
[OpenMapTiles](https://openmaptiles.org/) schema, © OpenMapTiles (CC-BY 4.0). `neat-map` shows both
credits, linked, on every map that draws the base map. The base picture is drawn from the same
data, so the Base picture example, whose map draws no base map, gives both in `attribution`. The
terrain is © [Mapterhorn](https://mapterhorn.com/attribution), which combines open elevation
sources, each under its own license (listed on that page); `neat-map` shows the credit "Terrain:
Mapterhorn", linked there, while `terrain` is set.
