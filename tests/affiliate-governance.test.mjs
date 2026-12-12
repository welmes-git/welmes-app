import test from 'node:test';
import assert from 'node:assert/strict';
import {fulfilmentDatabase,ids} from './helpers/fulfilment-database.mjs';

test('operating authorization is explicit, creates a new record and retains independent financial clearance',async()=>{
 const {db,as}=await fulfilmentDatabase();
 try{
  await as(ids.admin);
  const old=(await db.query("select admin_submit_affiliate_release_policy('privacy','','historical-pending',now(),null,'Synthetic historical policy','{}') id")).rows[0].id;
  await assert.rejects(db.query("select admin_review_affiliate_release_policy($1,'approved','No fake second reviewer')",[old]),/POLICY_SECOND_ADMIN_REQUIRED/);
  const query="select admin_authorize_affiliate_operating_policy('privacy','',$1,now(),null,'Synthetic operator fact reference','{}','Delegated operating policy; no expert opinion') result";
  await assert.rejects(db.query(query,['historical-pending']),/NEW_OPERATOR_POLICY_AND_REASON_REQUIRED/);
  await as(ids.other);await assert.rejects(db.query(query,['OPERATOR-synthetic-test']),/ADMIN_REQUIRED/);
  await as(ids.admin);const r=(await db.query(query,['OPERATOR-synthetic-test'])).rows[0].result;
  assert.equal(r.approval_mode,'authorized_operator');assert.equal(r.status,'approved');
  const row=(await db.query('select * from affiliate_release_policies where id=$1',[r.id])).rows[0];
  assert.equal(row.submitted_by,ids.admin);assert.equal(row.reviewed_by,ids.admin);
  const historical=(await db.query('select status,reviewed_by,approval_mode from affiliate_release_policies where id=$1',[old])).rows[0];
  assert.deepEqual(historical,{status:'pending',reviewed_by:null,approval_mode:'independent'});
  assert.equal((await db.query("select count(*)::int n from affiliate_audit_log where action='operating_policy_authorized'")).rows[0].n,1);
  await db.exec('reset role');
  const policy=await db.query("select pg_get_functiondef('public.admin_review_affiliate_partner_clearance(uuid,text,text)'::regprocedure) definition");
  assert.match(policy.rows[0].definition,/c.submitted_by\s*=\s*auth.uid\(\)/);
  assert.equal((await db.query('select payout_requests_enabled from affiliate_program_settings')).rows[0].payout_requests_enabled,false);
 }finally{await db.close();}
});
