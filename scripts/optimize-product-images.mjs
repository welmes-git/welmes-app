import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { imageVariants } from './lib/image-variants.mjs';
import { queryDatabase } from './lib/supabase-management.mjs';
import { adminTranslationClient } from './lib/translation-read.mjs';

const root = process.cwd();
const output = path.join(root, 'output/cache-image-optimization-2026-10-18');
await fs.mkdir(output, { recursive: true });
const manifestPath = path.join(root, 'src/data/imageVariants.json');
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8').catch(() => '{}'));
const report = { generatedAt: new Date().toISOString(), local: [], storage: [] };
const sha = data => createHash('sha256').update(data).digest('hex');
const localPhotos = [15, 49, 17, 2, 41, 5, 37, 25, 42, 34];
for (const key of Object.keys(manifest)) {
  if (key.startsWith('/brands/') && !localPhotos.some(number => key === `/brands/smily-method/products/photo-${number}.png`)) delete manifest[key];
}

for (const number of localPhotos) {
  const original = `/brands/smily-method/products/photo-${number}.png`;
  const bytes = await fs.readFile(path.join(root, 'public', original));
  const built = await imageVariants(bytes);
  if (!built?.variants.length) throw Error(`No useful variants: ${original}`);
  const { variants, hash, ...metadata } = built;
  const directory = path.join(root, 'public/media', hash);
  await fs.mkdir(directory, { recursive: true });
  const files = [];
  for (const { data, ...variant } of variants) {
    const src = `/media/${hash}/${variant.width}.webp`;
    const destination = path.join(root, 'public', src);
    const existing = await fs.readFile(destination).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
    if (existing && !existing.equals(data)) throw Error('Immutable image changed; bump IMAGE_POLICY before rebuilding');
    if (!existing) await fs.writeFile(destination, data, { flag: 'wx' });
    files.push({ ...variant, src });
  }
  manifest[original] = { ...metadata, variants: files };
  report.local.push({ original, sha256: sha(bytes), ...manifest[original] });
}

if (process.argv.includes('--publish-storage')) {
  // Small pilot only. Never aggregate product descriptions or download the entire catalogue.
  const ids = [36, 39, 40, 41, 42, 43, 1521, 3005, 4500, 5972];
  const [usage] = await queryDatabase("begin read only; set local statement_timeout='2s'; select coalesce(sum((metadata->>'size')::bigint),0)::text as bytes from storage.objects; commit;");
  let projectedBytes = Number(usage.bytes);
  report.storageBytesBefore = projectedBytes;
  const rows = await queryDatabase(`begin read only; set local statement_timeout='2s'; select id,image from public.products where id in (${ids.join(',')}) order by id; commit;`);
  if (rows.length !== ids.length) throw Error('Incomplete pilot selection');
  const sb = await adminTranslationClient();
  for (const row of rows) {
    const url = new URL(row.image);
    if (url.hostname !== 'thookpcnwjbtjoiyzesh.supabase.co' || !url.pathname.startsWith('/storage/v1/object/public/product-images/')) throw Error('Unexpected image origin');
    const localOriginal = path.join(output, `${row.id}-${sha(row.image).slice(0, 12)}.original`);
    let original;
    let originalCacheControl;
    try { original = await fs.readFile(localOriginal); }
    catch {
      const response = await fetch(row.image, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw Error(`Image ${row.id}: HTTP ${response.status}`);
      if (Number(response.headers.get('content-length')) > 10_000_000) throw Error('Pilot original too large');
      original = Buffer.from(await response.arrayBuffer());
      if (original.length > 10_000_000) throw Error('Pilot original too large');
      originalCacheControl = response.headers.get('cache-control');
      await fs.writeFile(localOriginal, original);
    }
    const built = await imageVariants(original);
    if (!built) throw Error(`Unsupported pilot format: ${row.id}`);
    const { hash, variants, ...metadata } = built;
    // A tiny original can use a byte-identical, immutable version without recompression.
    const candidates = variants.length ? variants : [{ width: metadata.width, height: metadata.height, bytes: original.length, data: original, original: true }];
    const files = [];
    for (const candidate of candidates) {
      const { data, original: sameBytes, ...variant } = candidate;
      const suffix = sameBytes ? path.extname(url.pathname).slice(1) : 'webp';
      const object = `optimized/v1/${hash}/${variant.width}.${suffix}`;
      const publicUrl = sb.storage.from('product-images').getPublicUrl(object).data.publicUrl;
      const existing = await fetch(publicUrl, { method: 'HEAD', signal: AbortSignal.timeout(15_000) });
      if (!existing.ok) {
        if (existing.status !== 400 && existing.status !== 404) throw Error(`Storage HEAD: ${existing.status}`);
        if (projectedBytes + data.length > 1_000_000_000 * 0.8) throw Error('Storage 80% safety threshold reached');
        const { error } = await sb.storage.from('product-images').upload(object, data, {
          contentType: sameBytes ? `image/${suffix === 'jpg' ? 'jpeg' : suffix}` : 'image/webp', cacheControl: '31536000', upsert: false,
        });
        if (error) throw error;
        projectedBytes += data.length;
      } else if (Number(existing.headers.get('content-length')) !== data.length) throw Error('Immutable object size mismatch');
      // Supabase HEAD can say no-cache while the browser's GET has the object policy.
      // Verify the response actually used to display an image, including its bytes.
      const verify = await fetch(publicUrl, { signal: AbortSignal.timeout(15_000) });
      if (!verify.ok || !/max-age=31536000/.test(verify.headers.get('cache-control') || '')) throw Error('Storage publication verification failed');
      if (sha(Buffer.from(await verify.arrayBuffer())) !== sha(data)) throw Error('Storage publication checksum mismatch');
      files.push({ ...variant, src: publicUrl });
      await fs.writeFile(path.join(output, `${row.id}-${variant.width}.${suffix}`), data);
    }
    manifest[row.image] = { ...metadata, variants: files };
    report.storage.push({ id: row.id, original: row.image, sha256: sha(original), originalCacheControl, verifiedGetCacheControl: 'public, max-age=31536000', ...manifest[row.image] });
    console.log(JSON.stringify({ publishedProduct: row.id, variants: files.length }));
  }
  report.storageBytesProjected = projectedBytes;
  await sb.auth.signOut();
}

// This is deliberately a bounded pilot, not an ever-growing catalogue map in the JS bundle.
if (Object.keys(manifest).length > 20 || Buffer.byteLength(JSON.stringify(manifest)) > 32_000) throw Error('Pilot manifest cap exceeded; move expansion to page responses');
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
await fs.writeFile(path.join(output, process.argv.includes('--publish-storage') ? 'images.json' : 'local-images.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ localImages: report.local.length, storageImages: report.storage.length, manifestBytes: Buffer.byteLength(JSON.stringify(manifest)), storageBytesBefore: report.storageBytesBefore, storageBytesProjected: report.storageBytesProjected }));
