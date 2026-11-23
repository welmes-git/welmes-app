// Bounded read-only HTTP/RPC smoke. No login, order, payment or telemetry writes.
import fs from 'node:fs/promises';
import {loadLocalEnv} from './lib/product-name-providers.mjs';
const env=loadLocalEnv({...process.env});
const origin='https://www.welmes.business',api=env.VITE_SUPABASE_URL,key=env.VITE_SUPABASE_ANON_KEY;
if(!api||!key)throw Error('PUBLIC_SUPABASE_SETTINGS_REQUIRED');
const evidence={checkedAt:new Date().toISOString(),http:[],rankings:[],permissions:[],failures:[]};
const fetchBounded=(url,init={})=>fetch(url,{...init,signal:AbortSignal.timeout(20000)});
for(const pathname of ['/products?sort=popular&country=JP&days=30','/ko/products?sort=popular&country=TW&days=7','/zh-TW/products?sort=popular&country=SG&days=30','/products?search=Biore','/api/catalog?kind=page&limit=1&offset=0']){
 const response=await fetchBounded(origin+pathname);const body=await response.text();const row={path:pathname,status:response.status,bytes:Buffer.byteLength(body)};
 if(pathname.startsWith('/api/catalog')){const data=JSON.parse(body);row.items=data.items?.length;row.total=data.total;row.privatePriceFieldsPresent=/"(?:wholesalePrice|originalPrice|setOptions)"\s*:/.test(body);if(row.privatePriceFieldsPresent||row.items!==1)evidence.failures.push('PUBLIC_CATALOG_CONTRACT');}
 if(response.status!==200)evidence.failures.push('HTTP '+pathname);evidence.http.push(row);
}
for(const input of [{p_country:'GLOBAL',p_days:30},{p_country:'JP',p_days:30},{p_country:'TW',p_days:7},{p_country:'SG',p_days:30,p_category:'Skincare'}]){
 const start=performance.now();const response=await fetchBounded(api+'/rest/v1/rpc/market_ranking_page',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(input)});const data=await response.json();
 const row={input,httpStatus:response.status,latencyMs:Math.round(performance.now()-start),status:data.status,country:data.country,days:data.days,total:data.total,itemCount:data.items?.length,countryCount:data.countries?.length,categoryCount:data.categories?.length,generatedAt:data.generatedAt,until:data.until};
 if(response.status!==200||data.country!==input.p_country||data.days!==input.p_days||!['ready','insufficient'].includes(data.status)||!Array.isArray(data.items)||data.status==='insufficient'&&data.items.length)evidence.failures.push('RANKING_CONTRACT '+input.p_country);
 evidence.rankings.push(row);
}
for(const table of ['ranking_scores','ranking_generation','ranking_markets']){
 const response=await fetchBounded(api+'/rest/v1/'+table+'?select=*&limit=1',{headers:{apikey:key,Authorization:'Bearer '+key}});evidence.permissions.push({table,status:response.status});if(![401,403].includes(response.status))evidence.failures.push('PRIVATE_RANKING_TABLE '+table);
}
const invalid=await fetchBounded(api+'/rest/v1/rpc/market_ranking_page',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_country:'ZZ',p_days:30})});evidence.invalidQuery={status:invalid.status,code:(await invalid.json()).code};if(invalid.status!==400||evidence.invalidQuery.code!=='22023')evidence.failures.push('INVALID_QUERY_NOT_REJECTED');
await fs.mkdir('docs/ranking-release',{recursive:true});await fs.writeFile('docs/ranking-release/production-http.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence,null,2));if(evidence.failures.length)process.exitCode=1;
