import fs from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {seoSourceHash} from './lib/seo-jsonb.mjs';
import {checkNameGuards,normalizeSourceName} from './lib/product-name-i18n.mjs';
import {validateTranslations,buildTranslationSource} from './lib/product-description-i18n.mjs';
import {parseStoredDescription} from './lib/sd-core.mjs';
import {slugifyProductName} from '../src/lib/nameReview.ts';
const directory='output/seo-global-2026-10-19';
const validated=`${directory}/validated-catalog.json.gz`;
const snapshot=JSON.parse(gunzipSync(await fs.readFile(await fs.access(validated).then(()=>validated).catch(()=>'server/data/public-catalog-snapshot.json.gz'))));
const live=new Map(JSON.parse(await fs.readFile(directory+'/source-state.json')).map(p=>[Number(p.id),p]));
const directFile=JSON.parse(await fs.readFile(directory+'/pilot-localization-applied.json','utf8').catch(()=>'{}'));
const direct=new Map((directFile.reviews||[]).map(row=>[Number(row.id),row]));
const languages=['en','zh','ko','vi','th','id','fil'];
const proposals=[],blocked=[],counts={};
function nativeEnough(text,locale){
 if(/[\u3040-\u30ff\uff66-\uff9f]/u.test(text))return false;
 if(locale==='en'&&/[\u3400-\u9fff\uac00-\ud7af]/u.test(text))return false;
 if(locale==='ko')return /[\uac00-\ud7af]/u.test(text);
 if(locale==='zh')return /[\u3400-\u9fff]/u.test(text);
 if(locale==='th')return /[\u0e00-\u0e7f]/u.test(text);
 if(locale==='fil')return /\b(ang|mga|ng|para|hindi|na|sa|bilang|sangkap|bawat|gamitin|mula|pagkatapos)\b/i.test(text);
 if(locale==='id')return /\b(dan|yang|untuk|dengan|dari|tidak|bahan|produk|kulit|rambut|isi|ukuran|negara)\b/i.test(text);
 if(locale==='vi')return /[À-ỹĐđ]/u.test(text);
 return true;
}
function companyMismatch(english,target){
 const pattern=/^\s*(?:Distributor|Manufacturer|Nhà phân phối|ผู้จัดจำหน่าย)\s*[:：]\s*([^\n]+)/gim;
 const plain=block=>Object.values(block||{}).flatMap(v=>typeof v==='string'?[v]:Array.isArray(v)?v.map(x=>x.value):[]).join('\n');
 const a=[...plain(english).matchAll(pattern)].map(m=>m[1].toLowerCase().replace(/[^a-z]/g,''));
 const b=[...plain(target).matchAll(pattern)].map(m=>m[1].toLowerCase().replace(/[^a-z]/g,''));
 return a.length&&b.length&&a.some(x=>x.length>5&&!b.includes(x))&&b.some(x=>x.length>5&&!a.includes(x));
}
for(const p of snapshot.products){
 const current=live.get(Number(p.id));
 if(!current||current.status!=='active')continue;
 if(seoSourceHash(p)!==current.source_hash){blocked.push({id:p.id,reason:'source_changed'});continue;}
 const reviewed=direct.get(Number(p.id));
 const locales=[];
 if(String(p.name||'').trim()&&String(p.description||'').trim())locales.push('ja');
 const source=buildTranslationSource(parseStoredDescription(p.description),languages);
 if(reviewed?.sourceHash===current.source_hash){
  locales.splice(0,locales.length,...reviewed.locales);
 }else if(['translated','human_locked'].includes(current.name_i18n_status)&&['auto_approved','human_locked'].includes(current.description_i18n_status)){
  const result=validateTranslations(source,p.description_i18n||{});
  for(const lang of languages){
   const name=p.name_i18n?.[lang],block=p.description_i18n?.[lang];
   const issues=checkNameGuards(normalizeSourceName(p.name),name,lang);
   const text=[block?.overview,block?.usage,block?.spec,block?.size,...(block?.extras||[]).map(x=>x.value)].filter(Boolean).join('\n');
   if(!source.sections.length||!result.i18n[lang]||issues.length||!nativeEnough(text,lang)||companyMismatch(p.description_i18n?.en,block)){
    blocked.push({id:p.id,locale:lang,reasons:[...(issues.length?issues:[]),...(!result.i18n[lang]?result.violations[lang]||['missing_sections']:[]),...(!nativeEnough(text,lang)?['locale_not_proven']:[]),...(companyMismatch(p.description_i18n?.en,block)?['distributor_identity_mismatch']:[])]});continue;
   }
   locales.push(lang);if(lang==='zh')locales.push('zh-TW');
  }
 }
 if(!locales.length){blocked.push({id:p.id,reason:'no_complete_source'});continue;}
 const slug=current.seo_slug||slugifyProductName(current.name_en||p.name,p.id);
 proposals.push({id:p.id,sourceHash:current.source_hash,protectedHash:current.protected_hash,oldSlug:current.seo_slug,expectedNameEn:current.name_en,slug,review:{version:2,sourceHash:current.source_hash,locales,nameState:current.name_i18n_status,descriptionState:current.description_i18n_status,reviewedAt:new Date().toISOString(),method:reviewed?.sourceHash===current.source_hash?'direct-source-localization-review-v2':'source-name-and-section-guards-v2'}});
 for(const locale of locales)counts[locale]=(counts[locale]||0)+1;
}
await fs.writeFile(directory+'/publication-proposal.json',JSON.stringify({preparedAt:new Date().toISOString(),proposals,counts},null,2)+'\n');
await fs.writeFile(directory+'/publication-blocked.json',JSON.stringify(blocked,null,2)+'\n');
console.log(JSON.stringify({products:proposals.length,counts,blockedChecks:blocked.length,slugsToFreeze:proposals.filter(p=>!p.oldSlug).length}));
