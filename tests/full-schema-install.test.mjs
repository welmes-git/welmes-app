import {syntheticFirstPayout} from './helpers/affiliate-release-policy.mjs';
import { verifyCatalogNormalization } from './helpers/catalog-normalization.mjs';
import { verifyProcurementPilot } from './helpers/procurement-pilot.mjs';
import { verifyHybridOrders } from './helpers/hybrid-order-scenarios.mjs';
import { approveSyntheticAffiliatePolicies, clearSyntheticPartner } from './helpers/affiliate-release-policy.mjs';
// Real checked-in SQL in a new PostgreSQL instance. Auth/Storage schemas below
// model Supabase platform prerequisites; no connected database is touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { interpretEvent } from '../server/webhook.mjs';
import { verifyCapture } from '../server/payments.mjs';

const root=new URL('../',import.meta.url);
const read=path=>fs.readFile(new URL(path,root),'utf8');

test('baseline, fresh-install foundation and every migration install in order with final security contracts',async()=>{
 let db;
 let postgresClient;
 let postgresConnection;
 const isolatedUrl=process.env.AFFILIATE_TEST_DATABASE_URL;
 if(isolatedUrl){
  const target=new URL(isolatedUrl);
  if(!['127.0.0.1','localhost'].includes(target.hostname)||target.port!=='55437'||target.pathname!=='/welmes_affiliate_test'||target.password||target.search||target.hash)throw new Error('UNSAFE_AFFILIATE_TEST_DATABASE_TARGET');
  const postgres=(await import('postgres')).default;
  postgresClient=postgres(isolatedUrl,{max:4,application_name:'welmes-affiliate-integration',onnotice:()=>{}});
  postgresConnection=await postgresClient.reserve();
  db={
   exec:async sql=>postgresConnection.unsafe(sql).simple(),
   query:async(sql,args=[])=>{
    const result=await postgresConnection.unsafe(sql,args.map(value=>{
     if(typeof value==='string'&&/^[\[{]/.test(value)){try{return postgresClient.json(JSON.parse(value));}catch{}}
     return value;
    }));
    const bigintColumns=new Set((result.columns||[]).filter(column=>column.type===20).map(column=>column.name));
    return {rows:Array.from(result,row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[
     key,bigintColumns.has(key)&&typeof value==='string'?Number(value):value,
    ])))};
   },
   close:async()=>{postgresConnection.release();await postgresClient.end();},
  };
 }else db=new PGlite({extensions:{pg_trgm,pgcrypto}});
 const applied=[];
 const apply=async path=>{
  const sql=await read(path);
  try{await db.exec(sql);applied.push(path);}
  catch(error){const line=error.position?sql.slice(0,Number(error.position)).split('\n').length:null;throw new Error(`${path}${line?':'+line:''}: ${error.message}${error.where?' | '+error.where:''}`);}
 };
 try{
  if(isolatedUrl)await db.exec("do $$begin if not exists(select 1 from pg_roles where rolname='postgres') then create role postgres superuser; end if; end$$; set role postgres;");
  await apply('tests/helpers/supabase-local-platform.sql');
  await apply('supabase_schema.sql');
  await apply('supabase/bootstrap/commerce-relations.sql');
  // The historical demo-disable migration intentionally requires a real admin
  // before revocation. Supply only a synthetic fixture in this local database.
  await db.exec(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values('00000000-0000-0000-0000-000000000001','install-admin@example.test','{"company_name":"Local install fixture"}',now());
   update members set is_admin=true,status='approved' where email='install-admin@example.test';`);
  const migrations=(await fs.readdir(new URL('supabase/migrations/',root))).filter(name=>name.endsWith('.sql')).sort();
  for(const migration of migrations)await apply('supabase/migrations/'+migration);
  assert.equal((await db.query('select payment_integrity_version() as version')).rows[0].version,1);
  assert.match((await db.query("select pg_get_functiondef('public._affiliate_base_place_order(jsonb,jsonb,text,text,text,text,numeric,text)'::regprocedure) source")).rows[0].source,/encode\(public\.gen_random_bytes\(8\),/);
  for(const relation of ['cart_items','reviews','paypal_refunds','paypal_disputes','payment_reconciliation_events','commercial_rfqs','commercial_quotations','supply_condition_records','order_shipments','order_return_cases','product_review_records']){
   assert.ok((await db.query('select to_regclass($1) as relation',[relation])).rows[0].relation,relation);
  }
  assert.equal((await db.query("select has_function_privilege('anon','public.increment_room_unread(uuid)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.apply_paypal_webhook_event(jsonb,jsonb)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('service_role','public.affiliate_session_is_revoked(text)','execute') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.affiliate_session_is_revoked(text)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('service_role','public.claim_affiliate_outbox(integer)','execute') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.claim_affiliate_outbox(integer)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.finish_affiliate_outbox(bigint)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_column_privilege('authenticated','public.notifications','read','update') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_table_privilege('authenticated','public.notifications','select') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_column_privilege('authenticated','public.notifications','type','update') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.affiliate_partner_report(integer)','execute') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_function_privilege('anon','public.affiliate_partner_report(integer)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.admin_set_affiliate_product_rule(bigint,boolean,integer,text)','execute') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.admin_set_affiliate_product_rules(bigint[],boolean,integer,text)','execute') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.affiliate_lock_partner_for_risk_flag()','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_table_privilege('authenticated','public.members','select') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_column_privilege('service_role','public.members','auth_id','select') allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_column_privilege('service_role','public.fx_rates','rate_jpy','select') allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_column_privilege('authenticated','public.sd_product_changes','acknowledged','update') allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_column_privilege('authenticated','public.sd_product_changes','new_value','update') allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_table_privilege('authenticated','public.orders','select') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_table_privilege('authenticated','public.order_items','select') as allowed")).rows[0].allowed,true);
  const buyer='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003',pending='00000000-0000-0000-0000-000000000004',admin='00000000-0000-0000-0000-000000000001';
  const as=async(uid,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role',$2,false)",[uid??'',role]);await db.exec('set role '+role);};
  await db.query(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,'buyer@example.test','{"company_name":"Fixture importer"}',now()),($2,'other@example.test','{"company_name":"Other fixture"}',now()),($3,'pending@example.test','{}',now())`,[buyer,other,pending]);
  for(const uid of [buyer,other]){
   const path=uid+'/synthetic-certificate.pdf';
   await db.query("insert into storage.objects(bucket_id,name) values('business-certificates',$1)",[path]);
   await as(uid);
   await db.query('select save_member_application($1,true,$2)',[JSON.stringify({companyName:uid===buyer?'Fixture importer':'Other fixture',representative:'Synthetic representative',businessCountry:'KR',businessNumber:'1234567890',phone:'+821000000000',address:'Local test address',certificatePath:path}),JSON.stringify({terms:true,privacy:true,marketing:false,version:'2026-10-01'})]);
   await as(admin);await db.query("update members set status='approved' where auth_id=$1",[uid]);
   await db.exec('reset role');
  }
  await as(buyer);
  assert.deepEqual((await db.query('select auth_id from members order by email')).rows.map(row=>row.auth_id),[buyer]);
  assert.equal((await db.query('select count(*)::int n from sd_product_changes')).rows[0].n,0);
  await as(admin);
  assert.equal((await db.query('select count(*)::int n from members')).rows[0].n,4);
  await as(other);
  assert.equal((await db.query('select auth_id from members where auth_id=$1',[buyer])).rows.length,0);
  await db.exec('reset role');
  await db.query("insert into notifications(member_id,type) select id,'member_approved' from members where auth_id in ($1,$2)",[buyer,other]);
  await as(buyer);
  assert.equal((await db.query('select id from notifications')).rows.length,1,'notification SELECT remains scoped to its recipient');
  assert.equal((await db.query('select n.id from notifications n join members m on m.id=n.member_id where m.auth_id=$1',[other])).rows.length,0);
  await as(admin);
  assert.equal((await db.query('select id from notifications')).rows.length,2,'staff can read both synthetic notices');
  await db.exec('reset role');

  await db.exec(`insert into products(id,name,name_en,name_en_status,brand,wholesale_price,original_price,stock,status,set_options) values(900001,'Local fixture product','Local fixture product','human_approved','Fixture',100,200,100,'active','[{"id":"S","unitsPerSet":2,"wholesalePrice":100,"sourcePrice":50}]'),(900002,'Inactive fixture','Inactive fixture','human_approved','Fixture',100,200,0,'inactive','[]');`);
  await db.exec(`update affiliate_program_settings set program_public=true,applications_open=true,link_creation_enabled=true,policy_version='pilot-1' where id;
    insert into affiliate_product_rules(product_id,eligible,direct_rate_bps,policy_version,reason,actor_id)
    values(900001,true,200,'pilot-1','Synthetic eligible catalog fixture','00000000-0000-0000-0000-000000000001');`);
  await as(pending);
  const affiliateApplication=(await db.query(`select submit_affiliate_application(
    'business','JP','en','Pending Buyer','pending@example.test','Local Business',
    '[{"type":"website","url":"https://example.test/creator"}]'::jsonb,'application-2026-12-12') as id`)).rows[0].id;
  await as(admin);
  const releasePolicies=await approveSyntheticAffiliatePolicies(db,as,admin,other);
  await as(admin);
  await assert.rejects(db.query("select admin_review_affiliate_release_policy($1,'approved','Self approval forbidden')",[releasePolicies.country]),/POLICY_SECOND_ADMIN_REQUIRED/);
  await as(admin);
  const affiliateApproval=(await db.query("select review_affiliate_application($1,'approved','Local synthetic review') as result",[affiliateApplication])).rows[0].result;
  assert.equal(affiliateApproval.status,'approved');
  await clearSyntheticPartner(db,as,affiliateApproval.partner_id,releasePolicies.country,admin,other);
  await db.exec('reset role');
  await db.exec("alter table affiliate_commission_ledger alter column created_at set default (date_trunc('month',now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo' - interval '1 second')");
  await as(pending);
  await assert.rejects(db.query("select affiliate_search_products(null,null,null,null,'newest',24,0)"),/CURRENT_TERMS_REQUIRED/);
  // Historical product-only fixture has its own pilot agreement.
  await db.exec('reset role');
  await db.query("insert into affiliate_terms_acceptances(auth_user_id,terms_version,source) values($1,'pilot-1','renewal')",[pending]);
  await as(pending);
  const marketplace=(await db.query("select affiliate_search_products(null,null,null,null,'newest',24,0) as result")).rows[0].result;
  assert.equal(marketplace.total,1);
  assert.equal(marketplace.items[0].direct_rate_bps,200);
  assert.equal(marketplace.items[0].product.id,900001);
  assert.equal(Object.hasOwn(marketplace.items[0].product,'wholesale_price'),false);
  assert.equal(Object.hasOwn(marketplace.items[0].product,'original_price'),false);
  const affiliateIdempotencyKey='fixture-link-request-0001';
  const firstAffiliateLink=(await db.query("select create_affiliate_product_link(900001,'website',null,$1) as result",[affiliateIdempotencyKey])).rows[0].result;
  const retriedAffiliateLink=(await db.query("select create_affiliate_product_link(900001,'website',null,$1) as result",[affiliateIdempotencyKey])).rows[0].result;
  assert.match(firstAffiliateLink.code,/^[A-Za-z0-9_-]{16}$/);
  assert.equal(firstAffiliateLink.id,retriedAffiliateLink.id);
  assert.equal(retriedAffiliateLink.reused,true);
  assert.equal((await db.query('select count(*)::int n from affiliate_links where partner_id=$1',[affiliateApproval.partner_id])).rows[0].n,1);
  assert.equal((await db.query("select set_affiliate_link_status($1,'disabled') as status",[firstAffiliateLink.id])).rows[0].status,'disabled');
  assert.equal((await db.query("select set_affiliate_link_status($1,'active') as status",[firstAffiliateLink.id])).rows[0].status,'active');
  await as(other);
  await assert.rejects(db.query("select create_affiliate_product_link(900001,null,null,'other-link-request-0001')"),/ACTIVE_PARTNER_REQUIRED/);
  await as(admin);
  await db.exec('reset role');
  await db.exec('update affiliate_program_settings set link_creation_enabled=false where id');
  await as(pending);
  await assert.rejects(db.query("select affiliate_search_products(null,null,null,null,'newest',24,0)"),/AFFILIATE_MARKETPLACE_CLOSED/);
  await db.exec('reset role');
  await db.exec('update affiliate_program_settings set applications_open=false,link_creation_enabled=false,attribution_enabled=true,direct_commission_enabled=true where id');
  const rpc=async(name,body)=>(await db.query(`select ${name}($1::jsonb) as result`,[JSON.stringify(body)])).rows[0].result;
  const rfq=async(actor,body)=>{await as(actor);return rpc('commercial_rfq_api',body);};
  const shipping={company:'Fixture importer',recipient:'Fixture buyer',phone:'+821000000000',addressLine1:'1 Test Street',city:'Seoul',zipCode:'12345',countryCode:'KR',country:'South Korea'};
  for(const uid of [pending,buyer,other]){
   await as(uid);const prices=(await db.query('select set_options from product_prices_approved where id=900001')).rows;
   assert.equal(prices.length,uid===pending?0:1);
   if(prices.length)assert.equal(prices[0].set_options[0].sourcePrice,undefined);
  }
  await as(null,'anon');await assert.rejects(db.query('select * from products'),/permission denied/);
  await as(pending);await assert.rejects(rpc('commercial_rfq_api',{action:'request',key:crypto.randomUUID(),destination:'KR',items:[{product_id:900001,quantity:2,set_option_id:'S'}]}),/RFQ_MEMBER_NOT_APPROVED/);
  const request=await rfq(buyer,{action:'request',key:crypto.randomUUID(),destination:'KR',items:[{product_id:900001,quantity:2,set_option_id:'S'}]});
  const terms={currency:'JPY',payment_method:'bank_transfer',import_duties_responsibility:'Synthetic importer duty responsibility',insurance_terms:'Synthetic agreed insurance terms',freight_amount:600,tax_amount:0,incoterm:'FCA',incoterm_version:'2020',named_place:'Local test warehouse',exporter:'Fixture exporter',importer:'Fixture importer',payment_terms:'Fixture bank transfer terms',lead_time:'Fixture supplier confirmation',checks:Object.fromEntries(['supply','freight','regulatory','tax','payment'].map(k=>[k,{confirmed:true,evidence:'Local synthetic fixture evidence '+k}]))};
  const draft=await rfq(admin,{action:'draft',rfq_id:request.rfq_id,expected_revision:0,prices:[{product_id:900001,set_option_id:'S',unit_price:1200,supply_reference:'Local synthetic supplier confirmation'}],terms,expires_at:new Date(Date.now()+3600000).toISOString()});
  await as(admin);
  const validity={checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString()};
  const supplyInput={product_id:900001,set_option_id:'S',expected_revision:0,status:'confirmed',evidence_reference:'Synthetic staff observation',...validity};
  const availability=await rpc('supply_evidence_api',{...supplyInput,action:'save_availability',key:crypto.randomUUID(),source_key:'local-count',data:{basis:'physical',available_quantity:20,observed_quantity:20}});
  await rpc('supply_evidence_api',{...supplyInput,action:'save_rule',key:crypto.randomUUID(),data:{minimum_order_units:1,order_multiple:1,case_pack_base_units:2}});
  await rpc('supply_evidence_api',{action:'bind_quotation',key:crypto.randomUUID(),quotation_id:draft.quotation_id,expected_revision:1,product_id:900001,set_option_id:'S',evidence_id:availability.record_id});
  await rpc('product_review_api',{action:'save',product_id:900001,kind:'clearance',destination:'KR',transport_mode:'air',expected_revision:0,request_key:crypto.randomUUID(),...validity,body:{export_status:'VERIFIED',import_status:'VERIFIED',carriage_status:'VERIFIED',carrier:'Fixture carrier',export_evidence:'Synthetic export document',import_evidence:'Synthetic import review',carriage_evidence:'Synthetic carrier acceptance'}});
  await rpc('product_review_api',{action:'bind_quotation',quotation_id:draft.quotation_id,transport_mode:'air',carrier:'Fixture carrier'});
  await rfq(admin,{action:'issue',rfq_id:request.rfq_id,quotation_id:draft.quotation_id});
  assert.equal((await rfq(other,{action:'snapshot',rfq_id:request.rfq_id})).rfqs.length,0);
  await rfq(buyer,{action:'accept',rfq_id:request.rfq_id,quotation_id:draft.quotation_id});
  const convert=async()=>(await db.query('select convert_commercial_rfq($1,$2) as result',[draft.quotation_id,JSON.stringify(shipping)])).rows[0].result;
  const wire=await convert();assert.equal(wire.total,3000);assert.equal((await convert()).order_id,wire.order_id);
  await as(other);assert.equal((await db.query('select id from orders where id=$1',[wire.order_id])).rows.length,0);
  await assert.rejects(db.query('select record_wire_payment($1,$2,3000,$3)',[wire.order_id,'FAKE-BUYER-WIRE','JPY']),/FORBIDDEN/);
  await as(admin);const receipt=(await db.query('select record_wire_payment($1,$2,3000,$3,now(),0,0) as result',[wire.order_id,'SYNTHETIC-WIRE-RECEIPT','JPY'])).rows[0].result;assert.equal(receipt.accepted,true);
  const frozenReview=(await db.query('select product_review_snapshot s from orders where id=$1',[wire.order_id])).rows[0].s;
  assert.equal(frozenReview.records[0].body.import_status,'VERIFIED');assert.doesNotMatch(JSON.stringify(frozenReview),/Synthetic import review|actor_id/);
  const itemId=(await db.query('select id from order_items where order_id=$1',[wire.order_id])).rows[0].id;
  const fulfil=body=>rpc('order_fulfilment_api',{order_id:wire.order_id,request_key:crypto.randomUUID(),...body});
  const checks=Object.fromEntries(['allocation','export_review','packing'].map(key=>[key,{confirmed:true,reference:'Synthetic physical review '+key}]));
  const dispatch=revision=>fulfil({action:'ship',expected_revision:revision,carrier:'Fixture carrier',tracking_number:'SYNTHETIC-'+revision,transport_mode:'air',shipped_at:new Date().toISOString(),checks,lines:[{order_item_id:itemId,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic allocation document'}]});
  await dispatch(0);assert.equal((await db.query('select status from orders where id=$1',[wire.order_id])).rows[0].status,'processing');
  await assert.rejects(db.query('select admin_update_order($1,$2,$3,$4,$5)',[wire.order_id,'shipped','processing','Fixture carrier','BYPASS']),/FULFILMENT_/);
  await dispatch(1);assert.equal((await db.query('select status from orders where id=$1',[wire.order_id])).rows[0].status,'shipped');

  const trade=async actorBody=>rpc('commercial_trade_document_api',actorBody);
  const emptyDocument=await trade({action:'draft',order_id:wire.order_id,kind:'commercial_invoice',expected_revision:0,document_number:'SYNTHETIC-CI-1',data:{}});
  await assert.rejects(trade({action:'issue',document_id:emptyDocument.document_id}),/TRADE_FIELD_PENDING/);
  const documentData={issue_date:'2026-10-19',shipment_reference:'SYNTHETIC-SHIPMENT',shipment_date:'2026-10-19',issuer:{legal_name:'Fixture exporter',address:'Synthetic test warehouse',country_code:'JP',registration_number:'SYNTHETIC-ONLY'},consignee:{legal_name:'Fixture importer',address:'1 Test Street Seoul',country_code:'KR'},review:{confirmed:true,evidence:'Synthetic fixture review; no actual trade document'},lines:[{product_id:900001,set_option_id:'S',hs_code:'000000',country_of_origin:'JP',classification_evidence:'Synthetic fixture, not an actual HS classification',origin_evidence:'Synthetic fixture, not an origin claim',weight_evidence:'Synthetic measured weight fixture',packaging_evidence:'Synthetic packing fixture',net_weight_kg:1,gross_weight_kg:1.2,cartons:1}]};
  const document=await trade({action:'draft',order_id:wire.order_id,kind:'commercial_invoice',expected_revision:1,document_number:'SYNTHETIC-CI-2',data:documentData});
  await trade({action:'issue',document_id:document.document_id});
  await as(buyer);assert.equal((await trade({action:'snapshot',order_id:wire.order_id})).documents.length,1);
  await as(other);assert.equal((await trade({action:'snapshot',order_id:wire.order_id})).documents.length,0);
  await as(null,'service_role');await assert.rejects(db.query('select bind_paypal_order($1,$2)',[wire.order_id,'PP-DO-NOT-CHANGE-WIRE']),/PAYPAL_PAYMENT_METHOD_REQUIRED/);
  await as(buyer);
  const placed=(await db.query("select place_order($1,$2,'paypal',null,null,'JPY',null,$3) as result",[JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'integration-paypal-key'])).rows[0].result;
  assert.equal(placed.charge_amount,100);
  const repeated=(await db.query("select place_order($1,$2,'paypal',null,null,'JPY',null,$3) as result",[JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'integration-paypal-key'])).rows[0].result;assert.equal(repeated.order_id,placed.order_id);
  const pp='PP-INTEGRATION';const cap='CAP-INTEGRATION';
  const fakeProvider={id:pp,purchase_units:[{custom_id:placed.order_id,payments:{captures:[{id:cap,status:'COMPLETED',amount:{value:'100',currency_code:'JPY'}}]}}]};
  const verified=verifyCapture(fakeProvider,{amount:placed.charge_amount,currency:placed.charge_currency,orderId:placed.order_id});assert.equal(verified.ok,true);
  await as(null,'service_role');await db.query('select bind_paypal_order($1,$2)',[placed.order_id,pp]);await db.query('select begin_paypal_capture($1,$2)',[placed.order_id,pp]);
  const completion={id:'WH-INTEGRATION-PAID',event_type:'PAYMENT.CAPTURE.COMPLETED',resource:{id:cap,custom_id:placed.order_id,amount:{value:'100',currency_code:'JPY'},supplementary_data:{related_ids:{order_id:pp}}}};
  const applyEvent=async event=>(await db.query('select apply_paypal_webhook_event($1,$2) as result',[JSON.stringify(event),JSON.stringify(interpretEvent(event))])).rows[0].result;
  assert.equal((await applyEvent(completion)).outcome,'paid');assert.equal((await applyEvent(completion)).duplicate,true);
  await as(other);assert.equal((await db.query('select id from orders where id=$1',[placed.order_id])).rows.length,0);assert.equal((await db.query('select order_id from order_items where order_id=$1',[placed.order_id])).rows.length,0);
  await assert.rejects(db.query('select mark_order_paid($1,$2,100,$3)',[placed.order_id,cap,'JPY']),/permission denied/);
  await as(buyer);const item=(await db.query('select set_option from order_items where order_id=$1',[placed.order_id])).rows[0];assert.equal(item.set_option.sourcePrice,undefined);assert.equal(item.set_option.wholesalePrice,100);
  const refund=(id,amount)=>({id:'WH-'+id,event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{id,status:'COMPLETED',amount:{value:String(amount),currency_code:'JPY'},links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/'+cap}]}});
  await as(null,'service_role');assert.equal((await applyEvent(refund('INTEGRATION-R1',1))).outcome,'partially_refunded');
  await as(admin);await assert.rejects(db.query('select admin_update_order($1,$2,$3,$4,$5)',[placed.order_id,'shipped','processing','Fixture carrier','DO-NOT-SHIP']),/PAYMENT_REVIEW_REQUIRED/);
  await assert.rejects(db.query("update orders set payment_review_required=false,status='shipped' where id=$1",[placed.order_id]),/SETTLEMENT_SERVICE_REQUIRED/);
  // Fulfilment review: verify partial refund set payment_review_required, then close it
  const partialReview=(await db.query('select payment_review_required,payment_error,refunded_amount from orders where id=$1',[placed.order_id])).rows[0];
  assert.equal(partialReview.payment_review_required,true);
  assert.equal(partialReview.payment_error,'PayPal refund requires fulfilment review');
  assert.equal(partialReview.refunded_amount,'1');
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,null,'Missing disposition must fail closed')",[placed.order_id]),/INVALID_DISPOSITION/);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'delivery_confirmed','A refund is not a delivery confirmation')",[placed.order_id]),/DISPOSITION_PAYMENT_MISMATCH/);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'full_refund_verified','A partial refund is not a full refund')",[placed.order_id]),/DISPOSITION_PAYMENT_MISMATCH/);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','The remaining order has no delivery evidence')",[placed.order_id]),/FULFILMENT_DELIVERY_EVIDENCE_REQUIRED/);
  const partialStillHeld=(await db.query('select payment_review_required from orders where id=$1',[placed.order_id])).rows[0];
  assert.equal(partialStillHeld.payment_review_required,true);
  // Verified partial refunds can resume physical fulfilment while the review
  // still blocks commission/payout. No direct scalar shipping bypass exists.
  const partialItem=(await db.query('select id from order_items where order_id=$1',[placed.order_id])).rows[0].id;
  const partialFulfil=body=>rpc('order_fulfilment_api',{order_id:placed.order_id,request_key:crypto.randomUUID(),...body});
  const partialShipment=await partialFulfil({action:'ship',expected_revision:0,carrier:'Fixture carrier',tracking_number:'SYNTHETIC-PARTIAL-REFUND-SHIP',transport_mode:'air',shipped_at:new Date().toISOString(),checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Verified partial-refund fixture '+k}])),lines:[{order_item_id:partialItem,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic unrefunded remainder allocation'}]});
  assert.equal((await db.query('select payment_review_required from orders where id=$1',[placed.order_id])).rows[0].payment_review_required,true);
  await partialFulfil({action:'delivery',expected_revision:1,shipment_id:partialShipment.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic unrefunded remainder delivered'});
  assert.equal((await db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Refund verified and remaining goods delivered') as result",[placed.order_id])).rows[0].result.ok,true);
  await as(null,'service_role');assert.equal((await applyEvent(refund('INTEGRATION-R2',99))).outcome,'refunded');
  const beforeDump=(await db.query('select stock from products where id=900001')).rows[0].stock;assert.equal(beforeDump,94);
  if(!isolatedUrl){await db.exec('reset role');const dump=await db.dumpDataDir('gzip');await db.close();
   db=new PGlite({extensions:{pg_trgm,pgcrypto},loadDataDir:dump});}
  await as(null,'service_role');assert.equal((await applyEvent(refund('INTEGRATION-R2',99))).duplicate,true);assert.equal((await db.query('select stock from products where id=900001')).rows[0].stock,beforeDump);
  await assert.rejects(db.query('select mark_order_paid($1,$2,100,$3)',[placed.order_id,cap,'JPY']),/PAYMENT_RECONCILIATION_REQUIRED/);
  await as(other);assert.equal((await db.query('select id from orders where id=$1',[placed.order_id])).rows.length,0);await assert.rejects(db.query('select * from paypal_refunds'),/permission denied/);
  await as(buyer);const restored=(await db.query('select status,payment_status,refunded_amount from orders where id=$1',[placed.order_id])).rows[0];assert.deepEqual(restored,{status:'shipped',payment_status:'refunded',refunded_amount:'100'});
  await as(admin);
  const wireRestore=(await db.query('select paid_amount,status,payment_status,(select sum(l.base_units) from order_shipment_lines l join order_shipments s on s.id=l.shipment_id where s.order_id=o.id) shipped_units from orders o where id=$1',[wire.order_id])).rows[0];
  assert.equal(wireRestore.status,'shipped');assert.equal(wireRestore.payment_status,'paid');assert.equal(Number(wireRestore.paid_amount),3000);assert.equal(Number(wireRestore.shipped_units),4);
  await verifyHybridOrders({db,as,buyer,admin,other,shipping,terms});
  await verifyProcurementPilot({db,as,buyer,admin,other,shipping,terms});
  await verifyCatalogNormalization({db,as,buyer,admin,other,shipping});
  await db.exec('reset role');
  await db.exec('update affiliate_program_settings set attribution_enabled=true,direct_commission_enabled=true,link_creation_enabled=true where id');
  const clickSessionHash='a'.repeat(64);
  const recordedClick=(await db.query('select affiliate_record_qualified_click($1,$2::bytea) as result',[firstAffiliateLink.code,Buffer.from(clickSessionHash,'hex')])).rows[0].result;
  assert.equal(recordedClick.trackable,true);
  const repeatedClick=(await db.query('select affiliate_record_qualified_click($1,$2::bytea) as result',[firstAffiliateLink.code,Buffer.from(clickSessionHash,'hex')])).rows[0].result;
  assert.equal(repeatedClick.event_id,recordedClick.event_id);
  assert.equal((await db.query("select count(*)::int n from affiliate_click_events where link_id=$1 and session_token_hash=decode($2,'hex') and event_kind='qualified'",[firstAffiliateLink.id,clickSessionHash])).rows[0].n,1);
  await db.exec(`update products set wholesale_price=10000,set_options='[{"id":"S","unitsPerSet":2,"wholesalePrice":10000,"sourcePrice":5000}]' where id=900001`);
  // Policy suspension after a qualified click preserves ordinary checkout and
  // must not poison the retry queue with an expected attribution refusal.
  await db.exec('begin');
  await db.query("update affiliate_partner_clearances set status='suspended' where partner_id=$1",[affiliateApproval.partner_id]);
  await as(buyer);
  const policyBlockedOrder=(await db.query("select place_order_with_affiliate($1,$2,'bank_transfer',null,null,'JPY',null,$3,$4) as result",[
    JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'affiliate-policy-blocked-checkout',clickSessionHash,
  ])).rows[0].result;
  assert.ok(policyBlockedOrder.order_id);assert.equal(policyBlockedOrder.affiliate_attributed,undefined);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from affiliate_outbox where aggregate_id=$1',[policyBlockedOrder.order_id])).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from affiliate_order_attributions where order_id=$1',[policyBlockedOrder.order_id])).rows[0].n,0);
  // Unexpected snapshot errors receive one durable manual review, without
  // manufacturing an attribution or using a newer rate.
  const snapshotReview=(await db.query(`insert into affiliate_outbox(event_key,event_type,aggregate_id,payload,status)
    values('snapshot-review:fixture','order_attribution_recovery',$1,$2,'processing') returning id`,
    [policyBlockedOrder.order_id,JSON.stringify({partner_id:affiliateApproval.partner_id})])).rows[0];
  await as(null,'service_role');
  assert.equal((await db.query('select finish_affiliate_outbox($1) result',[snapshotReview.id])).rows[0].result.ok,true);
  assert.equal((await db.query('select finish_affiliate_outbox($1) result',[snapshotReview.id])).rows[0].result.duplicate,true);
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_risk_flags where source_event='snapshot-review:fixture' and reason_code='attribution_snapshot_review'")).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from affiliate_order_attributions where order_id=$1',[policyBlockedOrder.order_id])).rows[0].n,0);
  const refundedSnapshot=(await db.query(`insert into affiliate_outbox(event_key,event_type,aggregate_id,payload,status)
    values('snapshot-refunded:fixture','order_attribution_recovery',$1,'{}','processing') returning id`,[placed.order_id])).rows[0];
  await as(null,'service_role');
  assert.equal((await db.query('select finish_affiliate_outbox($1) result',[refundedSnapshot.id])).rows[0].result.ok,true);
  await db.exec('reset role');
  assert.equal((await db.query("select new_value->>'resolution' resolution from affiliate_audit_log where entity_id=$1 and action='attribution_recovery_reviewed'",[placed.order_id])).rows[0].resolution,'fully_refunded_without_attribution');
  assert.equal((await db.query("select count(*)::int n from affiliate_risk_flags where source_event='snapshot-refunded:fixture'")).rows[0].n,0);
  await db.exec('rollback');
  await as(buyer);
  const referredOrder=(await db.query("select place_order_with_affiliate($1,$2,'bank_transfer',null,null,'JPY',null,$3,$4) as result",[
    JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'affiliate-golden-path-order',clickSessionHash,
  ])).rows[0].result;
  assert.equal(referredOrder.affiliate_attributed,true);
  await as(buyer);
  assert.equal((await db.query('select id from orders where id=$1',[referredOrder.order_id])).rows.length,1);
  assert.equal((await db.query('select id from order_items where order_id=$1',[referredOrder.order_id])).rows.length,1);
  await as(other);
  assert.equal((await db.query('select id from orders where id=$1',[referredOrder.order_id])).rows.length,0);
  assert.equal((await db.query('select id from order_items where order_id=$1',[referredOrder.order_id])).rows.length,0);
  await as(admin);
  assert.equal((await db.query('select id from orders where id=$1',[referredOrder.order_id])).rows.length,1);
  assert.equal((await db.query('select id from order_items where order_id=$1',[referredOrder.order_id])).rows.length,1);
  await as(null,'service_role');
  const frozenAttribution=(await db.query(`select a.policy_version,a.attribution_model,a.currency,a.partner_id,l.product_id,l.eligible_net_minor,l.direct_rate_bps
    from affiliate_order_attributions a join affiliate_order_lines l on l.attribution_id=a.id where a.order_id=$1`,[referredOrder.order_id])).rows[0];
  assert.deepEqual(frozenAttribution,{policy_version:'pilot-1',attribution_model:'last_eligible_click',currency:'JPY',partner_id:affiliateApproval.partner_id,product_id:900001,eligible_net_minor:10000,direct_rate_bps:200});
  await as(buyer);
  const replayedAttribution=(await db.query("select place_order_with_affiliate($1,$2,'bank_transfer',null,null,'JPY',null,$3,$4) as result",[
    JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'affiliate-golden-path-order','b'.repeat(64),
  ])).rows[0].result;
  assert.equal(replayedAttribution.order_id,referredOrder.order_id);
  await as(null,'service_role');
  assert.equal((await db.query('select count(*)::int n from affiliate_order_attributions where order_id=$1',[referredOrder.order_id])).rows[0].n,1);
  await as(null,'service_role');
  assert.equal((await db.query('select affiliate_revoke_session($1)',[clickSessionHash])).rows[0].affiliate_revoke_session,true);
  assert.equal((await db.query('select affiliate_session_is_revoked($1)',[clickSessionHash])).rows[0].affiliate_session_is_revoked,true);
  await as(other);
  await assert.rejects(db.query('select affiliate_session_is_revoked($1)',[clickSessionHash]),/permission denied/);
  await as(buyer);
  const revokedSessionOrder=(await db.query("select place_order_with_affiliate($1,$2,'bank_transfer',null,null,'JPY',null,$3,$4) as result",[
    JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'affiliate-revoked-session-order',clickSessionHash,
  ])).rows[0].result;
  assert.equal(revokedSessionOrder.affiliate_attributed,undefined);
  await as(null,'service_role');
  await as(admin);
  const affiliatePayment=(await db.query("select record_wire_payment($1,$2,10000,'JPY',now(),0,0) as result",[referredOrder.order_id,'SYNTHETIC-AFFILIATE-WIRE'])).rows[0].result;
  assert.equal(affiliatePayment.accepted,true);
  await as(null,'service_role');
  const affiliateLedger=(await db.query("select transaction_type,commission_status,amount_minor,currency from affiliate_commission_ledger where idempotency_key='affiliate-accrual:'||(select l.id::text from affiliate_order_attributions a join affiliate_order_lines l on l.attribution_id=a.id where a.order_id=$1)",[referredOrder.order_id])).rows[0];
  assert.deepEqual(affiliateLedger,{transaction_type:'accrual',commission_status:'pending',amount_minor:200,currency:'JPY'});
  await as(pending);
  const partnerReport=(await db.query('select affiliate_partner_report(30) as report')).rows[0].report;
  assert.equal(partnerReport.kpis.estimated_minor,200);
  assert.equal(partnerReport.kpis.referred_sales_minor,10000);
  assert.equal(partnerReport.kpis.qualified_clicks,1);
  assert.equal(partnerReport.links[0].code,firstAffiliateLink.code);
  assert.equal(JSON.stringify(partnerReport).includes('buyer@example.test'),false);
  await as(other);
  await assert.rejects(db.query('select affiliate_partner_report(30)'),/ACTIVE_PARTNER_REQUIRED/);
  const paypalClickHash='c'.repeat(64);
  await as(null,'service_role');
  assert.equal((await db.query('select affiliate_record_qualified_click($1,$2::bytea) as result',[firstAffiliateLink.code,Buffer.from(paypalClickHash,'hex')])).rows[0].result.trackable,true);
  await as(buyer);
  const paypalAffiliateOrder=(await db.query("select place_order_with_affiliate($1,$2,'paypal',null,null,'JPY',null,$3,$4) as result",[
    JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping),'affiliate-paypal-golden-order',paypalClickHash,
  ])).rows[0].result;
  assert.equal(paypalAffiliateOrder.affiliate_attributed,true);
  const paypalAffiliateAmount=Number((await db.query('select total from orders where id=$1',[paypalAffiliateOrder.order_id])).rows[0].total);
  const paypalAffiliateProviderOrder='PP-AFFILIATE-GOLDEN',paypalAffiliateCapture='CAP-AFFILIATE-GOLDEN';
  const paypalAffiliatePayload={id:paypalAffiliateProviderOrder,purchase_units:[{custom_id:paypalAffiliateOrder.order_id,payments:{captures:[{id:paypalAffiliateCapture,status:'COMPLETED',amount:{value:String(paypalAffiliateAmount),currency_code:'JPY'}}]}}]};
  assert.equal(verifyCapture(paypalAffiliatePayload,{amount:paypalAffiliateAmount,currency:'JPY',orderId:paypalAffiliateOrder.order_id}).ok,true);
  await as(null,'service_role');
  await db.query('select bind_paypal_order($1,$2)',[paypalAffiliateOrder.order_id,paypalAffiliateProviderOrder]);
  await db.query('select begin_paypal_capture($1,$2)',[paypalAffiliateOrder.order_id,paypalAffiliateProviderOrder]);
  const affiliateCaptureEvent={id:'WH-AFFILIATE-GOLDEN-PAID',event_type:'PAYMENT.CAPTURE.COMPLETED',resource:{id:paypalAffiliateCapture,custom_id:paypalAffiliateOrder.order_id,amount:{value:String(paypalAffiliateAmount),currency_code:'JPY'},supplementary_data:{related_ids:{order_id:paypalAffiliateProviderOrder}}}};
  assert.equal((await applyEvent(affiliateCaptureEvent)).outcome,'paid');
  assert.equal((await applyEvent(affiliateCaptureEvent)).duplicate,true);
  const paypalAffiliateLedger=(await db.query(`select l.transaction_type,l.commission_status,l.amount_minor,l.currency from affiliate_commission_ledger l
    join affiliate_order_lines ol on ol.id=l.order_line_id where ol.attribution_id=(select id from affiliate_order_attributions where order_id=$1)`,[paypalAffiliateOrder.order_id])).rows[0];
  assert.deepEqual(paypalAffiliateLedger,{transaction_type:'accrual',commission_status:'pending',amount_minor:200,currency:'JPY'});
  await as(pending);
  const paypalPartnerReport=(await db.query('select affiliate_partner_report(30) as report')).rows[0].report;
  assert.equal(paypalPartnerReport.kpis.estimated_minor,400);
  await as(other);
  await assert.rejects(db.query('select affiliate_partner_report(30)'),/ACTIVE_PARTNER_REQUIRED/);
  await as(null,'service_role');
  const paymentEvents=(await db.query('select * from claim_affiliate_outbox(10)')).rows.filter(event=>event.event_type==='affiliate_order_paid');
  assert.ok(paymentEvents.some(event=>event.aggregate_id===referredOrder.order_id));
  assert.ok(paymentEvents.some(event=>event.aggregate_id===paypalAffiliateOrder.order_id));
  for(const event of paymentEvents)assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[event.id])).rows[0].result.ok,true);
  await as(admin);
  await assert.rejects(db.query("select admin_set_affiliate_product_rule(900001,true,500,'Invalid rate')"),/check constraint|INVALID_PRODUCT_RULE/);
  assert.equal((await db.query("select admin_set_affiliate_product_rules(array[900002]::bigint[],false,300,'Synthetic audited bulk policy') as changed")).rows[0].changed,1);
  assert.deepEqual((await db.query('select eligible,direct_rate_bps from affiliate_product_rules where product_id=900002 order by id desc limit 1')).rows[0],{eligible:false,direct_rate_bps:300});
  assert.equal((await db.query("select admin_set_affiliate_partner_status($1,'suspended','Synthetic suspension validation') as result",[affiliateApproval.partner_id])).rows[0].result.status,'suspended');
  await db.query("select admin_set_affiliate_partner_status($1,'active','Synthetic reactivation validation')",[affiliateApproval.partner_id]);
  await as(null,'service_role');
  assert.equal((await db.query("select count(*)::int n from affiliate_outbox where event_key=$1",[`affiliate-paid:${referredOrder.order_id}`])).rows[0].n,1);
  // A pre-shipment attributed partial refund used to deadlock: closure needed
  // delivery while shipping rejected the review hold. Run the recovery as a
  // rollback-only fixture so later balance assertions retain their baseline.
  await db.exec('begin');
  await as(null,'service_role');
  await applyEvent({id:'WH-EARLY-PARTIAL',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{id:'EARLY-PARTIAL',status:'COMPLETED',amount:{value:'3000',currency_code:'JPY'},links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/'+paypalAffiliateCapture}]}});
  await db.exec('reset role');
  const earlyLine=(await db.query('select id,order_item_id from affiliate_order_lines where attribution_id=(select id from affiliate_order_attributions where order_id=$1)',[paypalAffiliateOrder.order_id])).rows[0];
  await as(admin);
  const earlyFulfil=body=>rpc('order_fulfilment_api',{order_id:paypalAffiliateOrder.order_id,request_key:crypto.randomUUID(),...body});
  const earlyShip={action:'ship',expected_revision:0,carrier:'Fixture carrier',tracking_number:'EARLY-PARTIAL-SHIP',transport_mode:'air',shipped_at:(await db.query('select now()::text as value')).rows[0].value,checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic early refund '+k}])),lines:[{order_item_id:earlyLine.order_item_id,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic remaining goods allocation'}]};
  await db.exec('savepoint early_rejection');
  await assert.rejects(earlyFulfil(earlyShip),/FULFILMENT_REVIEW_REQUIRED/);
  await db.exec('rollback to savepoint early_rejection');
  const earlyReview=(await db.query("select submit_affiliate_refund_allocation('EARLY-PARTIAL',$1,3000,'Synthetic pre-shipment partial refund invoice','admin_verified_invoice') as id",[earlyLine.id])).rows[0].id;
  await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[other]);
  await as(other);await db.query("select approve_affiliate_refund_allocation($1,'Independent synthetic pre-shipment refund approval')",[earlyReview]);
  await as(admin);
  assert.equal((await earlyFulfil({action:'snapshot'})).partial_refund_dispatch_allowed,true);
  const earlyShipment=await earlyFulfil(earlyShip);
  assert.equal((await db.query('select payment_review_required from orders where id=$1',[paypalAffiliateOrder.order_id])).rows[0].payment_review_required,true);
  await db.exec('savepoint early_delivery_rejection');
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Shipping is not proof of delivery')",[paypalAffiliateOrder.order_id]),/FULFILMENT_DELIVERY_EVIDENCE_REQUIRED/);
  await db.exec('rollback to savepoint early_delivery_rejection');
  await earlyFulfil({action:'delivery',expected_revision:1,shipment_id:earlyShipment.shipment_id,status:'delivered',event_at:(await db.query('select now()::text as value')).rows[0].value,evidence_reference:'Synthetic remaining goods delivery evidence'});
  assert.equal((await db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Independent refund approval and remaining goods delivery verified') as result",[paypalAffiliateOrder.order_id])).rows[0].result.ok,true);
  await as(null,'service_role');
  const lateRefund=(await db.query('select * from claim_affiliate_outbox(100)')).rows.find(e=>e.payload?.refund_id==='EARLY-PARTIAL');
  assert.ok(lateRefund);
  assert.equal((await db.query('select finish_affiliate_outbox($1) result',[lateRefund.id])).rows[0].result.allocation_already_reconciled,true);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from affiliate_risk_flags where source_event=$1',[lateRefund.event_key])).rows[0].n,0,'late outbox must not reopen an independently resolved refund hold');
  await as(null,'service_role');
  await applyEvent({id:'WH-EARLY-FULL',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{id:'EARLY-FULL',status:'COMPLETED',amount:{value:'7000',currency_code:'JPY'},links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/'+paypalAffiliateCapture}]}});
  await as(admin);
  const fullReview=(await db.query("select submit_affiliate_refund_allocation('EARLY-FULL',$1,7000,'Synthetic remaining principal refund','admin_verified_invoice') as id",[earlyLine.id])).rows[0].id;
  await as(other);await db.query("select approve_affiliate_refund_allocation($1,'Independent synthetic full refund reconciliation')",[fullReview]);
  await db.exec('reset role');
  await db.query("update affiliate_outbox set status='pending',available_at=now() where event_key=$1",['affiliate-paid:'+paypalAffiliateOrder.order_id]);
  await as(null,'service_role');
  const latePaid=(await db.query('select * from claim_affiliate_outbox(100)')).rows.find(e=>e.event_key==='affiliate-paid:'+paypalAffiliateOrder.order_id);
  assert.ok(latePaid);
  assert.equal((await db.query('select finish_affiliate_outbox($1) result',[latePaid.id])).rows[0].result.superseded_by_verified_refund,true);
  await db.exec('rollback');
  await as(null,'service_role');
  const affiliateItemId=(await db.query('select id from order_items where order_id=$1',[referredOrder.order_id])).rows[0].id;
  await db.exec('reset role');
  // Prior-month eligibility is represented by original fixture insert times,
  // never by rewriting immutable production ledger rows.
  await db.exec("alter table affiliate_commission_ledger alter column created_at set default (date_trunc('month',now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo' - interval '1 second')");
  await as(admin);
  const affiliateFulfil=body=>rpc('order_fulfilment_api',{order_id:referredOrder.order_id,request_key:crypto.randomUUID(),...body});
  await db.exec('reset role');
  assert.equal((await db.query('select commission_return_hold_days from affiliate_program_settings where id')).rows[0].commission_return_hold_days,null);
  assert.equal((await db.query("select count(*)::int n from affiliate_outbox where event_type='affiliate_commission_confirmation_due'")).rows[0].n,0);
  await as(admin);
  const affiliateShipment=await affiliateFulfil({action:'ship',expected_revision:0,carrier:'Fixture carrier',tracking_number:'SYNTHETIC-AFFILIATE-SHIP',transport_mode:'air',shipped_at:new Date().toISOString(),checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic fixture '+k}])),lines:[{order_item_id:affiliateItemId,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic affiliate allocation'}]});
  // Exercise the carrier exception with a configured hold, then restore the fixture.
  await db.exec('begin');
  await db.query("select affiliate_set_return_hold_days(0,'Synthetic delivery exception check')");
  await affiliateFulfil({action:'delivery',expected_revision:1,shipment_id:affiliateShipment.shipment_id,status:'delivery_exception',event_at:(await db.query('select now()::text as value')).rows[0].value,evidence_reference:'Synthetic carrier failed delivery'});
  await as(null,'service_role');
  assert.equal((await db.query('select affiliate_enqueue_due_confirmations() as count')).rows[0].count,0);
  await db.exec('rollback');
  await as(admin);
  await affiliateFulfil({action:'delivery',expected_revision:1,shipment_id:affiliateShipment.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic delivery evidence'});
  // No-refund delivery exceptions have a real closure path, but an unshipped
  // paid order must not be declared delivered or silently become payable.
  await db.exec('reset role');
  await db.query('update orders set payment_review_required=true where id=$1',[paypalAffiliateOrder.order_id]);
  await as(admin);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'delivery_confirmed','No delivery evidence exists')",[paypalAffiliateOrder.order_id]),/FULFILMENT_DELIVERY_EVIDENCE_REQUIRED/);
  assert.equal((await db.query('select payment_review_required from orders where id=$1',[paypalAffiliateOrder.order_id])).rows[0].payment_review_required,true);
  await db.exec('reset role');
  await db.query('update orders set payment_review_required=false where id=$1',[paypalAffiliateOrder.order_id]);
  await db.query('update orders set payment_review_required=true where id=$1',[referredOrder.order_id]);
  await as(pending);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'delivery_confirmed','Partner cannot clear its own review')",[referredOrder.order_id]),/ADMIN_REQUIRED/);
  await as(admin);
  assert.equal((await db.query("select admin_close_fulfilment_review($1,'delivery_confirmed','Carrier evidence confirms every allocated item delivered') as result",[referredOrder.order_id])).rows[0].result.ok,true);
  await as(null,'service_role');
  await db.query('select * from claim_affiliate_outbox(10)');
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_outbox where event_type='affiliate_commission_confirmation_due'")).rows[0].n,0);
  await as(admin);
  assert.equal((await db.query("select affiliate_set_return_hold_days(0,'Synthetic approved policy fixture') as days")).rows[0].days,0);
  await as(null,'service_role');
  await db.exec('begin');
  await as(admin);
  const shippedLine=(await db.query('select id from order_shipment_lines where shipment_id=$1',[affiliateShipment.shipment_id])).rows[0];
  await affiliateFulfil({action:'return_request',expected_revision:2,reason:'Synthetic open return review',lines:[{shipment_line_id:shippedLine.id,quantity:1}]});
  await as(null,'service_role');
  assert.equal((await db.query('select affiliate_enqueue_due_confirmations() as count')).rows[0].count,0);
  await db.exec('rollback');
  await as(null,'service_role');
  const claimedConfirmation=(await db.query('select * from claim_affiliate_outbox(10)')).rows.find(event=>event.event_type==='affiliate_commission_confirmation_due');
  assert.ok(claimedConfirmation);
  const confirmationResult=(await db.query('select finish_affiliate_outbox($1) as result',[claimedConfirmation.id])).rows[0].result;
  assert.equal(confirmationResult.ok,true,JSON.stringify(confirmationResult));
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_commission_ledger where transaction_type='confirmation' and amount_minor=200 and order_line_id=(select id from affiliate_order_lines where order_item_id=$1)",[affiliateItemId])).rows[0].n,1);
  await as(null,'service_role');
  await db.query(`insert into paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id)
    values('SYNTHETIC-AFFILIATE-REFUND',$1,'SYNTHETIC-CAPTURE',3000,'JPY','COMPLETED','SYNTHETIC-REFUND-EVENT')`,[referredOrder.order_id]);
  await db.query(`update orders set refunded_amount=3000,refund_currency='JPY',payment_review_required=true,payment_error='PayPal refund requires fulfilment review' where id=$1`,[referredOrder.order_id]);
  const refundOutbox=(await db.query('select * from claim_affiliate_outbox(10)')).rows.find(event=>event.event_type==='affiliate_refund_review');
  assert.ok(refundOutbox);
  assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[refundOutbox.id])).rows[0].result.ok,true);
  const refundLineId=(await db.query('select id from affiliate_order_lines where order_item_id=$1',[affiliateItemId])).rows[0].id;
  await as(admin);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Do not bypass refund allocation approval')",[referredOrder.order_id]),/REFUND_ALLOCATION_REVIEW_PENDING/);
  const refundReviewId=(await db.query("select submit_affiliate_refund_allocation('SYNTHETIC-AFFILIATE-REFUND',$1,3000,'Synthetic itemized refund evidence','provider_item_detail') as id",[refundLineId])).rows[0].id;
  await db.exec('reset role');
  await db.query("update members set is_admin=true where auth_id=$1",[other]);
  await as(other);
  const refundAdjustment=(await db.query("select approve_affiliate_refund_allocation($1,'Second-admin synthetic refund verification') as result",[refundReviewId])).rows[0].result;
  assert.deepEqual(refundAdjustment,{ok:true,duplicate:false,target_commission_minor:140,adjustment_minor:-60});
  assert.equal((await db.query("select approve_affiliate_refund_allocation($1,'Repeated synthetic event') as result",[refundReviewId])).rows[0].result.duplicate,true);
  await as(null,'service_role');
  assert.equal((await db.query("select sum(amount_minor)::int balance from affiliate_commission_ledger where order_line_id=$1 and transaction_type in ('accrual','adjustment','reversal')",[refundLineId])).rows[0].balance,140);
  await db.exec('reset role');
  const refundRiskId=(await db.query('select id from affiliate_risk_flags where source_event=$1',[refundOutbox.event_key])).rows[0].id;
  await as(admin);
  await db.query("select admin_review_affiliate_risk_flag($1,'cleared','Allocation verified in synthetic evidence review')",[refundRiskId]);
  // Fulfilment review: verify payment_review_required is set by refund, then close it
  const reviewRequired=(await db.query('select payment_review_required,payment_error from orders where id=$1',[referredOrder.order_id])).rows[0];
  assert.equal(reviewRequired.payment_review_required,true);
  assert.equal(reviewRequired.payment_error,'PayPal refund requires fulfilment review');
  // Exercise the same SELECT/RLS path as the hosted admin screen. A grant
  // without a SELECT policy silently hid all rows from the invoker view.
  const reviewSelection='id,order_id,payment_status,paid_amount,refunded_amount,refund_currency,payment_error,payment_review_required,created_at,paid_at,partner_id,link_id';
  const visibleReviews=(await db.query(`select ${reviewSelection} from affiliate_fulfilment_reviews where order_id=$1 order by created_at desc limit 100`,[referredOrder.order_id])).rows;
  assert.equal(visibleReviews.length,1,'staff must see an attributed refunded order under review');
  assert.equal(visibleReviews[0].id,referredOrder.order_id);
  assert.equal(Number(visibleReviews[0].refunded_amount),3000);
  assert.equal((await db.query('select order_id from affiliate_fulfilment_reviews where order_id=$1 order by id desc limit 100',[referredOrder.order_id])).rows.length,1,'older deployed clients may still sort by id');
  for(const nonAdmin of [buyer,pending]){
   await as(nonAdmin);
   assert.equal((await db.query('select order_id from affiliate_fulfilment_reviews where order_id=$1',[referredOrder.order_id])).rows.length,0,'buyers and partners must not read the staff review queue');
   assert.equal((await db.query('select order_id from affiliate_order_attributions where order_id=$1',[referredOrder.order_id])).rows.length,0,'direct attribution reads must remain staff-only');
  }
  await as(null,'anon');
  await assert.rejects(db.query('select order_id from affiliate_fulfilment_reviews'),/permission denied/);
  await as(admin);
  await assert.rejects(db.query("select admin_close_fulfilment_review($1,'full_refund_verified','Incorrect disposition must not clear the review')",[referredOrder.order_id]),/DISPOSITION_PAYMENT_MISMATCH/);
  const fulfilmentReview=(await db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Remaining items delivered, refund allocation approved, inventory verified') as result",[referredOrder.order_id])).rows[0].result;
  assert.equal(fulfilmentReview.ok,true);
  assert.equal(fulfilmentReview.disposition,'partial_refund_verified');
  const reviewCleared=(await db.query('select payment_review_required,payment_error from orders where id=$1',[referredOrder.order_id])).rows[0];
  assert.equal(reviewCleared.payment_review_required,false);
  assert.equal(reviewCleared.payment_error,null);
  const duplicateReview=(await db.query("select admin_close_fulfilment_review($1,'partial_refund_verified','Duplicate attempt') as result",[referredOrder.order_id])).rows[0].result;
  assert.equal(duplicateReview.duplicate,true);
  await db.exec('reset role');
  await db.exec(`update products set wholesale_price=50000,set_options='[{"id":"S","unitsPerSet":2,"wholesalePrice":50000,"sourcePrice":25000}]' where id=900001;
    update affiliate_program_settings set payout_requests_enabled=true where id`);
  await as(null,'service_role');
  const payoutClickHash='d'.repeat(64);
  assert.equal((await db.query('select affiliate_record_qualified_click($1,$2::bytea) as result',[firstAffiliateLink.code,Buffer.from(payoutClickHash,'hex')])).rows[0].result.trackable,true);
  await db.exec('reset role');
  await as(buyer);
  const payoutOrder=(await db.query("select place_order_with_affiliate($1,$2,'bank_transfer',null,null,'JPY',null,$3,$4) as result",[
    JSON.stringify([{product_id:900001,quantity:2,set_option_id:'S'}]),JSON.stringify(shipping),'affiliate-payout-order',payoutClickHash,
  ])).rows[0].result;
  assert.equal(payoutOrder.affiliate_attributed,true);
  const payoutItemId=(await db.query('select id from order_items where order_id=$1',[payoutOrder.order_id])).rows[0].id;
  const payoutAmount=Number((await db.query('select total from orders where id=$1',[payoutOrder.order_id])).rows[0].total);
  await as(admin);
  assert.equal((await db.query('select record_wire_payment($1,$2,$3,\'JPY\',now(),0,0) as result',[payoutOrder.order_id,'SYNTHETIC-PAYOUT-WIRE',payoutAmount])).rows[0].result.accepted,true);
  const payoutFulfil=body=>rpc('order_fulfilment_api',{order_id:payoutOrder.order_id,request_key:crypto.randomUUID(),...body});
  const payoutChecks=Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic payout fixture '+k}]));
  const payoutShipment=await payoutFulfil({action:'ship',expected_revision:0,carrier:'Fixture carrier',tracking_number:'SYNTHETIC-PAYOUT-SHIP-1',transport_mode:'air',shipped_at:new Date().toISOString(),checks:payoutChecks,lines:[{order_item_id:payoutItemId,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic affiliate split allocation 1'}]});
  await payoutFulfil({action:'delivery',expected_revision:1,shipment_id:payoutShipment.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic first split delivery evidence'});
  await as(null,'service_role');
  await db.query('select * from claim_affiliate_outbox(10)');
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_outbox where event_type='affiliate_commission_confirmation_due' and aggregate_id=$1",[payoutOrder.order_id])).rows[0].n,0);
  await as(admin);
  const payoutShipment2=await payoutFulfil({action:'ship',expected_revision:2,carrier:'Fixture carrier',tracking_number:'SYNTHETIC-PAYOUT-SHIP-2',transport_mode:'air',shipped_at:new Date().toISOString(),checks:payoutChecks,lines:[{order_item_id:payoutItemId,quantity:1,supply_evidence_id:availability.record_id,allocation_reference:'Synthetic affiliate split allocation 2'}]});
  await payoutFulfil({action:'delivery',expected_revision:3,shipment_id:payoutShipment2.shipment_id,status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic second split delivery evidence'});
  await as(null,'service_role');
  const payoutEvents=(await db.query('select * from claim_affiliate_outbox(10)')).rows;
  for (const event of payoutEvents) assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[event.id])).rows[0].result.ok,true);
  const periodStart=(await db.query("select (date_trunc('month',now() at time zone 'Asia/Tokyo')::date-interval '1 month')::date value")).rows[0].value;
  await as(pending);
  await db.exec('reset role');
  const paypalLine=(await db.query('select id from affiliate_order_lines where attribution_id=(select id from affiliate_order_attributions where order_id=$1)',[paypalAffiliateOrder.order_id])).rows[0].id;
  await db.exec('begin');
  await db.query("insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at) values($1,$2,'confirmation','confirmed',200,'JPY','qa-late-confirmation','qa','Confirmation after month end',now())",[affiliateApproval.partner_id,paypalLine]);
  await as(pending);
  const cutoffBalance=(await db.query('select affiliate_settlement_balance($1,$2) result',[affiliateApproval.partner_id,periodStart])).rows[0].result;
  assert.equal(cutoffBalance.eligible_minor,2140,'post-cutoff confirmation must carry forward');
  assert.equal(cutoffBalance.current_available_minor,2340);
  await db.exec('reset role');
  await db.query("insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at) values($1,$2,'adjustment','confirmed',-60,'JPY','qa-late-negative','qa','Late refund reduces the payable period',now())",[affiliateApproval.partner_id,refundLineId]);
  await as(pending);
  assert.equal((await db.query('select affiliate_settlement_balance($1,$2) result',[affiliateApproval.partner_id,periodStart])).rows[0].result.eligible_minor,2080);
  await db.exec('reset role');
  await db.query("insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at) values($1,$2,'adjustment','confirmed',-200,'JPY','qa-negative-debt','qa','Negative carry must reduce other matured earnings',now())",[affiliateApproval.partner_id,refundLineId]);
  await as(pending);
  assert.equal((await db.query('select affiliate_settlement_balance($1,$2) result',[affiliateApproval.partner_id,periodStart])).rows[0].result.eligible_minor,1880,'later positive earnings cannot hide a negative matured line');
  await db.exec('rollback');await as(pending);
  const payoutRequest=(await db.query("select affiliate_request_payout($1,'synthetic-monthly-request-0001') as result",[periodStart])).rows[0].result;
  assert.equal(payoutRequest.amount_minor,2140);
  if(isolatedUrl){
   const requestConnections=[await postgresClient.reserve(),await postgresClient.reserve()];
   try{
    await Promise.all(requestConnections.map(async(connection,index)=>{
     await connection.unsafe("select set_config('request.jwt.sub',$1,false)",[pending]).simple();
     await connection.unsafe('set role authenticated').simple();
     return connection.unsafe('select affiliate_request_payout($1,$2) as result',[periodStart,'synthetic-monthly-request-race-'+index]);
    }));
    const requests=await db.query('select id from affiliate_payout_requests where partner_id=$1 and period_start=$2',[affiliateApproval.partner_id,periodStart]);
    assert.equal(requests.rows.length,1,'concurrent payout requests must reserve the partner-month once');
   }finally{for(const connection of requestConnections)connection.release();}
  }
  await as(admin);
  await db.exec('reset role');
  await db.query(`insert into affiliate_risk_flags(partner_id,order_id,reason_code,severity,review_status,source_event)
    values($1,$2,'refund_allocation_pending','high','open','SYNTHETIC-MONTHLY-HOLD')`,[affiliateApproval.partner_id,payoutOrder.order_id]);
  await as(admin);
  await assert.rejects(db.query("select admin_create_affiliate_payout_batch($1,'synthetic-empty-monthly-batch','All requests on hold')",[periodStart]),/NO_ELIGIBLE_PAYOUT_REQUESTS/);
  assert.equal((await db.query('select count(*)::int n from affiliate_payout_batches where period_start=$1',[periodStart])).rows[0].n,0);
  await db.exec('reset role');
  const legacyDraft=(await db.query(`insert into affiliate_payout_batches(period_start,period_end,currency,status,idempotency_key,created_by,reason)
    values($1,($1::date+interval '1 month - 1 day')::date,'JPY','draft','synthetic-legacy-empty-month',$2,'Legacy empty draft') returning id`,[periodStart,admin])).rows[0];
  await as(other);
  await assert.rejects(db.query("select admin_approve_affiliate_payout_batch($1,'Review prior empty draft')",[legacyDraft.id]),/EMPTY_PAYOUT_BATCH/);
  await db.query("select admin_review_affiliate_risk_flag((select id from affiliate_risk_flags where source_event='SYNTHETIC-MONTHLY-HOLD'),'cleared','Independent refund evidence reviewed')");
  await as(admin);
  const payoutBatch=(await db.query("select admin_create_affiliate_payout_batch($1,'synthetic-monthly-batch-0001','Synthetic monthly close') as result",[periodStart])).rows[0].result;
  assert.equal(payoutBatch.batch_id,legacyDraft.id);
  assert.equal(payoutBatch.total_minor,2140);
  assert.equal(Number((await db.query('select sum(a.amount_minor) amount from affiliate_payout_allocations a join affiliate_payout_batch_items i on i.id=a.batch_item_id where i.batch_id=$1',[payoutBatch.batch_id])).rows[0].amount),2140);
  assert.equal((await db.query("select (affiliate_partner_balance($1)->>'available_minor')::bigint amount",[affiliateApproval.partner_id])).rows[0].amount,0);
  if(isolatedUrl){
   const batchConnections=[await postgresClient.reserve(),await postgresClient.reserve()];
   try{
    const created=await Promise.all(batchConnections.map(async(connection,index)=>{
     await connection.unsafe("select set_config('request.jwt.sub',$1,false)",[admin]).simple();
     await connection.unsafe('set role authenticated').simple();
     return connection.unsafe("select admin_create_affiliate_payout_batch($1,$2,'Concurrent monthly close') as result",[periodStart,'synthetic-monthly-batch-race-'+index]);
    }));
    assert.equal(created[0][0].result.batch_id,created[1][0].result.batch_id);
    assert.equal((await db.query("select count(*)::int n from affiliate_payout_batches where period_start=$1 and currency='JPY'",[periodStart])).rows[0].n,1);
   }finally{for(const connection of batchConnections)connection.release();}
   const approvalConnections=[await postgresClient.reserve(),await postgresClient.reserve()];
   try{
    await as(admin);
    await assert.rejects(db.query("select admin_approve_affiliate_payout_batch($1,'Self approval must be rejected')",[payoutBatch.batch_id]),/PAYOUT_APPROVAL_REQUIRES_SECOND_ADMIN/);
    await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[buyer]);
    const approvals=await Promise.allSettled(approvalConnections.map(async(connection,index)=>{
     await connection.unsafe("select set_config('request.jwt.sub',$1,false)",[index===0?other:buyer]).simple();
     await connection.unsafe('set role authenticated').simple();
     return connection.unsafe("select admin_approve_affiliate_payout_batch($1,'Concurrent independent approval') as result",[payoutBatch.batch_id]);
    }));
    assert.equal(approvals.filter(result=>result.status==='fulfilled').length,2,'the transition and idempotent retry should both return safely');
    const approvalResults=approvals.map(result=>result.value[0].result).sort((left,right)=>Number(left.duplicate)-Number(right.duplicate));
    assert.deepEqual(approvalResults.map(result=>result.duplicate),[false,true]);
    assert.equal((await db.query("select count(*)::int n from affiliate_audit_log where entity_type='payout_batch' and entity_id=$1 and action='payout_batch_approved'",[payoutBatch.batch_id])).rows[0].n,1);
    assert.equal((await db.query('select status from affiliate_payout_batches where id=$1',[payoutBatch.batch_id])).rows[0].status,'approved');
   }finally{for(const connection of approvalConnections)connection.release();await db.exec('reset role');await db.query('update members set is_admin=false where auth_id=$1',[buyer]);}
  }else{
   await as(other);
   assert.equal((await db.query("select admin_approve_affiliate_payout_batch($1,'Second-admin settlement approval') as result",[payoutBatch.batch_id])).rows[0].result.status,'approved');
  }
  await as(admin);await syntheticFirstPayout(db);
  if(isolatedUrl){
   const riskSql=postgresClient;
   const holder=await riskSql.reserve();
   const starter=await riskSql.reserve();
   const observer=await riskSql.reserve();
   try{
    for(const connection of [holder,starter,observer])await connection.unsafe('set role postgres').simple();
    await holder.unsafe("set application_name='affiliate-risk-holder'").simple();
    await starter.unsafe("set application_name='affiliate-payout-starter'").simple();
    await observer.unsafe("set application_name='affiliate-race-observer'").simple();
    // A payment review or dispute may arrive without a risk flag or outbox worker.
    const orderHolds = [
      "select public.review_paypal_payment($1,'Synthetic provider review',null)",
      "update public.orders set dispute_status='open' where id=$1",
    ];
    const waitForBlock = async (writer, reader) => {
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const [lock] = await observer.unsafe(
          'select $1::integer = any(pg_blocking_pids($2::integer)) as blocked', [writer, reader]);
        if (lock.blocked) return;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.fail('Expected a lock wait between the two independent database sessions');
    };
    const [{pid: holderPid}] = await holder.unsafe('select pg_backend_pid() as pid');
    const [{pid: starterPid}] = await starter.unsafe('select pg_backend_pid() as pid');
    for (const mutation of orderHolds) {
      await holder.unsafe('begin');
      await holder.unsafe(mutation, [payoutOrder.order_id]);
      await starter.unsafe('begin');
      await starter.unsafe("select set_config('request.jwt.sub',$1,true)", [admin]);
      const start = starter.unsafe("select admin_start_affiliate_payout_batch($1,'Concurrent order review')",
        [payoutBatch.batch_id]).then(() => null, error => error);
      try {
        await waitForBlock(holderPid, starterPid);
      } finally {
        await holder.unsafe('commit');
      }
      assert.match((await start)?.message || '', /PAYOUT_REVIEW_HOLD/);
      await starter.unsafe('rollback');
      const [state] = await observer.unsafe(
        'select status from affiliate_payout_batches where id=$1', [payoutBatch.batch_id]);
      assert.equal(state.status, 'approved');
      await holder.unsafe("update orders set payment_review_required=false,dispute_status=null where id=$1",
        [payoutOrder.order_id]);
    }
    await holder.unsafe('begin').simple();
    await holder.unsafe(`insert into public.affiliate_risk_flags(partner_id,order_id,reason_code,severity,review_status,source_event)
      values($1,$2,'payout_start_race','high','open','SYNTHETIC-PAYOUT-START-HOLD')`,[affiliateApproval.partner_id,payoutOrder.order_id]);
    await starter.unsafe('begin').simple();
    await starter.unsafe("select set_config('request.jwt.sub',$1,false)",[admin]);
    await starter.unsafe('set role authenticated').simple();
    let startFailure;
    const startPromise=starter.unsafe("select admin_start_affiliate_payout_batch($1,'Manual transfer prepared') as result",[payoutBatch.batch_id]).catch(error=>{startFailure=error;return null;});
    let waiting=false;
    for(let attempt=0;attempt<100;attempt++){
     const locks=await observer.unsafe("select count(*)::int as n from pg_stat_activity where application_name='affiliate-payout-starter' and wait_event_type='Lock'");
     if(locks[0]?.n>0){waiting=true;break;}
     if(startFailure)break;
     await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.equal(waiting,true,`payout start must wait for the risk flag partner lock; early error ${startFailure?.message||'none'}`);
    await holder.unsafe('commit').simple();
    await startPromise;
    assert.match(startFailure?.message||'',/PAYOUT_REVIEW_HOLD/);
    await starter.unsafe('rollback').simple();
    const blockedStatus=(await db.query('select status from affiliate_payout_batches where id=$1',[payoutBatch.batch_id])).rows[0].status;
    assert.equal(blockedStatus,'approved');
    assert.equal((await db.query("select (affiliate_partner_balance($1)->>'reserved_minor')::bigint reserved",[affiliateApproval.partner_id])).rows[0].reserved,2140);
    await as(other);
    await db.query("select admin_review_affiliate_risk_flag((select id from affiliate_risk_flags where source_event='SYNTHETIC-PAYOUT-START-HOLD'),'cleared','Independent synthetic hold clearance')");

    await starter.unsafe('begin').simple();
    await starter.unsafe("select set_config('request.jwt.sub',$1,false)",[admin]);
    await starter.unsafe('set role authenticated').simple();
    const started=await starter.unsafe("select admin_start_affiliate_payout_batch($1,'Manual transfer prepared') as result",[payoutBatch.batch_id]);
    assert.equal(started[0].result.status,'processing');
    await holder.unsafe('begin').simple();
    let laterHoldError;
    const laterHoldPromise=holder.unsafe(`insert into public.affiliate_risk_flags(partner_id,order_id,reason_code,severity,review_status,source_event)
      values($1,$2,'payout_start_race','high','open','SYNTHETIC-PAYOUT-POST-START-HOLD')`,[affiliateApproval.partner_id,payoutOrder.order_id]).catch(error=>{laterHoldError=error;return null;});
    waiting=false;
    let reverseWaitState;
    for(let attempt=0;attempt<100;attempt++){
     const activity=await observer.unsafe("select state,wait_event_type,wait_event from pg_stat_activity where application_name='affiliate-risk-holder'");
     reverseWaitState=activity[0];
     if(reverseWaitState?.wait_event_type==='Lock'){waiting=true;break;}
     if(laterHoldError)break;
     await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.equal(waiting,true,`risk insertion must wait for an in-flight payout-start partner lock; state ${JSON.stringify(reverseWaitState)}, error ${laterHoldError?.message||'none'}`);
    await starter.unsafe('commit').simple();
    await laterHoldPromise;
    await holder.unsafe('commit').simple();
    assert.equal((await db.query('select status from affiliate_payout_batches where id=$1',[payoutBatch.batch_id])).rows[0].status,'processing');
    await as(other);
    await db.query("select admin_review_affiliate_risk_flag((select id from affiliate_risk_flags where source_event='SYNTHETIC-PAYOUT-POST-START-HOLD'),'cleared','Independent post-start review')");
   }finally{
    await holder.unsafe('rollback').simple().catch(()=>{});
    await starter.unsafe('rollback').simple().catch(()=>{});
    holder.release();starter.release();observer.release();
   }
   await as(admin);
  }else{
   await db.exec('reset role');
   await db.query(`insert into affiliate_risk_flags(partner_id,order_id,reason_code,severity,review_status,source_event)
     values($1,$2,'payout_start_race','high','open','SYNTHETIC-PAYOUT-START-HOLD')`,[affiliateApproval.partner_id,payoutOrder.order_id]);
   await as(admin);
   await assert.rejects(db.query("select admin_start_affiliate_payout_batch($1,'Manual transfer prepared')",[payoutBatch.batch_id]),/PAYOUT_REVIEW_HOLD/);
   assert.equal((await db.query('select status from affiliate_payout_batches where id=$1',[payoutBatch.batch_id])).rows[0].status,'approved');
   await as(other);
   await db.query("select admin_review_affiliate_risk_flag((select id from affiliate_risk_flags where source_event='SYNTHETIC-PAYOUT-START-HOLD'),'cleared','Synthetic hold reviewed')");
   await as(admin);
   assert.equal((await db.query("select admin_start_affiliate_payout_batch($1,'Manual transfer prepared') as result",[payoutBatch.batch_id])).rows[0].result.status,'processing');
  }
  assert.equal((await db.query("select admin_record_affiliate_payout_result($1,'reconciliation_required',null,null,'Synthetic transfer result is ambiguous') as result",[payoutBatch.batch_id])).rows[0].result.status,'reconciliation_required');
  assert.equal((await db.query("select (affiliate_partner_balance($1)->>'available_minor')::bigint available,(affiliate_partner_balance($1)->>'reserved_minor')::bigint reserved",[affiliateApproval.partner_id])).rows[0].reserved,2140);
  await db.exec('reset role');
  await db.query("update members set is_admin=true where auth_id=$1",[pending]);
  await as(pending);
  assert.equal((await db.query("select admin_reconcile_affiliate_payout_batch($1,'paid','SYNTHETIC-TRANSFER-1140','affiliate-payout-evidence/synthetic-1140.txt','Independent synthetic transfer reconciliation') as result",[payoutBatch.batch_id])).rows[0].result.status,'paid');
  await as(admin);
  assert.equal((await db.query("select admin_record_affiliate_payout_result($1,'paid','SYNTHETIC-TRANSFER-1140','affiliate-payout-evidence/synthetic-1140.txt','Idempotent repeated result') as result",[payoutBatch.batch_id])).rows[0].result.duplicate,true);
  assert.equal((await db.query("select (affiliate_partner_balance($1)->>'paid_minor')::bigint paid,(affiliate_partner_balance($1)->>'available_minor')::bigint available",[affiliateApproval.partner_id])).rows[0].paid,2140);
  await as(null,'service_role');
  await db.query(`insert into paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id)
    values('SYNTHETIC-POST-PAYOUT-REFUND',$1,'SYNTHETIC-CAPTURE-2',3000,'JPY','COMPLETED','SYNTHETIC-POST-PAYOUT-EVENT')`,[payoutOrder.order_id]);
  const postPayoutRefundOutbox=(await db.query('select * from claim_affiliate_outbox(10)')).rows.find(event=>event.event_type==='affiliate_refund_review');
  assert.ok(postPayoutRefundOutbox);
  assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[postPayoutRefundOutbox.id])).rows[0].result.ok,true);
  const postPayoutLineId=(await db.query('select id from affiliate_order_lines where order_item_id=$1',[payoutItemId])).rows[0].id;
  await as(admin);
  const postPayoutReview=(await db.query("select submit_affiliate_refund_allocation('SYNTHETIC-POST-PAYOUT-REFUND',$1,3000,'Synthetic post-payout itemized return','return_receipt') as id",[postPayoutLineId])).rows[0].id;
  await as(other);
  assert.deepEqual((await db.query("select approve_affiliate_refund_allocation($1,'Second-admin post-payout adjustment') as result",[postPayoutReview])).rows[0].result,{ok:true,duplicate:false,target_commission_minor:1940,adjustment_minor:-60});
  await as(pending);
  const postPayoutBalance=(await db.query("select (affiliate_partner_balance($1)->>'paid_minor')::bigint paid,(affiliate_partner_balance($1)->>'net_balance_minor')::bigint net",[affiliateApproval.partner_id])).rows[0];
  assert.deepEqual(postPayoutBalance,{paid:2140,net:-60});
  await as(null,'service_role');
  await db.query(`insert into paypal_disputes(dispute_id,order_id,status,provider_updated_at,event_id)
    values('SYNTHETIC-AFFILIATE-DISPUTE',$1,'open',now(),'SYNTHETIC-DISPUTE-OPEN')`,[payoutOrder.order_id]);
  const openDisputeEvent=(await db.query('select * from claim_affiliate_outbox(10)')).rows.find(event=>event.event_type==='affiliate_dispute_review');
  assert.ok(openDisputeEvent);
  assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[openDisputeEvent.id])).rows[0].result.ok,true);
  await db.query("update paypal_disputes set status='won',provider_updated_at=now()+interval '1 second',event_id='SYNTHETIC-DISPUTE-WON' where dispute_id='SYNTHETIC-AFFILIATE-DISPUTE'");
  const wonDisputeEvent=(await db.query('select * from claim_affiliate_outbox(10)')).rows.find(event=>event.event_type==='affiliate_dispute_review');
  assert.ok(wonDisputeEvent);
  assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[wonDisputeEvent.id])).rows[0].result.ok,true);
  await db.exec('reset role');
  const disputeFlags=(await db.query("select id from affiliate_risk_flags where order_id=$1 and reason_code='payment_dispute_review' order by id",[payoutOrder.order_id])).rows;
  assert.equal(disputeFlags.length,2);
  await as(admin);
  for (const flag of disputeFlags) await db.query("select admin_review_affiliate_risk_flag($1,'cleared','Synthetic provider evidence confirms dispute outcome')",[flag.id]);
  await as(pending);
  assert.equal((await db.query("select (affiliate_partner_balance($1)->>'net_balance_minor')::bigint net",[affiliateApproval.partner_id])).rows[0].net,-60);
  await as(null,'service_role');
  assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[refundOutbox.id])).rows[0].result.duplicate,true);
  assert.equal((await db.query('select count(*)::int n from affiliate_risk_flags where source_event=$1',[refundOutbox.event_key])).rows[0].n,1);
  const unsupportedEvent=(await db.query(`insert into affiliate_outbox(event_key,event_type,aggregate_id,payload)
    values('affiliate-unsupported:synthetic','unknown_event',$1,'{}'::jsonb) returning id`,[referredOrder.order_id])).rows[0];
  await db.query('update affiliate_outbox set available_at=now()-interval \'1 second\' where id=$1',[unsupportedEvent.id]);
  if(isolatedUrl)await db.query("update affiliate_outbox set status='processed' where id<>$1 and status in ('pending','processing','failed')",[unsupportedEvent.id]);
  let claimedUnsupported;
  if(isolatedUrl){
   const workers=[await postgresClient.reserve(),await postgresClient.reserve()];
   try{
    const claims=await Promise.all(workers.map(async worker=>{
     await worker.unsafe('set role postgres').simple();
     return worker.unsafe('select * from claim_affiliate_outbox(10)');
    }));
    const matchingClaims=claims.flatMap(events=>Array.from(events)).filter(event=>String(event.id)===String(unsupportedEvent.id));
    assert.equal(matchingClaims.length,1,'an outbox event must be claimed by exactly one concurrent worker');
    claimedUnsupported=matchingClaims[0];
   }finally{for(const worker of workers)worker.release();}
  }else claimedUnsupported=(await db.query('select * from claim_affiliate_outbox(10)')).rows[0];
  assert.equal(String(claimedUnsupported.id),String(unsupportedEvent.id));
  assert.equal((await db.query('select finish_affiliate_outbox($1) as result',[unsupportedEvent.id])).rows[0].result.ok,false);
  const retryState=(await db.query('select status,attempts,last_error,available_at>now() retry_scheduled from affiliate_outbox where id=$1',[unsupportedEvent.id])).rows[0];
  assert.deepEqual(retryState,{status:'failed',attempts:1,last_error:'UNSUPPORTED_AFFILIATE_EVENT',retry_scheduled:true});
  await db.query("update affiliate_outbox set status='processing',locked_at=now()-interval '6 minutes' where id=$1",[unsupportedEvent.id]);
  const recovered=(await db.query('select * from claim_affiliate_outbox(10)')).rows[0];
  assert.equal(recovered.id,unsupportedEvent.id);
  assert.equal(recovered.attempts,2);
  await as(admin);await db.query("update members set status='rejected' where auth_id=$1",[buyer]);
  const health=(await db.query('select admin_operations_health() as snapshot')).rows[0].snapshot;
  assert.equal(health.sections.paypalCreation.availability,'observed');
  assert.equal(/fixture|@example|charge_amount|access_token/i.test(JSON.stringify(health)),false);
  await as(buyer);assert.equal((await db.query('select id from product_prices_approved')).rows.length,0);
  await assert.rejects(db.query("select place_order($1,$2,'paypal')",[JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping)]),/MEMBER_NOT_APPROVED/);
  await as(admin);const metrics=(await db.query('select admin_commerce_measurement(30) as data')).rows[0].data;assert.ok(metrics);
  await as(buyer);
  await assert.rejects(db.query('select begin_affiliate_worker(\'manual\')'),/permission denied/);
  await as(null,'service_role');
  const run=(await db.query("select begin_affiliate_worker('manual') id")).rows[0].id;
  assert.ok(run);assert.equal((await db.query("select begin_affiliate_worker('manual') id")).rows[0].id,null);
  await db.query("select finish_affiliate_worker($1,0,0,0,'QA_FAILURE')",[run]);
  for(let i=0;i<2;i++){
   const next=(await db.query("select begin_affiliate_worker('manual') id")).rows[0].id;
   await db.query("select finish_affiliate_worker($1,0,0,0,'QA_FAILURE')",[next]);
  }
  await db.query('select evaluate_affiliate_alerts()');
  await db.query('select evaluate_affiliate_alerts()');
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_operational_alerts where alert_key='worker_failures' and status='open'")).rows[0].n,1);
  await as(null,'service_role');
  const deliveries=(await db.query('select claim_affiliate_alert_deliveries() items')).rows[0].items;
  assert.ok(deliveries.length>=1);
  assert.equal((await db.query('select claim_affiliate_alert_deliveries() items')).rows[0].items.length,0,'delivery leases prevent duplicate claims');
  await db.query('select finish_affiliate_alert_delivery($1,$2,$3,null)',[deliveries[0].id,deliveries[0].attempt,'SYNTHETIC-DELIVERY-RECEIPT']);
  await as(admin);await db.query("select acknowledge_affiliate_alert($1,'Synthetic test inbox receipt verified')",[deliveries[0].id]);
  await as(null,'service_role');
  const success=(await db.query("select begin_affiliate_worker('manual') id")).rows[0].id;
  await db.query('select finish_affiliate_worker($1,0,0,0,null)',[success]);
  await db.query('select evaluate_affiliate_alerts()');
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_operational_alerts where alert_key='worker_failures' and status='open'")).rows[0].n,0);
  await db.exec('begin');await as(other);
  await db.query("select admin_review_affiliate_release_policy($1,'suspended','Synthetic country suspension check')",[releasePolicies.country]);
  await as(pending);
  await db.exec('savepoint paused_policy');
  await assert.rejects(db.query("select create_affiliate_product_link(900001,'website',null,'suspended-policy-new-link')"),/AFFILIATE_POLICY_APPROVAL_REQUIRED/);
  await db.exec('rollback to savepoint paused_policy');await db.exec('rollback');
  console.log(`Installed baseline, foundation and ${migrations.length} migrations; exercised RLS, RFQ/wire shipping, separate PayPal capture/refund, and restored replay/IDOR in a fresh local database.`);

 }finally{await db.close();}
});
