import {syntheticFirstPayout} from './helpers/affiliate-release-policy.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { lifetimeDatabase, lifetimeIds as ids } from './helpers/lifetime-affiliate-database.mjs';

const customer = n => `10000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const hash = n => n.toString(16).padStart(64,'0');

test('hosted member review column grant restores administrator approval while customer self-approval remains forbidden',async()=>{
 const {readFile}=await import('node:fs/promises');
 const f=await lifetimeDatabase();const {db,as}=f;
 try{
  await db.exec('reset role');
  await db.exec('revoke update on public.members from authenticated');
  await db.exec(await readFile(new URL('../supabase/migrations/20270119_member_review_status_grant.sql',import.meta.url),'utf8'));
  await db.query("update members set status='pending',application_state='submitted' where auth_id=$1",[ids.buyer]);
  const approvalMailBefore=(await db.query("select count(*)::int n from member_mail_outbox where event='approved' and member_id=(select id from members where auth_id=$1)",[ids.buyer])).rows[0].n;
  await as(ids.buyer);
  await assert.rejects(db.query("update members set status='approved' where auth_id=$1",[ids.buyer]),/FORBIDDEN_MEMBER_STATE/);
  await assert.rejects(db.query("update members set is_admin=true where auth_id=$1",[ids.buyer]),/permission denied/);
  await as(ids.admin);
  assert.equal((await db.query("update members set status='approved' where auth_id=$1 returning status",[ids.buyer])).rows[0].status,'approved');
  await db.query("update members set status='approved' where auth_id=$1",[ids.buyer]);
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from member_mail_outbox where event='approved' and member_id=(select id from members where auth_id=$1)",[ids.buyer])).rows[0].n,approvalMailBefore+1);
 }finally{await db.close();}
});

test('real SQL: first touch, verified signup, immutable lifetime ownership, existing-member/replay/permission boundaries', async () => {
 const f=await lifetimeDatabase();const {db,as,partners,links,click,prepare,signup,rpc}=f;
 try {
  await click(links[0].product.code,hash(1));await click(links[1].product.code,hash(1));
  const receipt=await prepare(hash(1));assert.match(receipt,/^[a-f0-9]{64}$/);
  const member=await signup(customer(1),receipt,false);
  assert.equal((await db.query('select count(*)::int n from affiliate_member_referrals')).rows[0].n,0);
  await signup(customer(801),null);
  await signup(customer(802),null);
  await db.query("update affiliate_signup_claims set registered_at=now()-interval '31 days' where auth_user_id in ($1,$2)",[customer(1),customer(801)]);
  await as(ids.partnerA);
  await assert.rejects(rpc('purge_affiliate_unbound_signups'),/permission denied/);
  await as(null,'service_role');
  assert.equal(await rpc('purge_affiliate_unbound_signups'),1);
  assert.equal(await rpc('purge_affiliate_unbound_signups'),0);
  await db.exec('reset role');
  assert.deepEqual((await db.query('select auth_user_id from affiliate_signup_claims order by auth_user_id')).rows.map(x=>x.auth_user_id),[customer(1),customer(802)]);
  // Verification may occur after the pre-signup attribution window. A claim
  // bound at account INSERT remains valid; candidate expiry is not a contract.
  await db.exec('alter table affiliate_referral_touches disable trigger affiliate_referral_touches_immutable');
  await db.query("update affiliate_referral_touches set occurred_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=(select touch_id from affiliate_signup_intents where token_hash=public.digest($1,'sha256'))",[receipt]);
  await db.exec('alter table affiliate_referral_touches enable trigger affiliate_referral_touches_immutable');
  await db.query('update auth.users set email_confirmed_at=now() where id=$1',[customer(1)]);
  let referral=(await db.query('select * from affiliate_member_referrals where member_id=$1',[member])).rows[0];
  assert.equal(referral.partner_id,partners[0]);assert.equal(referral.acquisition_source,'product');assert.equal(referral.rate_bps,100);
  assert.equal(Object.keys(referral).some(k=>/expir/.test(k)),false);
  await assert.rejects(db.query('update affiliate_member_referrals set partner_id=$1 where member_id=$2',[partners[1],member]),/IMMUTABLE/);
  await assert.rejects(db.query('delete from affiliate_member_referrals where member_id=$1',[member]),/IMMUTABLE/);
  await as(null,'service_role');await rpc('complete_affiliate_signup',[ids.buyer,receipt]);
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from affiliate_member_referrals')).rows[0].n,1);
  await signup(customer(2),receipt,true);assert.equal((await db.query('select count(*)::int n from affiliate_member_referrals')).rows[0].n,1,'receipt replay cannot create a second relation');
  await click(links[1].invitation.code,hash(2));const r2=await prepare(hash(2));const m2=await signup(customer(3),r2,true);
  assert.equal((await db.query('select acquisition_source from affiliate_member_referrals where member_id=$1',[m2])).rows[0].acquisition_source,'invitation');
  await as(customer(1));assert.equal((await db.query('select * from affiliate_member_referrals')).rows.length,0,'partner/customer cannot read raw referral identities');
  await assert.rejects(rpc('complete_affiliate_signup',[customer(1),r2]),/permission denied/);
  await assert.rejects(rpc('affiliate_lifetime_metrics',[partners[1]]),/FORBIDDEN/);
  await assert.rejects(rpc('_affiliate_base_place_order',[null,null,'bank_transfer',null,null,'JPY',null,'forbidden-key']),/permission denied/);
  await as(ids.partnerA);const metrics=await rpc('affiliate_lifetime_metrics',[partners[0]]);assert.equal(metrics.referrals,1);assert.doesNotMatch(JSON.stringify(metrics),/example.test|member_id|email|phone|address/);
  await as(ids.admin);
  const adminReport=await rpc('affiliate_lifetime_admin_report',[]);
  assert.equal(adminReport.affiliates,2);assert.deepEqual(adminReport.by_affiliate,[],'global report does not eagerly calculate every partner detail');
  const firstPage=await rpc('affiliate_lifetime_admin_partners',[1,0]);
  const secondPage=await rpc('affiliate_lifetime_admin_partners',[1,1]);
  assert.equal(firstPage.total,2);assert.equal(firstPage.rows.length,1);assert.equal(secondPage.rows.length,1);
  assert.notEqual(firstPage.rows[0].partner_id,secondPage.rows[0].partner_id,'partner pages do not repeat rows');
  await assert.rejects(rpc('affiliate_lifetime_admin_partners',[101,0]),/INVALID_AFFILIATE_REPORT_PAGE/);
  await as(ids.buyer);await assert.rejects(rpc('affiliate_lifetime_admin_partners',[50,0]),/ADMIN_REQUIRED/);
  await as(ids.partnerA);
  assert.equal(await rpc('set_affiliate_link_status',[links[0].invitation.id,'disabled']),'disabled');
  assert.equal(await rpc('set_affiliate_link_status',[links[0].invitation.id,'active']),'active');
  await db.exec('reset role');await db.query('update auth.users set email=$2,email_confirmed_at=now() where id=$1',[customer(1),'changed@example.test']);
  await click(links[1].invitation.code,hash(3));const replacement=await prepare(hash(3));await as(null,'service_role');await rpc('complete_affiliate_signup',[customer(1),replacement]);
  await db.exec('reset role');referral=(await db.query('select * from affiliate_member_referrals where member_id=$1',[member])).rows[0];assert.equal(referral.partner_id,partners[0]);
  await click(links[0].invitation.code,hash(99));for(let i=0;i<20;i++)assert.match(await prepare(hash(99)),/^[a-f0-9]{64}$/);
  await assert.rejects(prepare(hash(99)),/AFFILIATE_SIGNUP_RATE_LIMIT/);
 } finally {await db.close();}
});

test('real SQL: audited activation normalizes future 1–3% rules, then fixes the 1% rate and boundary',async()=>{
 const f=await lifetimeDatabase({productRateBps:200});const {db,as,partners,links,click,prepare,signup,approveBuyer,order,rpc}=f;
 try{
  await db.exec('reset role');
  assert.equal((await db.query('select default_direct_rate_bps from affiliate_program_settings where id')).rows[0].default_direct_rate_bps,100);
  assert.equal((await db.query('select count(*)::int n from affiliate_product_rules where eligible and direct_rate_bps<>100 and valid_from<=now() and (valid_until is null or valid_until>now())')).rows[0].n,0);
  const boundary=(await db.query('select lifetime_policy_started_at from affiliate_program_settings where id')).rows[0].lifetime_policy_started_at;assert.ok(boundary);
  await as(ids.admin);await assert.rejects(rpc('admin_set_affiliate_product_rule',[900003,true,200,'Future rate increase must fail']),/LIFETIME_PRODUCT_RATE_LOCKED/);
  await db.exec('reset role');
  await assert.rejects(db.query('update affiliate_program_settings set lifetime_policy_started_at=null where id'),/LIFETIME_POLICY_BOUNDARY_IMMUTABLE/);
  await click(links[0].invitation.code,hash(42));await signup(customer(42),await prepare(hash(42)));await approveBuyer(customer(42));
  const placed=await order(customer(42),[900003]);await db.exec('reset role');
  assert.equal((await db.query('select direct_rate_bps from affiliate_order_lines where attribution_id=(select id from affiliate_order_attributions where order_id=$1)',[placed.order_id])).rows[0].direct_rate_bps,100);
  assert.equal((await db.query("select count(*)::int n from affiliate_audit_log where action='lifetime_commission_rate_boundary_established'")).rows[0].n,1);
 }finally{await db.close();}
});

test('real SQL: A–L product priority per item, one accrual, repeat and ten-year purchases, flags preserve existing contracts',async()=>{
 const f=await lifetimeDatabase();const {db,as,partners,links,click,prepare,signup,approveBuyer,order,rpc}=f;
 try {
  await click(links[0].product.code,hash(10));const receipt=await prepare(hash(10));const member=await signup(customer(10),receipt);await approveBuyer(customer(10));
  const same=await order(customer(10),[900002],hash(10));
  const direct=await order(customer(10),[900003]);
  await click(links[1].product.code,hash(11));const mixed=await order(customer(10),[900002,900003],hash(11));
  const later=await order(customer(10),[900003]);
  await db.exec('reset role');
  const lines=async id=>(await db.query('select a.partner_id,a.commission_type,l.* from affiliate_order_attributions a join affiliate_order_lines l on l.attribution_id=a.id where a.order_id=$1 order by l.product_id',[id])).rows;
  assert.equal((await lines(same.order_id)).length,1);assert.equal((await lines(same.order_id))[0].commission_type,'product_affiliate');
  assert.equal((await lines(direct.order_id))[0].partner_id,partners[0]);
  const split=await lines(mixed.order_id);assert.equal(split.length,2);assert.deepEqual(split.map(l=>[l.partner_id,l.commission_type]),[[partners[1],'product_affiliate'],[partners[0],'lifetime_referral']]);
  assert.equal((await lines(later.order_id))[0].partner_id,partners[0]);
  const line=split[0];await assert.rejects(db.query('insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,policy_version,currency) values($1,$2,$3,10000,100,$4,\'JPY\')',[split[1].attribution_id,line.order_item_id,line.product_id,'lifetime-1']),/duplicate key/);
  await as(ids.admin);await rpc('record_wire_payment',[mixed.order_id,'SYNTHETIC-LIFETIME-WIRE',30000,'JPY',new Date().toISOString(),0,0]);
  await as(null,'service_role');const events=(await db.query('select * from claim_affiliate_outbox(100)')).rows;for(const e of events)await rpc('finish_affiliate_outbox',[e.id]);
  await db.exec('reset role');
  assert.deepEqual((await db.query("select partner_id,sum(amount_minor)::int amount from affiliate_commission_ledger where transaction_type='accrual' group by partner_id order by amount")).rows,[{partner_id:partners[1],amount:100},{partner_id:partners[0],amount:200}]);
  await assert.rejects(db.query("insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason) values($1,$2,'accrual','pending',100,'JPY','different-key','test','Duplicate must fail')",[partners[1],line.id]),/duplicate key/);
  // Move ONLY synthetic relation timestamps; production immutability is tested above.
  await as(ids.admin);await rpc('admin_set_affiliate_flags',[JSON.stringify({lifetime_acquisition_enabled:false,invitation_links_enabled:false,attribution_enabled:false,direct_commission_enabled:false}),'Synthetic stop-new-acquisition test']);
  for(const years of [5,10]){
   await db.exec('reset role');await db.exec('alter table affiliate_member_referrals disable trigger affiliate_member_referrals_immutable');
   await db.query("update affiliate_member_referrals set confirmed_at=now()-make_interval(years=>$2),registered_at=now()-make_interval(years=>$2) where member_id=$1",[member,years]);
   await db.exec('alter table affiliate_member_referrals enable trigger affiliate_member_referrals_immutable');
   const longTerm=await order(customer(10),[900003]);await db.exec('reset role');assert.equal((await lines(longTerm.order_id))[0].direct_rate_bps,100);
  }
  await assert.rejects(db.query('update affiliate_member_referrals set rate_bps=99 where member_id=$1',[member]),/IMMUTABLE/);
  const existing=await order(ids.buyer,[900003]);await db.exec('reset role');assert.equal((await lines(existing.order_id)).length,0);
  await as(ids.partnerA);const report=await rpc('affiliate_partner_report',[30]);assert.equal(report.lifetime.lifetime_commission_minor,200);assert.equal(report.lifetime.product_commission_minor,0);
 }finally{await db.close();}
});

test('real SQL: lifetime delivery, Tokyo close, uncertain payout reconciliation and post-payout refund preserve one ledger',async()=>{
 const f=await lifetimeDatabase();const {db,as,partners,links,click,prepare,signup,approveBuyer,order,rpc}=f;
 try{
  await click(links[0].invitation.code,hash(20));await signup(customer(20),await prepare(hash(20)));await approveBuyer(customer(20));
  await db.exec('reset role');
  await db.exec("update products set wholesale_price=200000,set_options='[{\"id\":\"S\",\"unitsPerSet\":1,\"wholesalePrice\":200000}]' where id=900003;update affiliate_program_settings set payout_requests_enabled=true,commission_return_hold_days=0 where id;alter table affiliate_commission_ledger alter column created_at set default (date_trunc('month',now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'-interval '1 second')");
  const placed=await order(customer(20),[900003]);await as(ids.admin);
  const paid=await rpc('record_wire_payment',[placed.order_id,'SYNTHETIC-LIFETIME-PAYOUT-WIRE',200000,'JPY',new Date().toISOString(),0,0]);assert.equal(paid.accepted,true);
  const item=(await db.query('select id from order_items where order_id=$1',[placed.order_id])).rows[0].id;
  const evidence=await rpc('supply_evidence_api',[JSON.stringify({action:'save_availability',product_id:900003,set_option_id:'S',source_key:'lifetime-finance-fixture',expected_revision:0,status:'confirmed',key:crypto.randomUUID(),checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString(),evidence_reference:'Synthetic physical inventory',data:{basis:'physical',observed_quantity:8,available_quantity:8}})]);
  const shipment=await rpc('order_fulfilment_api',[JSON.stringify({action:'ship',order_id:placed.order_id,expected_revision:0,request_key:crypto.randomUUID(),carrier:'Synthetic carrier',tracking_number:'SYNTHETIC-LIFETIME-SHIP',transport_mode:'air',shipped_at:new Date().toISOString(),checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic review '+k}])),lines:[{order_item_id:item,quantity:1,supply_evidence_id:evidence.record_id,allocation_reference:'Synthetic physical allocation'}]})]);
  await rpc('order_fulfilment_api',[JSON.stringify({action:'delivery',order_id:placed.order_id,expected_revision:1,request_key:crypto.randomUUID(),shipment_id:shipment.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic signed receipt'})]);
  await as(null,'service_role');const events=(await db.query('select * from claim_affiliate_outbox(100)')).rows;for(const e of events){const result=(await db.query('select finish_affiliate_outbox($1) result',[e.id])).rows[0].result;assert.equal(result.ok,true,JSON.stringify(result));}
  await as(ids.partnerA);assert.equal((await rpc('affiliate_partner_balance',[partners[0]])).available_minor,2000);
  const period=(await db.query("select (date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '1 month')::date value")).rows[0].value;
  const request=await rpc('affiliate_request_payout',[period,'synthetic-lifetime-monthly-request']);assert.equal(request.amount_minor,2000);
  await as(ids.admin);const batch=await rpc('admin_create_affiliate_payout_batch',[period,'synthetic-lifetime-monthly-batch','Synthetic lifetime close']);assert.equal(batch.total_minor,2000);
  await assert.rejects(rpc('admin_approve_affiliate_payout_batch',[batch.batch_id,'Self approval rejected']),/SECOND_ADMIN/);
  await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[ids.buyer]);await as(ids.buyer);
  await rpc('admin_approve_affiliate_payout_batch',[batch.batch_id,'Synthetic independent approval']);await as(ids.admin);
  await assert.rejects(rpc('admin_start_affiliate_payout_batch',[batch.batch_id,'Blocked before first release']),/FIRST_PAYOUT_GATE/);
  await syntheticFirstPayout(db);
  await rpc('admin_start_affiliate_payout_batch',[batch.batch_id,'Synthetic no-transfer payout fixture']);
  await rpc('admin_record_affiliate_payout_result',[batch.batch_id,'reconciliation_required',null,null,'Synthetic ambiguous result; no funds moved']);
  await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[ids.partnerB]);await as(ids.partnerB);await rpc('admin_reconcile_affiliate_payout_batch',[batch.batch_id,'paid','SYNTHETIC-LIFETIME-NO-TRANSFER','affiliate-payout-evidence/synthetic-lifetime.txt','Synthetic independent evidence reconciliation; no funds moved']);
  await db.exec('reset role');
  const line=(await db.query('select id from affiliate_order_lines where order_item_id=$1',[item])).rows[0].id;
  await db.query("insert into paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id) values('SYNTHETIC-LIFETIME-REFUND',$1,'SYNTHETIC-CAPTURE',50000,'JPY','COMPLETED','SYNTHETIC-LIFETIME-REFUND-EVENT')",[placed.order_id]);
  await as(ids.admin);const review=await rpc('submit_affiliate_refund_allocation',['SYNTHETIC-LIFETIME-REFUND',line,50000,'Synthetic itemized post-payout refund','return_receipt']);
  await as(ids.buyer);const adjustment=await rpc('approve_affiliate_refund_allocation',[review,'Synthetic independent refund approval']);assert.equal(adjustment.adjustment_minor,-500);
  assert.equal((await rpc('approve_affiliate_refund_allocation',[review,'Synthetic repeated approval'])).duplicate,true);
  await as(ids.partnerA);const balance=await rpc('affiliate_partner_balance',[partners[0]]);assert.equal(balance.paid_minor,2000);assert.equal(balance.net_balance_minor,-500);
  await db.exec('reset role');assert.equal((await db.query("select count(*)::int n from affiliate_commission_ledger where order_line_id=$1 and transaction_type='accrual'",[line])).rows[0].n,1);
 }finally{await db.close();}
});

test('real SQL: direct-only referral chain, no signup cash, forged receipt, self and duplicate-business risk review',async()=>{
 const f=await lifetimeDatabase();const {db,as,links,click,prepare,signup,approveBuyer,order,rpc,partners,policies}=f;
 try{
  await signup(customer(91),'forged');assert.equal((await db.query('select count(*)::int n from affiliate_member_referrals')).rows[0].n,0);
  await click(links[0].invitation.code,'9'.repeat(64));const receipt=await prepare('9'.repeat(64));await as(null,'service_role');await rpc('complete_affiliate_signup',[ids.partnerA,receipt]);
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from affiliate_member_referrals')).rows[0].n,0,'existing self account cannot acquire referral');
  const b=customer(92);await signup(b,receipt);await approveBuyer(b);
  await as(b);const app=await rpc('submit_affiliate_application',['business','JP','en','Synthetic direct partner','direct@example.test','Local Business',JSON.stringify([{type:'website',url:'https://example.test'}]),'application-2026-12-12']);
  await as(ids.admin);const approved=await rpc('review_affiliate_application',[app,'approved','Synthetic direct affiliate approval']);
  const {clearSyntheticPartner}=await import('./helpers/affiliate-release-policy.mjs');await clearSyntheticPartner(db,as,approved.partner_id,policies.country,ids.admin,ids.buyer);
  await as(ids.admin);const offer=await rpc('admin_issue_affiliate_offer',[approved.partner_id,'local-v1','Local disposable terms only for the referral chain']);
  await as(b);await rpc('accept_affiliate_lifetime_terms',['offer-'+offer]);const invitation=await rpc('create_affiliate_invitation_link');
  await click(invitation.code,'8'.repeat(64));const c=customer(93);await signup(c,await prepare('8'.repeat(64)));await approveBuyer(c);
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from affiliate_commission_ledger')).rows[0].n,0,'signup alone creates no cash');
  const placed=await order(c,[900003]);await as(ids.admin);await rpc('record_wire_payment',[placed.order_id,'SYNTHETIC-DIRECT-CHAIN',20000,'JPY',new Date().toISOString(),0,0]);
  await db.exec('reset role');const ledger=(await db.query("select partner_id,amount_minor from affiliate_commission_ledger where transaction_type='accrual'")).rows;
  assert.deepEqual(ledger,[{partner_id:approved.partner_id,amount_minor:200}]);assert.notEqual(ledger[0].partner_id,partners[0]);
  // Shared business number triggers a human review and existing payout hold;
  // ordinary customers are never auto-rejected for sharing an IP or address.
  await db.query("update members set business_country='JP',business_number='1234567890123' where auth_id=$1",[ids.partnerA]);
  await db.query("update members set business_country='JP',business_number='1234567890123' where auth_id=$1",[b]);
  assert.ok((await db.query("select count(*)::int n from affiliate_risk_flags where reason_code='lifetime_business_identity_review'")).rows[0].n>0);
  assert.equal((await db.query('select status from members where auth_id=$1',[b])).rows[0].status,'approved');
 }finally{await db.close();}
});

test('real SQL: deadline exception shortens only the named hold and settles below ¥1,000 without changing regular gates',async()=>{
 const f=await lifetimeDatabase({globalMember:true});const {db,as,partners,links,click,prepare,signup,approveBuyer,order,rpc}=f;
 try{
  await click(links[0].invitation.code,hash(20));await signup(customer(20),await prepare(hash(20)));await approveBuyer(customer(20));
  await db.exec('reset role');
  await db.exec("update affiliate_release_policies set decision='{\"days\":30}' where kind='return_hold';update affiliate_program_settings set commission_return_hold_days=30,payout_requests_enabled=false where id");
  const placed=await order(customer(20),[900003]);await as(ids.admin);
  const paid=await rpc('record_wire_payment',[placed.order_id,'SYNTHETIC-LIFETIME-PAYOUT-WIRE',20000,'JPY',new Date().toISOString(),0,0]);assert.equal(paid.accepted,true);
  const item=(await db.query('select id from order_items where order_id=$1',[placed.order_id])).rows[0].id;
  const evidence=await rpc('supply_evidence_api',[JSON.stringify({action:'save_availability',product_id:900003,set_option_id:'S',source_key:'lifetime-finance-fixture',expected_revision:0,status:'confirmed',key:crypto.randomUUID(),checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString(),evidence_reference:'Synthetic physical inventory',data:{basis:'physical',observed_quantity:8,available_quantity:8}})]);
  const shipment=await rpc('order_fulfilment_api',[JSON.stringify({action:'ship',order_id:placed.order_id,expected_revision:0,request_key:crypto.randomUUID(),carrier:'Synthetic carrier',tracking_number:'SYNTHETIC-LIFETIME-SHIP',transport_mode:'air',shipped_at:new Date().toISOString(),checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic review '+k}])),lines:[{order_item_id:item,quantity:1,supply_evidence_id:evidence.record_id,allocation_reference:'Synthetic physical allocation'}]})]);
  await rpc('order_fulfilment_api',[JSON.stringify({action:'delivery',order_id:placed.order_id,expected_revision:1,request_key:crypto.randomUUID(),shipment_id:shipment.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic signed receipt'})]);
  await as(null,'service_role');
  async function work(){
   const rows=(await db.query('select * from claim_affiliate_outbox(100)')).rows;
   for(const e of rows)assert.equal((await rpc('finish_affiliate_outbox',[e.id])).ok,true);
  }
  await work();
  await db.exec('reset role');
  const line=(await db.query('select id from affiliate_order_lines where order_item_id=$1',[item])).rows[0].id;
  const record="select admin_record_affiliate_deadline($1, (now() at time zone 'Asia/Tokyo')::date-45,(now() at time zone 'Asia/Tokyo')::date+30,'Synthetic service record')=(now() at time zone 'Asia/Tokyo')::date+14 ok";
  await as(ids.partnerA);
  assert.equal((await rpc('affiliate_partner_balance',[partners[0]])).available_minor,0);
  await assert.rejects(db.query(record,[line]),/ADMIN_REQUIRED/);
  await as(ids.admin);
  assert.equal((await db.query(record,[line])).rows[0].ok,true);
  const draft=()=>rpc('admin_prepare_affiliate_deadline_batch',[line]);
  await assert.rejects(draft(),/PAYOUT_REQUESTS_CLOSED/);
  await as(null,'service_role');await work();
  await as(ids.partnerA);
  assert.equal((await rpc('affiliate_partner_balance',[partners[0]])).available_minor,200);
  await assert.rejects(draft(),/ADMIN_REQUIRED/);
  await db.exec('reset role;update affiliate_program_settings set payout_requests_enabled=true');
  await as(ids.admin);
  const batch=await draft();assert.equal(await draft(),batch);
  assert.equal((await db.query('select total_minor from affiliate_payout_batches where id=$1',[batch])).rows[0].total_minor,200);
  await assert.rejects(rpc('admin_approve_affiliate_payout_batch',[batch,'Synthetic independent review']),/SECOND_ADMIN/);
  await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[ids.buyer]);
  await as(ids.buyer);await rpc('admin_approve_affiliate_payout_batch',[batch,'Synthetic independent review']);
  await db.exec('reset role;update affiliate_program_settings set payout_requests_enabled=false');
  await as(ids.admin);
  await assert.rejects(rpc('admin_start_affiliate_payout_batch',[batch,'Synthetic gated']),/PAYOUT_REQUESTS_CLOSED/);
  await db.exec('reset role;update affiliate_program_settings set payout_requests_enabled=true');
  await as(ids.admin);await syntheticFirstPayout(db);await rpc('admin_start_affiliate_payout_batch',[batch,'Synthetic local only']);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from affiliate_payout_allocations where order_line_id=$1',[line])).rows[0].n,1);
  assert.equal((await db.query('select minimum_payout_minor from affiliate_program_settings')).rows[0].minimum_payout_minor,1000);
 }finally{await db.close();}
});
