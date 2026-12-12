import test from 'node:test';
import assert from 'node:assert/strict';
import {fulfilmentDatabase,ids} from './helpers/fulfilment-database.mjs';
import {clearSyntheticPartner} from './helpers/affiliate-release-policy.mjs';
import {lifetimeDatabase,lifetimeIds} from './helpers/lifetime-affiliate-database.mjs';

test('operator launch from closed settings, exact partner document, international scope and independent transfer lock',async()=>{
 const {db,as}=await fulfilmentDatabase();
 const rpc=async(name,...args)=>(await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) v`,args.map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v))).rows[0].v;
 const launch={program_public:true,attribution_enabled:true,direct_commission_enabled:true,invitation_links_enabled:true,lifetime_acquisition_enabled:true,link_creation_enabled:true};
 const save=flags=>rpc('admin_set_affiliate_flags',flags,'Local synthetic settings');
 const evidence={supabase:'fixture',resend:'fixture',privacy:'fixture',payment:'fixture'};
 try{
  await as(ids.buyer);
  for(const [name,...args] of [['admin_affiliate_retention','Unauthorized'],['admin_affiliate_launch_status',false],['admin_affiliate_minimum',200,'not allowed'],['admin_affiliate_first_payout',{},false,'not allowed'],['admin_record_affiliate_checks',evidence,true,'not allowed'],['admin_affiliate_catalog','',5,1,'new',0]]){
   await assert.rejects(rpc(name,...args),/ADMIN_REQUIRED/);
  }
  await as(ids.admin);
  assert.deepEqual(await rpc('admin_affiliate_retention','Local privacy fixture'),{applications:0,slots:0});
  await assert.rejects(save(launch),/AFFILIATE_NOT_READY/);
  await assert.rejects(save({direct_commission_enabled:true}),/INCOMPLETE_ACTIVATION/);
  await assert.rejects(rpc('admin_record_affiliate_checks',{},true,'Missing references'),/OPERATING_EVIDENCE_REQUIRED/);
  await assert.rejects(rpc('admin_affiliate_first_payout',{},true,'No release'),/FIRST_PAYOUT_EVIDENCE_REQUIRED/);
  await assert.rejects(rpc('admin_affiliate_minimum',0,'Cannot be zero'),/INVALID_MINIMUM/);
  await rpc('admin_affiliate_minimum',200,'Synthetic minimum');
  await save({program_public:true,applications_open:true});
  await as(ids.other);
  const app=await rpc('submit_affiliate_application','individual','KR','ko','Test User','','',[{type:'member'}],'global-intake-2026-12-12');
  await as(ids.admin);
  let country;
  for(const [kind,decision] of Object.entries({country:{partner_types:['individual'],payout_currency:'JPY'},disclosure:{},tax:{},privacy:{},settlement:{basis:'confirmed_before_month_end'},return_hold:{days:30},lifetime_referral:{rate_bps:100,duration:'lifetime',referral_model:'first_valid_touch',priority:'product_first',terms_version:'lifetime-1'}})){
   const result=await rpc('admin_authorize_affiliate_operating_policy',kind,kind==='country'?'KR':'','OPERATOR-local','2026-01-01',null,'Dummy evidence only',decision,'Disposable local demo');
   if(kind==='country')country=result.id;
  }
  const partner=(await rpc('review_affiliate_application',app,'approved','Test approval')).partner_id;
  await rpc('admin_set_affiliate_product_rule',900002,true,100,'Local item');
  await clearSyntheticPartner(db,as,partner,country,ids.admin,ids.buyer);
  await as(ids.admin);
  const issue=v=>rpc('admin_issue_affiliate_offer',partner,v,'Synthetic test document, eligible JPY purchases at 1% lifetime');
  const first=await issue('v1');
  await db.exec("reset role;alter table affiliate_paid_offers disable trigger immutable;update affiliate_paid_offers set issued_at=issued_at-interval '1 second';alter table affiliate_paid_offers enable trigger immutable");await as(ids.admin);
  const latest=await issue('v2');
  await as(ids.buyer);assert.equal(await rpc('affiliate_my_offer'),null);
  await assert.rejects(rpc('accept_affiliate_lifetime_terms','offer-'+latest),/ACTIVE_PARTNER_REQUIRED/);
  await as(ids.other);assert.equal((await rpc('affiliate_my_offer')).id,latest);
  for(const key of ['offer-'+first,'lifetime-1'])await assert.rejects(rpc('accept_affiliate_lifetime_terms',key),/CURRENT_PAID_OFFER_REQUIRED/);
  await as(ids.admin);
  await rpc('admin_record_affiliate_checks',evidence,true,'Local evidence only');
  await save({...launch,international_payouts_enabled:true});
  await as(ids.other);await assert.rejects(rpc('create_affiliate_invitation_link'));
  await as(ids.admin);await save({lifetime_acquisition_enabled:false,international_payouts_enabled:false});
  await as(ids.other);
  await rpc('accept_affiliate_lifetime_terms','offer-'+latest);
  await as(ids.admin);
  await assert.rejects(save(launch),/AFFILIATE_NOT_READY/);
  const status=await rpc('admin_affiliate_launch_status',true);
  assert.deepEqual(status.missing,[]);assert.equal(status.released,false);
  const started=await save({...launch,international_payouts_enabled:true});
  assert.equal(started.policy_version,'lifetime-1');assert.equal(started.minimum_payout_minor,200);assert.equal(started.payout_requests_enabled,false);
  await as(ids.other);
  assert.equal((await rpc('affiliate_my_offer')).ready,true);
  const invite=await rpc('create_affiliate_invitation_link');
  const product=await rpc('create_affiliate_product_link',900002,null,null,'new-member-scope-key');
  await as(ids.admin);
  await save({...launch,link_creation_enabled:false});
  await as(null,'service_role');
  assert.equal((await rpc('affiliate_redirect_destination',product.code)).trackable,false);
  assert.equal((await rpc('affiliate_redirect_destination',invite.code)).trackable,true);
  await as(ids.admin);
  await save({...launch,invitation_links_enabled:false});
  await as(null,'service_role');
  assert.equal((await rpc('affiliate_redirect_destination',invite.code)).trackable,false);
  await as(ids.admin);await issue('v3');
  await as(ids.other);assert.equal((await rpc('affiliate_my_offer')).ready,false);
  await assert.rejects(rpc('create_affiliate_product_link',900002,null,null,'pending-contract-key'),/AFFILIATE_POLICY/);
  await as(ids.admin);
  await rpc('admin_record_affiliate_checks',{},false,'Revoke new business');
  assert.equal((await rpc('affiliate_public_status')).lifetime_acquisition_enabled,false);
 }finally{await db.close();}
});

test('batch boundaries and separate lifetime-only product scope survive real checkout',async()=>{
 const {db,as,rpc,links,signup,click,prepare,approveBuyer,order}=await lifetimeDatabase();
 try{
  await db.exec("reset role;update products set name='手動歯ブラシ',category='Oral Care',sd_wholesale_price=2000 where id=900002");
  await as(ids.admin);
  const catalog=await rpc('admin_affiliate_catalog',['Oral Care',5,1,'qualified',0]);
  const item=catalog.rows.find(i=>i.product_id===900002);assert.ok(item);
  const apply=()=>rpc('admin_apply_affiliate_catalog',[JSON.stringify([{product_id:item.product_id,rule_id:item.rule_id}]),5,1,'lifetime','Test item only']);
  await as(lifetimeIds.partnerA);await assert.rejects(apply(),/ADMIN_REQUIRED/);
  await as(ids.admin);assert.equal(await apply(),1);
  await assert.rejects(apply(),/STALE_CATALOG_SELECTION/);
  await as(lifetimeIds.partnerA);await assert.rejects(rpc('create_affiliate_product_link',[900002,null,null,'excluded-product-test']),/PRODUCT_NOT_ELIGIBLE/);
  const uid='11000000-0000-0000-0000-000000000008',hash='3'.repeat(64);
  await click(links[0].invitation.code,hash);await signup(uid,await prepare(hash));await approveBuyer(uid);
  const purchase=await order(uid,[900002]);
  await db.exec('reset role');
  assert.deepEqual((await db.query('select a.commission_type,l.direct_rate_bps from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=$1',[purchase.order_id])).rows,[{commission_type:'lifetime_referral',direct_rate_bps:100}]);
 }finally{await db.close();}
});
