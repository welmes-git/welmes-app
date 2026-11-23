import fs from 'node:fs/promises';
import { queryDatabase } from './lib/supabase-management.mjs';
import { slugifyProductName } from '../src/lib/nameReview.ts';

// Only fill missing SEO fields on the explicitly reviewed, already approved
// source rows. This script cannot change publication, names, prices or supply.
const sourceFile = new URL('../output/seo/approved-products-seo-review-2026-10-12.json', import.meta.url);
const review = JSON.parse(await fs.readFile(sourceFile, 'utf8'));
const repair = process.argv.includes('--repair');
let candidates = review.review.map(item => {
  const source = review.products.find(product => product.id === item.id);
  if (!source || source.name_en_status !== 'human_approved' || !item.englishNameValid || !item.sourceDescriptionPresent || !item.janValid) throw new Error(`Unreviewed product ${item.id}`);
  const prefix = /[\u3040-\u30ff\u3400-\u9fff]/u.test(source.brand) ? '' : `${source.brand} `;
  return {
    id: source.id,
    expected_name: source.name_en,
    expected_description: source.description,
    expected_jan: source.jan,
    seo_slug: slugifyProductName(source.name_en, source.id),
    seo_title: `${prefix}${source.name_en} Wholesale | WELMES`,
    seo_description: `${prefix}${source.name_en}. ${item.sourcePack}. JAN ${source.jan}. Wholesale prices are available to approved business accounts.`,
    old_title: `${source.brand} ${source.name_en} Wholesale | WELMES`,
    old_description: `${source.brand} ${source.name_en}. ${item.sourcePack}. JAN ${source.jan}. Wholesale prices are available to approved business accounts.`,
  };
});
if (candidates.length !== 22 || new Set(candidates.map(item => item.id)).size !== 22) throw new Error('Unexpected reviewed scope');
if (repair) candidates = candidates.filter(item => item.old_description !== item.seo_description);
if (repair && candidates.length !== 4) throw new Error('Unexpected English metadata repair scope');
if (!process.argv.includes('--apply')) {
  console.log(JSON.stringify({ dryRun: true, count: candidates.length, fields: ['seo_slug', 'seo_title', 'seo_description'], ids: candidates.map(item => item.id) }));
} else {
  const literal = JSON.stringify(candidates).replaceAll("'", "''");
  // One statement: all source preconditions must still match or zero rows change.
  const result = await queryDatabase(`with candidates as (
    select * from jsonb_to_recordset('${literal}'::jsonb) as c(id bigint, expected_name text, expected_description text, expected_jan text, seo_slug text, seo_title text, seo_description text, old_title text, old_description text)
  ), eligible as (
    select p.id from public.products p join candidates c using (id)
    where p.status='active' and p.name_en_status='human_approved'
      and p.name_en=c.expected_name and p.description=c.expected_description and p.jan=c.expected_jan
      and ${repair ? 'p.seo_slug=c.seo_slug and p.seo_title=c.old_title and p.seo_description=c.old_description' : 'p.seo_slug is null and p.seo_title is null and p.seo_description is null'}
  ), updated as (
    update public.products p set seo_slug=c.seo_slug, seo_title=c.seo_title, seo_description=c.seo_description
    from candidates c where p.id=c.id and p.id in (select id from eligible)
      and (select count(*) from eligible)=${candidates.length}
    returning p.id, p.seo_slug, p.seo_title, p.seo_description, p.name_en_status, p.status
  ) select * from updated order by id`);
  if (!Array.isArray(result) || result.length !== candidates.length) throw new Error('Source changed; expected scoped updates. Check the safe update result.');
  await fs.writeFile(new URL(`../output/seo/approved-product-seo-${repair ? 'repaired' : 'applied'}-2026-10-12.json`, import.meta.url), JSON.stringify({ appliedAt: new Date().toISOString(), changedFields: ['seo_slug', 'seo_title', 'seo_description'], sourceBackup: String(sourceFile), products: result }, null, 2));
  console.log(JSON.stringify({ applied: true, count: result.length, approvalStatuses: [...new Set(result.map(item => item.name_en_status))], productStatuses: [...new Set(result.map(item => item.status))] }));
}
