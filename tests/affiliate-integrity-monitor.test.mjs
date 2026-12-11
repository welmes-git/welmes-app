import test from 'node:test';
import assert from 'node:assert/strict';
import {lifetimeDatabase, lifetimeIds as ids} from './helpers/lifetime-affiliate-database.mjs';
import {seedFulfilment} from './helpers/fulfilment-database.mjs';

test('integrity monitor detects durable omissions, leases one alert, and resolves after normal worker recovery',async()=>{
 const f=await lifetimeDatabase();const {db,as,rpc}=f;
 const health=async()=>{await as(null,'service_role');return rpc('affiliate_integrity_health');};
 try{
  // A verified, already-bound signup can wait for a paused policy. These are
  // disposable local fixtures; no live timestamp or immutable record is edited.
  const uid='20000000-0000-4000-8000-000000000099',hash='c'.repeat(64);
  await f.click(f.links[0].invitation.code,hash);const receipt=await f.prepare(hash);
  await f.signup(uid,receipt,false);await db.exec('reset role');
  await db.query("update affiliate_release_policies set status='suspended' where kind='lifetime_referral'");
  await db.query("update affiliate_signup_claims set registered_at=now()-interval '20 minutes' where auth_user_id=$1",[uid]);
  await db.query("update auth.users set email_confirmed_at=now()-interval '20 minutes' where id=$1",[uid]);
  assert.equal((await health()).pending_verified_referrals,0,'paused acquisition policy is not a lost eligible claim');
  await db.exec('reset role');await db.query("update affiliate_release_policies set status='approved' where kind='lifetime_referral'");
  assert.equal((await health()).pending_verified_referrals,1);
  await rpc('finalize_pending_affiliate_signups',[100]);
  assert.equal((await health()).pending_verified_referrals,0);

  // An attributed paid line missing its payment accrual is a recoverable
  // durable-event failure; seed only the missing state, then use the real RPC.
  const seeded=await seedFulfilment(f,'INTEGRITY-MONITOR',1);
  await db.exec('reset role');
  await db.query("update orders set paid_at=now()-interval '20 minutes' where id=$1",[seeded.order]);
  const attribution=(await db.query("insert into affiliate_order_attributions(order_id,partner_id,link_id,policy_version,attribution_window_hours,currency) values($1,$2,$3,'lifetime-1',24,'JPY') returning id",[seeded.order,f.partners[0],f.links[0].product.id])).rows[0].id;
  const line=(await db.query("insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,policy_version,currency) values($1,$2,900002,10000,100,'lifetime-1','JPY') returning id",[attribution,seeded.item])).rows[0].id;
  assert.equal((await health()).missing_accruals,1);
  await rpc('evaluate_affiliate_alerts');await rpc('evaluate_affiliate_alerts');
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_operational_alerts where alert_key='missing_accruals' and status='open'")).rows[0].n,1);
  assert.equal((await db.query("select count(*)::int n from affiliate_alert_deliveries d join affiliate_operational_alerts a on a.id=d.alert_id where a.alert_key='missing_accruals' and d.kind='opened'")).rows[0].n,1);
  await db.query("insert into affiliate_outbox(event_key,event_type,aggregate_id,payload) values('qa-missing-payment','affiliate_order_paid',$1,jsonb_build_object('order_id',$1::text))",[seeded.order]);
  await as(null,'service_role');
  for(const event of (await db.query('select * from claim_affiliate_outbox(100)')).rows){assert.equal((await rpc('finish_affiliate_outbox',[event.id])).ok,true);}
  assert.equal((await health()).missing_accruals,0);
  await rpc('evaluate_affiliate_alerts');await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_operational_alerts where alert_key='missing_accruals' and status='open'")).rows[0].n,0);
  assert.equal((await db.query("select count(*)::int n from affiliate_commission_ledger where order_line_id=$1 and transaction_type='accrual'",[line])).rows[0].n,1);

  // Isolated inconsistent approval fixture proves the monitor does not confuse
  // confirmations/payout reservations with actual net earned commission.
  await db.query("insert into paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id) values('QA-MONITOR-REFUND',$1,'QA-NO-PROVIDER',2500,'JPY','COMPLETED','QA-NO-WEBHOOK')",[seeded.order]);
  await db.query("insert into affiliate_refund_reviews(refund_id,order_id,order_line_id,refunded_product_minor,evidence_reference,allocation_basis,status,submitted_by,reviewed_by,reviewed_at) values('QA-MONITOR-REFUND',$1,$2,2500,'Synthetic missing adjustment fixture','return_receipt','approved',$3,$4,now())",[seeded.order,line,ids.admin,ids.buyer]);
  assert.equal((await health()).refund_net_mismatches,1);
  await db.exec('reset role');await db.query("insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason) values($1,$2,'adjustment','confirmed',-25,'JPY','qa-monitor-adjustment','qa','Local correction fixture')",[f.partners[0],line]);
  assert.equal((await health()).refund_net_mismatches,0);
  await db.exec('reset role');
  await db.query("insert into paypal_webhook_events(event_id,event_type,payload,received_at) values('QA-UNPROCESSED','QA','{}',now()-interval '20 minutes')");
  assert.equal((await health()).unprocessed_webhooks,1);
  await db.exec('reset role');await db.query("update paypal_webhook_events set outcome='ignored' where event_id='QA-UNPROCESSED'");
  await db.query("insert into affiliate_payout_batches(id,period_start,period_end,currency,status,total_minor,idempotency_key,created_by,approved_at) values('40000000-0000-4000-8000-000000000099','2026-01-01','2026-01-31','JPY','processing',0,'qa-stalled-payout',$1,now()-interval '2 days')",[ids.admin]);
  assert.equal((await health()).stalled_payouts,1);
  await db.exec('reset role');await db.query("update affiliate_payout_batches set status='failed' where id='40000000-0000-4000-8000-000000000099'");
  const final=await health();assert.equal(final.stalled_payouts,0);assert.equal(final.paid_ledger_mismatches,0);assert.equal(final.unprocessed_webhooks,0);assert.equal(final.duplicate_accruals,0);
  assert.equal(/email|token_hash|@example|member_id|capture/i.test(JSON.stringify(final)),false);
  await as(ids.buyer);await assert.rejects(rpc('affiliate_integrity_health'),/permission denied/);
  await as(ids.admin);await assert.rejects(rpc('affiliate_integrity_health'),/permission denied/);
 }finally{await db.close();}
});
