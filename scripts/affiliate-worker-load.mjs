// Uses real PostgreSQL queue RPCs and shared runtime, exclusively in the
// dedicated disposable loopback growth database. No provider is invoked.
import fs from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {openLoadDatabase} from './lib/affiliate-load-database.mjs';
import {runAffiliateWorker} from '../server/affiliate-worker.mjs';
const target=process.env.AFFILIATE_LOAD_DATABASE_URL;
if(new URL(target).pathname!=='/welmes_affiliate_load_growth')throw Error('DEDICATED_GROWTH_DATABASE_REQUIRED');
const sql=await openLoadDatabase(target);
try{
 const prefix='load-worker-'+Date.now(),order=prefix.toUpperCase();
 await sql`insert into orders(id,member_id,member_name,total,subtotal,status,payment_status,payment_method,payment_provider,paid_amount,paid_currency)
  select ${order},id,'Synthetic queue load buyer',10000,10000,'completed','paid','bank_transfer','bank',10000,'JPY'
  from members where auth_id='00000000-0000-0000-0000-000000000001'`;
 await sql`insert into affiliate_outbox(event_key,event_type,aggregate_id,payload)
  select ${prefix}||'-'||g,'affiliate_order_paid',${order},jsonb_build_object('order_id',${order}::text) from generate_series(1,1000) g`;
 const rpc=async(name,a={})=>{
  try{
   let rows;
   if(name==='begin_affiliate_worker')rows=await sql`select begin_affiliate_worker(${a.p_source}) result`;
   else if(name==='claim_affiliate_outbox')return {data:await sql`select * from claim_affiliate_outbox(${a.p_limit})`};
   else if(name==='finish_affiliate_outbox')rows=await sql`select finish_affiliate_outbox(${a.p_id}) result`;
   else if(name==='finish_affiliate_worker')rows=await sql`select finish_affiliate_worker(${a.p_run_id},${a.p_claimed},${a.p_processed},${a.p_deferred},${a.p_error_code}) result`;
   else if(name==='evaluate_affiliate_alerts')rows=await sql`select evaluate_affiliate_alerts() result`;
   else throw Error('UNSUPPORTED_QA_RPC');
   return {data:rows[0].result};
  }catch{return {error:{code:'LOCAL_QUEUE_RPC_FAILED'}};}
 };
 const before=await sql`select count(*)::int n from affiliate_commission_ledger`;
 const started=performance.now(),runs=[];
 for(let i=0;i<8;i++){
  runs.push(await runAffiliateWorker(rpc));
  const [{remaining}]=await sql`select count(*)::int remaining from affiliate_outbox where event_key like ${prefix+'-%'} and status<>'processed'`;
  if(remaining===0)break;
 }
 const durationMs=performance.now()-started;
 const [{processed}]=await sql`select count(*)::int processed from affiliate_outbox where event_key like ${prefix+'-%'} and status='processed'`;
 const unchanged=(await sql`select count(*)::int n from affiliate_commission_ledger`)[0].n===before[0].n;
 const replay=await runAffiliateWorker(rpc);
 const report={environment:'disposable loopback PostgreSQL; shared worker and real queue RPCs',events:1000,processed,duration_ms:durationMs,runs,replay,financial_ledger_unchanged:unchanged,
  passed:processed===1000&&durationMs<1800000&&unchanged&&runs.every(r=>r.ok&&r.deferred===0)&&replay.processed===0};
 await fs.writeFile(new URL('../output/affiliate-release/worker-drain.json',import.meta.url),JSON.stringify(report,null,2));
 console.log(JSON.stringify({passed:report.passed,processed,duration_ms:durationMs}));if(!report.passed)process.exitCode=1;
}finally{await sql.end();}
