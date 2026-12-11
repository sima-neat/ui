/*
 * What the map's data becomes for the engine: `neat-map` hands it the app's `frame`, `background`,
 * `foreground` and `styles` each time it draws, and it sets the sources of the parts that changed,
 * once each, in the labels' looks. A part is drawn again for a new object, for new style rows, or
 * when the color of one of its labels changed under it; a part that stays is only seen, so its
 * labels keep their colors as the bird's-eye view's do while it draws them. No Angular, no
 * MapLibre: the engine and the label colors are given to it.
 */
import type { ɵLabelColors as LabelColors } from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import type { FeatureCollection } from 'geojson';

import { type DataPart, sourceId } from './data-layers';
import { frameFeatures, type LayerFeatures, layerFeatures, type LookOf } from './features';
import { gridImage, type GridPicture } from './grid-image';
import type { MapEngine, MapGrid } from './map-engine';
import type { NeatMapFrame, NeatMapLayer } from './model';

/** Where the data goes: the engine. */
export type DataSink = Pick<MapEngine, 'setData' | 'setGrids'>;

/** The labels' looks: the page's class colors and the style rows. */
export type Looks = Pick<LabelColors<NeatOverlayClassStyle>, 'setStyles' | 'begin' | 'of'>;

/** What the app gives the map to draw. */
export interface MapDataInput {
  readonly frame: NeatMapFrame | null;
  readonly background: NeatMapLayer | null;
  readonly foreground: NeatMapLayer | null;
  readonly styles: readonly NeatOverlayClassStyle[];
}

/** A part's state: the object it was last drawn from, and each label it drew in its color. */
interface Part {
  readonly name: DataPart;
  given: NeatMapFrame | NeatMapLayer | null;
  labels: Map<string, string>;
}

const LAYER_KINDS = ['areas', 'lines', 'points'] as const;

const part = (name: DataPart): Part => ({ name, given: null, labels: new Map() });

export class MapData {
  /** The grid problems this map has said, so each is said once. */
  private readonly said = new Set<string>();
  /** The style rows the looks were last given; null before the first update. */
  private styles: readonly NeatOverlayClassStyle[] | null = null;
  /** The parts, bottom up. */
  private readonly parts: readonly Part[] = [part('background'), part('frame'), part('foreground')];
  /**
   * The sources last given features. Every other source is empty, as every style starts its data
   * sources, so an empty collection for it again is not set: a live frame of objects alone would
   * otherwise set its empty areas, lines and points anew each time.
   */
  private readonly filled = new Set<string>();
  /** How many grids the engine was last given. */
  private grids = 0;
  /** The image each grid was last drawn with, by its id, for the next frame to reuse. */
  private pictures = new Map<string, GridPicture>();

  constructor(
    private readonly sink: DataSink,
    private readonly looks: Looks,
  ) {}

  /** Gives the engine what changed since the last update, in the labels' looks at `now`. */
  update(input: MapDataInput, now: number): void {
    const restyle = input.styles !== this.styles;
    if (restyle) this.looks.setStyles((this.styles = input.styles));
    this.looks.begin(now);
    const changed = this.parts.map((part) => {
      const given = input[part.name];
      return (restyle || given !== part.given) && (given !== null || part.given !== null);
    });
    // The parts that stay are seen first, so their labels keep their colors before the new
    // labels of a changed part take one.
    const drifted = this.parts.map((part, i) => !changed[i] && this.drifted(part));
    this.parts.forEach((part, i) => {
      if (changed[i] || drifted[i]) this.draw(part, input[part.name]);
    });
  }

  /** Sees each label `part` drew, now; whether any of them has another color than it drew in. */
  private drifted(part: Part): boolean {
    let drifted = false;
    for (const [label, color] of part.labels) {
      if (this.looks.of(label).color !== color) drifted = true;
    }
    return drifted;
  }

  /** Sets `part`'s sources (and the frame's grids) from `given`, empty for null. */
  private draw(part: Part, given: NeatMapFrame | NeatMapLayer | null): void {
    const labels = new Map<string, string>();
    const look: LookOf = (label) => {
      const of = this.looks.of(label);
      labels.set(label, of.color);
      return of;
    };
    part.given = given;
    part.labels = labels;
    if (part.name !== 'frame') {
      this.setLayer(part.name, layerFeatures(given ?? {}, look));
      return;
    }
    const frame: NeatMapFrame = given ?? {};
    const features = frameFeatures(frame, look);
    this.setLayer('frame', features);
    this.setData(sourceId('frame', 'objects'), features.objects);
    this.setData(sourceId('frame', 'headings'), features.headings);
    this.setGrids(frame, look);
  }

  private setLayer(name: DataPart, features: LayerFeatures): void {
    for (const kind of LAYER_KINDS) this.setData(sourceId(name, kind), features[kind]);
  }

  /** Sets `source`'s features, unless it was empty and stays so. */
  private setData(source: string, data: FeatureCollection): void {
    if (data.features.length === 0) {
      if (!this.filled.delete(source)) return;
    } else {
      this.filled.add(source);
    }
    this.sink.setData(source, data);
  }

  /**
   * Gives the engine the frame's grids it can draw, each known by its place in the frame, since
   * two grids may share a label; nothing while frames hold none. A grid keeps its image while its
   * cells, size and color stay (`gridImage`), so the engine uploads no texture for it.
   */
  private setGrids(frame: NeatMapFrame, look: LookOf): void {
    const grids: MapGrid[] = [];
    const pictures = new Map<string, GridPicture>();
    (frame.grids ?? []).forEach((grid, i) => {
      const id = `frame-${i}`;
      const its = look(grid.label);
      const image = gridImage(grid, its, this.said, this.pictures.get(id));
      if (!image || !its.rgb) return;
      pictures.set(id, { image, cells: grid.cells, rgb: its.rgb });
      grids.push({ id, image, bounds: grid.bounds });
    });
    this.pictures = pictures;
    if (grids.length === 0 && this.grids === 0) return;
    this.grids = grids.length;
    this.sink.setGrids(grids);
  }
}
