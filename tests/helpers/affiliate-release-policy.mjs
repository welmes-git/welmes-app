// Synthetic approval fixture, only called by disposable local database tests.
export async function approveSyntheticAffiliatePolicies(db, as, admin, reviewer) {
  await db.exec('reset role');
  await db.query('update members set is_admin=true where auth_id=$1',[reviewer]);
  await as(admin);
  const ids={};
  for(const [kind,country,decision] of [
    ['country','JP',{partner_types:['creator','individual','business','agency','invited'],payout_currency:'JPY'}],
    ['privacy','',{}],['disclosure','',{}],['tax','',{}],
    ['settlement','',{basis:'confirmed_before_month_end'}],
    ['return_hold','',{days:30}],
  ]) {
    ids[kind]=(await db.query('select admin_submit_affiliate_release_policy($1,$2,$3,now()-interval \'1 day\',null,$4,$5::jsonb) id',[
      kind,country,'synthetic-qa-v1','Synthetic local test approval only; not legal or tax advice',JSON.stringify(decision),
    ])).rows[0].id;
  }
  await as(reviewer);
  for(const id of Object.values(ids)) await db.query("select admin_review_affiliate_release_policy($1,'approved','Independent synthetic QA policy fixture only')",[id]);
  await db.exec('reset role');
  // Preserve the original test of unapproved operational hold; setting 30 days
  // here would otherwise change unrelated delivery confirmation assertions.
  await db.exec('update affiliate_program_settings set commission_return_hold_days=null where id');
  // Disposable synthetic time fixture only. The public policy-submission RPC
  // rejects zero days; QA uses a superuser change to avoid a real 30-day wait.
  await db.query("update affiliate_release_policies set decision='{\"days\":0}' where id=$1",[ids.return_hold]);
  await db.query('update members set is_admin=false where auth_id=$1',[reviewer]);
  return ids;
}

export async function clearSyntheticPartner(db, as, partnerId, countryPolicy, admin, reviewer) {
  await as(admin);
  await db.query('select admin_submit_affiliate_partner_clearance($1,$2,$3,$4)',[partnerId,countryPolicy,'Synthetic QA tax document reference','Synthetic QA payout profile reference']);
  await db.exec('reset role');await db.query('update members set is_admin=true where auth_id=$1',[reviewer]);
  await as(reviewer);
  await db.query("select admin_review_affiliate_partner_clearance($1,'approved','Independent synthetic QA partner clearance')",[partnerId]);
  await db.exec('reset role');await db.query('update members set is_admin=false where auth_id=$1',[reviewer]);
}

export async function syntheticFirstPayout(db) {
  await db.query(`select admin_affiliate_first_payout('{"monthly":"fixture","simulation":"fixture","refund":"fixture","reconciliation":"fixture","approval":"synthetic"}',true,'Local isolated simulation only, no money')`);
}
