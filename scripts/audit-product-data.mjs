#!/usr/bin/env node
/** Offline, read-only catalogue audit. Never imports credentials or contacts a service.
 * Only --output may write, and only beneath docs/audit/evidence. Without it JSON
 * is printed to stdout. Findings contain product IDs and aggregates, not raw rows.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { seoSourceHash } from '../server/seo-source-hash.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const blank = value => value == null || String(value).trim() === '';
const countBy = (rows, key) => Object.fromEntries([...rows.reduce((map, row) => {
  const value = String(row[key] ?? 'NULL');
  return map.set(value, (map.get(value) || 0) + 1);
}, new Map())].sort(([a], [b]) => a.localeCompare(b)));
const ids = rows => rows.map(row => row.id);
const groupsBy = (rows, key) => {
  const groups = new Map();
  for (const row of rows) {
    const value = typeof key === 'function' ? key(row) : row[key];
    if (!blank(value)) groups.set(value, [...(groups.get(value) || []), row]);
  }
  return groups;
};
const duplicates = (rows, key) => [...groupsBy(rows, key)]
  .filter(([, values]) => values.length > 1)
  .map(([value, values]) => ({ value, productIds: ids(values) }));

/** Accept exact GTIN digit strings. No coercion: leading zeroes are identity. */
export function validateGtin(value) {
  if (blank(value)) return 'missing';
  if (typeof value !== 'string' || !/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return 'invalid_format';
  let sum = 0;
  for (let index = value.length - 2, distance = 0; index >= 0; index--, distance++) {
    sum += Number(value[index]) * (distance % 2 === 0 ? 3 : 1);
  }
  return (10 - sum % 10) % 10 === Number(value.at(-1)) ? 'valid_checksum' : 'invalid_checksum';
}

export function classifyImage(value) {
  if (blank(value)) return 'missing';
  if (typeof value !== 'string' || /\s/.test(value)) return 'invalid';
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return 'local';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.protocol.slice(0, -1) : 'invalid';
  } catch { return 'invalid'; }
}

export function auditProducts(products, { generatedAt, auditDate = new Date().toISOString(), categories = [], publicProjection = true } = {}) {
  if (!Array.isArray(products)) throw new Error('Snapshot products must be an array');
  const issues = [];
  const add = (id, severity, title, rows, extra = {}) => {
    if (rows.length) issues.push({ id, severity, title, count: rows.length, productIds: ids(rows), ...extra });
  };
  const invalidIds = products.filter(row => !Number.isSafeInteger(row.id) || row.id <= 0);
  add('DATA-001', 'ERROR', 'Invalid internal product ID', invalidIds);
  const duplicateIds = duplicates(products, 'id');
  if (duplicateIds.length) issues.push({ id: 'DATA-002', severity: 'ERROR', title: 'Duplicate internal product IDs', count: duplicateIds.length, groups: duplicateIds });
  const required = {};
  for (const field of ['name', 'name_en', 'brand', 'category', 'image', 'description']) {
    required[field] = ids(products.filter(row => blank(row[field])));
  }
  add('DATA-003', 'REVIEW', 'Missing public content fields', products.filter(row => ['name', 'name_en', 'brand', 'category', 'image', 'description'].some(field => blank(row[field]))), { missingByField: Object.fromEntries(Object.entries(required).map(([field, rows]) => [field, rows.length])) });
  const janState = products.map(row => ({ ...row, janAudit: validateGtin(row.jan) }));
  add('DATA-004', 'REVIEW', 'JAN/GTIN is missing; supplier confirmation required', janState.filter(row => row.janAudit === 'missing'));
  add('DATA-005', 'ERROR', 'Stored JAN/GTIN format or check digit is invalid', janState.filter(row => ['invalid_format', 'invalid_checksum'].includes(row.janAudit)));
  const janDuplicates = duplicates(products, row => blank(row.jan) ? null : row.jan);
  if (janDuplicates.length) issues.push({ id: 'DATA-006', severity: 'REVIEW', title: 'Repeated JAN/GTIN: confirm offer, packaging and variant before merging', count: janDuplicates.length, groups: janDuplicates });
  const sameName = duplicates(products, row => String(row.name ?? '').normalize('NFKC').trim().replace(/\s+/g, ' '));
  if (sameName.length) issues.push({ id: 'DATA-007', severity: 'REVIEW', title: 'Repeated normalized product names; not proof of duplicate SKU', count: sameName.length, groups: sameName.map(({ productIds }) => ({ productIds })) });
  add('DATA-008', 'ERROR', 'Unknown publication status', products.filter(row => !['active', 'inactive'].includes(row.status)));
  const invalidImages = products.filter(row => [row.image, ...(Array.isArray(row.images) ? row.images : [])].some(value => ['missing', 'invalid'].includes(classifyImage(value))));
  add('DATA-009', 'REVIEW', 'Missing or malformed image reference', invalidImages);
  add('DATA-010', 'REVIEW', 'Category outside local taxonomy', products.filter(row => categories.length && !categories.includes(row.category)));
  const brandGroups = [...groupsBy(products, row => String(row.brand ?? '').normalize('NFKC').toLocaleLowerCase('en').replace(/[\s·・._-]+/g, ''))]
    .filter(([, rows]) => new Set(rows.map(row => row.brand)).size > 1)
    .map(([, rows]) => ({ labels: [...new Set(rows.map(row => row.brand))], productIds: ids(rows) }));
  if (brandGroups.length) issues.push({ id: 'DATA-011', severity: 'REVIEW', title: 'Brand label normalization candidates; verify identity before mapping', count: brandGroups.length, groups: brandGroups });
  const validDate = Number.isFinite(Date.parse(generatedAt));
  if (!validDate || Date.parse(auditDate) - Date.parse(generatedAt) > 24 * 60 * 60 * 1000) issues.push({ id: 'DATA-012', severity: 'LIMITATION', title: 'Saved catalogue cannot establish current availability or price', count: products.length, generatedAt: generatedAt ?? null });

  // Public rows deliberately omit commercial fields; synthetic public values
  // must never be counted as zero-price, missing-price or bad-stock defects.
  const commercial = publicProjection ? {
    status: 'UNKNOWN', reason: 'Public projection is not authoritative commercial data. Prices/set options may be omitted or masked; stock may be substituted, stale or supplier availability.',
    pricesChecked: 0, originalPriceDefects: null, stockDefects: null, supplierCostDefects: null,
  } : {
    status: 'OBSERVED_PRIVATE_FIXTURE_ONLY',
    pricesChecked: products.filter(row => Object.hasOwn(row, 'wholesale_price')).length,
    nonPositiveWholesalePriceIds: ids(products.filter(row => typeof row.wholesale_price !== 'number' || !Number.isFinite(row.wholesale_price) || row.wholesale_price <= 0)),
    invalidStockIds: ids(products.filter(row => !Number.isSafeInteger(row.stock) || row.stock < 0)),
  };
  const languages = new Set(products.flatMap(row => Object.keys(row.name_i18n || {})));
  return {
    rowCount: products.length, uniqueIdCount: new Set(products.map(row => row.id)).size,
    coverage: {
      scope: 'All rows in supplied local snapshot; live database coverage UNKNOWN', publicProjection,
      generatedAt: generatedAt ?? null, auditDate, snapshotAgeHours: validDate ? Math.round((Date.parse(auditDate) - Date.parse(generatedAt)) / 36e5 * 100) / 100 : null,
      prices: commercial, stock: { status: 'UNKNOWN', exposedValueDistribution: countBy(products, 'stock'), livePhysicalOrReservableUnitsVerified: 0 },
      sku: { status: 'UNKNOWN', reason: 'Internal products.id is a database ID, not a verified supplier/manufacturer SKU. No SKU field in this projection.' },
      weight: { status: 'UNKNOWN', structuredFieldPresentCount: products.filter(row => ['weight', 'weight_g', 'shipping_weight_g', 'gross_weight'].some(field => Object.hasOwn(row, field))).length, reason: 'No structured per-unit shipping-weight field in public projection; description text is not verified gross weight.' },
      suppliers: { status: 'UNKNOWN', reason: 'Supplier, offer, cost, settlement and freshness data are not in this public snapshot.' },
      imageReachability: 'UNKNOWN: syntax/local-file checks only; no HTTP requests',
      janIdentity: 'Checksum validity proves digit integrity only; manufacturer assignment and package identity UNKNOWN',
    },
    metrics: {
      requiredMissing: Object.fromEntries(Object.entries(required).map(([field, rows]) => [field, rows.length])),
      missingSubcategory: products.filter(row => blank(row.subcategory)).length,
      statuses: countBy(products, 'status'), nameApprovalStatuses: countBy(products, 'name_en_status'),
      categories: countBy(products, 'category'), brandLabelCount: new Set(products.map(row => row.brand)).size,
      jan: countBy(janState, 'janAudit'), duplicateJanGroups: janDuplicates.length,
      duplicateNormalizedNameGroups: sameName.length, brandNormalizationGroups: brandGroups.length,
      activeWithExposedZeroStock: products.filter(row => row.status === 'active' && row.stock === 0).length,
      images: { primaryKinds: countBy(products.map(row => ({ kind: classifyImage(row.image) })), 'kind'), remotePrimaryHosts: countBy(products.filter(row => ['https', 'http'].includes(classifyImage(row.image))).map(row => ({ host: new URL(row.image).hostname })), 'host') },
      nameLanguageCoverage: Object.fromEntries([...languages].sort().map(language => [language, products.filter(row => !blank(row.name_i18n?.[language])).length])),
      contentQuality: 'UNKNOWN: field presence is not semantic, legal, translation or manufacturer verification',
    }, issues,
  };
}

async function readJson(file) {
  const bytes = await fs.readFile(file);
  return { value: JSON.parse((file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8')), sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
}

export async function runAudit({ snapshotPath = path.join(root, 'server/data/public-catalog-snapshot.json.gz'), auditDate = new Date().toISOString() } = {}) {
  const { value: snapshot, sha256, bytes } = await readJson(snapshotPath);
  const taxonomy = JSON.parse(await fs.readFile(path.join(root, 'src/config/searchTaxonomy.json'), 'utf8'));
  const categories = [...new Set(taxonomy.map(row => row.category).filter(Boolean))];
  const report = auditProducts(snapshot.products, { generatedAt: snapshot.generatedAt, auditDate, categories });
  const sourceDirectory = path.join(root, 'server/data');
  const sourceFiles = (await fs.readdir(sourceDirectory)).filter(name => /^product-source-\d+\.json\.gz$/.test(name)).sort();
  const sourceRows = [], hashMismatchIds = [], wrongBucketIds = [], sourceFilesEvidence = [];
  for (const name of sourceFiles) {
    const input = await readJson(path.join(sourceDirectory, name));
    if (!Array.isArray(input.value)) throw new Error('Source cache must contain an array');
    sourceFilesEvidence.push({ file: `server/data/${name}`, sha256: input.sha256, rowCount: input.value.length });
    for (const row of input.value) {
      sourceRows.push(row);
      if (row.sourceHash !== seoSourceHash(row)) hashMismatchIds.push(row.id);
      if (Math.floor(row.id / 100) !== Number(name.match(/\d+/)[0])) wrongBucketIds.push(row.id);
    }
  }
  const snapshotIds = new Set(snapshot.products.map(row => row.id)), sourceIds = new Set(sourceRows.map(row => row.id));
  const sourceById = new Map(sourceRows.map(row => [row.id, row]));
  const sourceDiffIds = snapshot.products.filter(row => sourceById.has(row.id) && sourceById.get(row.id).sourceHash !== seoSourceHash(row)).map(row => row.id);
  const manifestInput = await readJson(path.join(sourceDirectory, 'product-seo-manifest.json.gz'));
  const manifest = manifestInput.value;
  const localImages = [...new Set(snapshot.products.flatMap(row => [row.image, ...(Array.isArray(row.images) ? row.images : [])]).filter(value => classifyImage(value) === 'local'))];
  const missingLocalImages = [];
  for (const image of localImages) {
    const file = path.resolve(root, 'public', image.split(/[?#]/)[0].slice(1));
    // Treat path escapes as malformed; never inspect paths outside public.
    if (!file.startsWith(path.join(root, 'public') + path.sep) || !(await fs.stat(file).catch(() => null))?.isFile()) missingLocalImages.push(image);
  }
  const { value: drafts, sha256: draftsHash } = await readJson(path.join(root, 'src/data/smily-method/drafts.json'));
  const draftFlags = Object.fromEntries([...drafts.reduce((m, row) => { for (const flag of row.reviewFlags || []) m.set(flag, (m.get(flag) || 0) + 1); return m; }, new Map())]);
  const demo = await fs.readFile(path.join(root, 'src/data/products.ts'), 'utf8');
  return {
    auditVersion: 1, mode: 'OFFLINE_READ_ONLY_DRY_RUN', generatedAt: auditDate,
    safeguards: { networkRequests: 0, credentialsLoaded: false, liveDbRead: false, liveDbWrites: false, productFilesWritten: false },
    snapshot: { file: path.relative(root, snapshotPath), sha256, bytes, schemaVersion: snapshot.schemaVersion, ...report },
    sourceCache: { fileCount: sourceFiles.length, rowCount: sourceRows.length, uniqueIdCount: sourceIds.size, generatedAt: null, dateReason: 'No embedded timestamp; derived from snapshot by server/build-seo-assets.mjs, not independent supplier evidence', missingSnapshotIds: [...snapshotIds].filter(id => !sourceIds.has(id)), extraSourceIds: [...sourceIds].filter(id => !snapshotIds.has(id)), duplicateIds: duplicates(sourceRows, 'id'), hashMismatchIds, wrongBucketIds, sourceDiffIds, files: sourceFilesEvidence },
    seoManifest: { file: 'server/data/product-seo-manifest.json.gz', sha256: manifestInput.sha256, generatedAt: manifest.generatedAt, rowCount: manifest.products.length, statuses: countBy(manifest.products, 'status'), reason: 'SEO metadata date does not update the commercial/content snapshot date' },
    localImageFiles: { uniqueReferences: localImages.length, missingCount: missingLocalImages.length, missingReferences: missingLocalImages },
    smilyDrafts: { file: 'src/data/smily-method/drafts.json', sha256: draftsHash, rowCount: drafts.length, status: countBy(drafts, 'status'), orderingEnabledCount: drafts.filter(row => row.orderingEnabled).length, janChecksum: countBy(drafts.map(row => ({ validation: validateGtin(row.jan) })), 'validation'), matchingCatalogJanCount: drafts.filter(row => snapshot.products.some(product => product.jan === row.jan)).length, supplierCostMissing: drafts.filter(row => row.supplierCostJPY == null).length, stockMissing: drafts.filter(row => row.stock == null).length, reviewFlags: draftFlags, interpretation: 'Draft PDF-derived source; same JAN match does not mean its stale price/stock is live commerce data' },
    demoFixture: { file: 'src/data/products.ts', detectedNumericProductIds: [...demo.matchAll(/\bid:\s*(\d+)/g)].length, interpretation: 'Development fallback fixture, excluded from production snapshot data-quality totals' },
  };
}

async function main() {
  const args = process.argv.slice(2); const options = {}; let output;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--snapshot' && args[index + 1]) options.snapshotPath = path.resolve(args[++index]);
    else if (args[index] === '--output' && args[index + 1]) output = path.resolve(args[++index]);
    else if (args[index] === '--as-of' && args[index + 1]) { options.auditDate = args[++index]; if (!Number.isFinite(Date.parse(options.auditDate))) throw new Error('Invalid --as-of ISO timestamp'); }
    else throw new Error('Usage: node scripts/audit-product-data.mjs [--snapshot local.json.gz] [--as-of ISO_TIMESTAMP] [--output docs/audit/evidence/file.json]');
  }
  if (output) {
    const evidenceRoot = path.join(root, 'docs/audit/evidence') + path.sep;
    if (!output.startsWith(evidenceRoot) || !output.endsWith('.json')) throw new Error('Output must be a JSON file beneath docs/audit/evidence');
    if (path.resolve(options.snapshotPath || path.join(root, 'server/data/public-catalog-snapshot.json.gz')) === output) throw new Error('Cannot overwrite source input');
  }
  const report = await runAudit(options);
  const json = JSON.stringify(report, null, 2) + '\n';
  if (output) { await fs.mkdir(path.dirname(output), { recursive: true }); await fs.writeFile(output, json); console.log(JSON.stringify({ mode: report.mode, rows: report.snapshot.rowCount, output: path.relative(root, output), issues: report.snapshot.issues.map(issue => ({ id: issue.id, severity: issue.severity, count: issue.count })) })); }
  else console.log(json);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch(error => { console.error(error.message); process.exitCode = 1; });
