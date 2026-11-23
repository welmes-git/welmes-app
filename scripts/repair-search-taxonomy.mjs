import fs from 'node:fs/promises';
import {queryDatabase} from './lib/supabase-management.mjs';
const directory='output/seo-global-2026-10-19';
const ready=await queryDatabase("select position('public.catalog_buyer_normalize(raw_term) as term' in pg_get_functiondef('public.catalog_buyer_taxonomy(text,text,jsonb,text,text)'::regprocedure))>0 as ready");
if(!ready[0].ready)throw Error('Apply taxonomy normalization migration first');
if(!process.argv.includes('--apply')){console.log(JSON.stringify({dryRun:true,ready:true,operation:'Recompute generated search columns only; preserve source aliases and business fields'}));process.exit(0);}
let cursor=0;const batches=[];
for(;;){
 const rows=await queryDatabase(`begin;set local statement_timeout='12s';with batch as materialized(select id from products where id>${cursor} order by id limit 100),updated as(update products p set search_aliases=p.search_aliases where p.id in(select id from batch) returning p.id)select count(*)::int as products,max(id) as cursor from updated;commit;`);
 const row=rows[0];if(!row.products)break;
 if(!Number.isSafeInteger(Number(row.cursor))||Number(row.cursor)<=cursor)throw Error('Invalid search rebuild cursor');
 cursor=Number(row.cursor);batches.push({products:row.products,cursor});await fs.writeFile(directory+'/taxonomy-rebuild.json',JSON.stringify({updatedAt:new Date().toISOString(),batches,rows:batches.reduce((n,b)=>n+b.products,0)},null,2));
 console.log(JSON.stringify({batch:batches.length,...row}));
}
await queryDatabase('analyze public.products;');
console.log(JSON.stringify({done:true,rows:batches.reduce((n,b)=>n+b.products,0)}));
