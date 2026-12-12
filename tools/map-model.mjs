// `node tools/map-model.mjs <in.glb> <out.glb>`: makes a 3D model `neat-map` ships from a glTF
// binary that takes its colors from a texture. It removes the images, textures and samplers and
// every material's texture references, so loading the file fetches nothing else (the Kenney
// sedan's `Textures/colormap.png` was an external image), and leaves the geometry's BIN chunk
// byte for byte as it was. The map draws a model in its label's color, so the texture is never
// used.
//
// The sedan in the package is the Kenney Car Kit's (3.1, CC0), made from the original with
//   node tools/map-model.mjs <car kit>/sedan.glb projects/neat-ui/src/assets/neat-map/models/sedan.glb
// and its `License.txt` copied beside it. The tool writes the one output file it is given, refuses
// to write over its input and deletes nothing.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a; // "JSON"
const CHUNK_BIN = 0x004e4942; // "BIN\0"

/** The extensions a texture needs, which a file without textures no longer uses. */
const TEXTURE_EXTENSIONS = new Set(['KHR_texture_transform']);

/**
 * Splits a GLB into its JSON (parsed) and its BIN chunk (a buffer, or null without one). Throws
 * for a file that is no GLB 2, or whose header or chunks give lengths the file does not have.
 */
export function parseGlb(buffer) {
  if (buffer.length < 20 || buffer.readUInt32LE(0) !== MAGIC) throw new Error('not a GLB file');
  if (buffer.readUInt32LE(4) !== 2) throw new Error('not a GLB version 2 file');
  const total = buffer.readUInt32LE(8);
  if (total !== buffer.length) {
    throw new Error(
      `not a whole GLB file: its total length is ${total}, the file ${buffer.length}`,
    );
  }
  let json = null;
  let bin = null;
  for (let offset = 12; offset + 8 <= buffer.length;) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    if (offset + 8 + length > buffer.length) {
      throw new Error(`not a whole GLB file: the chunk at ${offset} runs past its end`);
    }
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === CHUNK_JSON && json === null) json = JSON.parse(data.toString('utf8'));
    else if (type === CHUNK_BIN && bin === null) bin = Buffer.from(data);
    offset += 8 + length;
  }
  if (json === null) throw new Error('not a GLB file: no JSON chunk');
  return { json, bin };
}

/** Writes a GLB: the JSON chunk padded to 4 bytes with spaces, the BIN chunk as given. */
export function writeGlb(json, bin) {
  const text = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonChunk = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const chunks = [[CHUNK_JSON, jsonChunk]];
  if (bin) chunks.push([CHUNK_BIN, bin]);
  const total = 12 + chunks.reduce((sum, [, data]) => sum + 8 + data.length, 0);
  const out = Buffer.alloc(total);
  out.writeUInt32LE(MAGIC, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  let offset = 12;
  for (const [type, data] of chunks) {
    out.writeUInt32LE(data.length, offset);
    out.writeUInt32LE(type, offset + 4);
    data.copy(out, offset + 8);
    offset += 8 + data.length;
  }
  return out;
}

/** A copy of `value` without any texture reference: a member named `...Texture` (and its info). */
function withoutTextureReferences(value) {
  if (Array.isArray(value)) return value.map(withoutTextureReferences);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !key.endsWith('Texture'))
      .map(([key, member]) => [key, withoutTextureReferences(member)]),
  );
}

/** A copy of the glTF JSON without images, textures, samplers and texture references. */
export function stripTextures(json) {
  const { images: _images, textures: _textures, samplers: _samplers, ...rest } = json;
  const result = { ...rest };
  if (result.materials) result.materials = withoutTextureReferences(result.materials);
  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    if (!result[key]) continue;
    const kept = result[key].filter((name) => !TEXTURE_EXTENSIONS.has(name));
    if (kept.length > 0) result[key] = kept;
    else delete result[key];
  }
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('usage: node tools/map-model.mjs <in.glb> <out.glb>');
    process.exit(2);
  }
  let sameFile = false;
  try {
    sameFile = realpathSync(input) === realpathSync(output);
  } catch {
    // The output does not exist yet, so it is not the input.
  }
  if (sameFile) {
    console.error('the output is the input; give another path');
    process.exit(2);
  }
  const { json, bin } = parseGlb(readFileSync(input));
  writeFileSync(output, writeGlb(stripTextures(json), bin));
  console.log(`${output} written without textures`);
}
