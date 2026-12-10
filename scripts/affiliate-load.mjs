import fs from 'node:fs/promises';
import http from 'node:http';
import {performance} from 'node:perf_hooks';
import {openLoadDatabase,seedLoadDatabase} from './lib/affiliate-load-database.mjs';
const full=process.argv.includes('--full');
const soak=process.argv.includes('--soak');
const scale=process.argv.includes('--growth')?3:1;
const sql=await openLoadDatabase(process.env.AFFILIATE_LOAD_DATABASE_URL);
const output=new URL('../output/affiliate-release/load-'+(full?'full':soak?'soak':'smoke')+'-'+scale+'.json',import.meta.url);
let server;
try{
 const dataset=process.argv.includes('--seed')?await seedLoadDatabase(sql,scale):
  (await sql`select to_regclass('public.affiliate_load_manifest') relation`)[0].relation?
   {...(await sql`select manifest from affiliate_load_manifest`)[0].manifest,reused:true}:{scale,reused:true,migrations:null,version_verified:false};
 const uid='00000000-0000-0000-0000-000000000001';
 const routes=['click','report','products','balance'];
 server=http.createServer(async(req,res)=>{
  const kind=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
  try{
   const data=await sql.begin(async tx=>{
    const g=1+Math.floor(Math.random()*100*scale);
    const [{pid,uid:partnerUid}]=await tx`select md5('load-partner-'||${g}::text)::uuid pid,md5('load-user-'||${g}::text)::uuid uid`;
    await tx`select set_config('request.jwt.sub',${kind==='report'||kind==='products'?partnerUid:uid},true)`;
    if(kind==='report')return tx`select affiliate_partner_report(30)`;
    if(kind==='products')return tx`select affiliate_search_products(null,null,null,null,'newest',24,0)`;
    if(kind==='balance')return tx`select affiliate_settlement_balance(${pid},(date_trunc('month',now())-interval '1 month')::date)`;
    if(kind==='click')return tx`select affiliate_record_qualified_click(${'LOADLINK'+String(g).padStart(12,'0')},decode(md5(random()::text)||md5(random()::text),'hex'))`;
    throw Error('UNKNOWN_LOAD_ROUTE');
   });res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(data));
  }catch{res.writeHead(500);res.end('{}');}
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const port=server.address().port,phases=full?[[30*60,5,50],[10*60,15,150],[120*60,5,50]]:soak?[[120*60,5,50]]:[[30,5,50],[30,15,150]];
 if(process.argv.includes('--burst')){
  const bursts=[];
  for(const concurrent of [50,150]){
   const timings=[];const perRoute=Object.fromEntries(routes.map(k=>[k,[]]));let errors=0;
   await Promise.all(Array.from({length:concurrent},async(_,i)=>{const started=performance.now();
    const kind=routes[i%routes.length];
    try{const r=await fetch(`http://127.0.0.1:${port}/${kind}`,{signal:AbortSignal.timeout(30000)});await r.arrayBuffer();if(!r.ok)errors++;}
    catch{errors++;}const elapsed=performance.now()-started;timings.push(elapsed);perRoute[kind].push(elapsed);
   }));timings.sort((a,b)=>a-b);bursts.push({concurrent,errors,p95_ms:timings[Math.ceil(timings.length*.95)-1],metrics:Object.fromEntries(routes.map(k=>{
    const values=perRoute[k].sort((a,b)=>a-b);return [k,{count:values.length,p95_ms:values[Math.ceil(values.length*.95)-1]}];
   }))});
  }
  await fs.mkdir(new URL('../output/affiliate-release/',import.meta.url),{recursive:true});
  await fs.writeFile(new URL('../output/affiliate-release/load-bursts-'+scale+'.json',import.meta.url),JSON.stringify({environment:'loopback PostgreSQL and local HTTP adapter',dataset,bursts},null,2));
 }
 if(process.argv.includes('--settlement')){
  const start=performance.now();let batchResult;
  await sql.begin(async tx=>{
   const partners=await tx`select id,auth_user_id from affiliate_accounts order by id`;
   for(const p of partners){await tx`select set_config('request.jwt.sub',${p.auth_user_id},true)`;
    await tx`select affiliate_request_payout((date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '1 month')::date,${'load-request-'+p.id})`;}
   await tx`select set_config('request.jwt.sub',${uid},true)`;
   batchResult=(await tx`select admin_create_affiliate_payout_batch((date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '1 month')::date,'load-monthly-batch-only','Synthetic load test batch') result`)[0].result;
   return tx.rollback();
  });
  await fs.mkdir(new URL('../output/affiliate-release/',import.meta.url),{recursive:true});
  await fs.writeFile(new URL('../output/affiliate-release/load-settlement-'+scale+'.json',import.meta.url),JSON.stringify({dataset,duration_ms:performance.now()-start,result:batchResult,rolled_back:true},null,2));
 }
 const results=[];
 for(const [seconds,rps,limit] of phases){
  const samples=Object.fromEntries(routes.map(k=>[k,[]]));let errors=0,inflight=0,missed=0;const pending=new Set();
  const start=performance.now();let sequence=0;
  while(performance.now()-start<seconds*1000){
   if(inflight>=limit){missed++;}else{
    const kind=routes[sequence++%routes.length],began=performance.now();inflight++;
    const task=fetch(`http://127.0.0.1:${port}/${kind}`,{signal:AbortSignal.timeout(30000)}).then(async r=>{await r.arrayBuffer();if(!r.ok)errors++;}).catch(()=>errors++)
      .finally(()=>{samples[kind].push(performance.now()-began);inflight--;pending.delete(task);});pending.add(task);
   }
   await new Promise(r=>setTimeout(r,1000/rps));
  }await Promise.all(pending);
  const metrics=Object.fromEntries(routes.map(k=>{const v=samples[k].sort((a,b)=>a-b);return[k,{count:v.length,p50_ms:v[Math.floor(v.length*.5)]??null,p95_ms:v[Math.min(v.length-1,Math.ceil(v.length*.95)-1)]??null}];}));
  results.push({seconds,rps,max_concurrent:limit,errors,missed,metrics});
  await fs.mkdir(new URL('../output/affiliate-release/',import.meta.url),{recursive:true});
  await fs.writeFile(output,JSON.stringify({environment:'disposable loopback PostgreSQL; local HTTP adapter, not hosted API',full,dataset,results,completed:results.length===phases.length},null,2));
 }
 const plan=await sql`explain (analyze,buffers,format json) select * from affiliate_commission_ledger where partner_id=md5('load-partner-1')::uuid order by created_at desc limit 100`;
 const report=JSON.parse(await fs.readFile(output,'utf8'));report.explain=plan;report.passed=results.every(p=>p.errors===0&&p.missed===0&&routes.every(k=>p.metrics[k].p95_ms<(k==='report'?2000:k==='balance'?3000:1000)));
 await fs.writeFile(output,JSON.stringify(report,null,2));console.log(JSON.stringify({file:output.pathname,passed:report.passed,full}));
 if(!report.passed)process.exitCode=1;
}finally{if(server)await new Promise(r=>server.close(r));await sql.end();}
