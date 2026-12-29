import type { NeatIconGlyph, NeatIconName } from '@sima-palette/ui';
import type { NeatOverlayLineStyle } from '@sima-palette/ui/video';

/**
 * How much of the base map the map draws: `full` is the roads, water, buildings and every label,
 * `quiet` is paler, with major labels only and no points of interest by default, and `none` draws nothing
 * but the app's data on the map's background. `NeatMapBasemapLabels` chooses the labels apart from
 * the look.
 */
export type NeatMapBasemap = 'full' | 'quiet' | 'none';

/**
 * Which of the base map's labels the map draws (the names of streets, places and water, and the
 * points of interest), apart from how strong its colors are: `all`, the set `full` draws; `major`,
 * the set `quiet` draws, without the names of medium and minor roads, of places below a town and
 * of points of interest (water, countries and states keep theirs); `none`, no label of the base map; or `auto`, the look's own set (`major` in `quiet`,
 * `all` otherwise). A map without a base map (`none`) draws no label whatever this says.
 */
export type NeatMapBasemapLabels = 'auto' | 'all' | 'major' | 'none';

/**
 * How the base map's buildings stand on a tilted map: `solid`, which hides what is behind them, or
 * `see-through`, at 80 % opacity, so a vehicle or a detection behind a building still shows faintly.
 */
export type NeatMapBuildings = 'solid' | 'see-through';

/**
 * Where a map's tiles come from: a TileJSON address, or the address of a `.pmtiles` file, absolute
 * or relative to the document.
 */
export type NeatMapTiles = string;

/**
 * Where a map's terrain comes from and how strongly it shows: elevation tiles in the Terrarium
 * encoding, drawn as hillshade and, while the map is tilted, as relief under the base map.
 */
export interface NeatMapTerrain {
  /**
   * The elevation tiles: a TileJSON address, such as `NEAT_MAP_MAPTERHORN`, or the address of a
   * `.pmtiles` file. They hold Terrarium-encoded 512 px tiles. The map credits Mapterhorn for them,
   * as the tiles `NEAT_MAP_MAPTERHORN` names and the map region command cuts are its; an app with
   * elevation from elsewhere gives that source's credit in `attribution`.
   */
  readonly tiles: NeatMapTiles;
  /**
   * How much the raised ground of a tilted map is stretched: 1 is true height, 0 is flat, up to 5.
   * Unset, or a value that is no finite number, counts as 1. The hillshade shades the slopes as
   * they are, whatever it is.
   */
  readonly exaggeration?: number;
  /**
   * How the frame's objects stand on the terrain while the map is tilted: `level` (the default) at
   * the ground under their middle, so on a slope one end sinks into it, or `slope`, tilted to the
   * ground under them, front to back and side to side. `slope` asks the terrain's elevation at
   * four points of each object instead of one, on every update of the frame.
   */
  readonly objects?: 'level' | 'slope';
}

/**
 * When an interactive map shows its north button, which turns it back to north: `auto` while it is
 * turned, `always`, or `none`.
 */
export type NeatMapNorthControl = 'none' | 'auto' | 'always';

/**
 * What the camera does about the object `follow` names: `tracking` keeps it in the middle (turned
 * with it under `followBearing`); `centered` keeps it in the middle but no longer turns with it,
 * since the user turned the map; `paused` leaves the camera where the user panned it.
 */
export type NeatMapFollowState = 'tracking' | 'centered' | 'paused';

/** Whether the map shows its follow button while its camera does not track the object followed. */
export type NeatMapFollowControl = 'auto' | 'none';

/** A rectangle on the earth, in degrees: its west and east longitudes, its south and north latitudes. */
export interface NeatMapBounds {
  /** The west edge's longitude. */
  readonly west: number;
  /** The south edge's latitude. */
  readonly south: number;
  /** The east edge's longitude. */
  readonly east: number;
  /** The north edge's latitude. */
  readonly north: number;
}

/**
 * One of the map's base pictures (`NeatMap`'s `pictures`): the app's own image, such as an aerial
 * or satellite photo of an area or a site's plan, laid north up over a rectangle of the earth.
 *
 * Its top edge lies on `bounds.north` and its left edge on `bounds.west`, and the map stretches it
 * to the rectangle, turning and tilting it with the map. In `full` and `quiet` it lies over the base
 * map's areas (land use, parks, water, the flat buildings, the hillshade) and under its roads,
 * labels and buildings in 3D; with `basemap` `none` it is the whole base.
 *
 * MapLibre places the image as it places its tiles, linearly in Web Mercator between its corners.
 * So the image must be north up, its rows along parallels and its columns along meridians. It fits
 * exactly when its rows are evenly spaced in Web Mercator (EPSG:3857). One whose rows are evenly
 * spaced in latitude (EPSG:4326) is off most in its middle row, by about `R · Δφ · tan φ / 8`
 * pixels for `R` rows over `Δφ` radians of latitude `φ`. That is `tan φ · L² / (8 · 6378 km)` for a
 * picture `L` tall: about 0.1 m for 2 km and 0.6 m for 5 km at 49°, growing with the square of the
 * height. In pixels, it stays under half a pixel for 4096 rows over 3 km at mid latitudes; above
 * that, or nearer the poles, reproject the picture to Web Mercator first.
 *
 * A photo in UTM or a national grid is north up only along one meridian of its zone: its grid
 * north turns away from true north elsewhere, and its rows do not run along parallels. Reproject
 * it to Web Mercator whatever its size (`gdalwarp -t_srs EPSG:3857`, say), and give the corners of
 * the reprojected image as `bounds`, in degrees.
 *
 * Each picture is one WebGL texture. A side longer than the GPU's maximum texture size draws
 * nothing, or a black rectangle, and the map hears of no error. 4096 px a side is safe on nearly
 * every GPU; lay a larger image as several pictures.
 */
export interface NeatMapPicture {
  /**
   * What identifies it, stable across updates: the map then knows it by this, so it keeps the
   * picture's image loaded while it moves in the list or others are inserted or removed; a new
   * `src` or new bounds still load it again. Without an id the map knows it by its index in
   * `pictures`. A second picture with an id already given, even by a picture drawn as nothing, is
   * drawn as nothing, said once in dev mode.
   */
  readonly id?: string;
  /**
   * The picture's address: a PNG, JPEG or WebP file, absolute or relative to the document, as
   * `tiles` is. On another origin its server must allow the page's origin (CORS), since the map
   * fetches it. A malformed address draws nothing, a `load` failure (`pictureFailed`).
   */
  readonly src: string;
  /**
   * The rectangle it covers: west below east, south below north, latitudes within the map's
   * (±85.051129), at most 360° of longitude, and its longer side more than about 0.6 m at the
   * equator (less nearer the poles), the smallest image MapLibre can place. A picture across the
   * antimeridian takes an east beyond 180, such as west 175 and east 185 (or a west below -180);
   * longitudes on another copy of the world, such as 535 to 545, are laid where they are on the
   * globe.
   */
  readonly bounds: NeatMapBounds;
}

/**
 * A picture of `NeatMap`'s `pictures` the map does not draw, and why: what `pictureFailed` emits,
 * so an app can tell its user, try another address or drop the picture.
 */
export interface NeatMapPictureFailure {
  /** The app's own picture, the object given in `pictures`: an app finds it so, or by its `id`. */
  readonly picture: NeatMapPicture;
  /** Its index in `pictures` when it failed. */
  readonly index: number;
  /**
   * Why it is not drawn: `load`, its image did not load (a wrong address, a refused CORS request,
   * an image that does not decode, or an address the browser cannot parse); `bounds`, the map
   * cannot place its bounds (`NeatMapPicture.bounds`); `id`, an earlier picture has its id.
   */
  readonly reason: 'load' | 'bounds' | 'id';
  /**
   * What went wrong, in words for a log, not for a user: for `bounds` and `id` the words the map
   * says in dev mode, for `load` MapLibre's error (or, for a malformed address, the parser's).
   */
  readonly message: string;
}

/**
 * What a plain mouse wheel does over an interactive map: `ctrl` scrolls the page and zooms the map
 * only with Ctrl or ⌘ held, so a map in a long page does not catch the wheel; `capture` zooms the
 * map on every wheel turn.
 */
export type NeatMapWheel = 'ctrl' | 'capture';

/**
 * The 3D models of the labels: a label ("car") to the address of a glTF file (`.glb` or `.gltf`),
 * relative to the document or absolute.
 */
export type NeatMapModels = Readonly<Record<string, string>>;

/** A point on the earth, in degrees (WGS84). */
export interface NeatMapPosition {
  /** Degrees north of the equator. */
  readonly lat: number;
  /** Degrees east of the prime meridian. */
  readonly lon: number;
}

/** What identifies an object across frames: its `id`, or its index in `objects` without one. */
export type NeatMapObjectId = string | number;

/**
 * Where a vehicle is on the map and which way it faces: its position and its compass bearing, as
 * GPS or a localization gives them. What `neatMapObjectsFromBev` and `neatMapTransformFromBev`
 * take to place what the vehicle sees around it.
 */
export interface NeatMapPose extends NeatMapPosition {
  /** Degrees clockwise from north, the way the vehicle's forward axis (its x) points. */
  readonly bearing: number;
}

/** A vehicle's position and direction, shown by the map's orange and white chevron. */
export interface NeatMapNavigationChevron extends NeatMapPose {
  /** Longest span on screen in CSS pixels. Defaults to 38 when absent or invalid. */
  readonly size?: number;
}

/**
 * A 2D affine transform from meters around a vehicle (x forward, y to the left) to the map, as
 * `[a, b, c, d, e, f]`: longitude `a·x + c·y + e`, latitude `b·x + d·y + f`. The six numbers are
 * laid out as a canvas's, SVG's and `DOMMatrix`'s, so an app can compose them with its own (a
 * sensor's place on the vehicle) before it applies them.
 */
export type NeatMapTransform = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
];

/**
 * An object seen on the map, such as a detection, a track or a vehicle.
 *
 * It is a box centered on `lat`, `lon`: `length` long along its heading `bearing`, and `width`
 * across it. It is drawn as a rotated rectangle, filled and outlined in its label's color. A line
 * runs from its center to the middle of its front edge. It mirrors `NeatBevObject` in degrees:
 * `bearing` replaces `yaw`.
 */
export interface NeatMapObject extends NeatMapPosition {
  /**
   * What identifies it from frame to frame (a track's id), for `hovered` and `activated`. Give
   * every object an id, or none: without one an object is known by its index in `objects`.
   */
  readonly id?: NeatMapObjectId;
  /** Meters along its heading. */
  readonly length: number;
  /** Meters across its heading. */
  readonly width: number;
  /**
   * Meters tall, for the 3D view. Without it a box is 1.5 m tall, and a model keeps its own
   * proportion of height to length. A height that is no finite number above 0 counts as none, and
   * dev mode says so once a label.
   */
  readonly height?: number;
  /** Its heading, degrees clockwise from north. */
  readonly bearing: number;
  /** Its class ("car"): what picks its color, and what the readout names. */
  readonly label: string;
  /** More for the readout, after the label (a score, a speed). */
  readonly text?: string;
}

/**
 * Points in one label's color, such as radar or lidar returns.
 *
 * `lonLat` holds longitude, latitude pairs in degrees, in GeoJSON's order. A 64-bit array, since a
 * 32-bit float holds a longitude near 8° to only about 0.1 m.
 */
export interface NeatMapPoints {
  /** What picks the points' color. */
  readonly label: string;
  /** Longitude, latitude pairs in degrees. */
  readonly lonLat: Float64Array;
}

/**
 * A polyline in one label's color, such as a planned path, a lane or a boundary.
 *
 * With `fill` it is a polygon, such as a road, a zone or free space from a model: an area, filled
 * as a grid is, a light tint without an outline. Each polygon is tinted on its own, so where two
 * polygons overlap the tint shows darker; the bird's-eye view fills a label's polygons as one area.
 */
export interface NeatMapLine {
  /** What picks its color. */
  readonly label: string;
  /** Longitude, latitude pairs in degrees. */
  readonly lonLat: Float64Array;
  /** Whether the last point joins the first. */
  readonly closed?: boolean;
  /** Whether it is a polygon filled as an area, without an outline; it is closed. */
  readonly fill?: boolean;
  /**
   * Its dash, as the video overlays' lines have it; a label's style row wins. Solid by default. The
   * dash is measured in widths of the line, so a style row's wider line dashes in longer steps.
   */
  readonly style?: NeatOverlayLineStyle;
}

/**
 * A grid of cells over a rectangle, such as an occupancy or coverage map.
 *
 * It is drawn in its label's color. Each cell's value, 0 to 255, scales the grid's opacity, and 0
 * leaves the cell clear. `cells` is row-major in screen order: row 0 is the north edge and column 0
 * the west edge. Give a new array for new cells: the map draws the same array as it drew it.
 */
export interface NeatMapGrid {
  /** What picks its color. */
  readonly label: string;
  /** `columns` × `rows` values, 0 to 255, row 0 north and column 0 west. */
  readonly cells: Uint8Array;
  /** How many cells across, west to east: a whole number above 0. */
  readonly columns: number;
  /** How many cells down, north to south: a whole number above 0. */
  readonly rows: number;
  /**
   * The rectangle the cells cover, by the rule a base picture's bounds follow
   * (`NeatMapPicture.bounds`): a grid outside it is drawn as nothing.
   */
  readonly bounds: NeatMapBounds;
}

/** What `neat-map` draws at one moment. Every part is optional. */
export interface NeatMapFrame {
  readonly objects?: readonly NeatMapObject[];
  readonly points?: readonly NeatMapPoints[];
  readonly lines?: readonly NeatMapLine[];
  readonly grids?: readonly NeatMapGrid[];
}

/**
 * A GeoJSON geometry, as far as the map reads one: its `type` and its `coordinates` (or, for a
 * geometry collection, its `geometries`).
 *
 * The kit declares this type itself, so an app needs no GeoJSON type package; a `GeoJSON.Geometry`
 * is assignable to it.
 */
export interface NeatMapGeometry {
  readonly type: string;
  readonly coordinates?: unknown;
  readonly geometries?: readonly NeatMapGeometry[];
}

/** A GeoJSON feature: a geometry and the properties, of which `label` picks the color. */
export interface NeatMapFeature {
  readonly type: 'Feature';
  readonly geometry: NeatMapGeometry | null;
  readonly properties: Readonly<Record<string, unknown>> | null;
}

/**
 * A GeoJSON feature collection, as a `NeatMapLayer` takes it. A `GeoJSON.FeatureCollection` is
 * assignable to it.
 */
export interface NeatMapFeatureCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly NeatMapFeature[];
}

/**
 * What the app draws besides a frame, under the data (`background`) or over it (`foreground`).
 *
 * It holds lines, polygons and points in their labels' colors, and GeoJSON. It is for what changes
 * rarely: a map's lanes, a zone around the vehicle. Give a new object when it changes.
 */
export interface NeatMapLayer {
  readonly lines?: readonly NeatMapLine[];
  readonly points?: readonly NeatMapPoints[];
  /** GeoJSON features; each feature's `label` property picks its color. */
  readonly geojson?: NeatMapFeatureCollection;
}

/**
 * A place the app marks on the map, such as a stop or a charger, with data of its own: shown by the
 * map's `ng-template[neatMapMarker]`, with its middle at the position.
 */
export interface NeatMapMarker extends NeatMapPosition {
  /** What identifies it, stable across updates. */
  readonly id: string | number;
  /** The app's own; the map never reads it. */
  readonly data?: unknown;
}

/** How a pin marks its coordinate. A pill has a pointer, and a dot connects to its label by a stem. */
export type NeatMapPinShape = 'pill' | 'dot';

/** Whether the pin's label is filled with its accent color or outlined in it. */
export type NeatMapPinStyle = 'solid' | 'outlined';

/** A named place on the map, drawn as a pin that stays over its coordinate as the view moves. */
export interface NeatMapPin extends NeatMapPosition {
  /** What identifies the pin across updates and in activation and hover events. */
  readonly id: string | number;
  /** The text in the pill and the accessible name of an interactive pin. */
  readonly label: string;
  /** How the pin reaches its coordinate. The default is `pill`. */
  readonly shape?: NeatMapPinShape;
  /** How the pin's label is filled. The default is `outlined`. */
  readonly style?: NeatMapPinStyle;
  /** The pin's accent, such as a CSS token reference or a hex color. The default is `var(--primary)`. */
  readonly color?: string;
  /** The image shown before the label, with the label naming the pin. */
  readonly image?: string;
  /** The icon before the label when the pin has no image. */
  readonly icon?: NeatIconName | NeatIconGlyph;
  /** Whether the pin is a button that emits `NeatMap.pinActivated`. */
  readonly interactive?: boolean;
  /** The app's pressed state for an interactive pin that acts as a toggle. */
  readonly selected?: boolean;
}

/** What identifies a route across updates: its `id`. */
export type NeatMapRouteId = string | number;

/**
 * A place on a route: its start, a stop or its end, by its order in the route's `waypoints`. The
 * map draws it where it is given; it is not moved onto the route's path.
 */
export interface NeatMapWaypoint extends NeatMapPosition {
  /** Shown beside its mark; without one, a stop shows its number only. */
  readonly name?: string;
  /**
   * Whether the vehicle is past it: drawn in the driven part's color. The app decides, as it
   * decides `progress`, since a route that loops passes a place twice.
   */
  readonly passed?: boolean;
}

/**
 * A route the app hands the map to draw in a navigation app's look: its path as a cased line, the
 * part already driven set apart from the part ahead, direction marks along it, and its waypoints as
 * a start, numbered or named stops and an end. The kit computes no route and moves nothing onto
 * one: the path comes from the app's planner or a routing service, and the app says how far along
 * it the vehicle is.
 *
 * Updating it is cheap while its path stays: give a new route object, or a new array, that keeps
 * the same `lonLat` array, and the map changes only where the driven part ends. A new `lonLat`
 * array is a new path, and a new `waypoints` array new waypoints; the map compares both by
 * identity, at most once a frame.
 */
export interface NeatMapRoute {
  /** What identifies it, stable across updates; a second route with an id already given is left out. */
  readonly id: NeatMapRouteId;
  /**
   * The path: longitude, latitude pairs in degrees, in driving order, as a line's. A position that
   * is no finite number is left out; a path of fewer than two positions draws no line.
   */
  readonly lonLat: Float64Array;
  /**
   * Its waypoints in order: the first is its start, the last its end, those between stops numbered
   * from 1; a single waypoint is an end. An alternative draws none.
   */
  readonly waypoints?: readonly NeatMapWaypoint[];
  /**
   * Meters along the path already driven, on the ground along `lonLat` as given (the sum of its
   * segments' great-circle lengths), so give it along the same polyline; the rest is ahead. Below 0
   * is 0, past the path's end all of it is driven, and unset or a value that is no finite number
   * draws all of it ahead. An alternative ignores it.
   */
  readonly progress?: number | null;
  /**
   * Whether it is an alternative to the others, such as a slower way to the same end: drawn
   * quieter, under every route that is not one, with no direction marks, no progress and no
   * waypoints.
   */
  readonly alternative?: boolean;
  /** The app's own; the map never reads it. */
  readonly data?: unknown;
}

/**
 * A click or tap on the map (not a drag): what it hit, and where. An object under it wins over a
 * route, and a route's waypoint over its line, so at most one of `object` and `route` is set.
 */
export interface NeatMapPick extends NeatMapPosition {
  /** The object under it, or null for none. */
  readonly object: NeatMapObject | null;
  /** That object's id (its index without one), or null. */
  readonly id: NeatMapObjectId | null;
  /**
   * The route under it, as the app gave it in `routes`, where no object is: its line, an
   * alternative's or one of its waypoints. Null for none.
   */
  readonly route: NeatMapRoute | null;
  /** The index in that route's `waypoints` of the waypoint under it, or null for none. */
  readonly waypoint: number | null;
  /** The click itself, for its modifier keys. */
  readonly event: MouseEvent;
}
