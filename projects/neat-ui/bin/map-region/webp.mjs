// WebP for the terrain's smoothing (smooth.mjs): libwebp compiled to WebAssembly, the package
// `@jsquash/webp` (Apache-2.0, libwebp BSD-3-Clause). Loaded once, on the first smoothing, so a cut
// without it loads none of it. The package looks for its `.wasm` files with `fetch` beside its
// module, which Node cannot do for a file, so they are read here and handed to its `init`. Its
// encoder picks its SIMD build by feature detection, which every Node the kit supports has, so the
// SIMD WebAssembly is the one compiled for it.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/**
 * How a smoothed tile is encoded: lossless, keeping every pixel's color as it is (`exact`), at
 * `method` 4, which on the showcase's terrain was as small as 6 (2 % smaller than Mapterhorn's)
 * in an eighth of the time (about 250 ms a tile).
 */
const LOSSLESS = { lossless: 1, quality: 100, method: 4, exact: 1 };

let codec = null;

/**
 * The codec: `{ decode(bytes), encode(image) }`, `decode` resolving to `{ data, width, height }`
 * (RGBA bytes) and `encode` to the lossless WebP of such an image as a `Uint8Array`.
 */
export function webpCodec() {
  codec ??= load();
  return codec;
}

async function load() {
  const [decoder, encoder] = await Promise.all([
    import('@jsquash/webp/decode.js'),
    import('@jsquash/webp/encode.js'),
  ]);
  const wasm = async (file) =>
    WebAssembly.compile(
      await readFile(fileURLToPath(import.meta.resolve(`@jsquash/webp/codec/${file}`))),
    );
  await Promise.all([
    decoder.init(await wasm('dec/webp_dec.wasm')),
    encoder.init(await wasm('enc/webp_enc_simd.wasm')),
  ]);
  return {
    decode: (bytes) => decoder.default(bytes),
    encode: async (image) => new Uint8Array(await encoder.default(image, LOSSLESS)),
  };
}
