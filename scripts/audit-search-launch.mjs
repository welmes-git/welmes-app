import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { searchAccessToken, SEARCH_PROPERTY } from '../server/search-console.mjs';

// Read-only audit. No indexing submission, publication or permission changes.
const origin = 'https://www.welmes.business';
const locales = ['en','ja','zh','ko','es','fr','de','vi','th','id','ru'];
const out = new URL('../output/seo/', import.meta.url);
await mkdir(out, {recursive:true});
const decode = value => value.replaceAll('&amp;', '&');
async function get(url) {
  const response = await fetch(url, {signal:AbortSignal.timeout(30000)});
  return {response, body:await response.text()};
}
const sitemapRows=[];
for(const locale of locales){
  const url=`${origin}/sitemaps/${locale}.xml`;
  const {response,body}=await get(url);
  sitemapRows.push({locale,url,status:response.status,urls:[...body.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>decode(m[1]))});
}
const urls=[...new Set(sitemapRows.flatMap(s=>s.urls))];
const pages=[]; let cursor=0;
await Promise.all(Array.from({length:4},async()=>{
  while(cursor<urls.length){
    const url=urls[cursor++];
    try{
      const {response,body}=await get(url);
      const canonical=body.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
      const robots=body.match(/<meta[^>]*name="robots"[^>]*content="([^"]+)"/)?.[1]||'';
      if (!canonical || !body.includes('<title>') || (body.match(/hreflang=/g)||[]).length!==12) {
        pages.push({url,status:response.status,issues:['metadata_incomplete']});
        continue;
      }
      pages.push({url,status:response.status,finalUrl:response.url,canonical:canonical&&decode(canonical),robots,title:body.match(/<title>(.*?)<\/title>/s)?.[1],lang:body.match(/<html[^>]*lang="([^"]+)"/)?.[1],h1:(body.match(/<h1\b/g)||[]).length,hreflang:(body.match(/hreflang=/g)||[]).length,issues:[response.status!==200?'http':null,response.url!==url?'redirect':null,canonical&&decode(canonical)!==url?'canonical':null,/noindex/i.test(robots+' '+response.headers.get('x-robots-tag'))?'noindex':null,!body.includes('<h1')?'missing_h1':null].filter(Boolean)});
    }catch{pages.push({url,issues:['fetch_failed']});}
  }
}));
const credentials=JSON.parse(await readFile(`${homedir()}/.config/welmes/gsc/credentials.json`,'utf8'));
const token=await searchAccessToken(credentials);
const headers={Authorization:`Bearer ${token}`,'Content-Type':'application/json'};
const sitemapResponse=await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SEARCH_PROPERTY)}/sitemaps`,{headers,signal:AbortSignal.timeout(15000)});
const googleSitemaps=await sitemapResponse.json();
const inspections=[];
for(const locale of locales){
  for(const path of ['/','/brands','/brands/smily-method','/buying-guide']){
    const url=origin+(locale==='en'?path:`/${locale}${path==='/'?'':path}`);
    try {
      const response=await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{method:'POST',headers,body:JSON.stringify({inspectionUrl:url,siteUrl:SEARCH_PROPERTY,languageCode:'en-US'}),signal:AbortSignal.timeout(20000)});
      const result=await response.json();
      inspections.push({url,status:response.status,...(response.ok?{result:result.inspectionResult}:{errorCode:result.error?.status})});
    } catch { inspections.push({url,errorCode:'REQUEST_FAILED'}); }
  }
}
const report={checkedAt:new Date().toISOString(),sitemaps:sitemapRows,pages,googleSitemaps,inspections};
await writeFile(new URL('search-launch-audit.json',out),JSON.stringify(report,null,2));
await writeFile(new URL(`audit-${report.checkedAt.replaceAll(':','-')}.json`,out),JSON.stringify(report,null,2));
const queue=inspections.filter(r=>r.status===200&&r.result?.indexStatusResult?.verdict!=='PASS').map(r=>({url:r.url,coverage:r.result?.indexStatusResult?.coverageState,inspectionLink:r.result?.inspectionResultLink,action:'Check live eligibility before a selective UI indexing request; bulk discovery uses sitemaps.'}));
await writeFile(new URL('indexing-review-queue.json',out),JSON.stringify({checkedAt:report.checkedAt,queue},null,2));
console.log(JSON.stringify({pages:pages.length,issues:pages.filter(p=>p.issues.length),sitemaps:sitemapRows.map(({locale,status,urls})=>({locale,status,count:urls.length})),inspectionStatuses:inspections.reduce((a,r)=>{const key=r.result?.indexStatusResult?.coverageState||r.errorCode||'unknown';a[key]=(a[key]||0)+1;return a;},{})}));
