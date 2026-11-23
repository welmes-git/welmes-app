import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
async function client(name){let response={data:null,error:null};const exports={};const source=await fs.readFile(new URL(`../src/lib/${name}.ts`,import.meta.url),'utf8');vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:()=>({supabase:{rpc:async()=>response}})});return {exports,set:data=>response={data,error:null},fail:()=>response={data:null,error:{message:'SYNTHETIC_SERVER_REJECTION'}}};}
import {date,id,review,clearance,product,supplySnapshot,fulfilmentSnapshot} from './fixtures/evidence-response-payloads.mjs';
const clone=x=>structuredClone(x);
const contracts=[
 {name:'supplyEvidence',parse:'parseSupplyEvidenceResponse',request:'supplyEvidenceRequest',error:/SUPPLY_INVALID_RESPONSE/,cases:[
  [{action:'snapshot'},supplySnapshot],
  [{action:'snapshot',admin:true},{...supplySnapshot,records:[{id,kind:'availability',source_key:'fixture',supplier_id:null,revision:1,status:'confirmed',data:{basis:'physical'},checked_at:date,valid_until:date,evidence_reference:'Synthetic source',created_at:date,is_current:true}],suppliers:[{id,name:'Source',status:'active',is_internal:false}]}],
  [{action:'check'},{valid:false,blockers:['AVAILABILITY_UNKNOWN'],snapshot:{basis:'unknown',requested_order_units:1,requested_base_units:2,units_per_order_unit:2,purchase_rules_applied:true}}],
  [{action:'check'},{valid:true,blockers:[],snapshot:{basis:'physical',requested_order_units:1,requested_base_units:2,units_per_order_unit:2,purchase_rules_applied:true,evidence_id:id,evidence_revision:1,available_quantity:8,checked_at:date,valid_until:date}}],
  ...['save_availability','save_offer','save_rule'].map(action=>[{action},{record_id:id,revision:1}]),
  [{action:'revoke'},{record_id:id,revoked:true}], [{action:'bind_quotation'},{quotation_id:id,revision:1,bound:true}],
 ]},
 {name:'productReviews',parse:'parseProductReviewResponse',request:'productReviewRequest',error:/REVIEW_RESPONSE_INVALID/,cases:[
  [{action:'list'},{product,reviews:[review,clearance]}], [{action:'queue'},{items:[{id:1,name:'Synthetic product',brand:null,jan:null,blockers:['JAN_MISSING']}],total:1}],
  [{action:'quotation'},{state:'UNLINKED_NEEDS_REVIEW'}], [{action:'quotation'},{state:'NEEDS_REVIEW',bundle_id:id}], [{action:'quotation'},{state:'LINKED_CURRENT',bundle_id:id,snapshot:{transport_mode:'courier',carrier:'Synthetic carrier',records:[clearance]}}], [{action:'save'},{record_id:id,revision:1,reused:false}], [{action:'bind_quotation'},{bundle_id:id}],
 ]},
 {name:'fulfilment',parse:'parseFulfilmentResponse',request:'fulfilmentRequest',error:/FULFILMENT_RESPONSE_INVALID/,cases:[
  [{action:'snapshot',order_id:'LOCAL'},fulfilmentSnapshot], [{action:'ship'},{shipment_id:id,revision:1,remaining_purchase_quantity:1,reused:false}], [{action:'return_request'},{return_id:id,revision:1,reused:false}], ...['delivery','return_receive','return_close'].map(action=>[{action},{event_id:id,revision:1,reused:false}]),
 ]},
];
for(const contract of contracts)test(`${contract.name}: all action responses reject malformed payloads before casting and allow additive fields`,async()=>{
 const c=await client(contract.name),parse=c.exports[contract.parse],request=c.exports[contract.request];
 for(const [body,good] of contract.cases){
  assert.equal(parse(body,good),good);assert.doesNotThrow(()=>parse(body,{...clone(good),future_server_field:{nested:['safe additive field']}}));c.set(good);assert.equal(await request(body),good);
  for(const bad of [null,undefined,[],{},'invalid',12,true]){assert.throws(()=>parse(body,bad),contract.error);c.set(bad);await assert.rejects(request(body),contract.error);}
 }
 const mutation=contract.cases.find(([body])=>['ship','save','save_offer'].includes(body.action));if(mutation){c.set(contract.cases[0][1]);await assert.rejects(request(mutation[0]),contract.error);}
 c.set(contract.cases.at(-1)[1]);await assert.rejects(request({action:'unknown'}),contract.error);c.fail();await assert.rejects(request(contract.cases[0][0]),/SYNTHETIC_SERVER_REJECTION/);
});
test('nested malformed arrays, objects, numbers and state outcomes never reach rendering',async()=>{
 const supply=(await client('supplyEvidence')).exports.parseSupplyEvidenceResponse;
 for(const mutate of [x=>x.product.set_options={},x=>x.product.set_options[0].unitsPerSet='2',x=>x.availability[0].expired='false',x=>x.availability[0].status=['confirmed'],x=>x.availability[0].available_quantity={},x=>x.purchase_rule=[],x=>x.availability=null]){const x=clone(supplySnapshot);mutate(x);assert.throws(()=>supply({action:'snapshot'},x),/SUPPLY_INVALID_RESPONSE/);}
 const reviewParse=(await client('productReviews')).exports.parseProductReviewResponse;
 for(const mutate of [x=>x.reviews={},x=>x.reviews[0].body.origin=[],x=>x.reviews[0].body.origin.value={},x=>x.reviews[0].current='true',x=>x.reviews[0].kind=['facts'],x=>x.reviews[0].valid_until='not a date']){const x={product,reviews:[clone(review)]};mutate(x);assert.throws(()=>reviewParse({action:'list'},x),/REVIEW_RESPONSE_INVALID/);}
 assert.throws(()=>reviewParse({action:'quotation'},{state:'LINKED_CURRENT',bundle_id:id,snapshot:{transport_mode:'courier',carrier:'Carrier',records:[{...clearance,body:{}}]}}),/REVIEW_RESPONSE_INVALID/);
 const fulfilment=(await client('fulfilment')).exports.parseFulfilmentResponse;
 for(const mutate of [x=>x.items[0].quantity='2',x=>x.shipments[0].lines={},x=>x.shipments[0].lines[0].product_snapshot.name={},x=>x.shipments[0].lines[0].base_units=1,x=>x.shipments[0].events[0].status='paid',x=>x.shipments[0].events[0].status=['delivered'],x=>x.returns[0].lines[0].received_quantity=2,x=>x.returns[0].events[0].kind='refunded',x=>x.legacy_tracking=[],x=>x.returns[0].events=null]){const x=clone(fulfilmentSnapshot);mutate(x);assert.throws(()=>fulfilment({action:'snapshot',order_id:'LOCAL'},x),/FULFILMENT_RESPONSE_INVALID/);}
 assert.throws(()=>fulfilment({action:'snapshot',order_id:'OTHER'},fulfilmentSnapshot),/FULFILMENT_RESPONSE_INVALID/);
});
