<!-- Written by `npm run docs:pages` from the kit and its examples. Do not edit. -->

# Video tile

_Components › Video_ · [All topics](../README.md)

Plays a source's video, with its metadata drawn over it as overlays.

```html
<neat-video-tile [source]="source" label="1" status="640×360 · 30 fps" />
```

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/video-tile/poses.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/video-tile/poses.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/poses.dark.animated.webp">
<img src="../images/video-tile/poses.light.animated.webp" alt="Video tile: Poses" width="416">
</picture>

```ts
import { NeatVideoTile, NEAT_OVERLAY_DEFAULTS, NEAT_OVERLAY_STYLE_FALLBACK_COLOR } from '@sima-palette/ui/video';
```

## Examples

### Test pattern tiles

The first tile plays a canvas test pattern with a detection every other frame, which the tile holds in between. Pause the source and the tile goes stopped a moment later, which the readout says. The second has no stream, so it is empty. Bars shows and hides the bar of both.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/test-pattern-tiles.dark.webp">
<img src="../images/video-tile/test-pattern-tiles.light.webp" alt="Video tile: Test pattern tiles" width="816">
</picture>

<details>
<summary>Code</summary>

`1-test-pattern-tiles.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { NeatSwitch } from '@sima-palette/ui/switch';
import { type NeatTileState, NeatVideoTile } from '@sima-palette/ui/video';
import { TestPatternSource } from './test-pattern-source';

@Component({
  selector: 'app-test-pattern-tiles',
  imports: [NeatSwitch, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-test-pattern-tiles.example.html',
  styleUrl: './test-pattern-tiles.example.css',
})
export class TestPatternTiles {
  protected readonly testPattern = new TestPatternSource();
  protected readonly bars = signal(true);
  protected readonly selected = signal(false);
  protected readonly state = signal<NeatTileState>('empty');
  protected readonly summary = computed(() => `First tile: ${this.state()}`);

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.testPattern.start(document));
    inject(DestroyRef).onDestroy(() => this.testPattern.stop());
  }
}
```

`1-test-pattern-tiles.example.html`

```html
<div class="showcase-row">
  <button neatSwitch [(checked)]="bars">Bars</button>
  <button neatSwitch [(checked)]="selected">Selected</button>
  <button neatSwitch (checkedChange)="testPattern.setPaused($event)">Pause the source</button>
</div>
<p class="showcase-code showcase-muted" aria-live="polite">{{ summary() }}</p>
<div class="tiles">
  <div class="cell">
    <neat-video-tile
      [source]="testPattern"
      label="1"
      status="Test pattern · 640×360 · 30 fps"
      [bars]="bars()"
      [selected]="selected()"
      (stateChange)="state.set($event)"
    >
      <span neatTileChip class="chip">Demo</span>
    </neat-video-tile>
  </div>
  <div class="cell">
    <neat-video-tile label="2" status="Waiting for stream" [bars]="bars()" />
  </div>
</div>
```

`test-pattern-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import { CanvasSource, HEIGHT, WIDTH } from './canvas-source';

const BAR_COLORS = [
  SIMA_PALETTE.orange,
  SIMA_PALETTE.purple,
  SIMA_PALETTE.blue,
  SIMA_PALETTE.mint,
  SIMA_PALETTE.green,
  SIMA_PALETTE.lime,
];
/** The size of the box the pattern moves, in video pixels. */
export const BOX = { width: 120, height: 90 };
/** Detections come every other frame, as from a model slower than the video; held between. */
const DETECTION_EVERY = 2;

/**
 * Paints test pattern frame number `frame` (color bars and a numbered box bouncing across them)
 * and returns where the box stands, for the metadata that describes it.
 */
export function paintTestPattern(
  ctx: CanvasRenderingContext2D,
  frame: number,
): { x: number; y: number } {
  const barWidth = WIDTH / BAR_COLORS.length;
  BAR_COLORS.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * barWidth, 0, barWidth, HEIGHT);
  });

  // The box bounces between the edges, four pixels per frame.
  const travel = WIDTH - BOX.width;
  const step = (frame * 4) % (2 * travel);
  const x = step < travel ? step : 2 * travel - step;
  const y = (HEIGHT - BOX.height) / 2;
  ctx.fillStyle = SIMA_PALETTE.text;
  ctx.fillRect(x, y, BOX.width, BOX.height);
  ctx.fillStyle = SIMA_PALETTE.white;
  ctx.font = '500 20px sans-serif';
  ctx.fillText(String(frame), x + 12, y + 32);
  return { x, y };
}

/**
 * A canvas test pattern, with object-detection metadata for the box moving across it: one type,
 * as the tile matches a canvas stream's metadata by arrival. Pausing stops painting, so the stream
 * presents no frames and the tile goes stopped.
 */
export class TestPatternSource extends CanvasSource {
  private frame = 0;
  private paused = false;

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    if (this.paused) return;
    const { x, y } = paintTestPattern(ctx, this.frame);

    if (this.frame % DETECTION_EVERY === 0) {
      this.send({
        type: 'object-detection',
        data: {
          objects: [{ label: 'box', confidence: 0.92, bbox: [x, y, BOX.width, BOX.height] }],
        },
      });
    }
    this.frame += 1;
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`test-pattern-tiles.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 24rem));
  gap: var(--neat-space-4);
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
}

.chip {
  padding: 0 var(--neat-space-2);
  border-radius: var(--radius);
  background: var(--info);
  color: var(--info-foreground);
}
```

</details>

### Poses

Two hands and a person in one `pose-estimation` message. A hand draws as MediaPipe's 21 landmarks and links, and a person as COCO's keypoints.

The `objects` rows style a pose by its label. Here the person is a thin light gray, and the hands keep the color of their ids.

Try the switches. Boxes shows and hides the box and label plate around each pose. Mirror flips the picture and the poses, not their labels.

The line under the switches is fed by the tile's `frameListener`. It gets each frame's matched messages outside Angular, so it writes its signal only when the count changes.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/video-tile/poses.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/video-tile/poses.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/poses.dark.animated.webp">
<img src="../images/video-tile/poses.light.animated.webp" alt="Video tile: Poses" width="416">
</picture>

<details>
<summary>Code</summary>

`2-poses.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { SIMA_PALETTE } from '@sima-palette/ui';
import { NeatSwitch } from '@sima-palette/ui/switch';
import {
  NEAT_OVERLAY_DEFAULTS,
  type NeatOverlaySettings,
  type NeatTileFrame,
  NeatVideoTile,
} from '@sima-palette/ui/video';
import { PoseSource } from './pose-source';

@Component({
  selector: 'app-poses',
  imports: [NeatSwitch, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-poses.example.html',
  styleUrl: './test-pattern-tiles.example.css',
})
export class Poses {
  protected readonly poses = new PoseSource();
  protected readonly boxes = signal(true);
  protected readonly mirror = signal(false);
  protected readonly poseCount = signal(0);
  protected readonly countPoses = ({ messages }: NeatTileFrame): void => {
    const found = messages.find(({ message }) => message.type === 'pose-estimation');
    const poses = (found?.message.data as { poses?: readonly unknown[] } | undefined)?.poses;
    this.poseCount.set(poses?.length ?? 0);
  };
  protected readonly settings = computed<NeatOverlaySettings>(() => ({
    ...NEAT_OVERLAY_DEFAULTS,
    types: {
      ...NEAT_OVERLAY_DEFAULTS.types,
      'pose-estimation': {
        ...NEAT_OVERLAY_DEFAULTS.types['pose-estimation'],
        showBoxes: this.boxes(),
        objects: [{ label: 'person', color: SIMA_PALETTE.backgroundAlt, style: 'solid', width: 1 }],
      },
    },
  }));

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.poses.start(document));
    inject(DestroyRef).onDestroy(() => this.poses.stop());
  }
}
```

`2-poses.example.html`

```html
<div class="showcase-row">
  <button neatSwitch [(checked)]="boxes">Boxes</button>
  <button neatSwitch [(checked)]="mirror">Mirror</button>
</div>
<p>{{ poseCount() }} {{ poseCount() === 1 ? 'pose' : 'poses' }} in this frame</p>
<div class="tiles">
  <div class="cell">
    <neat-video-tile
      [source]="poses"
      label="1"
      status="Hands and a person · 640×360"
      [settings]="settings()"
      [mirror]="mirror()"
      [frameListener]="countPoses"
    />
  </div>
</div>
```

`pose-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import type { NeatMetadataMessage } from '@sima-palette/ui/video';
import { CanvasSource, FRAMES_PER_SECOND, HEIGHT, WIDTH } from './canvas-source';

/** MediaPipe's hand landmarks in snake case, wrist first, then the thumb and the four fingers. */
export const HAND_LANDMARKS: readonly string[] = [
  'wrist',
  ...['thumb', 'index_finger', 'middle_finger', 'ring_finger', 'pinky'].flatMap((finger) =>
    (finger === 'thumb' ? ['cmc', 'mcp', 'ip', 'tip'] : ['mcp', 'pip', 'dip', 'tip']).map(
      (joint) => `${finger}_${joint}`,
    ),
  ),
];

/** COCO's body keypoints as `[name, dx, dy]` from the person's nose, in video pixels. */
const PERSON_POINTS: readonly (readonly [string, number, number])[] = [
  ['nose', 0, 0],
  ['left_eye', -6, -6],
  ['right_eye', 6, -6],
  ['left_ear', -13, -3],
  ['right_ear', 13, -3],
  ['left_shoulder', -28, 30],
  ['right_shoulder', 28, 30],
  ['left_elbow', -40, 70],
  ['right_elbow', 40, 70],
  ['left_wrist', -44, 108],
  ['right_wrist', 44, 108],
  ['left_hip', -20, 100],
  ['right_hip', 20, 100],
  ['left_knee', -22, 150],
  ['right_knee', 22, 150],
  ['left_ankle', -24, 200],
  ['right_ankle', 24, 200],
];

/** Each finger's knuckle on the palm, and the direction it points, in degrees from straight up. */
const FINGERS = [
  { base: [-20, -14], angle: -55, lengths: [16, 14, 12] },
  { base: [-18, -48], angle: -8, lengths: [22, 15, 12] },
  { base: [-3, -52], angle: 0, lengths: [25, 17, 13] },
  { base: [12, -48], angle: 7, lengths: [22, 15, 12] },
  { base: [26, -40], angle: 16, lengths: [17, 12, 10] },
] as const;

/** One MediaPipe hand with its wrist at (x, y); `curl` bends the fingers, 0 straight to 1 fist. */
export function handPose(id: string, x: number, y: number, curl: number): unknown {
  const keypoints = [{ name: 'wrist', x, y, z: 0, confidence: 0.97 }];
  FINGERS.forEach((finger, f) => {
    let [px, py] = [x + finger.base[0], y + finger.base[1]];
    let angle = finger.angle;
    // The thumb starts at its CMC joint on the palm; the other fingers at their MCP knuckle.
    const joints = f === 0 ? ['cmc', 'mcp', 'ip', 'tip'] : ['mcp', 'pip', 'dip', 'tip'];
    const name = ['thumb', 'index_finger', 'middle_finger', 'ring_finger', 'pinky'][f];
    joints.forEach((joint, j) => {
      if (j > 0) {
        angle += curl * 38 * (f === 0 ? 0.5 : 1);
        const rad = (angle * Math.PI) / 180;
        px += Math.sin(rad) * finger.lengths[j - 1];
        py -= Math.cos(rad) * finger.lengths[j - 1];
      }
      keypoints.push({ name: `${name}_${joint}`, x: px, y: py, z: -0.01 * j, confidence: 0.95 });
    });
  });
  return { id, label: 'hand', keypoints };
}

export function personPose(id: string, x: number, y: number): unknown {
  return {
    id,
    label: 'person',
    keypoints: PERSON_POINTS.map(([name, dx, dy]) => ({
      name,
      x: x + dx,
      y: y + dy,
      confidence: 0.9,
    })),
  };
}

/** The pose message for animation frame `frame`: two hands that open and close, and a person. */
export function poseMessage(frame: number): NeatMetadataMessage {
  const t = frame / FRAMES_PER_SECOND;
  const curl = (phase: number) => 0.5 + 0.5 * Math.sin(t * 2 + phase);
  return {
    type: 'pose-estimation',
    data: {
      poses: [
        personPose('1', 470 + 20 * Math.sin(t * 0.7), 70),
        handPose('1', 110, 270 + 8 * Math.sin(t * 1.3), curl(0)),
        handPose('2', 280, 280 + 8 * Math.sin(t * 1.1 + 1), curl(2)),
      ],
    },
  };
}

/** A dark canvas stream with, for each frame, two hands and a person moving over it. */
export class PoseSource extends CanvasSource {
  private frame = 0;

  protected paint(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = SIMA_PALETTE.text;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    this.send(poseMessage(this.frame));
    this.frame += 1;
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`test-pattern-tiles.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 24rem));
  gap: var(--neat-space-4);
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
}

.chip {
  padding: 0 var(--neat-space-2);
  border-radius: var(--radius);
  background: var(--info);
  color: var(--info-foreground);
}
```

</details>

### Notice

Two tiles without bars, as a page with one large video shows them, each saying its trouble with `notice`. The first plays the test pattern. Turn on Inference stopped and its notice shows as a warning chip in the picture's corner. Pause the source and the notice moves to the middle once the tile has stopped. The second has no stream and says "No signal".

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/notice.dark.webp">
<img src="../images/video-tile/notice.light.webp" alt="Video tile: Notice" width="816">
</picture>

<details>
<summary>Code</summary>

`3-notice.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { NeatSwitch } from '@sima-palette/ui/switch';
import { NeatVideoTile } from '@sima-palette/ui/video';
import { TestPatternSource } from './test-pattern-source';

@Component({
  selector: 'app-notice',
  imports: [NeatSwitch, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-notice.example.html',
  styleUrl: './test-pattern-tiles.example.css',
})
export class Notice {
  protected readonly testPattern = new TestPatternSource();
  protected readonly inferenceStopped = signal(false);
  /** What keeps the first tile from showing as it should; null while all is well. */
  protected readonly trouble = computed(() =>
    this.inferenceStopped() ? 'Inference stopped' : null,
  );

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.testPattern.start(document));
    inject(DestroyRef).onDestroy(() => this.testPattern.stop());
  }
}
```

`3-notice.example.html`

```html
<div class="showcase-row">
  <button neatSwitch [(checked)]="inferenceStopped">Inference stopped</button>
  <button neatSwitch (checkedChange)="testPattern.setPaused($event)">Pause the source</button>
</div>
<div class="tiles">
  <div class="cell">
    <neat-video-tile [source]="testPattern" [bars]="false" [notice]="trouble()" />
  </div>
  <div class="cell">
    <neat-video-tile [bars]="false" notice="No signal" />
  </div>
</div>
```

`test-pattern-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import { CanvasSource, HEIGHT, WIDTH } from './canvas-source';

const BAR_COLORS = [
  SIMA_PALETTE.orange,
  SIMA_PALETTE.purple,
  SIMA_PALETTE.blue,
  SIMA_PALETTE.mint,
  SIMA_PALETTE.green,
  SIMA_PALETTE.lime,
];
/** The size of the box the pattern moves, in video pixels. */
export const BOX = { width: 120, height: 90 };
/** Detections come every other frame, as from a model slower than the video; held between. */
const DETECTION_EVERY = 2;

/**
 * Paints test pattern frame number `frame` (color bars and a numbered box bouncing across them)
 * and returns where the box stands, for the metadata that describes it.
 */
export function paintTestPattern(
  ctx: CanvasRenderingContext2D,
  frame: number,
): { x: number; y: number } {
  const barWidth = WIDTH / BAR_COLORS.length;
  BAR_COLORS.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * barWidth, 0, barWidth, HEIGHT);
  });

  // The box bounces between the edges, four pixels per frame.
  const travel = WIDTH - BOX.width;
  const step = (frame * 4) % (2 * travel);
  const x = step < travel ? step : 2 * travel - step;
  const y = (HEIGHT - BOX.height) / 2;
  ctx.fillStyle = SIMA_PALETTE.text;
  ctx.fillRect(x, y, BOX.width, BOX.height);
  ctx.fillStyle = SIMA_PALETTE.white;
  ctx.font = '500 20px sans-serif';
  ctx.fillText(String(frame), x + 12, y + 32);
  return { x, y };
}

/**
 * A canvas test pattern, with object-detection metadata for the box moving across it: one type,
 * as the tile matches a canvas stream's metadata by arrival. Pausing stops painting, so the stream
 * presents no frames and the tile goes stopped.
 */
export class TestPatternSource extends CanvasSource {
  private frame = 0;
  private paused = false;

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    if (this.paused) return;
    const { x, y } = paintTestPattern(ctx, this.frame);

    if (this.frame % DETECTION_EVERY === 0) {
      this.send({
        type: 'object-detection',
        data: {
          objects: [{ label: 'box', confidence: 0.92, bbox: [x, y, BOX.width, BOX.height] }],
        },
      });
    }
    this.frame += 1;
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`test-pattern-tiles.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 24rem));
  gap: var(--neat-space-4);
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
}

.chip {
  padding: 0 var(--neat-space-2);
  border-radius: var(--radius);
  background: var(--info);
  color: var(--info-foreground);
}
```

</details>

### Track colors

A list beside the tile names the tracks on screen, each with a swatch in its color on the video.

The tile's `colorOf` gives the color its overlay draws an item in: here a track, by its id. The template calls it. It reads signals, so a swatch shows as soon as the tile has drawn its track.

The list comes from the tile's `frameListener`, so it follows the picture. It writes its signal only when the tracks change. Hidden rows fill it to four, so the card keeps its height. Watch a vehicle leave on the right: it comes back on the left as a new track, in a color of its own.

Turn on Exact overlays and the tile draws the picture together with its boxes, so a box does not reach the screen after its vehicle has moved on. It costs the page more work per frame.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/video-tile/track-colors.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/video-tile/track-colors.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/track-colors.dark.animated.webp">
<img src="../images/video-tile/track-colors.light.animated.webp" alt="Video tile: Track colors" width="900">
</picture>

<details>
<summary>Code</summary>

`4-track-colors.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { NeatNote, NeatSwatch } from '@sima-palette/ui';
import { NeatCard } from '@sima-palette/ui/card';
import { NeatSwitch } from '@sima-palette/ui/switch';
import { NeatTable } from '@sima-palette/ui/table';
import { type NeatTileFrame, NeatVideoTile } from '@sima-palette/ui/video';
import { TrackSource } from './track-source';

/** A row of the list: a track on screen. */
interface Track {
  readonly id: number;
  readonly label: string;
}

function sameTracks(a: readonly Track[], b: readonly Track[]): boolean {
  return a.length === b.length && a.every((track, i) => track.id === b[i].id);
}

@Component({
  selector: 'app-track-colors',
  imports: [NeatCard, NeatNote, NeatSwatch, NeatSwitch, NeatTable, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-track-colors.example.html',
  styleUrl: './track-colors.example.css',
})
export class TrackColors {
  protected readonly road = new TrackSource();
  protected readonly exactOverlays = signal(false);
  protected readonly tracks = signal<readonly Track[]>([], { equal: sameTracks });
  /** Placeholder rows that bring the list to four, the road's four vehicles. */
  protected readonly fillers = computed(() =>
    Array.from({ length: Math.max(0, 4 - Math.max(1, this.tracks().length)) }, (_, i) => i),
  );
  protected readonly listTracks = ({ messages }: NeatTileFrame): void => {
    const found = messages.find(({ message }) => message.type === 'tracking');
    const tracks = (found?.message.data as { tracks?: readonly Track[] } | undefined)?.tracks;
    const rows = (tracks ?? []).map(({ id, label }) => ({ id, label }));
    this.tracks.set(rows.sort((a, b) => a.id - b.id));
  };

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.road.start(document));
    inject(DestroyRef).onDestroy(() => this.road.stop());
  }
}
```

`4-track-colors.example.html`

```html
<div class="showcase-row">
  <button neatSwitch [(checked)]="exactOverlays">Exact overlays</button>
</div>
<div class="track-colors">
  <div class="cell">
    <neat-video-tile
      #tile
      [source]="road"
      label="1"
      status="Road · 640×360"
      [exactOverlays]="exactOverlays()"
      [frameListener]="listTracks"
    />
  </div>
  <neat-card class="tracks" title="Tracks">
    <table neatTable aria-label="Tracks on screen">
      <thead>
        <tr>
          <th scope="col">Track</th>
          <th scope="col">Object</th>
        </tr>
      </thead>
      <tbody>
        @for (track of tracks(); track track.id) {
          <tr>
            <td>
              <span class="track">
                @if (tile.colorOf('tracking', track); as color) {
                  <neat-swatch [color]="color" />
                }
                #{{ track.id }}
              </span>
            </td>
            <td>{{ track.label }}</td>
          </tr>
        } @empty {
          <tr>
            <td colspan="2" neatNote>Nothing tracked in this frame.</td>
          </tr>
        }
        @for (filler of fillers(); track filler) {
          <tr class="filler">
            <td>&nbsp;</td>
            <td>&nbsp;</td>
          </tr>
        }
      </tbody>
    </table>
  </neat-card>
</div>
```

`track-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import { CanvasSource, HEIGHT, WIDTH } from './canvas-source';

/** The vehicles on the road, each in its lane, pixels per frame, and size. */
const VEHICLES = [
  { label: 'car', lane: 0, speed: 6, width: 90, height: 50, start: 120 },
  { label: 'truck', lane: 1, speed: 2, width: 150, height: 70, start: 260 },
  { label: 'car', lane: 0, speed: 6, width: 80, height: 46, start: 380 },
  { label: 'car', lane: 1, speed: 2, width: 90, height: 50, start: 560 },
] as const;
const LANES = [120, 250];
/** How far a vehicle drives before it enters again, as a new track. */
const LAP = WIDTH + 200;

/** A track in a `tracking` message: its id, label and box in video pixels. */
export interface RoadTrack {
  readonly id: number;
  readonly label: string;
  readonly confidence: number;
  readonly bbox: readonly [number, number, number, number];
}

/**
 * The tracks of frame `frame`: four vehicles driving left to right in two lanes. Each time one
 * enters again from the left it is a new track, with the next id.
 */
export function roadTracks(frame: number): readonly RoadTrack[] {
  return VEHICLES.map((vehicle, i): RoadTrack => {
    const driven = vehicle.start + frame * vehicle.speed;
    const lap = Math.floor(driven / LAP);
    const x = (driven % LAP) - vehicle.width;
    const y = LANES[vehicle.lane] - vehicle.height / 2;
    return {
      id: 1 + i + lap * VEHICLES.length,
      label: vehicle.label,
      confidence: 0.9,
      bbox: [x, y, vehicle.width, vehicle.height],
    };
  }).filter(({ bbox: [x, , width] }) => x + width > 0 && x < WIDTH);
}

/** A dark road with vehicles driving across it, and a `tracking` message for each frame. */
export class TrackSource extends CanvasSource {
  private frame = 0;

  protected paint(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = SIMA_PALETTE.text;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const tracks = roadTracks(this.frame);
    ctx.fillStyle = SIMA_PALETTE.backgroundAlt;
    for (const { bbox } of tracks) ctx.fillRect(...bbox);
    this.send({ type: 'tracking', data: { tracks } });
    this.frame += 1;
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`track-colors.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

/* The tile and the list side by side, the list below the tile where they do not fit. */
.track-colors {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: var(--neat-space-4);
  align-items: start;
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
}

/*
 * A track's swatch before its id, as in a legend. A block-level flex box, so it takes no part in
 * the cell's line: as an inline-flex box its baseline follows the empty swatch's bottom edge, and
 * Firefox made a row with a swatch half a pixel taller than one without.
 */
.track {
  display: flex;
  align-items: center;
  gap: var(--neat-space-2);
}

/*
 * The list always has four rows, the road's four vehicles: the tracks, then filler rows that keep
 * their height, leave the accessibility tree and show nothing, not even the rule under a row (a
 * collapsed table border is painted whatever the row's visibility). The card never changes height
 * as tracks come and go, in any browser, with no height written down. A change of a fraction of a
 * pixel would move the cards below it, since the page's scroll anchoring corrects the scroll
 * position in whole pixels only. With more than four tracks the table simply grows.
 */
.filler {
  visibility: hidden;
  border-color: transparent;
}
```

</details>

### Expanding a tile

`expandControl` gives the tile a button in its top-left corner that shows it over the whole window, and puts it back. The video plays on, and the detections take the new size.

Hover the tile, or Tab to its button, and press it; Close or Escape puts it back. The button above the tile opens it through the tile's `expanded`, bound to the app's own state. The tile's button and Escape set that state back.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/expanding-a-tile.dark.webp">
<img src="../images/video-tile/expanding-a-tile.light.webp" alt="Video tile: Expanding a tile" width="416">
</picture>

<details>
<summary>Code</summary>

`5-expanding-a-tile.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatVideoTile } from '@sima-palette/ui/video';
import { TestPatternSource } from './test-pattern-source';

@Component({
  selector: 'app-expanding-a-tile',
  imports: [NeatButton, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-expanding-a-tile.example.html',
  styleUrl: './test-pattern-tiles.example.css',
})
export class ExpandingATile {
  protected readonly testPattern = new TestPatternSource();
  protected readonly expanded = signal(false);

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.testPattern.start(document));
    inject(DestroyRef).onDestroy(() => this.testPattern.stop());
  }
}
```

`5-expanding-a-tile.example.html`

```html
<div class="showcase-row">
  <button neatButton type="button" variant="outlined" size="small" (click)="expanded.set(true)">
    Expand the tile
  </button>
</div>
<div class="tiles">
  <div class="cell">
    <neat-video-tile
      [source]="testPattern"
      label="Camera 1"
      status="Test pattern · 640×360 · 30 fps"
      expandControl
      [(expanded)]="expanded"
    />
  </div>
</div>
```

`test-pattern-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import { CanvasSource, HEIGHT, WIDTH } from './canvas-source';

const BAR_COLORS = [
  SIMA_PALETTE.orange,
  SIMA_PALETTE.purple,
  SIMA_PALETTE.blue,
  SIMA_PALETTE.mint,
  SIMA_PALETTE.green,
  SIMA_PALETTE.lime,
];
/** The size of the box the pattern moves, in video pixels. */
export const BOX = { width: 120, height: 90 };
/** Detections come every other frame, as from a model slower than the video; held between. */
const DETECTION_EVERY = 2;

/**
 * Paints test pattern frame number `frame` (color bars and a numbered box bouncing across them)
 * and returns where the box stands, for the metadata that describes it.
 */
export function paintTestPattern(
  ctx: CanvasRenderingContext2D,
  frame: number,
): { x: number; y: number } {
  const barWidth = WIDTH / BAR_COLORS.length;
  BAR_COLORS.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * barWidth, 0, barWidth, HEIGHT);
  });

  // The box bounces between the edges, four pixels per frame.
  const travel = WIDTH - BOX.width;
  const step = (frame * 4) % (2 * travel);
  const x = step < travel ? step : 2 * travel - step;
  const y = (HEIGHT - BOX.height) / 2;
  ctx.fillStyle = SIMA_PALETTE.text;
  ctx.fillRect(x, y, BOX.width, BOX.height);
  ctx.fillStyle = SIMA_PALETTE.white;
  ctx.font = '500 20px sans-serif';
  ctx.fillText(String(frame), x + 12, y + 32);
  return { x, y };
}

/**
 * A canvas test pattern, with object-detection metadata for the box moving across it: one type,
 * as the tile matches a canvas stream's metadata by arrival. Pausing stops painting, so the stream
 * presents no frames and the tile goes stopped.
 */
export class TestPatternSource extends CanvasSource {
  private frame = 0;
  private paused = false;

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    if (this.paused) return;
    const { x, y } = paintTestPattern(ctx, this.frame);

    if (this.frame % DETECTION_EVERY === 0) {
      this.send({
        type: 'object-detection',
        data: {
          objects: [{ label: 'box', confidence: 0.92, bbox: [x, y, BOX.width, BOX.height] }],
        },
      });
    }
    this.frame += 1;
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`test-pattern-tiles.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 24rem));
  gap: var(--neat-space-4);
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
}

.chip {
  padding: 0 var(--neat-space-2);
  border-radius: var(--radius);
  background: var(--info);
  color: var(--info-foreground);
}
```

</details>

### Rotated boxes

A detector that finds boxes at an angle sends `oriented_bbox` with each object of an `object-detection` message: `[centerX, centerY, width, height, angle]`, the center and size in video pixels and the angle in radians, turning the box clockwise on screen. The tile draws that box instead of `bbox`, which stays the upright extent around it (the region of interest reads it). An `oriented_bbox` that is not five finite numbers is ignored and `bbox` drawn.

The label stands upright at the rotated box's topmost corner, its plate above the corner as for any box. Of two corners equally high it takes the left one, so a box that is not turned labels at its top-left corner, as an upright box does. Watch the label hop from corner to corner as the ship turns. With Mirror on, the picture and the box flip and the label stays at the same corner of the frame, its plate ending at it. With Flip vertical on, the picture turns top to bottom and the label stands at the corner topmost on screen, which is now another corner of the box, its text still upright.

<picture>
<source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="../images/video-tile/rotated-boxes.dark.webp">
<source media="(prefers-reduced-motion: reduce)" srcset="../images/video-tile/rotated-boxes.light.webp">
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/rotated-boxes.dark.animated.webp">
<img src="../images/video-tile/rotated-boxes.light.animated.webp" alt="Video tile: Rotated boxes" width="416">
</picture>

<details>
<summary>Code</summary>

`6-rotated-boxes.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { NeatSwitch } from '@sima-palette/ui/switch';
import { NeatVideoTile } from '@sima-palette/ui/video';
import { RotatedBoxSource } from './rotated-box-source';

@Component({
  selector: 'app-rotated-boxes',
  imports: [NeatSwitch, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './6-rotated-boxes.example.html',
  styleUrl: './rotated-boxes.example.css',
})
export class RotatedBoxes {
  protected readonly harbor = new RotatedBoxSource();
  protected readonly mirror = signal(false);
  protected readonly flipVertical = signal(false);

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.harbor.start(document));
    inject(DestroyRef).onDestroy(() => this.harbor.stop());
  }
}
```

`6-rotated-boxes.example.html`

```html
<div class="showcase-row">
  <button neatSwitch [(checked)]="mirror">Mirror</button>
  <button neatSwitch [(checked)]="flipVertical">Flip vertical</button>
</div>
<div class="cell">
  <neat-video-tile
    [source]="harbor"
    [mirror]="mirror()"
    [flipVertical]="flipVertical()"
    label="1"
    status="Harbor · 640×360"
  />
</div>
```

`rotated-box-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import { CanvasSource, HEIGHT, WIDTH } from './canvas-source';

/** The turning box: its center, its size and how far it turns each frame, in radians. */
const CENTER = [WIDTH / 2, HEIGHT / 2] as const;
const SIZE = [220, 90] as const;
const TURN_PER_FRAME = 0.02;

/** A box of an `object-detection` message: its upright extent and the rotated box itself. */
export interface RotatedShip {
  readonly label: string;
  readonly confidence: number;
  /** `[x, y, width, height]`, the smallest upright box around the rotated one. */
  readonly bbox: readonly [number, number, number, number];
  /** `[centerX, centerY, width, height, angle]`, the angle in radians, clockwise on screen. */
  readonly oriented_bbox: readonly [number, number, number, number, number];
}

/** The ship of frame `frame`: a box that turns once every 10.5 s at 30 frames a second. */
export function rotatedShip(frame: number): RotatedShip {
  const angle = frame * TURN_PER_FRAME;
  const [cx, cy] = CENTER;
  const [w, h] = SIZE;
  const width = Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle));
  const height = Math.abs(w * Math.sin(angle)) + Math.abs(h * Math.cos(angle));
  return {
    label: 'ship',
    confidence: 0.91,
    bbox: [cx - width / 2, cy - height / 2, width, height],
    oriented_bbox: [cx, cy, w, h, angle],
  };
}

/** A dark picture with a ship that turns slowly, and an `object-detection` message per frame. */
export class RotatedBoxSource extends CanvasSource {
  private frame = 0;

  protected paint(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = SIMA_PALETTE.text;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const ship = rotatedShip(this.frame);
    const [cx, cy, w, h, angle] = ship.oriented_bbox;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = SIMA_PALETTE.backgroundAlt;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
    this.send({ type: 'object-detection', data: { objects: [ship] } });
    this.frame += 1;
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`rotated-boxes.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
  max-width: 24rem;
}
```

</details>

### Encoded frames

A source whose `frames` are encoded pictures, here JPEG, is drawn by the tile on a canvas of its own instead of in a video element, which is how the tile shows video the browser cannot play as a stream. Each frame carries the RTP timestamp its metadata names in `_insight.rtp_timestamp`, and the tile holds the frame until `presentAt`, so the boxes and the label are drawn on the frame they describe, in every browser. This source encodes a test pattern in the page, so no server is needed.

The number over the box is the label of that frame's detection, and the number painted in the picture is the frame's own: the two match while the overlay lands on its frame. The `objects` row labeled `default` draws every label in white, so the label does not take a new class color each frame.

Turn Mirror on; pause the frames to see the tile go stopped.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../images/video-tile/encoded-frames.dark.webp">
<img src="../images/video-tile/encoded-frames.light.webp" alt="Video tile: Encoded frames" width="416">
</picture>

<details>
<summary>Code</summary>

`7-encoded-frames.example.ts`

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { SIMA_PALETTE } from '@sima-palette/ui';
import { NeatSwitch } from '@sima-palette/ui/switch';
import {
  NEAT_OVERLAY_DEFAULTS,
  type NeatOverlaySettings,
  NeatVideoTile,
} from '@sima-palette/ui/video';
import { JpegFrameSource } from './jpeg-frame-source';

@Component({
  selector: 'app-encoded-frames',
  imports: [NeatSwitch, NeatVideoTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './7-encoded-frames.example.html',
  styleUrl: './rotated-boxes.example.css',
})
export class EncodedFrames {
  protected readonly jpegFrames = new JpegFrameSource();
  protected readonly mirror = signal(false);
  protected readonly settings: NeatOverlaySettings = {
    ...NEAT_OVERLAY_DEFAULTS,
    types: {
      ...NEAT_OVERLAY_DEFAULTS.types,
      'object-detection': {
        ...NEAT_OVERLAY_DEFAULTS.types['object-detection'],
        objects: [{ label: 'default', color: SIMA_PALETTE.white, style: 'solid', width: 1 }],
      },
    },
  };

  constructor() {
    const document = inject(DOCUMENT);
    afterNextRender(() => this.jpegFrames.start(document));
    inject(DestroyRef).onDestroy(() => this.jpegFrames.stop());
  }
}
```

`7-encoded-frames.example.html`

```html
<div class="showcase-row">
  <button neatSwitch [(checked)]="mirror">Mirror</button>
  <button neatSwitch (checkedChange)="jpegFrames.setPaused($event)">Pause the frames</button>
</div>
<div class="cell">
  <neat-video-tile
    [source]="jpegFrames"
    [mirror]="mirror()"
    [settings]="settings"
    label="1"
    status="JPEG frames · 640×360 · 30 fps"
  />
</div>
```

`jpeg-frame-source.ts`

```ts
import { signal } from '@angular/core';
import type {
  NeatEncodedFrame,
  NeatEncodedFrames,
  NeatMetadataMessage,
  NeatTileSource,
} from '@sima-palette/ui/video';
import { FRAMES_PER_SECOND, HEIGHT, WIDTH } from './canvas-source';
import { BOX, paintTestPattern } from './test-pattern-source';

/** RTP's video clock runs at 90 kHz, so a frame at 30 a second is 3,000 ticks. */
const TICKS_PER_FRAME = 90_000 / FRAMES_PER_SECOND;
/** How long the tile holds a frame, so its metadata has arrived when it is drawn. */
const HOLD_MS = 100;
/** Metadata comes after its frame, as a model's results do. */
const METADATA_DELAY_MS = 40;
const JPEG_QUALITY = 0.8;

/**
 * A test pattern encoded as JPEG frames in the browser, as Insight sends them, so a tile can
 * draw encoded frames without a server. Each frame carries an RTP timestamp that steps 3,000
 * ticks, and its metadata (an `object-detection` message whose label is the frame's number) comes
 * about 40 ms later with that timestamp in `_insight.rtp_timestamp`, so the tile's hold, not luck,
 * lands the overlay on its frame. The label stays one color, set by the example's overlay
 * settings: a new class color every frame would flash through the palette. Pausing stops the
 * frames, so the tile goes stopped.
 */
export class JpegFrameSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);
  readonly frames = signal<NeatEncodedFrames | null>(null);

  private readonly metadataListeners = new Set<(text: string, receivedAt: number) => void>();
  private readonly frameListeners = new Set<(frame: NeatEncodedFrame) => void>();
  private readonly pendingMetadata = new Set<ReturnType<typeof setTimeout>>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private frame = 0;
  private paused = false;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.metadataListeners.add(listener);
    return () => this.metadataListeners.delete(listener);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Starts the frames; does nothing where canvases cannot encode (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.toBlob !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.frames.set({
      onFrame: (listener) => {
        this.frameListeners.add(listener);
        return () => this.frameListeners.delete(listener);
      },
    });
    this.timer = setInterval(() => {
      if (!this.paused) this.emit(canvas, context);
    }, 1000 / FRAMES_PER_SECOND);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    for (const pending of this.pendingMetadata) clearTimeout(pending);
    this.pendingMetadata.clear();
    this.frames.set(null);
    this.frameListeners.clear();
    this.metadataListeners.clear();
  }

  private emit(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
    const index = this.frame;
    this.frame += 1;
    const { x, y } = paintTestPattern(context, index);
    const rtpTimestamp = index * TICKS_PER_FRAME;
    canvas.toBlob(
      (data) => {
        if (data === null || this.timer === undefined) return;
        const arrival = performance.now();
        for (const listener of this.frameListeners) {
          listener({ data, rtpTimestamp, presentAt: arrival + HOLD_MS });
        }
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
    const pending = setTimeout(() => {
      this.pendingMetadata.delete(pending);
      this.send({
        type: 'object-detection',
        data: {
          objects: [
            { label: `frame ${index}`, confidence: 0.92, bbox: [x, y, BOX.width, BOX.height] },
          ],
        },
        _insight: { rtp_timestamp: rtpTimestamp },
      });
    }, METADATA_DELAY_MS);
    this.pendingMetadata.add(pending);
  }

  private send(message: NeatMetadataMessage): void {
    const receivedAt = performance.now();
    const text = JSON.stringify(message);
    for (const listener of this.metadataListeners) listener(text, receivedAt);
  }
}
```

`canvas-source.ts`

```ts
import { signal } from '@angular/core';
import type { NeatMetadataMessage, NeatTileSource } from '@sima-palette/ui/video';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FRAMES_PER_SECOND = 30;

/**
 * What the showcase's sources share, so a tile plays without vf: a canvas streamed with
 * `captureStream()`, painted 30 times a second, and the metadata listeners. Each source paints a
 * frame and sends the metadata that describes it. A canvas stream has no RTP timestamps, so the
 * tile matches metadata by arrival, which takes only the latest message: hence one type a source.
 */
export abstract class CanvasSource implements NeatTileSource {
  readonly stream = signal<MediaStream | null>(null);

  private readonly listeners = new Set<(text: string, receivedAt: number) => void>();
  private animation = 0;
  private lastPaintAt = 0;

  onMetadata(listener: (text: string, receivedAt: number) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts the stream; does nothing where canvases cannot be streamed (as in unit tests). */
  start(document: Document): void {
    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (context === null) return;
    this.stream.set(canvas.captureStream(FRAMES_PER_SECOND));
    const loop = (now: number) => {
      this.animation = requestAnimationFrame(loop);
      if (now - this.lastPaintAt < 1000 / FRAMES_PER_SECOND) return;
      this.lastPaintAt = now;
      this.paint(context);
    };
    this.animation = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animation);
    for (const track of this.stream()?.getTracks() ?? []) track.stop();
    this.stream.set(null);
    this.listeners.clear();
  }

  /** Paints the next frame on `ctx` and sends its metadata. Painting nothing presents no frame. */
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  protected send(message: NeatMetadataMessage): void {
    const text = JSON.stringify(message);
    const receivedAt = performance.now();
    for (const listener of this.listeners) listener(text, receivedAt);
  }
}
```

`test-pattern-source.ts`

```ts
import { SIMA_PALETTE } from '@sima-palette/ui';
import { CanvasSource, HEIGHT, WIDTH } from './canvas-source';

const BAR_COLORS = [
  SIMA_PALETTE.orange,
  SIMA_PALETTE.purple,
  SIMA_PALETTE.blue,
  SIMA_PALETTE.mint,
  SIMA_PALETTE.green,
  SIMA_PALETTE.lime,
];
/** The size of the box the pattern moves, in video pixels. */
export const BOX = { width: 120, height: 90 };
/** Detections come every other frame, as from a model slower than the video; held between. */
const DETECTION_EVERY = 2;

/**
 * Paints test pattern frame number `frame` (color bars and a numbered box bouncing across them)
 * and returns where the box stands, for the metadata that describes it.
 */
export function paintTestPattern(
  ctx: CanvasRenderingContext2D,
  frame: number,
): { x: number; y: number } {
  const barWidth = WIDTH / BAR_COLORS.length;
  BAR_COLORS.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * barWidth, 0, barWidth, HEIGHT);
  });

  // The box bounces between the edges, four pixels per frame.
  const travel = WIDTH - BOX.width;
  const step = (frame * 4) % (2 * travel);
  const x = step < travel ? step : 2 * travel - step;
  const y = (HEIGHT - BOX.height) / 2;
  ctx.fillStyle = SIMA_PALETTE.text;
  ctx.fillRect(x, y, BOX.width, BOX.height);
  ctx.fillStyle = SIMA_PALETTE.white;
  ctx.font = '500 20px sans-serif';
  ctx.fillText(String(frame), x + 12, y + 32);
  return { x, y };
}

/**
 * A canvas test pattern, with object-detection metadata for the box moving across it: one type,
 * as the tile matches a canvas stream's metadata by arrival. Pausing stops painting, so the stream
 * presents no frames and the tile goes stopped.
 */
export class TestPatternSource extends CanvasSource {
  private frame = 0;
  private paused = false;

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    if (this.paused) return;
    const { x, y } = paintTestPattern(ctx, this.frame);

    if (this.frame % DETECTION_EVERY === 0) {
      this.send({
        type: 'object-detection',
        data: {
          objects: [{ label: 'box', confidence: 0.92, bbox: [x, y, BOX.width, BOX.height] }],
        },
      });
    }
    this.frame += 1;
  }
}
```

`rotated-boxes.example.css`

```css
:host {
  display: flex;
  flex-direction: column;
  gap: var(--neat-space-3);
}

/* A tile fills its cell, so the cell gives it a size: a 16:9 box as wide as the grid column. */
.cell {
  aspect-ratio: 16 / 9;
  max-width: 24rem;
}
```

</details>

## API

### `NeatVideoTile`

Component from `@sima-palette/ui/video`, selector `neat-video-tile`.

Each frame is drawn with the metadata that describes it. The tile fills the box it is given.

It plays a source's stream, or draws its encoded frames ([`NeatTileSource.frames`](../components/video-tile.md#neattilesource)) for video the browser cannot play as a stream: each frame is decoded and drawn on a canvas in the video's place, under the overlays. The app sets nothing for it; the source says which it has.

With `bars` on, a bar along the bottom shows `label`, `status` and the chips projected with `neatTileChip`, and a tile without video says so. With `bars` off it is only video and overlay.

`notice` says what keeps the stream from showing as it should, with or without bars:

```html
<neat-video-tile [source]="source" [bars]="false" [notice]="trouble()" />
```

Without video it is centered over the tile, in place of the no-video note, in the same look. While video plays it is a solid badge in the picture's top-right corner.

Content projected with `neatTileOverlay` fills a layer over the tile, above the overlay canvas and below the bar. `videoBox` says where the image is inside it, and `barHeight` how tall the bar is.

Without video, the layer stays above what covers the image and below the no-video note, which lets pointer input through. The layer itself catches no pointer input, so the video under it keeps its hits. Its content takes them only where it sets `pointer-events: auto`.

With `expandControl` on, a button in the tile's top-left corner shows it over the whole window and puts it back ([`NeatExpand`](../layout/expand.md#neatexpand), which the tile carries itself): "Expand" and the tile's `label`, "Close" while expanded. It is the kit's one Expand button, as the diagram's and the chat's pictures' are: it shows while the pointer is over the tile, while the tile is expanded and while the button has the keyboard's focus, and fades otherwise, still taking a click and the focus:

```html
<neat-video-tile [source]="source" label="Camera 1" expandControl />
```

The tile's own `expanded` model is that state, so an app can open the tile from a control of its own and follow it: `[(expanded)]="large"`. Do not put `neatExpand` on a tile as well: Angular refuses a directive twice on one element in dev mode. The same live tile is shown, so the video plays on and the overlays take the new size.

The frame loop, and for encoded frames their decoding, runs outside Angular and touches no signal. Per frame, it matches the queued metadata to the presented frame, holds a type that is missing for a moment, and draws. The component sees a state change and, at most once a second, `frameStats`. Inputs the loop needs are copied into fields when they change, so a frame never reads an input or resolves settings.

**Inputs**

- **`source`** `NeatTileSource | null`, default `null`

  Where the video and its metadata come from; `null` (the default) leaves the tile `empty`. Give it the channel's source once it has one: the tile plays its stream or draws its encoded frames, and draws its metadata.

- **`settings`** `NeatOverlaySettings`, default `NEAT_OVERLAY_DEFAULTS`

  The channel's resolved overlay settings; a new object for each change.

- **`retentionMs`** `number`, default `0`

  How long metadata waits for its frame, in milliseconds; 0 waits indefinitely.

- **`channel`** `number`, default `0`

  The number overlay warnings name the tile by, such as the app's channel.

- **`label`** `string`, default `''`

  The bar's left text, such as the channel number.

- **`status`** `string | null`, default `null`

  The bar's status text.

- **`bars`** `boolean`, default `true`

  Whether the bar along the bottom (`label`, `status`, chips) and the no-video note show. A `notice` shows either way.

- **`notice`** `string | null`, default `null`

  What keeps the stream from showing as it should, in words, or null (the default) while all is well: a failure, a server out of reach, a stream being waited for.

  Without video, the tile says it centered over itself, under a "no video" icon and with no card behind it, in place of the no-video note. It does so with or without `bars`, so a tile without bars can say "No signal".

  While video plays, it is a solid badge of `noticeTone` in the picture's top-right corner, where it covers little of the picture. It sits above the `neatTileOverlay` layer and lets pointer input through. The tile does not announce it: say a change that matters in the page's text as well, such as a callout.

- **`noticeTone`** `NeatTone`, default `'warning'`

  The tone of the notice's badge while video plays: `warning` by default, since a notice says that something is not as it should be. Without video the notice has no badge, and its words say it.

- **`selected`** `boolean`, default `false`

  Draws the kit's focus ring around the tile, for the tile the app has chosen.

- **`mirror`** `boolean`, default `false`

  Shows the picture as in a mirror, for a selfie view.

  The video and every overlay flip horizontally, while overlay text, such as labels and plates, still reads left to right. Together with `flipVertical` it is the picture turned 180°. The bar, the no-video note and the `neatTileOverlay` layer are not flipped. Content projected there reads the app's own `mirror` value to follow. `videoBox` is the same with and without it. The region-of-interest editor does not follow `mirror`: it works in the unflipped picture.

- **`flipVertical`** `boolean`, default `false`

  Shows the picture flipped top to bottom, for a camera mounted upside down.

  The video and every overlay flip vertically, while overlay text, such as labels and plates, stays upright: a box's label stands above the box as it shows on screen. Together with `mirror` it is the picture turned 180°. The bar, the no-video note and the `neatTileOverlay` layer are not flipped. Content projected there reads the app's own `flipVertical` value to follow. `videoBox` is the same with and without it. The region-of-interest editor does not follow `flipVertical`: it works in the unflipped picture.

- **`exactOverlays`** `boolean`, default `false`, transform `booleanAttribute`

  Draws each frame's picture and its overlays together, so they appear on the same screen refresh. Off by default.

  By default the browser shows the video itself, and the tile draws the overlays on a canvas over it. The two reach the screen separately. When a new frame appears, its overlays can follow a screen refresh later, or two while the page is busy. Until then the screen shows the new picture with the overlays of the frame before, so a box around something fast seems to trail it. The overlays are matched to the same frame either way; only when they appear differs.

  With `exactOverlays`, the tile copies each presented frame onto a canvas just before it draws the overlays, so the picture and its overlays change in one step:

  ```html
  <neat-video-tile [source]="source" exactOverlays />
  ```

  In recordings of one 15 fps tile on a laptop, a box was one frame behind for 28 to 38 % of the time without it, and for less than 1 % with it.

  The trade-off:

  - **More work.** Each frame costs a copy on the page's main thread, on top of playing the video. That adds up with many tiles, large pictures or a slow CPU, so measure it with your own.
  - **The picture waits for the page.** While something blocks the main thread, the picture stands still, where the video alone would play on.
  - **A little more delay.** The copy reaches the screen with the overlays, so expect the picture a screen refresh or so later than the video alone.

  Turn it on where an overlay must sit exactly on its frame, such as a few large tiles or a review view. Leave it off in a dense grid, or where the picture must never stall.

  It changes nothing for encoded frames ([`NeatTileSource.frames`](../components/video-tile.md#neattilesource)), which the tile always draws together with their overlays. Turned on while a stream plays, it applies from the next frame.

- **`frameListener`** `NeatTileFrameListener | null`, default `null`

  Called once for each presented frame, with what the overlay drew ([`NeatTileFrame`](../components/video-tile.md#neattileframe)).

  It is for an app that acts on a frame's metadata in step with the picture, such as counting poses. It runs outside Angular. A listener that throws is logged once per tile, and the frames keep drawing.

- **`expandControl`** `boolean`, default `false`, transform `booleanAttribute`

  Gives the tile a button that shows it over the whole window and puts it back, off by default.

  The button sits in the tile's top-left corner. It shows while the pointer is over the tile or the button has the keyboard's focus, and always while the tile is expanded. It is named "Expand" and the tile's `label` ("Expand Camera 1") while the tile is in its place, and "Close" while it is expanded. Escape closes the tile too.

- **`region`** `NeatExpandRegion`

  What the tile covers while expanded ([`NeatExpandRegion`](../layout/expand.md#neatexpandregion)): `window` (the default), `content` (the shell's content area), `body` (the page's body), `aside` (the page's open aside) or an element of the app's, such as the card around the tile grid.

**Models (two-way)**

- **`expanded`** `boolean`

  Whether the tile is shown over its region ([`NeatExpand`](../layout/expand.md#neatexpand)), false by default. Bind it two-way to open the tile from the app's own control and follow it: the tile's button and Escape change it too. `expandControl` gives the tile a button of its own.

**Outputs**

- **`stateChange`** `NeatTileState`

  The tile's state each time it changes: `empty`, `playing` or `stopped`.

- **`frameStats`** `NeatFrameStats`

  The frame-sync counters, once a second while there is a stream or a run of encoded frames.

**Properties**

- **`videoBox`** `Signal<NeatVideoBox | null>`

  Where the shown image sits in the tile.

  It is non-null only while the tile is `playing` and the video and the tile have a size. Before the first frame, the surface covers the video. Once the stream is `stopped`, the frozen frame is blurred and scaled up. So no box describes either.

  It is a signal, for overlays that follow the image. It is written only when the tile's state or the tile's or the picture's size changes, never per frame. An unchanged box does not notify.

- **`barHeight`** `Signal<number>`

  The height in CSS pixels of the bar along the bottom as laid out, 0 while `bars` is off. For content projected with `neatTileOverlay` that keeps clear of the bar without copying its styling. It changes only when the bar's size does, never per frame.

**Methods**

- **`colorOf`**

  ```ts
  colorOf(type: NeatOverlayType, item: NeatOverlayIdentity): string | null
  ```

  The color the overlay draws `item` of `type` in, for a swatch beside the video; null while it has none.

  ```html
  <neat-video-tile #tile [source]="source" />
  @for (track of tracks(); track track.id) {
    @if (tile.colorOf('tracking', track); as color) {
      <neat-swatch [color]="color" />
    }
    #{{ track.id }}
  }
  ```

  It follows the overlay's own rule. A track goes by its id. A detection, a segment or a classification goes by its label's style row, else its class. A pose goes by its label's style row, else its id.

  A class has one color on every tile of the page, and in the bird's-eye view. A track's and a pose's color belong to this tile.

  It is null for an item the overlay has not drawn yet, and for one it has forgotten. A track gone for about 5 s may give its color to another, and a stopped stream forgets its tracks. A style row's color it gives at once.

  It reads signals, so a template or a `computed` that calls it updates when a color is given or taken back, and when `settings` change. Asking records no draw, so it keeps no color alive.

- **`snapshot`**

  ```ts
  snapshot(): NeatMetadataSnapshot
  ```

  The metadata queue's counters and lateness window, for the app's lateness notice.

- **`resetLatenessWindow`**

  ```ts
  resetLatenessWindow(): void
  ```

  Forgets the lateness measured so far, as after the app changes the video sync buffer: what was measured belongs to the old buffer. The cumulative counters stay.

### `NeatVideoBox`

Interface from `@sima-palette/ui/video`.

Where the shown image sits inside the tile, in CSS pixels from the tile's top-left corner.

It is the picture without the letterbox bars that `object-fit: contain` leaves around it.

**Members**

- **`x`** `number`

- **`y`** `number`

- **`width`** `number`

- **`height`** `number`

### `NeatTileFrame`

Interface from `@sima-palette/ui/video`.

What the overlay drew for one presented frame.

It holds the messages matched to the frame. It also holds the ones held over from an earlier frame because this frame had none of their type, marked `held`.

**Members**

- **`now`** `number`

  When the frame was presented, on the `performance.now()` clock.

- **`messages`** `readonly { readonly message: NeatMetadataMessage; readonly held: boolean }[]`

  One message per type at most; empty when nothing matched and nothing is held.

### `NeatTileFrameListener`

Type from `@sima-palette/ui/video`.

Called once for each frame the tile presents, after the overlay is drawn, outside Angular.

It runs up to the video's frame rate. So it must be cheap, and should not touch Angular state per call: write a signal at most when its value changes.

```ts
type NeatTileFrameListener = (frame: NeatTileFrame) => void
```

### `NeatTileSource`

Interface from `@sima-palette/ui/video`.

Where a `neat-video-tile` gets its video and metadata: a stream or encoded frames. The tile knows nothing about how they arrive (WebRTC, a file, a canvas); the app implements this for its transport.

**Members**

- **`stream`** `Signal<MediaStream | null>`

  The channel's video, or null while connecting or when it has none.

- **`frames`** `Signal<NeatEncodedFrames | null>`, optional

  The channel's pictures as encoded frames, for video the browser cannot play as a stream (RTP/JPEG), or null while it has none. At most one of `stream` and `frames` is set at a time. If both are set, the tile plays the stream and says so once in dev mode. A new value is a new run of frames, as a new `MediaStream` is a new stream: the tile forgets the old run's metadata and overlays. Leave it out for a source that only has streams.

**Methods**

- **`onMetadata`**

  ```ts
  onMetadata(listener: (text: string, receivedAt: number) => void): () => void
  ```

  Registers a listener for raw metadata text; returns the unsubscribe function. `receivedAt` is on the `performance.now()` clock, the one presented frames are timed with.

### `NeatEncodedFrames`

Interface from `@sima-palette/ui/video`.

One run of encoded frames. `onFrame` registers a listener for each frame that arrives from now on and returns the unsubscribe function. Several tiles may listen to one run; each decodes the frames itself.

**Methods**

- **`onFrame`**

  ```ts
  onFrame(listener: (frame: NeatEncodedFrame) => void): () => void
  ```

### `NeatEncodedFrame`

Interface from `@sima-palette/ui/video`.

One picture of a run of encoded frames, with the time the tile may show it.

**Members**

- **`data`** `Blob`

  The picture, in a format `createImageBitmap` decodes: JPEG from Insight.

- **`rtpTimestamp`** `number | null`

  The RTP timestamp its metadata carries as `_insight.rtp_timestamp`, so the tile draws each frame with the metadata that describes it, in every browser. Null matches metadata by arrival, as a stream without timestamps does.

- **`presentAt`** `number`

  The earliest time the tile may show it, on the `performance.now()` clock: its arrival plus the source's hold, so its metadata has arrived when it is drawn. The arrival time itself shows it at once.

### `NeatTileState`

Type from `@sima-palette/ui/video`.

Where the tile's stream is: `empty`, `playing` or `stopped`.

It is `empty` until the stream, or the run of encoded frames, presents its first frame, and `playing` while frames arrive. It is `stopped` once none has arrived for the stale timeout, about 1.8 s. It plays again when frames return.

```ts
type NeatTileState = 'empty' | 'playing' | 'stopped'
```

### `NeatFrameStats`

Interface from `@sima-palette/ui/video`.

The tile's frame-sync counters and video state, as the app reports them (the `synchronization` and `video` groups of vf's browser egress report). Counters are cumulative for the current stream. Every count and pixel size is a whole number: vf parses them as integers and drops a report with a fraction in one.

**Members**

- **`timestampedPending`** `number`

- **`arrivalPending`** `number`

- **`recentLatenessMedianMs`** `number | null`

- **`recentLatenessMaxMs`** `number | null`

- **`metadataMessagesPerSecond`** `number`

  Valid metadata messages received in the last second.

- **`video`** ``{ /** `HTMLMediaElement.readyState`, 0 to 4. */ readyState: number; paused: boolean; /** Seconds, fractional. */ currentTime: number; videoWidth: number; videoHeight: number; /** Whole milliseconds since the stream's last presented frame; null before its first. */ lastFrameAgeMs: number | null; /** Whether the tile is `playing`. */ active: boolean; }``

  The picture's state when the stats were taken: the video element's, or, while the tile draws encoded frames, the frames canvas's: `readyState` is 4 once a frame is drawn and 0 before, `paused` is false, `currentTime` is 0, and `videoWidth` and `videoHeight` are the picture's.

### `NeatOverlaySettings`

Interface from `@sima-palette/ui/video`.

The resolved overlay settings for one channel. The app resolves them once per change (defaults, global values, the channel's own values); drawing reads them every frame and never parses or validates them.

**Members**

- **`general`** `{ /** Line width in CSS pixels for every overlay line a class row does not override. */ readonly lineWidth: number; /** Draw the ROI polygons under the detection, segmentation and tracking overlays. */ readonly showRoi: boolean; /** Hide detections, segments and tracks whose box center falls outside the ROI. */ readonly applyRoiFiltering: boolean; }`

- **`types`** ``{ readonly 'object-detection': { readonly visible: boolean; /** 0..1; an object without a confidence always passes. */ readonly confidenceThreshold: number; readonly objects: readonly NeatOverlayClassStyle[]; }; readonly segmentation: { readonly visible: boolean; /** 0..1; a segment without a confidence counts as fully confident. */ readonly confidenceThreshold: number; /** 0..1, the alpha of mask fills. */ readonly maskOpacity: number; readonly objects: readonly NeatOverlayClassStyle[]; }; readonly tracking: { readonly visible: boolean; readonly confidenceThreshold: number; readonly history: { /** Draw each track's recent center positions as a trail. */ readonly enabled: boolean; /** Positions kept per track. */ readonly trailLength: number; /** How long the trail of a track that left the frame stays, in milliseconds. */ readonly lostTrackTtlMs: number; }; }; readonly 'pose-estimation': { readonly visible: boolean; /** Dots on the joints. */ readonly showKeypoints: boolean; /** Joint names next to the dots. */ readonly showKeypointLabels: boolean; /** The box and label plate around each pose. */ readonly showBoxes: boolean; /** * Color, line and width by the pose's label (`person`, `hand`); a pose without a row keeps * its identity color. */ readonly objects: readonly NeatOverlayClassStyle[]; }; readonly classification: { readonly visible: boolean }; }``

- **`roi`** `readonly NeatRoiPolygon[]`

### `NeatOverlayType`

Type from `@sima-palette/ui/video`.

An overlay type the tile draws, as a metadata message's `type` names it.

```ts
type NeatOverlayType = keyof NeatOverlaySettings['types']
```

### `NeatOverlayIdentity`

Interface from `@sima-palette/ui/video`.

An item of an overlay's message, by what its color goes by: its `id` and its `label`.

A track, a detection or a pose from the message fits as it is. So does an app's own row with the same fields, such as `{ id: 7 }` for a track or `{ label: 'car' }` for a detection.

**Members**

- **`id`** `unknown`, optional

  The track's or the pose's id.

- **`label`** `unknown`, optional

  The class label of a detection, a segment or a classification; a pose's label (`hand`).

### `NeatOverlayClassStyle`

Interface from `@sima-palette/ui/video`.

A class style row: overlays whose label equals `label` draw in `color` with this line. The row labeled `default` applies to every label without a row of its own.

**Members**

- **`label`** `string`

- **`color`** `string`

- **`style`** `NeatOverlayLineStyle`

- **`width`** `1 | 3`

  Line width in CSS pixels: thin (1) or thick (3). It overrides `general.lineWidth`.

### `NeatOverlayLineStyle`

Type from `@sima-palette/ui/video`.

How a class's boxes and outlines are stroked.

```ts
type NeatOverlayLineStyle = 'solid' | 'dashed' | 'dotted'
```

### `NEAT_OVERLAY_DEFAULTS`

Constant from `@sima-palette/ui/video`.

The settings a channel draws with when nothing is stored.

```ts
const NEAT_OVERLAY_DEFAULTS: NeatOverlaySettings
```

### `NEAT_OVERLAY_STYLE_FALLBACK_COLOR`

Constant from `@sima-palette/ui/video`.

The color a class style row resolves to when its stored color is missing or not a string.

```ts
const NEAT_OVERLAY_STYLE_FALLBACK_COLOR: "#00ff00"
```
