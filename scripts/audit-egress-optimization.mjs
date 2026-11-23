// Read-only: SQL computes old response sizes inside DB; never download old full-catalog payloads.
import fs from 'node:fs/promises';
import path from 'node:path';
import { queryDatabase } from './lib/supabase-management.mjs';
import { adminTranslationClient, translationOverview, descriptionTargets } from './lib/translation-read.mjs';
const output = process.argv[2] || 'output/egress-optimization-2026-10-18/read-audit.json';
const sb = await adminTranslationClient();
console.log('Authenticated; read-only audit started');
const rpc = async (name, params = {}) => {
 const {data,error} = await sb.rpc(name,params);
 if(error)throw new Error(`${name}: ${error.message}`);
 return data;
};
const summary=await rpc('admin_product_summary_page',{p_limit:50});
console.log('Summary page received');
if(summary.items.some(p=>'description' in p||'description_i18n' in p||'images' in p))throw new Error('Details leaked into summary');
const stats=await rpc('admin_translation_stats');
console.log('Coverage aggregate received');
const overview=await translationOverview(sb);
console.log('Overview aggregate received');
// Verify one full detail only; its content is never logged or written to the audit.
const first=summary.items[0];
const detail=first ? await sb.from('products_admin').select('*').eq('id',first.id).single() : {data:null};
if(detail.error)throw new Error(detail.error.message);
const omitted=['description','description_i18n','images','search_text','buyer_name_text','buyer_brand_text','buyer_search_text','buyer_exact_names','buyer_original_brand_text'];
const full=detail.data?Object.fromEntries(Object.entries(detail.data).filter(([k])=>!omitted.includes(k))):null;
if(full && JSON.stringify(Object.entries(full).sort())!==JSON.stringify(Object.entries(first).sort()))throw new Error('Summary fields differ from full detail');
const timedRead = async query => queryDatabase(`begin read only;set local statement_timeout='2s';${query};commit;`);
const [{old_admin_page_bytes,new_admin_page_bytes}]=await timedRead(`
with page as (select * from public.products order by created_at desc,id desc limit 50)
select
 (select octet_length(coalesce(jsonb_agg(to_jsonb(p)-'search_text'),'[]'::jsonb)::text) from page p) old_admin_page_bytes,
 (select octet_length(coalesce(jsonb_agg(to_jsonb(p)-array['description','description_i18n','images','search_text','buyer_name_text','buyer_brand_text','buyer_search_text','buyer_exact_names','buyer_original_brand_text']),'[]'::jsonb)::text) from page p) new_admin_page_bytes`);
const totals={old_translation_audit_bytes:0,old_overview_scan_bytes:0,compact_fil_validation_bytes:0,old_fil_validation_bytes:0,total:0,active:0,eligible:0,expected_overview_missing:0,expected_active_description:0};
for(let after=0;;){
 const [batch]=await timedRead(`with scope as materialized(select * from public.products where id>${after} order by id limit 250)
 select
 (select coalesce(sum(octet_length(jsonb_build_object('id',id,'name',name,'name_i18n',name_i18n,'name_i18n_status',name_i18n_status,'name_i18n_manual_locked',name_i18n_manual_locked,'description',description,'description_i18n',description_i18n,'description_i18n_status',description_i18n_status,'description_i18n_manual_locked',description_i18n_manual_locked,'status',status)::text)),0) from scope) old_translation_audit_bytes,
 (select coalesce(sum(octet_length(jsonb_build_object('id',id,'name',name,'description',description,'description_i18n',description_i18n)::text)),0) from scope where status='active' and description is not null) old_overview_scan_bytes,
 (select coalesce(sum(octet_length(jsonb_build_object('id',id,'name',name,'description',description,'status',status,'local_name',name_i18n->>'fil','local_description',description_i18n->'fil')::text)),0) from scope) compact_fil_validation_bytes,
 (select coalesce(sum(octet_length(jsonb_build_object('id',id,'name',name,'description',description,'status',status,'name_i18n',name_i18n,'description_i18n',description_i18n)::text)),0) from scope) old_fil_validation_bytes,
 (select count(*) from scope) total,
 (select count(*) from scope where status='active') active,
 (select count(*) from scope where coalesce(description_i18n_manual_locked,false)=false and coalesce(description_i18n_status,'pending') in ('pending','failed')) eligible,
 (select count(*) from scope where status='active' and description ~ '[^[:space:]]' and coalesce(description_i18n->'fil'->>'overview','') !~ '[^[:space:]]') expected_overview_missing,
 (select count(*) from scope where status='active' and description ~ '[^[:space:]]') expected_active_description,
 (select max(id) from scope) last_id`);
 if(!Number(batch.total))break;
 for(const key of Object.keys(totals))totals[key]+=Number(batch[key]);
 after=Number(batch.last_id);
 if(!Number.isSafeInteger(after))throw new Error('Invalid batch cursor');
}
// Row byte sums exclude negligible array brackets and separators.
const {old_translation_audit_bytes,old_overview_scan_bytes,compact_fil_validation_bytes,old_fil_validation_bytes,total,active,eligible,expected_overview_missing,expected_active_description}=totals;
if(stats.total!==Number(total)||stats.active!==Number(active)||overview.missingOverview!==Number(expected_overview_missing)||overview.totalActiveWithDescription!==Number(expected_active_description))throw new Error('Live aggregate parity failed');
const eligibleSample=[];
for await(const row of descriptionTargets(sb,{pageSize:3})){
 if(row.description_i18n_manual_locked||!['pending','failed'].includes(row.description_i18n_status??'pending'))throw new Error('Eligibility filter failed');
 eligibleSample.push(row.id);if(eligibleSample.length===3)break;
}
const metrics=(oldBytes,newBytes)=>({oldBytes:Number(oldBytes),newBytes:Number(newBytes),reductionPercent:Number(((1-Number(newBytes)/Number(oldBytes))*100).toFixed(6))});
const result={checkedAt:new Date().toISOString(),method:'Uncompressed JSON size: admin page exact JSONB arrays; catalogue scans sum serialized row bytes (exclude array separators). Old payload computed in sequential 250-row read-only batches with a 2-second statement limit; not downloaded. Not a billing meter or monthly forecast.',
 counts:{total:Number(total),active:Number(active),eligibleDescriptionTargets:Number(eligible),overviewMissing:overview.missingOverview},
 checks:{summaryFieldsMatchFullDetail:true,fullDescriptionAndImagesAvailableForEditing:!!detail.data&&'description' in detail.data&&'images' in detail.data,aggregateParity:true,targetEligibility:true,eligibleSampleSize:eligibleSample.length},
 metrics:{adminPage50:metrics(old_admin_page_bytes,new_admin_page_bytes),translationCoverage:metrics(old_translation_audit_bytes,Buffer.byteLength(JSON.stringify(stats))),overviewProgress:metrics(old_overview_scan_bytes,Buffer.byteLength(JSON.stringify(overview))),detailedFilValidation:metrics(old_fil_validation_bytes,compact_fil_validation_bytes)},
 writes:{productChanges:0,translationJobs:0,orders:0,billingChanges:0}};
await fs.mkdir(path.dirname(output),{recursive:true});
await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
