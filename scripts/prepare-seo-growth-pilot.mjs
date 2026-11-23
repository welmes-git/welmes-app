import fs from 'node:fs/promises';
import { queryDatabase } from './lib/supabase-management.mjs';
const directory = 'output/seo-growth-2026-10-18';
const sources = JSON.parse(await fs.readFile(`${directory}/approved-product-sources.json`, 'utf8'));
const reviewed = JSON.parse(await fs.readFile('output/seo/approved-products-seo-review-2026-10-12.json', 'utf8'));
const selected = sources.filter(p => ![5994, 5995].includes(p.id));
if (selected.length !== 20) throw Error('Unexpected reviewed cohort');
const facts = [];
const changes = [];
for (const source of selected) {
  const review = reviewed.review.find(item => item.id === source.id);
  const caseUnits = Number(source.description.normalize('NFKC').match(/ケース入数\s*[:：]\s*(\d+)/)?.[1]);
  if (!review?.janValid || !review?.englishNameValid || source.name_en_status !== 'human_approved' || !caseUnits || source.jan !== reviewed.products.find(p => p.id === source.id)?.jan) throw Error(`Unverified source ${source.id}`);
  const pack = review.sourcePack.replace(/[.\s]+$/, '');
  const englishBrand = /[\u3040-\u30ff\u3400-\u9fff]/u.test(source.brand) ? '' : source.brand.trim();
  const fullName = !englishBrand || source.name_en.toLowerCase().includes(englishBrand.toLowerCase()) ? source.name_en : `${englishBrand} ${source.name_en}`;
  const name = fullName.length > 70 ? source.name_en : fullName;
  let title = `${fullName} Wholesale | WELMES`;
  if (title.length > 70) title = `${source.name_en} Wholesale | WELMES`;
  const description = `${name}. ${pack}. Source case: ${caseUnits} units. Wholesale enquiries: WELMES.`;
  if (description.length > 160 || title.length > 70) throw Error(`Metadata exceeds measured limit: ${source.id}`);
  facts.push({ id: source.id, nameEn: source.name_en, jan: source.jan, brand: englishBrand, category: source.category, pack, caseUnits,
    path: `/products/${source.id}/${source.seo_slug}` });
  changes.push({ id: source.id, expected_name: source.name_en, expected_jan: source.jan, expected_description: source.description, expected_title: source.seo_title, expected_meta: source.seo_description,
    seo_title: title, seo_description: description });
}
await fs.writeFile('src/data/buyerProductPilot.json', JSON.stringify(facts, null, 2) + '\n');
await fs.writeFile(`${directory}/metadata-changes.json`, JSON.stringify(changes, null, 2) + '\n');
await fs.writeFile(`${directory}/cohort.json`, JSON.stringify({ version:1, startedAt:'2026-10-18', productIds:facts.map(p=>p.id), urls:[...['/wholesale','/wholesale/skincare','/wholesale/haircare','/wholesale/makeup','/wholesale/bodycare','/wholesale/fragrance','/wholesale/beauty-tools','/buying-guide','/brands/smily-method'],...facts.map(p=>p.path)], expansion:'Only after sufficient indexed exposure and buyer actions; never auto-approve unreviewed supply, prices or product claims.' }, null, 2) + '\n');
if (process.argv.includes('--apply')) {
  const literal = JSON.stringify(changes).replaceAll("'", "''");
  const result = await queryDatabase(`set statement_timeout='3s'; with candidates as (select * from jsonb_to_recordset('${literal}'::jsonb) as c(id bigint,expected_name text,expected_jan text,expected_description text,expected_title text,expected_meta text,seo_title text,seo_description text)), eligible as (
    select p.id from public.products p join candidates c using(id) where p.name_en=c.expected_name and p.jan=c.expected_jan and p.description=c.expected_description and p.seo_title is not distinct from c.expected_title and p.seo_description is not distinct from c.expected_meta and p.name_en_status='human_approved' and p.status='active'
  ), changed as (update public.products p set seo_title=c.seo_title,seo_description=c.seo_description from candidates c where p.id=c.id and p.id in(select id from eligible) and (select count(*) from eligible)=20 returning p.id,p.seo_title,p.seo_description)
  select * from changed order by id;`);
  if (result.length !== 20) throw Error('Source changed: no partial update permitted. Review the metadata changes.');
  await fs.writeFile(`${directory}/metadata-applied.json`, JSON.stringify({ appliedAt:new Date().toISOString(),fields:['seo_title','seo_description'],products:result },null,2));
}
console.log(JSON.stringify({count:facts.length,apply:process.argv.includes('--apply'),factsBytes:Buffer.byteLength(JSON.stringify(facts))}));
