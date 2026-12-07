import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { projectRef, queryDatabase } from './lib/supabase-management.mjs';
import { PUBLIC_CATALOG_FIELDS, validatePublicCatalogSnapshot } from '../server/catalog.mjs';

const destination = fileURLToPath(new URL('../server/data/public-catalog-snapshot.json.gz', import.meta.url));
async function readPage(mode, fields, cursor, pageSize) {
  if (mode !== '--public-rest') {
    return queryDatabase(`select ${fields.join(',')} from public.products_public where id > ${cursor} order by id limit ${pageSize}`);
  }
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const origin = `https://${projectRef}.supabase.co`;
  if (!key || process.env.VITE_SUPABASE_URL !== origin) throw new Error('Expected the configured public project and anonymous key');
  const params = new URLSearchParams({ select: fields.join(','), id: `gt.${cursor}`, order: 'id.asc', limit: String(pageSize) });
  const response = await fetch(`${origin}/rest/v1/products_public?${params}`, {
    headers: { apikey: key }, redirect: 'error', signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Public catalogue read returned HTTP ${response.status}`);
  return response.json();
}

async function collect(readPage, fields) {
  // Full multilingual descriptions and SEO readiness are expensive under the anonymous query deadline.
  const pageSize = fields === snapshotFields ? 80 : 500;
  const rows = [];
  let cursor = 0;
  for (;;) {
    const page = await readPage(fields, cursor, pageSize);
    if (!Array.isArray(page) || page.length > pageSize) throw new Error('Invalid catalogue page');
    if (!page.length) return rows;
    for (const row of page) {
      const id = Number(row.id);
      if (!Number.isSafeInteger(id) || id <= cursor) throw new Error('Invalid catalogue cursor');
      cursor = id;
      rows.push(row);
    }
  }
}

const snapshotFields = PUBLIC_CATALOG_FIELDS.filter(field=>field!=='supply_status');
const revisionFields = ['id', 'status', 'updated_at'];
const revision = row => JSON.stringify(revisionFields.map(field => row[field]));
export async function collectPublicSnapshot(readPage) {
  const generatedAt = new Date().toISOString();
  let inventory = await collect(readPage, revisionFields);
  const rowsById = new Map((await collect(readPage, snapshotFields)).map(row => [row.id, row]));
  // Suppliers can change a few rows while the multilingual catalogue is being read.
  // Re-read affected ranges, then independently verify the complete ID/revision list.
  for (let attempt = 0; ; attempt++) {
    const latest = await collect(readPage, revisionFields);
    if (!latest.length) throw new Error('Empty public catalogue. Retaining the previous snapshot.');
    const changed = latest.filter(row => !rowsById.has(row.id) || revision(rowsById.get(row.id)) !== revision(row));
    const stable = latest.length === inventory.length && latest.every((row, i) => revision(row) === revision(inventory[i]));
    inventory = latest;
    if (stable && !changed.length) break;
    if (attempt === 2) throw new Error('Public catalogue kept changing. Retaining the previous snapshot.');
    for (let i = 0; i < changed.length; i++) {
      const cursor = Number(changed[i].id) - 1;
      if (!Number.isSafeInteger(cursor) || cursor < 0) throw new Error('Invalid revision ID');
      const page = await readPage(snapshotFields, cursor, 80);
      for (const row of page) rowsById.set(row.id, row);
      const last = Number(page.at(-1)?.id);
      while (i + 1 < changed.length && changed[i + 1].id <= last) i++;
    }
  }
  const products = inventory.map(row => rowsById.get(row.id));
  return validatePublicCatalogSnapshot({ schemaVersion: 1, generatedAt, products });
}
async function main() {
  const mode = process.argv.slice(2).join(' ');
  if (mode && mode !== '--public-rest') throw new Error('Usage: export-public-catalog-snapshot.mjs [--public-rest]');
  const snapshot = await collectPublicSnapshot((...args) => readPage(mode, ...args));
  const { products, generatedAt } = snapshot;
  const json = JSON.stringify(snapshot);
  const compressed = gzipSync(json, { level: 9 });
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const tempFile = destination + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(tempFile, compressed, { flag: 'wx' });
    await fs.rename(tempFile, destination);
  } finally {
    await fs.rm(tempFile, { force: true });
  }
  console.log(JSON.stringify({
    products: products.length, active: products.filter(row => row.status === 'active').length,
    approvedActive: products.filter(row => row.status === 'active' && ['auto_approved','human_approved'].includes(row.name_en_status) && row.seo_slug).length,
    generatedAt, jsonBytes: Buffer.byteLength(json), compressedBytes: compressed.length, destination,
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
