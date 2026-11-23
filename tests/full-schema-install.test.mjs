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
 let db=new PGlite({extensions:{pg_trgm,pgcrypto}});const applied=[];
 const apply=async path=>{
  const sql=await read(path);
  try{await db.exec(sql);applied.push(path);}
  catch(error){const line=error.position?sql.slice(0,Number(error.position)).split('\n').length:null;throw new Error(`${path}${line?':'+line:''}: ${error.message}${error.where?' | '+error.where:''}`);}
 };
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema auth;create schema storage;create schema extensions;
   create extension pgcrypto;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
   create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.role',true),'')$$;
   create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,banned_until timestamptz);
   create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
   create publication supabase_realtime;
   grant usage on schema public,auth,storage to anon,authenticated,service_role;
   -- Explicit local platform grant fixture. Production grants are not inferred.
   alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated,service_role;
   alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;`);
  await apply('supabase_schema.sql');
  await apply('supabase/bootstrap/commerce-relations.sql');
  // The historical demo-disable migration intentionally requires a real admin
  // before revocation. Supply only a synthetic fixture in this local database.
  await db.exec(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values('00000000-0000-0000-0000-000000000001','install-admin@example.test','{"company_name":"Local install fixture"}',now());
   update members set is_admin=true,status='approved' where email='install-admin@example.test';`);
  const migrations=(await fs.readdir(new URL('supabase/migrations/',root))).filter(name=>name.endsWith('.sql')).sort();
  for(const migration of migrations)await apply('supabase/migrations/'+migration);
  assert.equal((await db.query('select payment_integrity_version() as version')).rows[0].version,1);
  for(const relation of ['cart_items','reviews','paypal_refunds','paypal_disputes','payment_reconciliation_events','commercial_rfqs','commercial_quotations','supply_condition_records','order_shipments','order_return_cases','product_review_records']){
   assert.ok((await db.query('select to_regclass($1) as relation',[relation])).rows[0].relation,relation);
  }
  assert.equal((await db.query("select has_function_privilege('anon','public.increment_room_unread(uuid)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('authenticated','public.apply_paypal_webhook_event(jsonb,jsonb)','execute') as allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_column_privilege('authenticated','public.notifications','read','update') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query("select has_column_privilege('authenticated','public.notifications','type','update') as allowed")).rows[0].allowed,false);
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

  await db.exec(`insert into products(id,name,name_en,name_en_status,brand,wholesale_price,original_price,stock,status,set_options) values(900001,'Local fixture product','Local fixture product','human_approved','Fixture',100,200,100,'active','[{"id":"S","unitsPerSet":2,"wholesalePrice":100,"sourcePrice":50}]');`);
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
  await as(null,'service_role');assert.equal((await applyEvent(refund('INTEGRATION-R2',99))).outcome,'refunded');
  const beforeDump=(await db.query('select stock from products where id=900001')).rows[0].stock;assert.equal(beforeDump,96);
  await db.exec('reset role');const dump=await db.dumpDataDir('gzip');await db.close();
  db=new PGlite({extensions:{pg_trgm,pgcrypto},loadDataDir:dump});
  await as(null,'service_role');assert.equal((await applyEvent(refund('INTEGRATION-R2',99))).duplicate,true);assert.equal((await db.query('select stock from products where id=900001')).rows[0].stock,beforeDump);
  await assert.rejects(db.query('select mark_order_paid($1,$2,100,$3)',[placed.order_id,cap,'JPY']),/PAYMENT_RECONCILIATION_REQUIRED/);
  await as(other);assert.equal((await db.query('select id from orders where id=$1',[placed.order_id])).rows.length,0);await assert.rejects(db.query('select * from paypal_refunds'),/permission denied/);
  await as(buyer);const restored=(await db.query('select status,payment_status,refunded_amount from orders where id=$1',[placed.order_id])).rows[0];assert.deepEqual(restored,{status:'cancelled',payment_status:'refunded',refunded_amount:'100'});
  await as(admin);await db.query("update members set status='rejected' where auth_id=$1",[buyer]);
  const health=(await db.query('select admin_operations_health() as snapshot')).rows[0].snapshot;
  assert.equal(health.sections.paypalCreation.availability,'observed');
  assert.equal(/fixture|@example|charge_amount|access_token/i.test(JSON.stringify(health)),false);
  await as(buyer);assert.equal((await db.query('select id from product_prices_approved')).rows.length,0);
  await assert.rejects(db.query("select place_order($1,$2,'paypal')",[JSON.stringify([{product_id:900001,quantity:1,set_option_id:'S'}]),JSON.stringify(shipping)]),/MEMBER_NOT_APPROVED/);
  await as(admin);const metrics=(await db.query('select admin_commerce_measurement(30) as data')).rows[0].data;assert.ok(metrics);
  console.log(`Installed baseline, foundation and ${migrations.length} migrations; exercised RLS, RFQ/wire shipping, separate PayPal capture/refund, and restored replay/IDOR in a fresh local database.`);

 }finally{await db.close();}
});
