import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
const read=p=>fs.readFile(new URL(p,import.meta.url),'utf8');

test('public intake records an application without earning rights and limits data retention to new unconverted intake',async()=>{
 const db=new PGlite({extensions:{pgcrypto}});
 try{
  await db.exec(await read('./helpers/supabase-local-platform.sql'));
  await db.exec(await read('../supabase_schema.sql'));
  await db.exec(await read('../supabase/migrations/20261213_affiliate_foundation.sql'));
  await db.exec(await read('../supabase/migrations/20270121_affiliate_application_intake.sql'));
  const users=['00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000202','00000000-0000-0000-0000-000000000203'];
  for(const id of users)await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);
  await db.exec('update affiliate_program_settings set program_public=true,applications_open=true');
  const as=async id=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false)",[id||'']);await db.exec('set role authenticated');};
  await as(users[0]);
  const q='select submit_affiliate_application($1,$2,\'en\',\'Contact\',\'contact@example.test\',$3,\'[{"type":"website","url":"https://example.test"}]\', $4) id';
  await assert.rejects(db.query(q,['business','JP','Example','pilot-1']),/APPLICATION_NOTICE_REQUIRED/);
  await assert.rejects(db.query(q,['individual','JP','Example','application-2026-12-12']),/INTAKE_JP_BUSINESS_ONLY/);
  await assert.rejects(db.query(q,['business','US','Example','application-2026-12-12']),/INTAKE_JP_BUSINESS_ONLY/);
  const id=(await db.query(q,['business','JP','Example','application-2026-12-12'])).rows[0].id;
  assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from affiliate_commission_ledger')).rows[0].n,0);
  await assert.rejects(db.query('select purge_affiliate_intake()'),/permission denied/);
  await db.exec('reset role');
  await db.query("update affiliate_applications set updated_at=now()-interval '91days' where id=$1",[id]);
  const insert="insert into affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,terms_version,updated_at) values($1,'business','JP','en','Contact','contact@example.test','[{\"type\":\"website\",\"url\":\"https://example.test\"}]',$2,now()-interval '91days') returning id";
  const linked=(await db.query(insert,[users[1],'application-2026-12-12'])).rows[0].id;
  await db.query("insert into affiliate_accounts(auth_user_id,application_id,partner_type,approved_by) values($1,$2,'business',$1)",[users[1],linked]);
  const legacy=(await db.query(insert,[users[2],'pilot-1'])).rows[0].id;
  assert.equal((await db.query('select purge_affiliate_intake() n')).rows[0].n,1);
  assert.deepEqual((await db.query('select id from affiliate_applications order by id')).rows.map(r=>r.id).sort(),[linked,legacy].sort());
  assert.equal((await db.query('select count(*)::int n from affiliate_terms_acceptances')).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n,1);
  await assert.rejects(db.query("delete from affiliate_terms_acceptances where terms_version='application-2026-12-12'"),/AFFILIATE_RECORD_IMMUTABLE/);
 }finally{await db.close();}
});
