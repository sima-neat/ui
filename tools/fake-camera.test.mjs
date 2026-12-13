import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { CAMERA_HEIGHT, CAMERA_WIDTH, writeFakeCamera, y4mFrame, yCbCr } from './fake-camera.mjs';

/** The frame's bytes after its header and `FRAME` line. */
const pixels = (y4m) => y4m.subarray(y4m.indexOf('FRAME\n') + 'FRAME\n'.length);

describe('fake camera', () => {
  it('gives studio-range BT.601: black 16, white 235, gray without chroma', () => {
    assert.deepEqual(yCbCr(0, 0, 0).map(Math.round), [16, 128, 128]);
    assert.deepEqual(yCbCr(255, 255, 255).map(Math.round), [235, 128, 128]);
    assert.deepEqual(yCbCr(255, 0, 0).map(Math.round), [81, 90, 240]);
  });

  it('writes one 4:2:0 frame under a Y4M header', () => {
    // Two by two: red, green, blue and white; the chroma is that of their mean.
    const rgb = Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]);
    const y4m = y4mFrame(rgb, 2, 2);
    assert.equal(
      y4m.subarray(0, y4m.indexOf('FRAME\n')).toString(),
      'YUV4MPEG2 W2 H2 F30:1 Ip A1:1 C420jpeg\n',
    );
    const frame = pixels(y4m);
    assert.equal(frame.length, 4 + 1 + 1);
    assert.deepEqual([...frame.subarray(0, 4)], [81, 145, 41, 235]);
    const [, cb, cr] = yCbCr(127.5, 127.5, 127.5);
    assert.deepEqual([frame[4], frame[5]], [Math.round(cb), Math.round(cr)]);
  });

  it('refuses odd sizes and pixels that do not fill the frame', () => {
    assert.throws(() => y4mFrame(Buffer.alloc(9), 3, 1), /even sizes/);
    assert.throws(() => y4mFrame(Buffer.alloc(11), 2, 2), /do not fill/);
  });

  it('writeFakeCamera cuts a picture to the camera frame in a fresh temp folder', async () => {
    const { default: sharp } = await import('sharp');
    const picture = await sharp({
      create: { width: 30, height: 20, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .png()
      .toBuffer();
    const path = await writeFakeCamera(picture);
    assert.match(path, /fake-camera-[^/]+\/camera\.y4m$/);
    const y4m = await readFile(path);
    assert.match(
      y4m.toString('latin1', 0, 40),
      new RegExp(`^YUV4MPEG2 W${CAMERA_WIDTH} H${CAMERA_HEIGHT} `),
    );
    const frame = pixels(y4m);
    assert.equal(frame.length, CAMERA_WIDTH * CAMERA_HEIGHT * 1.5);
    assert.ok(frame.subarray(0, CAMERA_WIDTH * CAMERA_HEIGHT).every((luma) => luma === 235));
  });
});
