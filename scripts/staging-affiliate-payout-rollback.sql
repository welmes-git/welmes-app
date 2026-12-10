-- QA ONLY, exact isolated project zkzxrpfmoskwhitkaudu. No outbound API.
-- Paid-result rows are synthetic and rolled back; no paid record persists.
begin;
create temporary table qa_payouts(path text,partner_id uuid,batch_id uuid,amount bigint);
grant select,insert,update on qa_payouts to authenticated;
select set_config('request.jwt.claim.sub','e25e443d-8e79-4810-8f10-b6f4395e92ba',true);
set local role authenticated;
select public.affiliate_request_payout('2026-10-01','QA-ROLLBACK-NORMAL-PARTNER-20261209');
reset role;
select set_config('request.jwt.claim.sub','06c0ceb8-276a-4860-8f30-c02672f0c97b',true);
set local role authenticated;
select public.affiliate_request_payout('2026-10-01','QA-ROLLBACK-RECOVERED-PARTNER-20261209');
reset role;
select set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
set local role authenticated;
insert into qa_payouts(path,partner_id,batch_id,amount)
select 'normal+refund_recovery',null,(r->>'batch_id')::uuid,(r->>'total_minor')::bigint
from (select public.admin_create_affiliate_payout_batch('2026-10-01','QA-ROLLBACK-BATCH-20261209',
  'STAGING ROLLBACK ONLY: two synthetic QA partners; no actual payment or transfer') r) x;
do $$begin
  begin
    perform public.admin_approve_affiliate_payout_batch((select batch_id from qa_payouts),'Self approval must fail');
    raise exception 'QA_SELF_APPROVAL_WAS_ALLOWED';
  exception when others then
    if sqlerrm not like '%PAYOUT_APPROVAL_REQUIRES_SECOND_ADMIN%' then raise; end if;
  end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','14847445-45e8-4a3d-addb-16c0ee606a9f',true);
set local role authenticated;
select public.admin_approve_affiliate_payout_batch(batch_id,'Independent synthetic QA review; transaction will roll back') from qa_payouts;
reset role;
select set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
set local role authenticated;
select public.admin_start_affiliate_payout_batch(batch_id,'Synthetic processing check only; no external money movement') from qa_payouts;
do $$begin
  begin
    perform public.admin_record_affiliate_payout_result((select batch_id from qa_payouts),'paid',null,null,'Missing evidence must fail');
    raise exception 'QA_MISSING_EVIDENCE_WAS_ALLOWED';
  exception when others then
    if sqlerrm not like '%PAYOUT_EVIDENCE_REQUIRED%' then raise; end if;
  end;
end $$;
select public.admin_record_affiliate_payout_result(batch_id,'paid','SIMULATED-ROLLBACK-ONLY-20261209',
  'Synthetic QA receipt only: no real external transfer; all rows rolled back',
  'Exercise paid-result ledger transition in a rollback-only staging transaction') from qa_payouts;
select public.admin_record_affiliate_payout_result(batch_id,'paid','SIMULATED-ROLLBACK-ONLY-20261209',
  'Synthetic QA receipt only: no real external transfer; all rows rolled back',
  'Retry must be idempotent within the rollback transaction') from qa_payouts;
reset role;
do $$
declare b uuid:=(select batch_id from qa_payouts); total bigint:=(select amount from qa_payouts);
begin
  if (select status from public.affiliate_payout_batches where id=b)<>'paid'
    or (select count(*) from public.affiliate_payout_batch_items where batch_id=b)<>2
    or (select count(*) from public.affiliate_payout_requests r join public.affiliate_payout_batch_items i on i.payout_request_id=r.id where i.batch_id=b and r.status='paid')<>2
    or (select -sum(l.amount_minor) from public.affiliate_commission_ledger l
      where l.transaction_type='payout' and l.idempotency_key in (select 'affiliate-payout-paid:'||i.payout_request_id::text from public.affiliate_payout_batch_items i where i.batch_id=b))<>total then
    raise exception 'QA_PAID_LEDGER_ASSERTION_FAILED';
  end if;
end $$;
select jsonb_build_object('simulation',true,'rolled_back',true,'paths',jsonb_build_array('normal_partner','refund_recovery_partner'),
  'batch_status',(select status from public.affiliate_payout_batches where id=(select batch_id from qa_payouts)),
  'total_jpy',(select amount from qa_payouts),'items',(select jsonb_agg(jsonb_build_object('partner_id',i.partner_id,'amount',i.amount_minor))
    from public.affiliate_payout_batch_items i where i.batch_id=(select batch_id from qa_payouts)),
  'self_approval_rejected',true,'missing_evidence_rejected',true,'duplicate_result_idempotent',true) as golden_paths;
rollback;
