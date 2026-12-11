#!/usr/bin/env node
// Rehearse only the additive Lifetime migration delta on a fresh isolated SQL
// database seeded with representative pre-Lifetime affiliate history. No env
// Supabase target, credentials, connected DB or production endpoint is read.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import postgres from 'postgres';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {createHash} from 'node:crypto';

const root=new URL('../',import.meta.url);
const read=path=>fs.readFile(new URL(path,root),'utf8');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const db=new PGlite({extensions:{pg_trgm,pgcrypto}});
const migrationFiles=(await fs.readdir(new URL('supabase/migrations/',root)))
 .filter(name=>name.endsWith('.sql')).sort();
const delta=migrationFiles.filter(name=>/^202701(?:1[4-9]|20)_/.test(name));
const baseline=migrationFiles.filter(name=>!/^202701(?:1[4-9]|20)_/.test(name));
assert.equal(delta.length,7,'expected exactly 20270114–20270120');
assert.equal(baseline.at(-1),'20270113_server_read_grants.sql');
assert.equal(baseline.length,118,'expected every pre-Lifetime migration through 20270113');
const row=async sql=>(await db.query(sql)).rows[0];
const migrationHash=async name=>createHash('sha256').update(await read('supabase/migrations/'+name)).digest('hex');

try{
 await db.exec(await read('tests/helpers/supabase-local-platform.sql'));
 await db.exec(await read('supabase_schema.sql'));
 await db.exec(await read('supabase/bootstrap/commerce-relations.sql'));
 await db.exec(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at)
  values('00000000-0000-0000-0000-000000000001','install-admin@example.test','{"company_name":"Rehearsal admin"}',now());
  update members set is_admin=true,status='approved' where email='install-admin@example.test';`);
 for(const file of migrationFiles.filter(name=>!/^202701(?:1[4-9]|20)_/.test(name)))await db.exec(await read('supabase/migrations/'+file));

 const partnerAuth='00000000-0000-0000-0000-000000000091';
 const reviewerAuth='00000000-0000-0000-0000-000000000092';
 await db.exec(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at)
  values('${partnerAuth}','migration-rehearsal@example.test','{"company_name":"Historical affiliate"}',now()),
        ('${reviewerAuth}','migration-reviewer@example.test','{"company_name":"Independent reviewer"}',now());
  update members set is_admin=true,status='approved' where auth_id='${reviewerAuth}';`);
 const as=async(uid,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role',$2,false)",[uid||'',role]);await db.exec('set role '+role);};
 const policyIds=[];
 for(const [kind,country,decision] of [['country','JP',{partner_types:['creator'],payout_currency:'JPY'}],['privacy','',{}],['disclosure','',{}],['tax','',{}],['settlement','',{basis:'confirmed_before_month_end'}],['return_hold','',{days:30}]]){
  await as('00000000-0000-0000-0000-000000000001');
  const submitted=await db.query("select admin_submit_affiliate_release_policy($1,$2,$3,now()-interval '1 day',null,$4,$5::jsonb) id",[kind,country,'synthetic-pre-lifetime-v1','Local-only pre-Lifetime schema fixture; not legal approval',JSON.stringify(decision)]);
  policyIds.push(submitted.rows[0].id);
  await as(reviewerAuth);
  await db.query("select admin_review_affiliate_release_policy($1,'approved','Local-only independent migration fixture')",[submitted.rows[0].id]);
 }
 await db.exec('reset role; update affiliate_program_settings set program_public=true,applications_open=true where id');
 await as(partnerAuth);
 const application=await db.query("select submit_affiliate_application('creator','JP','en','Historical fixture','migration-rehearsal@example.test',null,'[{\"type\":\"website\",\"url\":\"https://example.test\"}]'::jsonb,'pilot-1') id");
 await as('00000000-0000-0000-0000-000000000001');
 const review=await db.query("select review_affiliate_application($1,'approved','Local-only migration baseline') result",[application.rows[0].id]);
 const partnerId=review.rows[0].result.partner_id;
 await db.exec('reset role');
 await db.exec(`insert into products(id,name,name_en,name_en_status,brand,wholesale_price,original_price,stock,status,set_options)
   values(990001,'Historical affiliate product','Historical affiliate product','human_approved','Fixture',10000,15000,10,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":10000}]');
  insert into affiliate_product_rules(product_id,eligible,direct_rate_bps,policy_version,reason,actor_id)
   values(990001,true,200,'pilot-1','Pre-Lifetime 2% product rule','00000000-0000-0000-0000-000000000001');
  insert into affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
   values('${partnerId}','adjustment','confirmed',100,'JPY','migration-rehearsal-legacy-entry','prior_financial_event','Immutable pre-Lifetime ledger fixture','00000000-0000-0000-0000-000000000001');
  update affiliate_program_settings set program_public=false,applications_open=false,link_creation_enabled=false,
   attribution_enabled=false,direct_commission_enabled=false,indirect_commission_enabled=false,
   campaigns_enabled=false,payout_requests_enabled=false,commission_return_hold_days=null where id;
  update members set is_admin=false where auth_id='${reviewerAuth}';`);

 const before=await row(`select
  (select count(*)::int from affiliate_applications) applications,
  (select count(*)::int from affiliate_accounts) accounts,
  (select count(*)::int from affiliate_product_rules) product_rules,
  (select direct_rate_bps from affiliate_product_rules where product_id=990001 order by valid_from desc,id desc limit 1) product_rate_bps,
  (select count(*)::int from affiliate_commission_ledger) ledger_rows,
  (select sum(amount_minor)::bigint from affiliate_commission_ledger) ledger_net_minor,
  (select md5(coalesce(string_agg(to_jsonb(l)::text,'|' order by l.id),'')) from affiliate_commission_ledger l) ledger_digest,
  (select md5(coalesce(string_agg(to_jsonb(a)::text,'|' order by a.id),'')) from affiliate_accounts a) accounts_digest,
  (select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by r.id),'')) from affiliate_product_rules r) product_rules_digest`);
 const original=before;assert.equal(Number(original.ledger_rows),1);assert.equal(Number(original.ledger_net_minor),100);
 assert.equal(Number(original.product_rate_bps),200);
 for(const file of delta)await db.exec(await read('supabase/migrations/'+file));
 const after=await row(`select
  (select count(*)::int from affiliate_applications) applications,
  (select count(*)::int from affiliate_accounts) accounts,
  (select count(*)::int from affiliate_product_rules) product_rules,
  (select direct_rate_bps from affiliate_product_rules where product_id=990001 order by valid_from desc,id desc limit 1) product_rate_bps,
  (select count(*)::int from affiliate_commission_ledger) ledger_rows,
  (select sum(amount_minor)::bigint from affiliate_commission_ledger) ledger_net_minor,
  (select md5(coalesce(string_agg(to_jsonb(l)::text,'|' order by l.id),'')) from affiliate_commission_ledger l) ledger_digest,
  (select md5(coalesce(string_agg(to_jsonb(a)::text,'|' order by a.id),'')) from affiliate_accounts a) accounts_digest,
  (select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by r.id),'')) from affiliate_product_rules r) product_rules_digest,
  (select lifetime_acquisition_enabled from affiliate_program_settings where id) acquisition_enabled,
  (select invitation_links_enabled from affiliate_program_settings where id) invitation_enabled,
  (select count(*)::int from affiliate_member_referrals) lifetime_relations,
  (select count(*)::int from affiliate_release_policies where kind='lifetime_referral') lifetime_policies`);
 const migrated=after;
 for(const key of ['applications','accounts','product_rules','ledger_rows','ledger_net_minor','ledger_digest','accounts_digest','product_rules_digest'])assert.equal(String(migrated[key]),String(original[key]),key);
 assert.equal(Number(migrated.product_rate_bps),200,'migration alone must not rewrite historical product rate rules');
 assert.equal(migrated.acquisition_enabled,false);assert.equal(migrated.invitation_enabled,false);
 assert.equal(Number(migrated.lifetime_relations),0);assert.equal(Number(migrated.lifetime_policies),0);
 const evidence={observed_at:new Date().toISOString(),scope:'Isolated PGlite upgrade simulation; fresh WELMES schema through 20270113 plus synthetic legacy affiliate/account/product/rule/ledger rows; apply exact 20270114–20270120 delta only; no remote URL or credentials used.',baseline_migration_count:baseline.length,baseline_first:baseline[0],baseline_latest:baseline.at(-1),delta_migrations:await Promise.all(delta.map(async file=>({file,sha256:await migrationHash(file)}))),before:original,after:migrated,existing_application_account_rule_and_ledger_hashes_preserved:true,activation_flags_remain_closed:true,legacy_product_rate_remains_200bps_until_explicit_activation:true,lifetime_relations_created:0,lifetime_policy_created:0,passed:true,limitations:['This exercises the known local 20270113 migration baseline, not a fresh restore of the current Production database.','A fresh encrypted Production backup, exact current remote function/grant/RLS/index comparison and restore/forward bundle rehearsal remain mandatory before deployment.','PGlite and synthetic historical rows do not certify PostgreSQL 17 Production scale.']};
 const out=new URL('output/lifetime-rc-20261210/commercial-migration-upgrade-rehearsal.json',root);
 await fs.writeFile(out,JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence,null,2));
}finally{await db.close();}
