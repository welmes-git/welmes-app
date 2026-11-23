import test from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync} from 'node:crypto';
import {buildSearchSnapshot,syncSearchConsole} from '../server/search-console-sync.mjs';
const key=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'});
const credentials={type:'service_account',project_id:'welmes-search-analytics',client_email:'welmes-gsc-reader@welmes-search-analytics.iam.gserviceaccount.com',private_key:key};
test('whole-property totals stay independent from anonymized query rows',async()=>{
 const result=await buildSearchSnapshot(credentials,7,async(url,options)=>{
  if(url.includes('/token'))return Response.json({access_token:'synthetic'});
  const q=JSON.parse(options.body);
  if(!q.dimensions)return Response.json({rows:[{clicks:12,impressions:100,position:4}]});
  if(q.dimensions[0]==='date')return Response.json({rows:[{keys:['2026-09-29'],clicks:12,impressions:100,position:4}]});
  return Response.json({rows:[{keys:['visible item'],clicks:5,impressions:30,position:2}]});
 },new Date('2026-10-02T14:00:00Z'));
 assert.equal(result.totals.clicks,12);assert.equal(result.reports.query.rows[0].clicks,5);assert.equal(result.source,'api');assert.equal(result.dataState,'final');
});
test('upstream failure preserves old snapshot and persists safe error only',async()=>{
 const writes=[];const db={rpc:async()=>({data:true}),from:()=>({update:value=>({eq:async()=>{writes.push(value);return {};}})})};
 await assert.rejects(syncSearchConsole(db,credentials,30,async()=>new Response(null,{status:403})),/GSC_ACCESS_DENIED/);
 assert.equal(writes[0].last_error,'GSC_ACCESS_DENIED');assert.equal('snapshot'in writes[0],false);assert.equal('last_success'in writes[0],false);
});
test('atomic cooldown avoids Google requests and duplicate updates',async()=>{
 const db={rpc:async()=>({data:false})};const result=await syncSearchConsole(db,credentials,30,()=>{throw Error('must not fetch');});assert.deepEqual(result,{skipped:true});
});
test('storage enforces service-only access and atomic cooldown',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const {readFileSync}=await import('node:fs');const db=new PGlite();
 try{await db.exec('create role anon; create role authenticated; create role service_role;');await db.exec(readFileSync(new URL('../supabase/migrations/20261013_search_console_api.sql',import.meta.url),'utf8'));
 await db.exec('set role authenticated;');await assert.rejects(db.query('select * from search_console_api_reports'),/permission denied/);await assert.rejects(db.query('select claim_search_console_sync(30)'),/permission denied/);
 await db.exec('reset role; set role service_role;');assert.equal((await db.query('select claim_search_console_sync(30) as claimed')).rows[0].claimed,true);assert.equal((await db.query('select claim_search_console_sync(30) as claimed')).rows[0].claimed,false);
 await assert.rejects(db.query('select claim_search_console_sync(31)'),/INVALID_SEARCH_PERIOD/);
 }finally{await db.close();}
});
