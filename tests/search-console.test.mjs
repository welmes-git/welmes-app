import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {searchWindow,searchAccessToken,querySearchReport,SEARCH_SCOPE} from '../server/search-console.mjs';
test('search period follows Pacific date around UTC midnight',()=>{
 assert.deepEqual(searchWindow(7,new Date('2026-10-02T01:00:00Z')),{start:'2026-09-22',end:'2026-09-28',timeZone:'America/Los_Angeles'});
 assert.throws(()=>searchWindow(1),/INVALID_SEARCH_PERIOD/);
});
test('service assertion uses read-only scope and verified RSA signature',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const token=await searchAccessToken({type:'service_account',project_id:'welmes-search-analytics',client_email:'welmes-gsc-reader@welmes-search-analytics.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})},async(url,opts)=>{
  assert.equal(url,'https://oauth2.googleapis.com/token');
  const [header,claims,signature]=opts.body.get('assertion').split('.');
  assert.equal(JSON.parse(Buffer.from(claims,'base64url')).scope,SEARCH_SCOPE);
  assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+claims),publicKey,Buffer.from(signature,'base64url')));
  return Response.json({access_token:'test-token'});
 }); assert.equal(token,'test-token');
 await assert.rejects(searchAccessToken({type:'service_account',project_id:'foreign'}),/INVALID_GSC_CREDENTIALS/);
});
test('empty data, upstream failure and top-row boundary stay distinct',async()=>{
 const query={start:'2026-09-01',end:'2026-09-30',dimension:'query'};
 const empty=await querySearchReport('test',query,async(url,opts)=>{
  const body=JSON.parse(opts.body);assert.equal(body.dataState,'final');assert.equal(body.rowLimit,1000);assert.ok(url.includes('sc-domain%3Awelmes.business'));return Response.json({});
 });assert.deepEqual(empty.rows,[]);assert.equal(empty.limited,false);
 await assert.rejects(querySearchReport('test',query,async()=>new Response(null,{status:403})),/GSC_ACCESS_DENIED/);
 const full=await querySearchReport('test',query,async()=>Response.json({rows:Array.from({length:1000},(_,i)=>({keys:['query '+i],clicks:1,impressions:3,position:2}))}));assert.equal(full.limited,true);
 await assert.rejects(querySearchReport('test',query,async()=>Response.json({rows:[{keys:['invalid'],clicks:4,impressions:2,position:1}]})),/INVALID_SEARCH_RESPONSE/);
});
test('selected cohort pages use exact escaped filters independently of the general top-row boundary',async()=>{
 const page='https://www.welmes.business/products/5984/cream+(50)';
 const query={start:'2026-10-21',end:'2026-11-19',dimension:'page',pageUrls:[page,page]};
 const report=await querySearchReport('test',query,async(url,options)=>{
  const body=JSON.parse(options.body);
  assert.equal(body.dataState,'final');
  assert.equal(body.rowLimit,1000);
  const filter=body.dimensionFilterGroups[0].filters[0];
  assert.equal(filter.dimension,'page');
  assert.equal(filter.operator,'includingRegex');
  const pattern=new RegExp(filter.expression);
  assert(pattern.test(page));
  assert(!pattern.test(page+'/extra'));
  assert(!pattern.test('https://wwwXwelmesXbusiness/products/5984/cream+(50)'));
  assert(!pattern.test('https://www.welmes.business/products/5984/cream50'));
  assert.equal(filter.expression.split('|').length,1);
  return Response.json({rows:[{keys:[page],clicks:0,impressions:18,position:7}]});
 });
 assert.equal(report.coverage,'selected_page_rows');
 assert.equal(report.rows[0].impressions,18);
 assert.equal(report.limited,false);
 for(const invalid of [[],['https://foreign.example/page'],['https://www.welmes.business/'+ 'a'.repeat(4096)]]){
  await assert.rejects(querySearchReport('test',{...query,pageUrls:invalid}),/INVALID_SEARCH_QUERY/);
 }
 await assert.rejects(querySearchReport('test',{...query,dimension:'query'}),/INVALID_SEARCH_QUERY/);
});
