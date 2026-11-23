import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { imageVariants } from '../scripts/lib/image-variants.mjs';
import { productImageSources } from '../src/lib/productImage.ts';

const sample = { '/original.png': { width: 1600, height: 2000, originalBytes: 1000000,
  variants: [160, 320, 640, 960, 1280].map(width => ({ width, height: width * 1.25, bytes: width * 30, src: `/media/hash/${width}.webp` })) } };

test('image selection keeps thumbnails small and provides responsive details', () => {
  const thumb = productImageSources('/original.png', 'thumbnail', sample);
  assert.equal(thumb.src, '/media/hash/160.webp');
  assert.doesNotMatch(thumb.srcSet, /640w|960w|1280w/);
  const card = productImageSources('/original.png', 'card', sample);
  assert.equal(card.src, '/media/hash/320.webp');
  assert.doesNotMatch(card.srcSet, /960w|1280w/);
  const detail = productImageSources('/original.png', 'detail', sample);
  assert.match(detail.srcSet, /1280w/);
  assert.deepEqual(productImageSources('https://supplier.example/a.jpg', 'card', sample), { src: 'https://supplier.example/a.jpg' });
});

test('encoder preserves alpha, avoids upscaling, and versions content changes', async () => {
  const original = await sharp({ create: { width: 200, height: 120, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0.5 } } }).png().toBuffer();
  const built = await imageVariants(original);
  assert.ok(built.variants.length);
  assert.ok(built.variants.every(v => v.width <= 200 && v.bytes < original.length * 0.9));
  assert.equal(new Set(built.variants.map(v => v.width)).size, built.variants.length);
  assert.equal((await sharp(built.variants[0].data).metadata()).hasAlpha, true);
  const modified = await sharp(original).modulate({ brightness: 0.8 }).png().toBuffer();
  assert.notEqual((await imageVariants(modified)).hash, built.hash);
  assert.equal((await imageVariants(original)).hash, built.hash);
});

test('pilot manifest stays bounded and local outputs match bytes, dimensions and referenced originals', async () => {
  const manifest = JSON.parse(await fs.readFile(new URL('../src/data/imageVariants.json', import.meta.url)));
  assert.ok(Object.keys(manifest).length <= 20);
  assert.ok(Buffer.byteLength(JSON.stringify(manifest)) <= 32000);
  for (const [original, entry] of Object.entries(manifest)) {
    if (!original.startsWith('/')) continue;
    assert.equal((await fs.stat(new URL(`../public${original}`, import.meta.url))).size, entry.originalBytes);
    for (const variant of entry.variants) {
      const data = await fs.readFile(new URL(`../public${variant.src}`, import.meta.url));
      const meta = await sharp(data).metadata();
      assert.equal(data.length, variant.bytes);
      assert.equal(meta.width, variant.width);
      assert.ok(variant.width <= entry.width);
      assert.ok(data.length < entry.originalBytes * 0.9);
    }
  }
});
