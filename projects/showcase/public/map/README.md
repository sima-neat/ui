# The showcase's map tiles

`karlsruhe-ostring.pmtiles` is the tile source of the map's examples: vector tiles of about
2 km × 2 km around the Ostring in Karlsruhe (49.003269, 8.424319), at zoom 12 to 16. The examples
show it from zoom 16 up, where MapLibre enlarges the zoom 16 tiles.
`karlsruhe-ostring-extras.pmtiles` holds the extras of the same area, the details the OpenMapTiles
schema leaves out (single trees, tree rows, hedges, fences, walls), at zoom 15 and 16. Each is one
file that the showcase serves as a static asset, read with HTTP range requests, so the docs and
their pictures need no tile server and no network.

## How it was made

1. Download the OpenStreetMap extract of the Regierungsbezirk Karlsruhe from Geofabrik
   (`karlsruhe-regbez-latest.osm.pbf`, downloaded on 2026-12-11, its data as of 2026-12-10,
   21:21 UTC).
2. Run Planetiler 0.11.2 with its `openmaptiles` profile (its default) over it, cut to the area.
   Planetiler fetches the few side sources it needs (water polygons, Natural Earth) itself.

   ```sh
   planetiler --osm-path=karlsruhe-regbez-latest.osm.pbf \
     --output=karlsruhe-ostring.pmtiles \
     --bounds=8.4106,48.9943,8.4380,49.0123 \
     --minzoom=12 --maxzoom=16 --simplify-tolerance-at-max-zoom=0 \
     --building_hide_outlines_with_parts=true
   ```

3. Run Planetiler over the same extract with the kit's extras profile
   (`projects/neat-ui/planetiler/neat-map-extras.yml`, in the package as
   `planetiler/neat-map-extras.yml`), cut to the same area. Its features start at zoom 15.

   ```sh
   planetiler projects/neat-ui/planetiler/neat-map-extras.yml \
     --osm_local_path=karlsruhe-regbez-latest.osm.pbf \
     --output=karlsruhe-ostring-extras.pmtiles \
     --bounds=8.4106,48.9943,8.4380,49.0123 --minzoom=15 --maxzoom=16
   ```

The base tiles are 3.1 MB: 67 tiles in the OpenMapTiles schema 3.16. Without simplification at
zoom 16, the roads keep every point OpenStreetMap has. `--building_hide_outlines_with_parts` marks a
building's outline `hide_3d` where its `building:part`s cover more than half of it, so a tilted map
stands the parts alone; without it, an outline whose parts OpenStreetMap does not tie to it by a
relation stands with them, and their shared walls flicker in stripes. The extras are 174 kB: 4,313
trees, 84 tree rows, 221 hedges, 492 fences and 608 walls in their zoom 16 tiles. Both were cut on
2026-12-12. A new cut replaces a file whole; keep both under 4 MB together, since git keeps every
version.

## License

The map data is © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright) (ODbL). The tiles follow the
[OpenMapTiles](https://openmaptiles.org/) schema, © OpenMapTiles (CC-BY 4.0). `neat-map` shows both
credits, linked, on every map.
