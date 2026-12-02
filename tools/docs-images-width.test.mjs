import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { extractExamples } from './docs-emit.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const IMAGES = join(ROOT, 'docs/images');
/** The capture route's live area, 900 CSS px inside its border, at the pixel ratio of 2. */
const MAX_WIDTH = 1800;

/** Every still under `docs/images` (not an animation), with its example and width in pixels. */
async function stills() {
  const entries = await readdir(IMAGES, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && /\.(light|dark)\.webp$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
  return Promise.all(
    files.map(async (file) => {
      const path = relative(IMAGES, file).split(sep).join('/');
      return {
        path,
        example: path.replace(/\.(light|dark)\.webp$/, ''),
        width: (await sharp(file).metadata()).width,
      };
    }),
  );
}

/**
 * The examples pictured as their live area alone, by `<topic>/<example>`: not a page example,
 * and none that opens something (`@capture`) or is driven (`@play`, `@hide`), whose picture may
 * hold what opened beside the area.
 */
function areaAlone() {
  return new Set(
    extractExamples(ROOT).topics.flatMap(({ topic, examples }) =>
      examples
        .filter((example) => !example.page && !example.capture && !example.play && !example.hide)
        .map((example) => `${topic}/${example.id}`),
    ),
  );
}

describe('the docs pictures', () => {
  it(`of a live area alone are at most ${MAX_WIDTH} px wide`, async () => {
    const alone = areaAlone();
    const wide = (await stills()).filter(
      ({ example, width }) => alone.has(example) && width > MAX_WIDTH,
    );

    assert.deepEqual(
      wide.map(({ path, width }) => `${path}: ${width} px`),
      [],
    );
  });

  it('are as wide in light as in dark', async () => {
    const byExample = new Map();
    for (const { example, width } of await stills()) {
      byExample.set(example, [...(byExample.get(example) ?? []), width]);
    }
    const uneven = [...byExample]
      .filter(([, widths]) => new Set(widths).size > 1)
      .map(([example, widths]) => `${example}: ${widths.join(' px and ')} px`);

    assert.deepEqual(uneven, []);
  });
});
