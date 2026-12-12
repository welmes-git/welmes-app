import { fulfilmentDatabase, ids } from './fulfilment-database.mjs';
import { approveSyntheticAffiliatePolicies, clearSyntheticPartner } from './affiliate-release-policy.mjs';

export const lifetimeIds = { ...ids, partnerA: ids.other, partnerB: '00000000-0000-0000-0000-000000000004' };
export const shipping = { company: 'Fixture importer', recipient: 'Synthetic buyer', phone: '+821000000000', addressLine1: '1 Test Street', city: 'Seoul', zipCode: '12345', countryCode: 'KR', country: 'South Korea' };
export async function lifetimeDatabase({ productRateBps = 100, globalMember = false, database } = {}) {
  const f = await fulfilmentDatabase({database}); const { db, as } = f;
  await db.exec('reset role');
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'partner-b@example.test',now())", [lifetimeIds.partnerB]);
  const policies = await approveSyntheticAffiliatePolicies(db, as, ids.admin, ids.buyer);
  await db.exec('reset role');
  await db.query("update affiliate_program_settings set program_public=true,applications_open=true,link_creation_enabled=true,attribution_enabled=true,direct_commission_enabled=true,default_direct_rate_bps=$1,policy_version='pilot-1' where id",[productRateBps]);
  const partners = [];
  for (const uid of [lifetimeIds.partnerA, lifetimeIds.partnerB]) {
    await as(uid);
    const app = (await db.query(globalMember && uid===lifetimeIds.partnerA
      ? `select submit_affiliate_application('individual','JP','en','Synthetic member',null,null,'[{"type":"member"}]'::jsonb,'global-intake-2026-12-12') id`
      : "select submit_affiliate_application('business','JP','en','Synthetic partner','fixture@example.test','Local Business','[{\"type\":\"website\",\"url\":\"https://example.test\"}]'::jsonb,'application-2026-12-12') id")).rows[0].id;
    await as(ids.admin);
    const account = (await db.query("select review_affiliate_application($1,'approved','Synthetic test approval') result", [app])).rows[0].result;
    await clearSyntheticPartner(db, as, account.partner_id, policies.country, ids.admin, ids.buyer);
    partners.push(account.partner_id);
    await as(ids.admin);
    const offer=(await db.query("select admin_issue_affiliate_offer($1,'synthetic-v1','Local synthetic terms only. Lifetime 1% of eligible pretax goods.') id",[account.partner_id])).rows[0].id;
    await as(uid); await db.query("select accept_affiliate_lifetime_terms($1)",['offer-'+offer]);
  }
  await as(ids.admin);
  const policy = (await db.query(`select admin_submit_affiliate_release_policy('lifetime_referral','','lifetime-1',now()-interval '1 day',null,'Synthetic local policy; NOT legal approval',
   '{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}') id`)).rows[0].id;
  await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[ids.buyer]);await as(ids.buyer);
  await db.query("select admin_review_affiliate_release_policy($1,'approved','Independent synthetic lifetime approval')",[policy]);
  await db.exec('reset role');await db.query('update members set is_admin=false where auth_id=$1',[ids.buyer]);
  await db.exec(`update affiliate_program_settings set invitation_links_enabled=true where id;
   update products set wholesale_price=10000,stock=1000,set_options='[{"id":"S","unitsPerSet":2,"wholesalePrice":10000}]' where id=900002;
   insert into products(id,name,name_en,name_en_status,brand,wholesale_price,stock,status,set_options)
   values(900003,'Other eligible product','Other eligible product','human_approved','Fixture',20000,1000,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":20000}]');
   insert into affiliate_product_rules(product_id,eligible,direct_rate_bps,policy_version,reason,actor_id)
   select p,true,${productRateBps},'one-percent-fixture','Synthetic local rule','00000000-0000-0000-0000-000000000001' from unnest(array[900002,900003]) p;`);
  await as(ids.admin);
  await db.query("select affiliate_set_return_hold_days(30,'Synthetic policy for activation')");
  await db.query(`select admin_record_affiliate_checks('{"supabase":"local","resend":"local","privacy":"local","payment":"local"}',true,'Synthetic disposable readiness only')`);
  await db.query("select admin_set_affiliate_flags('{\"lifetime_acquisition_enabled\":true,\"invitation_links_enabled\":true}'::jsonb,'Synthetic local feature activation')");
  // Restore the original hold fixture after the production activation checks.
  await db.exec('reset role; update affiliate_program_settings set commission_return_hold_days=null where id');
  const links = [];
  for (const uid of [lifetimeIds.partnerA,lifetimeIds.partnerB]) {
    await as(uid);
    links.push({ product:(await db.query("select create_affiliate_product_link(900002,null,null,$1) result",['lifetime-product-'+uid])).rows[0].result,
      invitation:(await db.query('select create_affiliate_invitation_link() result')).rows[0].result });
  }
  const rpc = async (name,args=[]) => (await db.query(`select ${name}(${args.map((_, i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
  const click = async (code, hash) => {await as(null,'service_role'); return rpc('affiliate_record_qualified_click',[code,Buffer.from(hash,'hex')]);};
  const prepare = async hash => {await as(null,'service_role');return rpc('prepare_affiliate_signup',[hash]);};
  const signup = async (uid,receipt,confirmed=true) => {
    await db.exec('reset role');
    await db.query('insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,$2,$3::jsonb,$4)',
      [uid,uid+'@example.test',JSON.stringify(receipt?{affiliate_signup_receipt:receipt}:{}),confirmed?new Date().toISOString():null]);
    return (await db.query('select id from members where auth_id=$1',[uid])).rows[0].id;
  };
  const approveBuyer = async uid => {await db.exec('reset role');await db.query("update members set application_state='submitted',company_name='Synthetic importer',status='approved' where auth_id=$1",[uid]);};
  const order = async (uid,products=[900003],hash=null,key=crypto.randomUUID()) => {
    await as(uid);
    const items = JSON.stringify(products.map(product_id=>({product_id,set_option_id:'S',quantity:1})));
    return rpc('place_order_with_affiliate',[items,JSON.stringify(shipping),'bank_transfer',null,null,'JPY',null,key,hash]);
  };
  return { ...f, partners, links, rpc, click, prepare, signup, approveBuyer, order, policies };
}
