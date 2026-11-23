import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {validateSeoManifest} from '../server/seo-manifest.mjs';
const [origin,output]=process.argv.slice(2);
if(!origin||!output||!/^https:\/\/(?:www\.welmes\.business|welmes-[a-z0-9-]+\.vercel\.app)$/.test(origin))throw Error('Provide a WELMES deployment and report path');
const manifest=validateSeoManifest(JSON.parse(gunzipSync(await fs.readFile('server/data/product-seo-manifest.json.gz'))));
const languages=['en','ja','zh','zh-TW','ko','es','fr','de','vi','th','id','fil','ru'];
const published=manifest.products.filter(p=>p.status==='active'&&p.seo_slug&&p.seo_languages.length);
const byId=new Map(published.map(p=>[Number(p.id),p]));
const localPath=(p,language)=>`${language==='en'?'':'/'+language}/products/${p.id}/${p.seo_slug}`;
const guides=languages.flatMap(l=>['oral-care','health-food'].map(c=>`${l==='en'?'':'/'+l}/wholesale/${c}`));
const samples=languages.map(l=>localPath(byId.get(5984),l));
for(const lang of ['en','ko','zh-TW','fil'])if(byId.get(5972)?.seo_languages.includes(lang))samples.push(localPath(byId.get(5972),lang));
let specs=[...languages.map(l=>({path:`/sitemaps/${l}.xml`,language:l,kind:'sitemap'})),...guides.map(path=>({path,kind:'guide'})),...samples.map(path=>({path,kind:'product'})),
 {path:'/products/2',kind:'redirect',status:301},{path:'/products/99999999',kind:'missing',status:404},
 {path:localPath(byId.get(5972),'de'),kind:'excluded'},{path:'/products/5984/wrong-slug',kind:'redirect',status:301},
 {path:'/ko/checkout',kind:'private'},{path:'/robots.txt',kind:'robots'},{path:'/sitemap-index.xml',kind:'index'},{path:'/llms.txt',kind:'reference'}];
const previous=process.argv[4]?JSON.parse(await fs.readFile(process.argv[4])):null;
if(previous){if(previous.origin!==origin)throw Error('Cannot combine audits from different deployments');specs=specs.filter(s=>previous.results.some(r=>r.path===s.path&&!r.pass));}
const run=promisify(execFile),temp=await fs.mkdtemp(path.join(os.tmpdir(),'welmes-global-'));let cursor=0;const results=[];
try{
 await Promise.all(Array.from({length:2},async()=>{while(cursor<specs.length){const i=cursor++,spec=specs[i];try{
  let status,body,headers;
  if(origin==='https://www.welmes.business'){const r=await fetch(origin+spec.path,{redirect:'manual',signal:AbortSignal.timeout(45_000)});status=r.status;body=await r.text();headers=Object.fromEntries(r.headers);}
  else{const file=path.join(temp,`${i}.body`),headerFile=path.join(temp,`${i}.headers`);const {stdout}=await run('npx',['--yes','vercel@64.5.0','curl',spec.path,'--deployment',origin,'--','--silent','--show-error','--max-time','45','--output',file,'--dump-header',headerFile,'--write-out','%{http_code}'],{timeout:70_000,maxBuffer:200_000});status=Number(stdout.trim().match(/(\d{3})$/)?.[1]);body=await fs.readFile(file,'utf8');headers=Object.fromEntries((await fs.readFile(headerFile,'utf8')).split(/\r?\n/).filter(l=>l.includes(':')).map(l=>{const at=l.indexOf(':');return[l.slice(0,at).toLowerCase(),l.slice(at+1).trim()];}));}
  const checks={status:status===(spec.status||200)};let detail;
  if(spec.kind==='sitemap'){
   const blocks=[...body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m=>m[1]);const locs=blocks.map(b=>b.match(/<loc>([^<]+)<\/loc>/)?.[1]);
   const expected=published.filter(p=>p.seo_languages.includes(spec.language));const productLocs=locs.filter(l=>/\/products\/\d+\//.test(l));
   checks.mime=/^application\/xml/.test(headers['content-type']||'');checks.xml=body.startsWith('<?xml');checks.complete=headers['x-welmes-sitemap-status']==='complete';
   checks.unique=new Set(locs).size===locs.length;checks.count=productLocs.length===expected.length;checks.allProducts=expected.every(p=>productLocs.includes('https://www.welmes.business'+localPath(p,spec.language)));
   checks.allAlternates=blocks.filter(b=>/<loc>[^<]*\/products\/\d+\//.test(b)).every(b=>{const id=Number(b.match(/<loc>[^<]*\/products\/(\d+)\//)?.[1]);const p=byId.get(id);const links=[...b.matchAll(/<xhtml:link[^>]+hreflang="([^"]+)"[^>]+href="([^"]+)"/g)];return p&&links.length===p.seo_languages.length+1&&p.seo_languages.every(l=>links.some(m=>m[1]===l&&m[2]==='https://www.welmes.business'+localPath(p,l)));});
   checks.newGuides=guides.filter(g=>spec.language==='en'?!/^\/(?:ja|ko|zh|zh-TW|es|fr|de|vi|th|id|fil|ru)\//.test(g):g.startsWith('/'+spec.language+'/')).every(g=>locs.includes('https://www.welmes.business'+g));
   detail={urls:locs.length,productUrls:productLocs.length,bytes:Buffer.byteLength(body)};
  }else if(['product','guide','excluded','private','missing'].includes(spec.kind)){
   checks.robots=['excluded','private','missing'].includes(spec.kind)?/<meta name="robots" content="noindex/.test(body):!/<meta name="robots" content="noindex/.test(body);
   if(['product','guide'].includes(spec.kind)){checks.ssr=/<h1[\s>]/.test(body);checks.canonical=body.includes(`rel="canonical" href="https://www.welmes.business${spec.path}"`);checks.jsonLd=body.includes('application/ld+json');checks.noPrivatePrices=!/"(?:wholesale_price|sd_wholesale_price|sd_dealer_id|wholesalePrice)"\s*:\s*[1-9]/.test(body);checks.noDoubleLocale=!/href="\/(ko|ja|zh|zh-TW|es|fr|de|vi|th|id|fil|ru)\/\1\//.test(body);}
   if(spec.kind==='product'){checks.nativeReference=body.includes('id="wholesale-specifications"');checks.noOffers=!/"@type"\s*:\s*"Offer"/.test(body);}
  }else if(spec.kind==='redirect'){checks.location=Boolean(headers.location?.startsWith('https://www.welmes.business/'));}
  else if(spec.kind==='robots'){checks.public=body.includes('User-agent: *\nAllow: /');checks.private=body.includes('Disallow: /ko/checkout');checks.sitemap=body.includes('https://www.welmes.business/sitemap-index.xml');}
  else if(spec.kind==='index')checks.languages=languages.every(l=>body.includes(`/sitemaps/${l}.xml`));
  else if(spec.kind==='reference')checks.resources=body.includes('/wholesale/oral-care')&&body.includes('/wholesale/health-food');
  results[i]={path:spec.path,status,checks,...detail,pass:Object.values(checks).every(Boolean)};
 }catch(error){results[i]={path:spec.path,pass:false,error:error.message.split('\n')[0]};}}}));
 const combined=previous?previous.results.map(old=>results.find(r=>r.path===old.path)||old):results;
 const report={checkedAt:new Date().toISOString(),origin,pass:combined.every(r=>r.pass),results:combined,...(previous?{previousCheck:previous.checkedAt,recheckedPaths:results.map(r=>r.path)}:{})};await fs.writeFile(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:report.pass,checked:combined.length,failures:combined.filter(r=>!r.pass)},null,2));if(!report.pass)process.exitCode=1;
}finally{await fs.rm(temp,{recursive:true,force:true});}
