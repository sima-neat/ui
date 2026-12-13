# The showcase's map tiles

`showcase.pmtiles` is the tile source of the map's examples: vector tiles of an area of 2 km ×
2 km of a city, at zoom 12 to 16. The examples show it from zoom 16 up, where MapLibre enlarges the
zoom 16 tiles. `showcase-extras.pmtiles` holds the extras of the same area, the details the
OpenMapTiles schema leaves out (single trees, tree rows, hedges, fences, walls), at zoom 15 and 16.
`showcase-terrain.pmtiles` holds the terrain, the elevation around the area (4 km × 4 km, zoom 12
to 14, Terrarium-encoded 512 px tiles from Mapterhorn). Each is one file that the showcase serves as
a static asset, read with HTTP range requests, so the docs and their pictures need no tile server
and no network.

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

## License

The map data is © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright) (ODbL). The tiles follow the
[OpenMapTiles](https://openmaptiles.org/) schema, © OpenMapTiles (CC-BY 4.0). `neat-map` shows both
credits, linked, on every map. The terrain is © [Mapterhorn](https://mapterhorn.com/attribution),
which combines open elevation sources, each under its own license (listed on that page); `neat-map`
shows the credit "Terrain: Mapterhorn", linked there, while `terrain` is set.
