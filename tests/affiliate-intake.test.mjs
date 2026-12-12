import test from 'node:test';
import assert from 'node:assert/strict';
import {fulfilmentDatabase} from './helpers/fulfilment-database.mjs';

test('public intake records an application without earning rights and limits data retention to new unconverted intake',async()=>{
 const {db}=await fulfilmentDatabase();
 try{
  const users=['00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000202','00000000-0000-0000-0000-000000000203'];
  for(const id of users)await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);
  await db.exec('update affiliate_program_settings set program_public=true,applications_open=true');
  const as=async id=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false)",[id||'']);await db.exec('set role authenticated');};
  await as(users[0]);
  const q='select submit_affiliate_application($1,$2,\'en\',\'Contact\',\'contact@example.test\',$3,\'[{"type":"website","url":"https://example.test"}]\', $4) id';
  await assert.rejects(db.query(q,['business','JP','Example','pilot-1']),/APPLICATION_NOTICE_REQUIRED/);
  await assert.rejects(db.query(q,['individual','JP','Example','application-2026-12-12']),/INTAKE_JP_BUSINESS_ONLY/);
  await assert.rejects(db.query(q,['business','US','Example','application-2026-12-12']),/INTAKE_JP_BUSINESS_ONLY/);
  await db.exec('reset role; update affiliate_program_settings set direct_commission_enabled=true');
  await as(users[0]);
  await assert.rejects(db.query(q,['business','JP','Example','lifetime-1']),/APPLICATION_NOTICE_REQUIRED/);
  const args=['business','JP','Example','application-2026-12-12'];
  const first=(await db.query(q,args)).rows[0].id;
  const withdraw=async id=>(await db.query('select withdraw_affiliate_intake($1) ok',[id])).rows[0].ok;
  await assert.rejects(db.query(q,args),/APPLICATION_ALREADY_ACTIVE/);
  await as(users[1]);
  assert.equal(await withdraw(first),false);
  await db.exec('reset role;set role anon');
  await assert.rejects(withdraw(first),/permission denied/);
  await as(users[0]);
  assert.equal(await withdraw(first),true);
  assert.equal(await withdraw(first),false);
  await db.exec('reset role; update affiliate_program_settings set direct_commission_enabled=false');
  assert.equal((await db.query("select count(*)::int n from affiliate_audit_log where action='application_withdrawn'")).rows[0].n,1);
  await as(users[0]);
  const id=(await db.query(q,['business','JP','Example','application-2026-12-12'])).rows[0].id;
  assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from affiliate_commission_ledger')).rows[0].n,0);
  await assert.rejects(db.query('select purge_affiliate_intake()'),/permission denied/);
  await db.exec('reset role');
  await db.query("update affiliate_applications set updated_at=now()-interval '91days' where id=$1",[id]);
  const insert="insert into affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,terms_version,updated_at) values($1,'business','JP','en','Contact','contact@example.test','[{\"type\":\"website\",\"url\":\"https://example.test\"}]',$2,now()-interval '91days') returning id";
  const linked=(await db.query(insert,[users[1],'application-2026-12-12'])).rows[0].id;
  await db.query("insert into affiliate_accounts(auth_user_id,application_id,partner_type,approved_by,status) values($1,$2,'business',$1,'suspended')",[users[1],linked]);
  const legacy=(await db.query(insert,[users[2],'pilot-1'])).rows[0].id;
  await as(users[1]);assert.equal(await withdraw(linked),false);
  await as(users[2]);assert.equal(await withdraw(legacy),false);
  await db.exec('reset role');
  assert.equal((await db.query('select purge_affiliate_intake() n')).rows[0].n,1);
  assert.deepEqual((await db.query('select id from affiliate_applications order by id')).rows.map(r=>r.id).sort(),[linked,legacy].sort());
  assert.equal((await db.query('select count(*)::int n from affiliate_terms_acceptances')).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n,1);
  await assert.rejects(db.query("delete from affiliate_terms_acceptances where terms_version='application-2026-12-12'"),/AFFILIATE_RECORD_IMMUTABLE/);
 }finally{await db.close();}
});

test('global intake uses verified profile, permits members without a site and separates earning consent',async()=>{
 const {db,as}=await fulfilmentDatabase();
 try{
  await db.exec('update affiliate_program_settings set program_public=true,applications_open=true');
  const uid='00000000-0000-0000-0000-000000000002';
  await as(uid);
  const submit=(type,country,business=null,channel={type:'member'})=>db.query(
   "select submit_affiliate_application($1,$2,'en','Name','other@example.test',$3,$4::jsonb,'global-intake-2026-12-12') id",
   [type,country,business,JSON.stringify([channel])]);
  await assert.rejects(submit('individual','ZZ'),/INVALID_AFFILIATE/);
  await assert.rejects(submit('agency','JP'),/INVALID_AFFILIATE/);
  await assert.rejects(submit('business','KR'),/INVALID_AFFILIATE/);
  await assert.rejects(submit('creator','GB',null,{type:'social',url:'https://example.test/?token=bad'}),/INVALID_AFFILIATE_CHANNEL/);
  for(const [type,country] of [['individual','JP'],['individual','US'],['creator','KR'],['business','TW']]){
   const id=(await submit(type,country,type==='business'?'Fixture':null,type==='individual'?undefined:{type:'social',url:'https://example.test/channel'})).rows[0].id;
   const row=(await db.query('select * from affiliate_applications where id=$1',[id])).rows[0];
   assert.equal(row.contact_email,'buyer@example.test');
   assert.equal(row.country_code,country);
   await assert.rejects(submit('individual','JP'),/APPLICATION_ALREADY_ACTIVE/);
   assert.equal((await db.query('select withdraw_affiliate_intake($1) ok',[id])).rows[0].ok,true);
  }
  assert.equal((await db.query('select terms_version from affiliate_terms_acceptances')).rows[0].terms_version,'global-intake-2026-12-12');
  await assert.rejects(db.query("select accept_affiliate_lifetime_terms('lifetime-1')"),/ACTIVE_PARTNER_REQUIRED/);
  await db.exec('reset role');
  assert.equal((await db.query("select count(*)::int n from affiliate_audit_log where action='application_withdrawn' and new_value->>'version'='global-intake-2026-12-12'")).rows[0].n,4);
  assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n,0);
 }finally{await db.close();}
});
