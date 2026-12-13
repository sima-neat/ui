/*
 * A fake camera for Chrome: one picture as a Y4M video of a single frame, which Chrome's fake
 * camera shows in a loop with `--use-file-for-fake-video-capture` (`fakeMediaFlags`). So the camera
 * dialog's picture in the docs shows the same frame in every run, the shelf the chat's examples
 * ask about, and not Chrome's test pattern, whose clock and turning wedge move with the real time.
 */
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The size Chrome's fake camera gives, the camera dialog's 1280 × 720 (16:9). */
export const CAMERA_WIDTH = 1280;
export const CAMERA_HEIGHT = 720;

/**
 * One pixel's BT.601 luma and chroma in studio range (Y 16 to 235, Cb and Cr 16 to 240), as Chrome
 * reads an I420 frame from a Y4M file; `r`, `g` and `b` from 0 to 255.
 */
export function yCbCr(r, g, b) {
  return [
    16 + (65.481 * r + 128.553 * g + 24.966 * b) / 255,
    128 + (-37.797 * r - 74.203 * g + 112 * b) / 255,
    128 + (112 * r - 93.786 * g - 18.214 * b) / 255,
  ];
}

/**
 * A Y4M file of one 4:2:0 frame from `rgb`, `width` × `height` pixels of three bytes each, row by
 * row; each chroma sample is that of the mean color of its 2 × 2 pixels. Both sizes must be even.
 */
export function y4mFrame(rgb, width, height) {
  if (width % 2 || height % 2) {
    throw new Error(`a 4:2:0 frame needs even sizes, not ${width} × ${height}`);
  }
  if (rgb.length !== width * height * 3) throw new Error('the pixels do not fill the frame');
  const header = Buffer.from(`YUV4MPEG2 W${width} H${height} F30:1 Ip A1:1 C420jpeg\nFRAME\n`);
  const luma = width * height;
  const chroma = luma / 4;
  const frame = Buffer.alloc(luma + 2 * chroma);
  const byte = (value) => Math.max(0, Math.min(255, Math.round(value)));
  for (let i = 0; i < luma; i++) {
    frame[i] = byte(yCbCr(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])[0]);
  }
  for (let y = 0; y < height / 2; y++) {
    for (let x = 0; x < width / 2; x++) {
      const mean = [0, 1, 2].map((channel) => {
        let sum = 0;
        for (const dy of [0, 1]) {
          for (const dx of [0, 1]) sum += rgb[((y * 2 + dy) * width + x * 2 + dx) * 3 + channel];
        }
        return sum / 4;
      });
      const [, cb, cr] = yCbCr(...mean);
      const at = y * (width / 2) + x;
      frame[luma + at] = byte(cb);
      frame[luma + chroma + at] = byte(cr);
    }
  }
  return Buffer.concat([header, frame]);
}

/**
 * Writes `picture` (a file sharp reads), cut to fill the camera's 16:9 frame, as a Y4M file into a
 * fresh temp folder, and returns its path.
 */
export async function writeFakeCamera(picture) {
  const { default: sharp } = await import('sharp');
  const rgb = await sharp(picture)
    .resize(CAMERA_WIDTH, CAMERA_HEIGHT, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer();
  const folder = await mkdtemp(join(tmpdir(), 'fake-camera-'));
  const path = join(folder, 'camera.y4m');
  await writeFile(path, y4mFrame(rgb, CAMERA_WIDTH, CAMERA_HEIGHT));
  return path;
}
