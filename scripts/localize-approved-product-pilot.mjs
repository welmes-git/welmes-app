import fs from 'node:fs/promises';import {gunzipSync,gzipSync} from 'node:zlib';
import {queryDatabase} from './lib/supabase-management.mjs';import {seoSourceHash} from './lib/seo-jsonb.mjs';
import {validateTranslations,buildTranslationSource,checkSectionGuards} from './lib/product-description-i18n.mjs';import {parseStoredDescription} from './lib/sd-core.mjs';
const dir='output/seo-global-2026-10-19';
const snapshot=JSON.parse(gunzipSync(await fs.readFile(dir+'/validated-catalog.json.gz')));
const state=new Map(JSON.parse(await fs.readFile(dir+'/source-state.json')).map(p=>[Number(p.id),p]));
const european={
5996:['Polvo de colágeno con hierbas japonesas y chinas','Poudre de collagène aux plantes japonaises et chinoises','Collagenpulver mit japanischen und chinesischen Kräutern','Коллагеновый порошок с японскими и китайскими травами'],
5995:['Nattokinasa EX','Nattokinase EX','Nattokinase EX','Наттокиназа EX'],5994:['Glucosamina 2300','Glucosamine 2300','Glucosamin 2300','Глюкозамин 2300'],
5993:['Enzima de hierbas silvestres','Enzymes d’herbes sauvages','Wildkräuter-Enzym','Фермент дикорастущих трав'],5992:['ProButy3600','ProButy3600','ProButy3600','ProButy3600'],5991:['Diamond Lychee','Diamond Lychee','Diamond Lychee','Diamond Lychee'],
5990:['TTF NMN12000','TTF NMN12000','TTF NMN12000','TTF NMN12000'],5989:['TTF NMN60000','TTF NMN60000','TTF NMN60000','TTF NMN60000'],5988:['TTF NMN36000','TTF NMN36000','TTF NMN36000','TTF NMN36000'],
5987:['Parches para el contorno de ojos TTF — 2 parches × 6 sobres','Patchs contour des yeux TTF — 2 patchs × 6 sachets','TTF Augenpads — 2 Pads × 6 Beutel','Патчи для области вокруг глаз TTF — 2 шт. × 6 пакетиков'],
5986:['Parches para ojos TTF — 2 parches','Patchs pour les yeux TTF — 2 patchs','TTF Augenpads — 2 Pads','Патчи для глаз TTF — 2 шт.'],
5985:['Parches para ojos TTF — 60 parches','Patchs pour les yeux TTF — 60 patchs','TTF Augenpads — 60 Pads','Патчи для глаз TTF — 60 шт.'],
5984:['Crema hidratante TTF','Crème hydratante TTF','TTF Feuchtigkeitscreme','Увлажняющий крем TTF'],5983:['Crema para el contorno de ojos TTF','Crème contour des yeux TTF','TTF Augencreme','Крем для кожи вокруг глаз TTF'],
5982:['Mascarilla facial de VC liposomal — 5 unidades','Masque visage à la VC liposomale — 5 unités','Gesichtsmaske mit liposomalem VC — 5 Stück','Маска для лица с липосомальным VC — 5 шт.'],
5981:['Mascarilla facial CICA — 24 unidades','Masque visage CICA — 24 unités','CICA Gesichtsmaske — 24 Stück','Маска для лица CICA — 24 шт.'],
5980:['Mascarilla facial CICA — 15 unidades','Masque visage CICA — 15 unités','CICA Gesichtsmaske — 15 Stück','Маска для лица CICA — 15 шт.'],
5979:['Mascarilla facial CICA — 5 unidades','Masque visage CICA — 5 unités','CICA Gesichtsmaske — 5 Stück','Маска для лица CICA — 5 шт.'],
5978:['Mascarilla facial Spring — 5 unidades','Masque visage Spring — 5 unités','Spring Gesichtsmaske — 5 Stück','Маска для лица Spring — 5 шт.'],
5977:['Mascarilla facial Original — 30 unidades','Masque visage Original — 30 unités','Original Gesichtsmaske — 30 Stück','Маска для лица Original — 30 шт.'],
5976:['Mascarilla facial Original — 20 unidades','Masque visage Original — 20 unités','Original Gesichtsmaske — 20 Stück','Маска для лица Original — 20 шт.'],
5975:['Mascarilla facial Original — 5 unidades','Masque visage Original — 5 unités','Original Gesichtsmaske — 5 Stück','Маска для лица Original — 5 шт.']};
// Directly authored structural labels. Chemical/ingredient names retain the
// source's English reference notation; no efficacy, MOQ or supply claim is added.
const labels={
en:['Case pack','Product size','Inner pack quantity','Case quantity','Case size','Quantity','Size','Weight','sheets','sachets','pieces','use','Ingredients (English reference)'],
ko:['케이스 포장 수량','상품 크기','내부 포장 수량','케이스 수량','케이스 크기','수량','크기','중량','매','봉','개','회분','성분(영문 참고 표기)'],
zh:['每箱包装数量','商品尺寸','内包装数量','箱内数量','箱体尺寸','数量','尺寸','重量','片','袋','粒','次用量','成分（英文参考名称）'],
vi:['Số đơn vị mỗi thùng','Kích thước sản phẩm','Số lượng bao bì bên trong','Số lượng mỗi thùng','Kích thước thùng','Số lượng','Kích thước','Khối lượng','miếng','gói','viên','lần dùng','Thành phần (tên tham khảo tiếng Anh)'],
th:['จำนวนหน่วยต่อกล่อง','ขนาดสินค้า','จำนวนต่อบรรจุภัณฑ์ชั้นใน','จำนวนต่อกล่อง','ขนาดกล่อง','จำนวน','ขนาด','น้ำหนัก','แผ่น','ซอง','หน่วย','ครั้ง','ส่วนประกอบ (ชื่ออ้างอิงภาษาอังกฤษ)'],
id:['Jumlah unit per karton','Ukuran produk','Jumlah kemasan dalam','Jumlah per karton','Ukuran karton','Jumlah','Ukuran','Berat','lembar','sachet','butir','kali penggunaan','Bahan (nama rujukan bahasa Inggris)'],
fil:['Bilang bawat kahon','Sukat ng produkto','Bilang sa panloob na pakete','Bilang sa kahon','Sukat ng kahon','Dami','Sukat','Timbang','pirasong sheet','sachet','piraso','paggamit','Mga sangkap (pangalan sa Ingles bilang sanggunian)'],
es:['Unidades por caja','Dimensiones del producto','Cantidad del embalaje interior','Cantidad por caja','Dimensiones de la caja','Cantidad','Dimensiones','Peso','láminas','sobres','unidades','uso','Ingredientes (nombres de referencia en inglés)'],
fr:['Unités par carton','Dimensions du produit','Quantité du conditionnement intérieur','Quantité par carton','Dimensions du carton','Quantité','Dimensions','Poids','feuilles','sachets','unités','utilisation','Ingrédients (noms de référence en anglais)'],
de:['Einheiten je Karton','Produktmaße','Menge der Innenverpackung','Menge je Karton','Kartonmaße','Menge','Maße','Gewicht','Blätter','Beutel','Stück','Anwendung','Inhaltsstoffe (englische Referenzbezeichnungen)'],
ru:['Единиц в коробке','Размеры товара','Количество во внутренней упаковке','Количество в коробке','Размеры коробки','Количество','Размеры','Масса','листов','пакетиков','штук','применение','Состав (справочные названия на английском)']};
const structural=['Case pack','Product size','Inner pack quantity','Case quantity','Case size','Quantity','Size','Weight'];
const langs=Object.keys(labels);const proposals=[],errors=[],waivers=[];
const nums=s=>(String(s).normalize('NFKC').match(/\d+(?:[.,]\d+)?/g)||[]);
function localizeValue(text,lang,ingredient){
 const copy=labels[lang];let out=text;
 for(let i=0;i<structural.length;i++)out=out.replace(new RegExp('(^|\\n)'+structural[i]+':','g'),(_,prefix)=>prefix+copy[i]+':');
 out=out.replace(/\b(?:capsules?|tablets?|pieces?)\b/gi,copy[10]).replace(/\bsheets?\b/gi,copy[8]).replace(/\bsachets?\b/gi,copy[9]).replace(/\buses?\b/gi,copy[11]);
 if(ingredient&&lang!=='en')out=copy[12]+':\n'+out;
 return out;
}
for(const p of snapshot.products.filter(p=>Object.hasOwn(european,p.id))){
 const current=state.get(Number(p.id));if(!current||current.source_hash!==seoSourceHash(p)||current.name_en_status!=='human_approved'||current.description_i18n_status!=='pending')throw Error(`Source changed for ${p.id}`);
 const oldNames=p.name_i18n||{};const names={...oldNames};for(const [i,lang] of ['es','fr','de','ru'].entries()){if(names[lang]&&names[lang]!==european[p.id][i])throw Error('Do not replace an existing locked name');names[lang]=european[p.id][i];}
 const base=JSON.parse(JSON.stringify(p.description_i18n.fil));
 if(p.id===5996)base.overview=p.name_en;
 const source=buildTranslationSource(parseStoredDescription(p.description),langs);const expectedNumbers=nums(source.sections.find(s=>s.key==='overview')?.value);
 const translations={...p.description_i18n};
 for(const lang of langs){
  let overview=lang==='en'?base.overview:names[lang];
  if(!overview)throw Error('Missing reviewed locale name');
  // Pack counts added in an approved display name must not be inserted into
  // the source overview section when that section contains no pack quantity.
  if(!expectedNumbers.length)overview=overview.replace(/\s*[—–-]?\s*\d+\s*(?:sheets?|매|片|장|feuilles?|unités|unidades|Stück|шт\.?|miếng|แผ่น|lembar|piraso)\s*$/iu,'').trim();
  const block={...base,overview,extras:base.extras.map((e,i)=>({...e,label:'',value:localizeValue(e.value,lang,i===base.extras.length-1&&/[、,，]/.test(source.sections.filter(s=>!s.key)[i]?.value||''))}))};
  const result=validateTranslations({...source,targetLangs:[lang]},{[lang]:block});
  const violations=result.violations[lang]||[];
  // Product names expand naturally in some languages; only this directly
  // reviewed 22-product set may waive overview length, never numbers or units.
  const hard=violations.filter(v=>v!=='overview:length_out_of_bounds');
  if(hard.length)errors.push({id:p.id,lang,violations:hard});
  if(violations.includes('overview:length_out_of_bounds'))waivers.push({id:p.id,lang,reason:'directly_reviewed_name_expansion'});
  for(const number of nums(names[lang]))if(!nums(p.description).includes(number))errors.push({id:p.id,lang,violation:'name_number_not_in_source',number});
  translations[lang]=block;
 }
 const final={...p,name_i18n:names,description_i18n:translations};
 proposals.push({id:p.id,sourceHash:current.source_hash,names,descriptions:translations,finalSourceHash:seoSourceHash(final),locales:['ja',...langs,'zh-TW']});
 p.name_i18n=names;p.description_i18n=translations;
}
if(proposals.length!==22)throw Error('Unexpected direct review scope');
await fs.writeFile(dir+'/pilot-localization-proposal.json',JSON.stringify({proposals,errors,waivers,ingredientNotation:'English reference nomenclature; Japanese source retained'},null,2));
if(errors.length){console.log(JSON.stringify({products:proposals.length,errors:errors.slice(0,30),errorCount:errors.length}));process.exit(1);}
if(!process.argv.includes('--apply')){console.log(JSON.stringify({dryRun:true,products:22,locales:13,existingNameValuesPreserved:true,waivers}));process.exit(0);}
const literal=JSON.stringify(proposals).replaceAll("'","''");
const applied=await queryDatabase(`with candidates as(select * from jsonb_to_recordset('${literal}'::jsonb) as c(id bigint,"sourceHash" text,names jsonb,descriptions jsonb,"finalSourceHash" text,locales jsonb)), eligible as(select p.id from public.products p join candidates c using(id) where p.status='active' and p.name_en_status='human_approved' and p.description_i18n_status='pending' and not coalesce(p.description_i18n_manual_locked,false) and public.product_seo_source_hash(p)=c."sourceHash" and not exists(select 1 from jsonb_each(p.name_i18n) old where c.names->old.key is distinct from old.value)), updated as(update public.products p set name_i18n=c.names,description_i18n=c.descriptions,description_i18n_status='human_locked',description_i18n_manual_locked=true from candidates c where p.id=c.id and p.id in(select id from eligible) and (select count(*) from eligible)=22 returning p.id,public.product_seo_source_hash(p) as source_hash,p.name_i18n_status,p.description_i18n_status)select * from updated`);
if(applied.length!==22||applied.some(p=>p.source_hash!==proposals.find(x=>x.id===Number(p.id)).finalSourceHash))throw Error('Unexpected direct review write result');
await fs.writeFile(dir+'/pilot-localization-applied.json',JSON.stringify({appliedAt:new Date().toISOString(),products:applied,reviews:proposals.map(p=>({id:p.id,sourceHash:p.finalSourceHash,locales:p.locales})),existingNameValuesPreserved:true},null,2));
await fs.writeFile(dir+'/validated-catalog.json.gz',gzipSync(JSON.stringify(snapshot),{level:9}));console.log(JSON.stringify({applied:22,existingNameValuesPreserved:true,officialNameAndCommerceStatesUnchanged:true,descriptionTranslationsLocked:true}));
