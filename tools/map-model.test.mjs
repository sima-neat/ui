import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseGlb, stripTextures, writeGlb } from './map-model.mjs';

/** A GLB of one triangle whose material and image refer to a texture, as the Kenney models do. */
function triangleGlb() {
  const bin = Buffer.alloc(36);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((value, index) => bin.writeFloatLE(value, index * 4));
  const json = {
    asset: { version: '2.0' },
    extensionsUsed: ['KHR_texture_transform', 'KHR_materials_unlit'],
    extensionsRequired: ['KHR_texture_transform'],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    images: [{ uri: 'Textures/colormap.png' }],
    samplers: [{ magFilter: 9728 }],
    textures: [{ source: 0, sampler: 0 }],
    materials: [
      {
        name: 'paint',
        extensions: { KHR_materials_unlit: {} },
        pbrMetallicRoughness: {
          baseColorFactor: [1, 0, 0, 1],
          baseColorTexture: { index: 0, extensions: { KHR_texture_transform: { scale: [2, 2] } } },
          metallicRoughnessTexture: { index: 0 },
        },
        normalTexture: { index: 0 },
        occlusionTexture: { index: 0 },
        emissiveTexture: { index: 0 },
      },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
  };
  return writeGlb(json, bin);
}

test('a GLB parses into its JSON and BIN chunks and writes back padded to 4 bytes', () => {
  const { json, bin } = parseGlb(triangleGlb());
  assert.equal(json.asset.version, '2.0');
  assert.equal(bin.length, 36);
  assert.equal(triangleGlb().length % 4, 0);
});

test('stripTextures removes the images, textures, samplers and every texture reference', () => {
  const { json } = parseGlb(triangleGlb());
  const stripped = stripTextures(json);
  for (const key of ['images', 'textures', 'samplers']) assert.ok(!(key in stripped), key);
  const [material] = stripped.materials;
  assert.deepEqual(material.pbrMetallicRoughness, { baseColorFactor: [1, 0, 0, 1] });
  for (const key of ['normalTexture', 'occlusionTexture', 'emissiveTexture']) {
    assert.ok(!(key in material), key);
  }
  assert.deepEqual(material.extensions, { KHR_materials_unlit: {} });
  assert.deepEqual(stripped.extensionsUsed, ['KHR_materials_unlit']);
  assert.ok(!('extensionsRequired' in stripped));
  assert.ok('images' in json, 'the input is not modified');
});

test('the output parses, has no image or texture and keeps the BIN bytes', () => {
  const input = triangleGlb();
  const { bin: before } = parseGlb(input);
  const output = writeGlb(stripTextures(parseGlb(input).json), before);
  const { json, bin } = parseGlb(output);
  assert.ok(!('images' in json) && !('textures' in json));
  assert.ok(bin.equals(before));
  assert.equal(output.length % 4, 0);
});

test('a file that is no GLB is refused', () => {
  assert.throws(() => parseGlb(Buffer.from('not a glb at all, really')), /not a GLB/);
});

test('a GLB whose lengths do not fit the file is refused', () => {
  const glb = triangleGlb();
  // The header's total length is the file's, no more and no less.
  assert.throws(() => parseGlb(glb.subarray(0, glb.length - 4)), /total length/);
  const longer = Buffer.concat([glb, Buffer.alloc(4)]);
  assert.throws(() => parseGlb(longer), /total length/);
  // A chunk that runs past the end of the file.
  const overrun = Buffer.from(glb);
  overrun.writeUInt32LE(overrun.readUInt32LE(12) + 1000, 12);
  assert.throws(() => parseGlb(overrun), /chunk.*runs past/);
});
