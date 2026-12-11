// Reproduce from this evidence directory with the dedicated loopback test DB.
import postgres from 'postgres';
import fs from 'node:fs/promises';
import {performance} from 'node:perf_hooks';

const outputDir=new URL('./',import.meta.url);
const raw=process.env.LIFETIME_BENCH_DATABASE_URL||'';const url=new URL(raw);
if(url.protocol!=='postgres:'||url.hostname!=='127.0.0.1'||!([['55437','/welmes_lifetime_test_20261210'],['55438','/welmes_lifetime_release_20261210']].some(([port,pathname])=>url.port===port&&url.pathname===pathname))||url.username!=='postgres'||url.password||url.search||url.hash)throw Error('UNSAFE_LIFETIME_BENCH_TARGET');
const sql=postgres(raw,{max:4,onnotice:()=>{}});const target=100000;const samples=[];
try{
 await sql.begin(async tx=>{
  await tx`set local statement_timeout='180s'`;
  const seed=(await tx`select a.id partner,a.auth_user_id partner_user,l.id link,r.policy_id
    from affiliate_accounts a join affiliate_links l on l.partner_id=a.id and l.link_type='product'
    join affiliate_member_referrals r on r.partner_id=a.id order by a.id limit 1`)[0];
  if(!seed)throw Error('LIFETIME_BENCH_FIXTURE_MISSING');
  await tx`update affiliate_program_settings set lifetime_acquisition_enabled=false,invitation_links_enabled=false where id`;
  await tx`select set_config('request.jwt.sub',${seed.partner_user},true)`;
  await tx`select set_config('request.jwt.role','authenticated',true)`;
  const baseline=(await tx`select affiliate_lifetime_metrics(${seed.partner}) value`)[0].value;
  const admin=(await tx`select auth_id from members where is_admin order by created_at limit 1`)[0].auth_id;
  for(const [from,to] of [[1,1000],[1001,10000],[10001,target]]){
   const start=performance.now();
   await tx`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at)
    select md5('lifetime-bench-user-'||g)::uuid,'lifetime-bench-'||g||'@example.test','{}',now() from generate_series(${from}::int,${to}::int) g`;
   await tx`insert into affiliate_referral_touches(session_token_hash,link_id,partner_id,source,product_id,occurred_at,expires_at)
    select decode(md5('lifetime-bench-a-'||g)||md5('lifetime-bench-b-'||g),'hex'),${seed.link},${seed.partner},'product',900003,now()-interval '4 days',now()-interval '3 days' from generate_series(${from}::int,${to}::int) g`;
   await tx`analyze members`;await tx`analyze affiliate_referral_touches`;
   await tx`insert into affiliate_member_referrals(member_id,partner_id,touch_id,source_link_id,acquisition_source,initial_product_id,policy_id,registered_at,confirmed_at)
    select m.id,${seed.partner},t.id,${seed.link},'product',900003,${seed.policy_id},now()-interval '3 days',now()-interval '3 days'
    from generate_series(${from}::int,${to}::int) g join members m on m.auth_id=md5('lifetime-bench-user-'||g)::uuid
    join affiliate_referral_touches t on t.session_token_hash=decode(md5('lifetime-bench-a-'||g)||md5('lifetime-bench-b-'||g),'hex')`;
   const inserted=to;
   await tx`analyze affiliate_member_referrals`;
   await tx`insert into orders(id,member_id,member_name,subtotal,total,status,payment_status,payment_method,payment_provider,charge_amount,charge_currency,paid_amount,paid_currency,payment_reference,created_at)
    select 'LIFETIME-BENCH-'||g||'-'||purchase,m.id,'Synthetic load fixture',200000,200000,'completed','paid','bank_transfer','bank',200000,'JPY',200000,'JPY','SYNTHETIC-LIFETIME-BENCH-'||g||'-'||purchase,now()-interval '2 days'
    from generate_series(${from}::int,${to}::int) g join members m on m.auth_id=md5('lifetime-bench-user-'||g)::uuid
    cross join lateral (values(1),(2)) p(purchase) where g%4=0 and (p.purchase=1 or g%8=0)`;
   await tx`insert into order_items(order_id,product_snapshot,quantity,set_option)
    select o.id,'{"id":900003,"name":"Synthetic benchmark product","wholesalePrice":200000}'::jsonb,1,'{"id":"S","unitsPerSet":1,"wholesalePrice":200000}'::jsonb
    from orders o where o.id like 'LIFETIME-BENCH-%' and not exists(select 1 from order_items i where i.order_id=o.id)`;
   await tx`insert into affiliate_order_attributions(order_id,partner_id,link_id,policy_version,attribution_model,attribution_window_hours,currency,reason,commission_type,member_referral_id)
    select o.id,r.partner_id,r.source_link_id,r.policy_version,'permanent_member_referral',24,'JPY','Synthetic performance benchmark','lifetime_referral',r.id
    from orders o join affiliate_member_referrals r on r.member_id=o.member_id
    where o.id like 'LIFETIME-BENCH-%' and not exists(select 1 from affiliate_order_attributions a where a.order_id=o.id)`;
   await tx`insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,indirect_rate_bps,policy_version,currency)
    select a.id,i.id,900003,200000,100,0,a.policy_version,'JPY' from affiliate_order_attributions a
    join orders o on o.id=a.order_id join order_items i on i.order_id=o.id
    where o.id like 'LIFETIME-BENCH-%' and not exists(select 1 from affiliate_order_lines l where l.order_item_id=i.id)`;
   await tx`insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason)
    select a.partner_id,l.id,'accrual','pending',2000,'JPY','lifetime-bench-accrual:'||l.id,'synthetic_performance_fixture','No external payment; benchmark transaction rolls back'
    from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id
    join orders o on o.id=a.order_id where o.id like 'LIFETIME-BENCH-%'
    and not exists(select 1 from affiliate_commission_ledger c where c.order_line_id=l.id and c.transaction_type='accrual')`;
   const eligibleSales=inserted/4*200000+(inserted/8)*200000;
   samples.push({referrals:inserted,estimated_orders:inserted/4+inserted/8,seed_ms:Math.round(performance.now()-start),eligible_sales_minor:eligibleSales});
   for(const name of ['affiliate_integrity_health']){
    await tx`select set_config('request.jwt.sub',${name==='affiliate_lifetime_admin_report'?admin:seed.partner_user},true)`;
    const timings=[];
    for(let i=0;i<5;i++){
     const began=performance.now();
     const answer=name==='affiliate_lifetime_metrics'
      ? await tx`select affiliate_lifetime_metrics(${seed.partner}) value`
      : name==='affiliate_partner_report'
       ? await tx`select affiliate_partner_report(30) value`
       : await tx`select affiliate_integrity_health() value`;
     const elapsed=performance.now()-began;const value=answer[0].value;
     if(name==='affiliate_lifetime_metrics'&&Number(value.referrals)!==inserted+1)throw Error('BENCH_REFERRAL_COUNT_MISMATCH');
     if(name==='affiliate_lifetime_metrics'&&(Number(value.eligible_sales_minor)!==Number(baseline.eligible_sales_minor)+eligibleSales
      ||Number(value.purchasing_members)!==Number(baseline.purchasing_members)+inserted/4
      ||Number(value.repeat_purchasing_members)!==Number(baseline.repeat_purchasing_members)+inserted/8))throw Error('BENCH_PURCHASE_COHORT_MISMATCH');
     if(name==='affiliate_partner_report'&&!value.lifetime)throw Error('BENCH_PARTNER_REPORT_MISSING_LIFETIME');
     if(name==='affiliate_lifetime_admin_report'&&(Number(value.referrals)!==inserted+1||value.by_affiliate?.length!==0))throw Error('BENCH_ADMIN_REPORT_SHAPE_MISMATCH');
     timings.push(elapsed);
    }
    timings.sort((a,b)=>a-b);samples.at(-1)[name]={runs:timings.length,p50_ms:Math.round(timings[2]),p95_ms:Math.round(timings[4]),p99_ms:Math.round(timings[4])};
   }
   await tx`analyze affiliate_member_referrals`;await tx`analyze affiliate_order_lines`;await tx`analyze orders`;
  }
  const plan=await tx`explain (analyze,buffers,format json) select r.id from affiliate_member_referrals r join members m on m.id=r.member_id left join orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at where r.partner_id=${seed.partner}`;
  const out={code_sha:'dd3c02f64da9dcad55b0bf9452962e067af404f6',environment:'isolated loopback PostgreSQL; new integrity monitor at scale; synthetic omissions intentionally counted; all rows rolled back',target,observed_at:new Date().toISOString(),cohort:samples,
   query_plan:plan[0]['QUERY PLAN'][0],purchase_cohort_assertions:true,transaction_rolled_back:true,limitations:['Five measured repetitions per report size; this is a local synthetic benchmark, not a hosted capacity certification.','Orders model one eligible ¥200,000 lifetime-referred product line and a 25% first-purchase / 12.5% repeat cohort.']};
  await fs.mkdir(outputDir,{recursive:true});
  await fs.writeFile(new URL('lifetime-scale-integrity-monitor.json',outputDir),JSON.stringify(out,null,2)+'\n');
  await tx.rollback();
 }).catch(e=>{if(!/ROLLBACK|rolled back/i.test(String(e)))throw e;});
 console.log(JSON.stringify({environment:'dedicated local PostgreSQL; transaction rolled back',cohort:samples}));
}finally{await sql.end();}
