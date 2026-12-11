begin;
set local statement_timeout='15s';
create temporary table closure_gate_results(result jsonb);
do $$declare r jsonb; rejection text;begin
perform set_config('request.jwt.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
perform set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
begin
 r:=affiliate_settlement_balance('83d91386-2462-4e59-8166-755d8f747410','2026-12-01');
 raise exception 'CURRENT_MONTH_UNEXPECTEDLY_ACCEPTED';
exception when others then
 rejection:=sqlerrm;if rejection<>'INVALID_PAYOUT_PERIOD_OR_KEY' then raise;end if;
end;
insert into closure_gate_results values(jsonb_build_object('test','current_open_JST_month_rejected','result','PASS','error',rejection,'earliest_calendar_month','2027-01-01 Asia/Tokyo'));
r:=affiliate_settlement_balance('83d91386-2462-4e59-8166-755d8f747410','2026-11-01');
insert into closure_gate_results values(jsonb_build_object('test','closed_month_cannot_include_December_unconfirmed_line','result',case when (r->>'eligible_minor')::bigint=0 then 'PASS' else 'FAIL' end,'balance',r));
end$$;
select jsonb_build_object('scope','real Hosted Staging DB, transaction rolled back; normal settlement function','observed_at',now(),'results',(select jsonb_agg(result) from closure_gate_results),'scenario_A',jsonb_build_object('order','ORD-20261210-EF05F','line_id',34,'accrual_minor',2000,'refund_adjustment_minor',-500,'net_minor',1500,'confirmation_count',(select count(*) from affiliate_commission_ledger where order_line_id=34 and transaction_type='confirmation'),'hold_days',(select commission_return_hold_days from affiliate_program_settings)),'payout_request_count',(select count(*) from affiliate_payout_requests),'ledger_count',(select count(*) from affiliate_commission_ledger)) evidence;
rollback;
