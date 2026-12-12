import test from 'node:test';
import assert from 'node:assert/strict';
import {fulfilmentDatabase,ids} from './helpers/fulfilment-database.mjs';
import {clearSyntheticPartner} from './helpers/affiliate-release-policy.mjs';

for(const consentFirst of [true,false]) test('domestic standby requires both receipts, last event '+(consentFirst?'clearance':'consent'),async()=>{
 const {db,as}=await fulfilmentDatabase();
 const rpc=async(name,...args)=>(await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) v`,args.map(v=>typeof v==='object'&&v!==null?JSON.stringify(v):v))).rows[0].v;
 const home=()=>rpc('admin_affiliate_home');
 const toggle=on=>rpc('admin_switch_affiliate_program',on,'Synthetic control');
 const evidence={supabase:'fixture',resend:'fixture',privacy:'fixture',payment:'fixture'};
 try{
  await db.exec('reset role;update affiliate_program_settings set default_direct_rate_bps=100 where id');
  await as(ids.buyer);
  await assert.rejects(home(),/ADMIN_REQUIRED/);
  await assert.rejects(toggle(true),/ADMIN_REQUIRED/);
  await as(ids.admin);
  await assert.rejects(toggle(true),/AFFILIATE_NOT_READY/);
  await rpc('admin_set_affiliate_flags',{program_public:true,applications_open:true},'Local intake');
  let country;
  for(const [kind,decision] of Object.entries({country:{partner_types:['individual'],payout_currency:'JPY'},disclosure:{},tax:{},privacy:{},settlement:{basis:'confirmed_before_month_end'},return_hold:{days:30},lifetime_referral:{rate_bps:100,duration:'lifetime',referral_model:'first_valid_touch',priority:'product_first',terms_version:'lifetime-1'}})){
   const result=await rpc('admin_authorize_affiliate_operating_policy',kind,kind==='country'?'JP':'','OPERATOR-local','2026-01-01',null,'Dummy evidence only',decision,'Disposable local demo');
   if(kind==='country')country=result.id;
  }
  await rpc('admin_set_affiliate_product_rule',900002,true,100,'Local item');
  await rpc('admin_record_affiliate_checks',evidence,true,'Local evidence only');
  assert.deepEqual((await home()).setup,[]);
  assert.equal('checks' in await home(),false);
  assert.equal(await toggle(true),'waiting');
  await rpc('admin_record_affiliate_checks',{},false,'Revoke evidence');
  assert.equal((await home()).armed,false);
  await rpc('admin_record_affiliate_checks',evidence,true,'Local fixture');
  await toggle(true);
  assert.equal(await toggle(false),'stopped');
  assert.equal((await home()).armed,false);
  assert.equal(await toggle(true),'waiting');
  await as(ids.other);
  const app=await rpc('submit_affiliate_application','individual','JP','ja','Test User','','',[{type:'member'}],'global-intake-2026-12-12');
  await as(ids.admin);
  const partner=(await rpc('review_affiliate_application',app,'approved','Test approval')).partner_id;
  const issue=v=>rpc('admin_issue_affiliate_offer',partner,v,'Synthetic test document, eligible JPY purchases at 1% lifetime');
  const stale=await issue('v1'),latest=await issue('v2');
  await as(ids.other);
  await assert.rejects(rpc('accept_affiliate_lifetime_terms','offer-'+stale),/CURRENT_PAID_OFFER_REQUIRED/);
  const sign=async()=>{await as(ids.other);await rpc('accept_affiliate_lifetime_terms','offer-'+latest);};
  const clear=()=>clearSyntheticPartner(db,as,partner,country,ids.admin,ids.buyer);
  await (consentFirst?sign():clear());
  await as(ids.admin);
  assert.equal((await home()).armed,true);
  assert.equal((await home()).active,false);
  await (consentFirst?clear():sign());
  await as(ids.admin);
  const state=await home();
  assert.equal(state.active,true);
  assert.equal(state.armed,false);
  assert.equal(state.released,false);
  assert.equal(state.international,false);
  await as(ids.other);
  await rpc('create_affiliate_invitation_link');
  await rpc('create_affiliate_product_link',900002,null,null,'test-domestic-unique');
  await as(ids.admin);
  await toggle(false);
  assert.equal((await home()).active,false);
  assert.equal(await toggle(true),'active');
  assert.equal((await home()).released,false);
 }finally{await db.close();}
});
