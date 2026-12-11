begin;
set local statement_timeout='30s';
create temporary table closure_hold_result(result jsonb);
do $$declare p uuid;r jsonb;h integer;approved_at timestamptz;rejected boolean:=false;plan jsonb;begin
perform set_config('request.jwt.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);perform set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
p:=admin_submit_affiliate_release_policy('return_hold','','STAGING-RELEASE-GATE-HOLD-PROBE',now(),null,'Synthetic Staging rollback-only one-day hold; NOT legal or operational approval','{"days":1}');
perform set_config('request.jwt.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);perform set_config('request.jwt.claim.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);
perform admin_review_affiliate_release_policy(p,'approved','Independent synthetic Staging policy probe; entire transaction rollback');
h:=_affiliate_effective_hold_days();if h<>1 then raise exception 'APPROVED_MINIMUM_HOLD_NOT_USED';end if;
perform affiliate_enqueue_due_confirmations();
if exists(select 1 from affiliate_outbox where event_type='affiliate_commission_confirmation_due' and payload->>'order_line_id'='34') then raise exception 'PREMATURE_CONFIRMATION_ENQUEUED';end if;
if exists(select 1 from affiliate_commission_ledger where order_line_id=34 and transaction_type='confirmation') then raise exception 'PREMATURE_CONFIRMATION';end if;
begin perform affiliate_set_return_hold_days(0,'QA attempt to bypass approved minimum must fail');exception when others then if sqlerrm<>'INVALID_RETURN_HOLD_POLICY' then raise;end if;rejected:=true;end;
if not rejected then raise exception 'HOLD_BYPASS_ACCEPTED';end if;
execute 'explain (analyze,buffers,format json) select affiliate_integrity_health()' into plan;
insert into closure_hold_result values(jsonb_build_object('scope','real Hosted DB normal submit/review policy RPC, two QA admins; all rollback','hold_days',h,'zero_day_bypass_rejected',rejected,'premature_confirmation_blocked',true,'same_sandbox_order','ORD-20261210-EF05F','earliest_confirmation_at',(select max(e.event_at)+interval '1 day' from order_shipment_events e join order_shipments s on s.id=e.shipment_id where s.order_id='ORD-20261210-EF05F' and e.status='delivered'),'integrity_monitor_query_plan',plan));
end$$;
select result evidence from closure_hold_result;
rollback;
