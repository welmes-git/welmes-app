// Explicit read-only owner catalogue audit. No product/customer/order updates,
// database migrations, remote image crawls or payment requests are performed.
import fs from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import {loadLocalEnv} from './lib/product-name-providers.mjs';
const args=process.argv.slice(2);
if(args.length!==1||args[0]!=='--execute'){
 console.log('Usage: node scripts/audit-live-products-readonly.mjs --execute\nReads products_admin with the existing owner account. Budget: 30 requests / 16 MiB decoded responses. Writes aggregate evidence and flagged ids locally only.');
 process.exit(args.length?1:0);
}
const env=loadLocalEnv({...process.env}),budget={maxRequests:30,maxDecodedBytes:16*1024*1024};
let requests=0,bytes=0;
const report={checkedAt:new Date().toISOString(),scope:'Authenticated owner catalogue read only; no product/customer/order writes; no raw prices/costs or credentials saved',status:'STARTED',budget,issues:[]};
const boundedFetch=async(url,init={})=>{
 if(++requests>budget.maxRequests)throw Error('REQUEST_BUDGET_EXCEEDED');
 const timer=new AbortController();const timeout=setTimeout(()=>timer.abort(),20000);
 try{
  const response=await fetch(url,{...init,signal:timer.signal});const reader=response.body?.getReader();const chunks=[];
  if(reader)while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>budget.maxDecodedBytes){await reader.cancel();throw Error('BYTE_BUDGET_EXCEEDED');}chunks.push(Buffer.from(value));}
  return new Response(Buffer.concat(chunks),{status:response.status,statusText:response.statusText,headers:response.headers});
 }finally{clearTimeout(timeout);}
};
try{
 const url=env.VITE_SUPABASE_URL,key=env.VITE_SUPABASE_ANON_KEY;
 if(!url||!key||!env.WELMES_ADMIN_EMAIL||!env.WELMES_ADMIN_PASSWORD)throw Error('MISSING_OWNER_READ_CREDENTIALS');
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:boundedFetch}});
 const {data:login,error:loginError}=await client.auth.signInWithPassword({email:env.WELMES_ADMIN_EMAIL,password:env.WELMES_ADMIN_PASSWORD});
 if(loginError||!login.user)throw Error('OWNER_SIGNIN_FAILED');
 const {data:self,error:selfError}=await client.from('members').select('is_admin').eq('auth_id',login.user.id).single();
 if(selfError||self?.is_admin!==true)throw Error('OWNER_PERMISSION_NOT_CONFIRMED');
 const columns='id,name,name_en,brand,category,subcategory,jan,status,stock,original_price,wholesale_price,set_options,sd_wholesale_price,sd_price_checked_at,updated_at';
 let last=0,expected=null;const rows=[];
 for(let page=0;page<20;page++){
  let query=client.from('products_admin').select(columns,page===0?{count:'exact'}:undefined).gt('id',last).order('id').limit(500);
  const {data,error,count}=await query;if(error||!Array.isArray(data))throw Error('CATALOG_READ_FAILED');if(page===0)expected=count;
  rows.push(...data);if(data.length<500)break;last=Number(data.at(-1).id);if(page===19)throw Error('PAGE_BUDGET_EXCEEDED');
 }
 if(expected!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('CATALOG_COVERAGE_MISMATCH');
 const groups=new Map(),flag=(id,reason,ids)=>{if(ids.length)report.issues.push({id,reason,count:ids.length,productIds:ids});};
 const ids=fn=>rows.filter(fn).map(r=>r.id);
 const validJan=value=>{const s=String(value);if(!/^\d{8}$|^\d{12,14}$/.test(s))return false;let sum=0;for(let i=s.length-2,weight=3;i>=0;i--,weight=weight===3?1:3)sum+=Number(s[i])*weight;return (10-sum%10)%10===Number(s.at(-1));};
 flag('LIVE-DATA-001','Missing JAN; supplier confirmation required',ids(r=>!String(r.jan||'').trim()));
 flag('LIVE-DATA-002','JAN syntax/checksum requires review; authenticity not established by checksum',ids(r=>String(r.jan||'').trim()&&!validJan(r.jan)));
 flag('LIVE-DATA-003','Missing core name/brand/category',ids(r=>!r.name?.trim()||!r.brand?.trim()||!r.category?.trim()));
 flag('LIVE-DATA-004','Invalid or zero recorded selling price; not a price correctness attestation',ids(r=>!Number.isFinite(Number(r.wholesale_price))||Number(r.wholesale_price)<=0));
 flag('LIVE-DATA-005','Invalid stock integer; physical availability remains unknown for every row',ids(r=>!Number.isInteger(Number(r.stock))||Number(r.stock)<0));
 flag('LIVE-DATA-006','Invalid or duplicate set option identity, units or selling amount',ids(r=>!Array.isArray(r.set_options)||r.set_options.length===0||new Set(r.set_options.map(o=>o.id)).size!==r.set_options.length||r.set_options.some(o=>!o.id||!Number.isInteger(Number(o.unitsPerSet))||Number(o.unitsPerSet)<1||!Number.isFinite(Number(o.wholesalePrice))||Number(o.wholesalePrice)<=0)));
 flag('LIVE-DATA-007','Selling price below observed supplier cost; requires contract/unit/tax review',ids(r=>Number(r.sd_wholesale_price)>0&&Number(r.wholesale_price)<Number(r.sd_wholesale_price)));
 for(const r of rows){const jan=String(r.jan||'').trim();if(jan)groups.set(jan,[...(groups.get(jan)||[]),r.id]);}
 report.duplicateJanGroups=[...groups].filter(([,ids])=>ids.length>1).map(([jan,productIds])=>({jan,productIds}));
 report.metrics={rowCount:rows.length,uniqueIds:new Set(rows.map(r=>r.id)).size,active:rows.filter(r=>r.status==='active').length,withSetOptions:rows.filter(r=>r.set_options?.length).length,withObservedSupplierCost:rows.filter(r=>Number(r.sd_wholesale_price)>0).length,withCostCheckTimestamp:rows.filter(r=>r.sd_price_checked_at).length,stock50:rows.filter(r=>Number(r.stock)===50).length,duplicateJanGroups:report.duplicateJanGroups.length};
 const {data:missing,error:missingError}=await client.from('products_admin').select('id').or('description.is.null,description.eq.').limit(10000);
 if(missingError)report.descriptionAudit='BLOCKED_DESCRIPTION_READ';else report.missingDescriptionIds=(missing||[]).map(r=>r.id);
 report.status='READ_ONLY_AUDIT_COMPLETED';report.coverage='All rows reported by products_admin at this read; paginated keyset, not transactionally frozen snapshot';
}catch(error){report.status='BLOCKED';report.reason=/^[A-Z_]+$/.test(error.message||'')?error.message:'READ_FAILED_NO_SENSITIVE_DETAIL';}
report.requests=requests;report.transferredBytes=bytes;
await fs.mkdir('docs/audit/evidence/continuation',{recursive:true});
await fs.writeFile('docs/audit/evidence/continuation/live-product-readonly-latest.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.status,reason:report.reason,requests,transferredBytes:bytes,metrics:report.metrics,issueCounts:report.issues.map(i=>({id:i.id,count:i.count}))},null,2));
if(report.status!=='READ_ONLY_AUDIT_COMPLETED')process.exitCode=1;
