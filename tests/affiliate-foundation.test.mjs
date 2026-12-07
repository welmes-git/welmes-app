import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const read = path => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('affiliate foundation keeps enrollment private and requires staff review', async () => {
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(await read('./helpers/supabase-local-platform.sql'));
    await db.exec(await read('../supabase_schema.sql'));
    await db.exec(await read('../supabase/migrations/20261213_affiliate_foundation.sql'));
    const admin = '00000000-0000-0000-0000-000000000001';
    const applicant = '00000000-0000-0000-0000-000000000002';
    const other = '00000000-0000-0000-0000-000000000003';
    await db.exec(`insert into auth.users(id,email) values
      ('${admin}','admin@example.test'),('${applicant}','applicant@example.test'),('${other}','other@example.test');
      update members set is_admin=true,status='approved' where auth_id='${admin}';
      update affiliate_program_settings set program_public=true,applications_open=true where id;`);
    const as = async (id, role = 'authenticated') => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role',$2,false)", [id || '', role]);
      await db.exec(`set role ${role}`);
    };
    await as(applicant);
    const submitted = await db.query(`select public.submit_affiliate_application(
      'creator','JP','en','Test Applicant','applicant@example.test',null,
      '[{"type":"website","url":"https://example.test/channel"}]'::jsonb,'pilot-1') as id`);
    const applicationId = submitted.rows[0].id;
    assert.equal((await db.query('select count(*)::int n from affiliate_applications')).rows[0].n, 1);
    assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n, 0);
    await assert.rejects(db.query("select public.review_affiliate_application($1,'approved','review')", [applicationId]), /ADMIN_REQUIRED/);
    await assert.rejects(db.query("insert into affiliate_links(partner_id,code) values(gen_random_uuid(),'attacker-code-123')"), /permission denied/);
    await as(other);
    assert.equal((await db.query('select count(*)::int n from affiliate_applications')).rows[0].n, 0);
    await as(admin);
    const reviewed = await db.query("select public.review_affiliate_application($1,'approved','Channel reviewed') as result", [applicationId]);
    assert.equal(reviewed.rows[0].result.status, 'approved');
    const partnerId = reviewed.rows[0].result.partner_id;
    await db.exec('reset role');
    await db.query(`insert into affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason)
      values($1,'accrual','pending',1,'JPY','immutable-fixture','test','fixture')`, [partnerId]);
    await assert.rejects(db.query("update affiliate_commission_ledger set amount_minor=2 where idempotency_key='immutable-fixture'"), /AFFILIATE_RECORD_IMMUTABLE/);
    await assert.rejects(db.query("delete from affiliate_commission_ledger where idempotency_key='immutable-fixture'"), /AFFILIATE_RECORD_IMMUTABLE/);
    await as(applicant);
    assert.equal((await db.query("select status from affiliate_accounts where auth_user_id=$1", [applicant])).rows[0].status, 'active');
    assert.equal((await db.query('select count(*)::int n from affiliate_audit_log')).rows[0].n, 0);
    await as(other);
    assert.equal((await db.query('select count(*)::int n from affiliate_accounts')).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int n from affiliate_commission_ledger')).rows[0].n, 0);
    await as(null, 'anon');
    await assert.rejects(db.query('select * from affiliate_applications'), /permission denied/);
  } finally {
    await db.close();
  }
});
