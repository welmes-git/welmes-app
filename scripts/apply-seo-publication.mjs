import fs from 'node:fs/promises';import {queryDatabase} from './lib/supabase-management.mjs';
const directory='output/seo-global-2026-10-19';const {proposals,counts}=JSON.parse(await fs.readFile(directory+'/publication-proposal.json'));
if(!process.argv.includes('--apply')){console.log(JSON.stringify({dryRun:true,products:proposals.length,counts,changedFields:['seo_slug','seo_locale_review']}));process.exit(0);}
const applied=[],unchanged=[];let batches=0;
for(let start=0;start<proposals.length;start+=100){
 const candidates=proposals.slice(start,start+100).map(p=>({id:p.id,source_hash:p.sourceHash,protected_hash:p.protectedHash,old_slug:p.oldSlug,expected_name_en:p.expectedNameEn,slug:p.slug,review:p.review}));
 const literal=JSON.stringify(candidates).replaceAll("'","''");
 const result=await queryDatabase(`with candidates as(select * from jsonb_to_recordset('${literal}'::jsonb) as c(id bigint,source_hash text,protected_hash text,old_slug text,expected_name_en text,slug text,review jsonb)), checked as materialized(select p.id from public.products p join candidates c using(id) where p.status='active' and public.product_seo_source_hash(p)=c.source_hash and md5((to_jsonb(p)-array['description_i18n','seo_slug','seo_locale_review','updated_at'])::text)=c.protected_hash and p.name_en is not distinct from c.expected_name_en and (p.seo_slug is not distinct from c.old_slug or p.seo_slug=c.slug)),updated as(update public.products p set seo_slug=coalesce(p.seo_slug,c.slug),seo_locale_review=c.review from candidates c where p.id=c.id and p.id in(select id from checked) and (p.seo_slug is null or p.seo_locale_review-'reviewedAt' is distinct from c.review-'reviewedAt') returning p.id)select id,id in(select id from updated) as changed from checked order by id`);
 if(result.length!==candidates.length){await fs.writeFile(directory+'/publication-interrupted.json',JSON.stringify({appliedIds:applied,unchangedIds:unchanged,failedBatch:candidates.map(p=>p.id),checkedIds:result.map(p=>p.id)},null,2));throw Error('Source or protected data changed; inspect this exact batch before retrying');}
 for(const row of result)(row.changed?applied:unchanged).push(Number(row.id));batches++;
 await fs.writeFile(directory+'/publication-applied.json',JSON.stringify({appliedAt:new Date().toISOString(),batches,appliedIds:applied,unchangedIds:unchanged,counts},null,2));
}
console.log(JSON.stringify({applied:applied.length,unchanged:unchanged.length,batches,counts,officialNameAndCommerceStatesUnchanged:true}));
