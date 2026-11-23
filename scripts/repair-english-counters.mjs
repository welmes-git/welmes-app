import fs from 'node:fs/promises';
import {gunzipSync,gzipSync} from 'node:zlib';
import {queryDatabase} from './lib/supabase-management.mjs';
import {checkSectionGuards,validateTranslations,buildTranslationSource} from './lib/product-description-i18n.mjs';
import {parseStoredDescription} from './lib/sd-core.mjs';
import {seoSourceHash} from './lib/seo-jsonb.mjs';
const dir='output/seo-global-2026-10-19';
const snapshot=JSON.parse(gunzipSync(await fs.readFile('server/data/public-catalog-snapshot.json.gz')));
const state=new Map(JSON.parse(await fs.readFile(dir+'/source-state.json')).map(x=>[Number(x.id),x]));
const units={'回分':['use','uses'],'セット':['set','sets'],'種類':['type','types'],'本':['item','items'],'枚':['sheet','sheets'],'個':['piece','pieces'],'粒':['piece','pieces'],'錠':['tablet','tablets'],'袋':['bag','bags'],'包':['sachet','sachets'],'箱':['box','boxes'],'組':['set','sets'],'足':['pair','pairs'],'双':['pair','pairs'],'台':['unit','units'],'点':['item','items'],'回':['use','uses'],'色':['shade','shades']};
const replace=value=>value.replace(/([0-9０-９]+(?:[.,．][0-9０-９]+)?)\s*(回分|セット|種類|本|枚|個|粒|錠|袋|包|箱|組|足|双|台|点|回|色)(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,(_,number,unit)=>`${number} ${units[unit][Number(number.normalize('NFKC').replace(',','.'))===1?0:1]}`);
const proposals=[];
for(const p of snapshot.products){
 const current=state.get(Number(p.id));if(!current||current.status!=='active'||current.description_i18n_status!=='auto_approved'||!p.description_i18n?.en||seoSourceHash(p)!==current.source_hash)continue;
 const old=p.description_i18n.en;const next=JSON.parse(JSON.stringify(old),(key,value)=>typeof value==='string'?replace(value):value);
 if(JSON.stringify(old)===JSON.stringify(next))continue;
 const source=buildTranslationSource(parseStoredDescription(p.description),['en']);const valid=validateTranslations(source,{en:next});
 if(!valid.i18n.en)continue;
 // Replacements must preserve the number/unit/ingredient safeguards per field.
 for(const key of Object.keys(old)){
  if(typeof old[key]==='string'&&checkSectionGuards(key,old[key],next[key]).some(x=>x!=='length_out_of_bounds'))throw Error('Counter repair changed a protected fact');
 }
 proposals.push({id:p.id,sourceHash:current.source_hash,oldEnglish:old,english:next});
 p.description_i18n={...p.description_i18n,en:next};
}
await fs.writeFile(dir+'/english-counter-repairs.json',JSON.stringify({preparedAt:new Date().toISOString(),proposals},null,2));
if(!process.argv.includes('--apply')){console.log(JSON.stringify({dryRun:true,products:proposals.length,scope:'English Japanese counters only; all digits and physical units preserved'}));process.exit(0);}
const applied=[];
for(let start=0;start<proposals.length;start+=100){
 const items=proposals.slice(start,start+100);const literal=JSON.stringify(items.map(({id,sourceHash,english})=>({id,source_hash:sourceHash,english}))).replaceAll("'","''");
 const rows=await queryDatabase(`with candidates as(select * from jsonb_to_recordset('${literal}'::jsonb) as c(id bigint,source_hash text,english jsonb)), updated as(update public.products p set description_i18n=jsonb_set(p.description_i18n,'{en}',c.english) from candidates c where p.id=c.id and p.status='active' and p.description_i18n_status='auto_approved' and not coalesce(p.description_i18n_manual_locked,false) and md5(jsonb_build_array(p.name,p.name_i18n,p.description,p.description_i18n,p.brand,p.category,p.jan)::text)=c.source_hash returning p.id)select id from updated`);
 applied.push(...rows.map(r=>Number(r.id)));
}
await fs.writeFile(dir+'/english-counter-repairs-applied.json',JSON.stringify({appliedAt:new Date().toISOString(),appliedIds:applied,expected:proposals.length},null,2));
if(applied.length!==proposals.length)throw Error('Concurrent changes detected: inspect exact applied IDs before retrying');
await fs.writeFile(dir+'/validated-catalog.json.gz',gzipSync(JSON.stringify(snapshot),{level:9}));
console.log(JSON.stringify({applied:applied.length,sourceNumbersUnchanged:true}));
