import {syntheticFirstPayout} from './helpers/affiliate-release-policy.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fulfilmentDatabase,ids} from './helpers/fulfilment-database.mjs';
import {interpretEvent} from '../server/webhook.mjs';

// One disposable local scenario. It deliberately avoids the old zero-day
// helper, external payment/mail requests, and every connected DB credential.
test('local affiliate path preserves policy gates, replay safety, 30-day hold and manual payout review',async()=>{
  const fixture=await fulfilmentDatabase();
  const {db,as}=fixture;
  const partnerUser='00000000-0000-0000-0000-000000000104';
  const evidence={environment:'local_disposable_pglite',external_requests:0,hold_days:30,settlement_basis:'confirmed_before_month_end',stages:[],limitations:['Payment and refund webhook payloads are local provider simulations; no Sandbox provider transaction is claimed','Historical payable balance is a separate explicit local fixture, not the new refunded order','No staging or Production settings changed']};
  const stage=(name,details={})=>evidence.stages.push({name,passed:true,...details});
  const result=async(sql,args=[]) => (await db.query(sql,args)).rows[0].result;
  try{
    await db.exec('reset role');
    await db.query("insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,'operational-partner@example.test','{}',now())",[partnerUser]);
    await db.query('update members set is_admin=true where auth_id=$1',[ids.other]);
    await as(partnerUser);
    const applicationArgs=['business','JP','ko','Local operations partner','operational-partner@example.test','Local Business',JSON.stringify([{type:'website',url:'https://creator.example.test/local'}]),'application-2026-12-12'];
    const submit='select submit_affiliate_application($1,$2,$3,$4,$5,$6,$7::jsonb,$8) id';
    await assert.rejects(db.query(submit,applicationArgs),/AFFILIATE_APPLICATIONS_CLOSED/);
    await as(ids.admin);
    await db.query("select admin_set_affiliate_flags($1::jsonb,'Local synthetic intake only')",[JSON.stringify({program_public:true,applications_open:true,payout_requests_enabled:true})]);
    await as(partnerUser);
    const application=(await db.query(submit,applicationArgs)).rows[0].id;
    await assert.rejects(db.query("select review_affiliate_application($1,'approved','Not an admin')",[application]),/ADMIN_REQUIRED/);
    await as(ids.admin);
    await assert.rejects(db.query("select review_affiliate_application($1,'approved','Missing country policy must fail')",[application]),/AFFILIATE_COUNTRY_POLICY_PENDING/);
    stage('application_intake_and_authorization',{closed_flag_rejected:true,non_admin_rejected:true,country_policy_missing_rejected:true});

    const policies={};
    for(const [kind,country,decision] of [['country','JP',{partner_types:['business'],payout_currency:'JPY'}],['privacy','',{}],['disclosure','',{}],['tax','',{}],['settlement','',{basis:'confirmed_before_month_end'}],['return_hold','',{days:30}]]){
      await as(ids.admin);
      const id=(await db.query("select admin_submit_affiliate_release_policy($1,$2,'local-operations-qa',now()-interval '1 year',null,'Synthetic local evidence; no human policy approval',$3::jsonb) id",[kind,country,JSON.stringify(decision)])).rows[0].id;
      await assert.rejects(db.query("select admin_review_affiliate_release_policy($1,'approved','Self approval forbidden')",[id]),/POLICY_SECOND_ADMIN_REQUIRED/);
      await as(ids.other);
      await db.query("select admin_review_affiliate_release_policy($1,'approved','Independent synthetic local reviewer')",[id]);
      policies[kind]=id;
    }
    await as(ids.admin);
    await assert.rejects(db.query("select affiliate_set_return_hold_days(0,'Do not shorten approved hold')"),/INVALID_RETURN_HOLD_POLICY/);
    const approval=await result("select review_affiliate_application($1,'approved','Local channel and country review') result",[application]);
    const partner=approval.partner_id;
    await db.query("select admin_set_affiliate_product_rule(900002,true,200,'Local designated test product')");
    await db.exec('reset role');
    // Simulate a legacy product program already running before the new launch gate.
    await db.exec("update affiliate_program_settings set link_creation_enabled=true,attribution_enabled=true,direct_commission_enabled=true where id");
    // Synthetic historical product-only contract, separate from intake.
    await db.query("insert into affiliate_terms_acceptances(auth_user_id,terms_version,source) values($1,'pilot-1','renewal')",[partnerUser]);
    await as(partnerUser);
    await assert.rejects(db.query("select create_affiliate_product_link(900002,'website',null,'local-operations-link-0001')"),/AFFILIATE_POLICY_APPROVAL_REQUIRED/);
    await as(ids.admin);
    await db.query("select admin_submit_affiliate_partner_clearance($1,$2,'Synthetic local tax reference','Synthetic local payout reference')",[partner,policies.country]);
    await assert.rejects(db.query("select admin_review_affiliate_partner_clearance($1,'approved','Self review forbidden')",[partner]),/POLICY_SECOND_ADMIN_REQUIRED/);
    await as(ids.other);
    await db.query("select admin_review_affiliate_partner_clearance($1,'approved','Independent synthetic local clearance')",[partner]);
    stage('independent_policy_and_partner_review',{policy_days:30,self_approval_rejected:true,link_before_clearance_rejected:true});

    await db.exec('reset role');
    await db.exec("update products set wholesale_price=10000,set_options='[{\"id\":\"S\",\"unitsPerSet\":2,\"wholesalePrice\":10000}]' where id=900002");
    await as(partnerUser);
    const link=await result("select create_affiliate_product_link(900002,'website',null,'local-operations-link-0001') result");
    const retry=await result("select create_affiliate_product_link(900002,'website',null,'local-operations-link-0001') result");
    assert.equal(link.id,retry.id);assert.equal(retry.reused,true);
    await as(null,'service_role');
    const session='7'.repeat(64);
    assert.equal((await result('select affiliate_record_qualified_click($1,$2::bytea) result',[link.code,Buffer.from(session,'hex')])).trackable,true);
    const shipping={company:'Local buyer',recipient:'Local buyer',phone:'+821000000000',addressLine1:'1 Test Street',city:'Seoul',zipCode:'12345',countryCode:'KR',country:'South Korea'};
    await as(ids.buyer);
    const order=await result("select place_order_with_affiliate($1::jsonb,$2::jsonb,'paypal',null,null,'JPY',null,'local-operations-order-0001',$3) result",[JSON.stringify([{product_id:900002,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),session]);
    assert.equal(order.affiliate_attributed,true);
    const repeatedOrder=await result("select place_order_with_affiliate($1::jsonb,$2::jsonb,'paypal',null,null,'JPY',null,'local-operations-order-0001',$3) result",[JSON.stringify([{product_id:900002,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),session]);
    assert.equal(repeatedOrder.order_id,order.order_id);
    stage('approved_product_link_and_attributed_order',{duplicate_link_reused:true,duplicate_order_reused:true});

    await as(null,'service_role');
    await db.query('select bind_paypal_order($1,$2)',[order.order_id,'LOCAL-SIMULATED-PAYPAL']);
    await db.query('select begin_paypal_capture($1,$2)',[order.order_id,'LOCAL-SIMULATED-PAYPAL']);
    const apply=async event=>result('select apply_paypal_webhook_event($1::jsonb,$2::jsonb) result',[JSON.stringify(event),JSON.stringify(interpretEvent(event))]);
    const event={id:'LOCAL-CAPTURE-EVENT',event_type:'PAYMENT.CAPTURE.COMPLETED',resource:{id:'LOCAL-CAPTURE',custom_id:order.order_id,amount:{value:'10000',currency_code:'JPY'},supplementary_data:{related_ids:{order_id:'LOCAL-SIMULATED-PAYPAL'}}}};
    assert.equal((await apply(event)).outcome,'paid');
    assert.equal((await apply(event)).duplicate,true);
    let claimed=(await db.query('select * from claim_affiliate_outbox(100)')).rows;
    const paid=claimed.find(row=>row.aggregate_id===order.order_id&&row.event_type==='affiliate_order_paid');
    assert.ok(paid);assert.equal((await result('select finish_affiliate_outbox($1) result',[paid.id])).ok,true);
    assert.equal((await result('select finish_affiliate_outbox($1) result',[paid.id])).duplicate,true);
    const ledger=(await db.query("select l.id,l.order_line_id,l.amount_minor from affiliate_commission_ledger l join affiliate_order_lines ol on ol.id=l.order_line_id join affiliate_order_attributions a on a.id=ol.attribution_id where a.order_id=$1 and l.transaction_type='accrual'",[order.order_id])).rows;
    assert.equal(ledger.length,1);assert.equal(Number(ledger[0].amount_minor),200);
    stage('capture_and_commission_replay',{accrual_count:1,accrual_jpy:200,webhook_replay:true,outbox_replay:true});
    await db.exec('reset role');
    assert.equal(Number((await db.query('select _affiliate_effective_hold_days() days')).rows[0].days),30);
    assert.equal((await db.query("select count(*)::int n from affiliate_commission_ledger where order_line_id=$1 and transaction_type='confirmation'",[ledger[0].order_line_id])).rows[0].n,0);

    await as(null,'service_role');
    const refund={id:'LOCAL-REFUND-EVENT',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{id:'LOCAL-REFUND',status:'COMPLETED',amount:{value:'3000',currency_code:'JPY'},links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/LOCAL-CAPTURE'}]}};
    assert.equal((await apply(refund)).outcome,'partially_refunded');
    assert.equal((await apply(refund)).duplicate,true);
    await as(ids.admin);
    const allocation=(await db.query("select submit_affiliate_refund_allocation('LOCAL-REFUND',$1,3000,'Synthetic local provider item detail','provider_item_detail') id",[ledger[0].order_line_id])).rows[0].id;
    await assert.rejects(db.query("select approve_affiliate_refund_allocation($1,'Self approval must fail')",[allocation]),/SECOND_ADMIN|INDEPENDENT/);
    await as(ids.other);
    const adjustment=await result("select approve_affiliate_refund_allocation($1,'Independent local itemized refund review') result",[allocation]);
    assert.equal(Number(adjustment.adjustment_minor),-60);
    assert.equal((await result("select approve_affiliate_refund_allocation($1,'Replay local refund review') result",[allocation])).duplicate,true);
    stage('refund_and_independent_adjustment',{refund_jpy:3000,adjustment_jpy:-60,remaining_commission_jpy:140,refund_replay:true});

    // Separate historical, payable fixture with explicit original timestamps.
    // No UPDATE of immutable ledger, default timestamps, clock or hold rules.
    await db.exec('reset role');
    const historicalOrder='LOCAL-HISTORICAL-PAYABLE';
    await db.query("insert into orders(id,member_id,member_name,total,subtotal,status,payment_status,payment_method,payment_provider,created_at) values($1,(select id from members where auth_id=$2),'Synthetic historical buyer',100000,100000,'completed','paid','paypal','paypal',date_trunc('month',now())-interval '90 days')",[historicalOrder,ids.buyer]);
    const item=(await db.query("insert into order_items(order_id,product_snapshot,quantity,set_option) values($1,'{\"id\":900002,\"name\":\"Historical local fixture\"}',1,'{\"id\":\"S\",\"wholesalePrice\":100000}') returning id",[historicalOrder])).rows[0].id;
    const attribution=(await db.query("insert into affiliate_order_attributions(order_id,partner_id,link_id,attributed_at,policy_version,currency,attribution_window_hours,reason) values($1,$2,$3,date_trunc('month',now())-interval '90 days','pilot-1','JPY',24,'Explicit local historical fixture') returning id",[historicalOrder,partner,link.id])).rows[0].id;
    const line=(await db.query("insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,policy_version,currency) values($1,$2,900002,100000,200,'pilot-1','JPY') returning id",[attribution,item])).rows[0].id;
    for(const [type,status,offset] of [['accrual','pending',90],['confirmation','confirmed',45]]){
      await db.query("insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at) values($1,$2,$3,$4,2000,'JPY',$5,'local_historical_fixture','Explicit historical local balance; 30-day hold already elapsed',date_trunc('month',now())-make_interval(days=>$6))",[partner,line,type,status,'local-historical-'+type,offset]);
    }
    const period=(await db.query("select (date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '1 month')::date::text period")).rows[0].period;
    await as(partnerUser);
    const balance=await result('select affiliate_settlement_balance($1,$2::date) result',[partner,period]);
    assert.equal(Number(balance.eligible_minor),2000);
    const request=await result("select affiliate_request_payout($1::date,'local-payout-request-0001') result",[period]);
    assert.equal(Number(request.amount_minor),2000);
    assert.equal((await result("select affiliate_request_payout($1::date,'local-payout-request-0001') result",[period])).reused,true);
    await as(ids.admin);
    await assert.rejects(db.query("select admin_create_affiliate_payout_batch($1::date,'local-held-batch-0001','Unresolved refund review must hold payment')",[period]),/NO_ELIGIBLE_PAYOUT_REQUESTS/);
    const availability=await result('select supply_evidence_api($1::jsonb) result',[JSON.stringify({action:'save_availability',product_id:900002,set_option_id:'S',source_key:'local-physical',expected_revision:0,status:'confirmed',key:crypto.randomUUID(),checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString(),evidence_reference:'Synthetic local physical inventory',data:{basis:'physical',observed_quantity:10,available_quantity:10,reserved_quantity:0,incoming_quantity:null}})]);
    const orderItem=(await db.query('select id from order_items where order_id=$1',[order.order_id])).rows[0].id;
    const fulfil=async body=>result('select order_fulfilment_api($1::jsonb) result',[JSON.stringify({order_id:order.order_id,request_key:crypto.randomUUID(),...body})]);
    const shipment=await fulfil({action:'ship',expected_revision:0,carrier:'Local carrier',tracking_number:'LOCAL-NO-PHYSICAL-SHIPMENT',transport_mode:'courier',shipped_at:new Date().toISOString(),checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic local '+k}])),lines:[{order_item_id:orderItem,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic physical allocation'}]});
    await fulfil({action:'delivery',expected_revision:1,shipment_id:shipment.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic local delivery only'});
    await db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Local delivery and independent refund allocation verified')",[order.order_id]);
    await as(null,'service_role');
    claimed=(await db.query('select * from claim_affiliate_outbox(100)')).rows;
    for(const row of claimed)await db.query('select finish_affiliate_outbox($1)',[row.id]);
    await db.exec('reset role');
    const risk=(await db.query("select id from affiliate_risk_flags where order_id=$1 and review_status in ('open','under_review','appealed')",[order.order_id])).rows;
    await as(ids.admin);
    for(const row of risk)await db.query("select admin_review_affiliate_risk_flag($1,'cleared','Local refund allocation and delivery evidence verified')",[row.id]);
    stage('refund_fulfilment_hold',{payout_held_before_closure:true,independent_allocation_and_delivery_required:true,new_order_confirmation_count:(await db.query("select count(*)::int n from affiliate_commission_ledger where order_line_id=$1 and transaction_type='confirmation'",[ledger[0].order_line_id])).rows[0].n});
    const batch=await result("select admin_create_affiliate_payout_batch($1::date,'local-payout-batch-0001','Local manual review only') result",[period]);
    assert.equal(Number(batch.total_minor),2000);
    await assert.rejects(db.query("select admin_approve_affiliate_payout_batch($1,'Self approval forbidden')",[batch.batch_id]),/SECOND_ADMIN|INDEPENDENT/);
    await as(ids.other);await db.query("select admin_approve_affiliate_payout_batch($1,'Independent local payout review')",[batch.batch_id]);
    await as(ids.admin);await syntheticFirstPayout(db);await db.query("select admin_start_affiliate_payout_batch($1,'Local payout simulation; no transfer')",[batch.batch_id]);
    const paidResult=await result("select admin_record_affiliate_payout_result($1,'paid','LOCAL-SIMULATED-TRANSFER','local/synthetic-payout-evidence','Local simulation only; no money moved') result",[batch.batch_id]);
    assert.equal(paidResult.status,'paid');
    assert.equal((await result("select admin_record_affiliate_payout_result($1,'paid','LOCAL-SIMULATED-TRANSFER','local/synthetic-payout-evidence','Repeated local simulation') result",[batch.batch_id])).duplicate,true);
    stage('separate_payable_balance_and_manual_review',{requested_jpy:2000,created_by:ids.admin,approved_by:ids.other,self_approval_rejected:true,simulated_paid:true,transfer_executed:false});
    await db.exec('reset role');
    assert.equal(Number((await db.query('select _affiliate_effective_hold_days() days')).rows[0].days),30);
    assert.ok((await db.query("select count(*)::int n from affiliate_audit_log where action like 'payout_%' or action like 'application_%'")).rows[0].n>0);
    await db.query('update members set is_admin=true where auth_id=$1',[partnerUser]);
    await as(partnerUser);
    assert.equal((await db.query('select is_admin() allowed')).rows[0].allowed,true);
    assert.ok((await result('select affiliate_partner_report(30) result')).profile);
    await db.query("select admin_set_affiliate_flags('{}'::jsonb,'Dual role keeps admin authorization')");
    stage('administrator_and_partner_dual_role',{admin_rpc_available:true,partner_report_available:true});
    evidence.passed=true;
  } finally {
    await fs.mkdir('output/affiliate-admin-20261210',{recursive:true});
    await fs.writeFile('output/affiliate-admin-20261210/local-flow.json',JSON.stringify(evidence,null,2)+'\n');
    await db.close();
  }
});
