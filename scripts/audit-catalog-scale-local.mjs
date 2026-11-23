// Synthetic local scalability observations. No network, database or source mutation.
import fs from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { publicRowToProduct } from '../server/catalog.mjs';
import { queryCatalogLocally, facetsLocally } from '../dist/catalog/entry-server.js';
const snapshot=JSON.parse(gunzipSync(await fs.readFile(new URL('../server/data/public-catalog-snapshot.json.gz',import.meta.url))).toString('utf8'));
const source=snapshot.products.map(publicRowToProduct);
const repetitions=Number(process.argv[3]??7);if(!Number.isInteger(repetitions)||repetitions<1||repetitions>15)throw Error('Repetitions must be 1..15');
const output={checkedOn:'2026-10-26',scope:'Local Node execution of built catalogue fallback functions over public snapshot and synthetic repeated rows. Not production API/DB, country network, independent real SKU, concurrency, cache HIT, field CWV or capacity certification.',sourceRows:source.length,sourceGeneratedAt:snapshot.generatedAt,repetitions,results:[]};
for(const size of [source.length,10000,30000,100000]){
 globalThis.gc?.();const start=process.memoryUsage();const created=performance.now();
 const products=size===source.length?source:Array.from({length:size},(_,i)=>({...source[i%source.length],id:i+1}));
 const preparationMs=performance.now()-created;
 const operations={
  firstPage:()=>queryCatalogLocally(products,{limit:60,sort:'popular'},{canSeePrices:false}),
  lastPage:()=>queryCatalogLocally(products,{limit:60,offset:Math.max(0,size-60),sort:'recent'},{canSeePrices:false}),
  search:()=>queryCatalogLocally(products,{limit:60,search:'ビオレ',sort:'relevance'},{canSeePrices:false}),
  facets:()=>facetsLocally(products,{canSeePrices:false}),
 };
 const measurements={};
 for(const [name,run] of Object.entries(operations)){
  const cold=performance.now();let result=run();const firstMs=performance.now()-cold;const samples=[];
  for(let n=0;n<repetitions;n++){const t=performance.now();result=run();samples.push(performance.now()-t);}
  samples.sort((a,b)=>a-b);
  measurements[name]={firstMs,medianMs:samples[Math.floor(samples.length/2)],maxMs:samples.at(-1),total:result.total,responseBytes:Buffer.byteLength(JSON.stringify(result)),returnedItems:result.items?.length??null};
  if(result.items&&result.items.length>60)throw Error('Page limit violated');
 }
 output.results.push({size,preparationMs,heapDeltaBytes:process.memoryUsage().heapUsed-start.heapUsed,rssBytes:process.memoryUsage().rss,measurements});
}
const filename=process.argv[2]??'docs/audit/evidence/2026-10-26/catalog-scale-local.json';await fs.writeFile(filename,JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output,null,2));
