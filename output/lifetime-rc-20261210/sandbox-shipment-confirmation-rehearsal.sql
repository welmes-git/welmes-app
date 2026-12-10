-- ISOLATED STAGING only. The provider payment/refund is real Sandbox; all
-- fulfilment, zero-day policy and confirmation events below are synthetic and
-- ROLLED BACK. No shipping dispatch, money, email or legal approval occurs.
begin;
set local statement_timeout='30s';
create temporary table sandbox_shipment_rehearsal(result jsonb);
do $$
declare actor uuid;reviewer uuid;o orders%rowtype;line_id bigint;item_id bigint;supply uuid;saved jsonb;shipment jsonb;event record;confirmation jsonb;eligible bigint;
begin
 select * into strict o from orders where id='ORD-20261210-EF05F' for update;
 if o.payment_status<>'paid' or o.paid_amount<>200000 or o.refunded_amount<>50000 or o.payment_reference<>'24135848AT251291H' then raise exception 'SANDBOX_PAYMENT_FOOTPRINT_MISMATCH';end if;
 select auth_id into actor from members where email='welmes-test-admin-a@example.test' and is_admin;
 select auth_id into reviewer from members where email='welmes-staging-admin-b@example.test' and is_admin;
 if actor is null or reviewer is null or actor=reviewer then raise exception 'QA_ADMINS_MISSING';end if;
 perform set_config('request.jwt.sub',actor::text,true);perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.role','authenticated',true);
 select l.id,l.order_item_id into strict line_id,item_id from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=o.id;
 if not partial_refund_fulfilment_ready(o.id) then raise exception 'SANDBOX_REFUND_REVIEW_NOT_READY';end if;
 saved:=supply_evidence_api(jsonb_build_object('action','save_availability','product_id',990992,'set_option_id','S','source_key','SYNTHETIC-LIFETIME-HOSTED-REHEARSAL','expected_revision',0,'status','confirmed','key',gen_random_uuid(),'checked_at',now()-interval '1 minute','valid_until',now()+interval '1 day','evidence_reference','SYNTHETIC QA ONLY. NO PHYSICAL GOODS','data',jsonb_build_object('basis','physical','observed_quantity',10,'available_quantity',10)));
 supply:=(saved->>'record_id')::uuid;
 shipment:=order_fulfilment_api(jsonb_build_object('action','ship','order_id',o.id,'expected_revision',o.fulfilment_revision,'request_key',gen_random_uuid(),'carrier','SYNTHETIC QA NO DISPATCH','tracking_number','QA-LIFETIME-ROLLBACK-ONLY','transport_mode','air','shipped_at',now(),'checks',jsonb_build_object('allocation',jsonb_build_object('confirmed',true,'reference','Synthetic QA allocation'),'export_review',jsonb_build_object('confirmed',true,'reference','Synthetic QA export review'),'packing',jsonb_build_object('confirmed',true,'reference','Synthetic QA packing')),'lines',jsonb_build_array(jsonb_build_object('order_item_id',item_id,'quantity',1,'supply_evidence_id',supply,'allocation_reference','Synthetic QA inventory only'))));
 saved:=order_fulfilment_api(jsonb_build_object('action','delivery','order_id',o.id,'expected_revision',o.fulfilment_revision+1,'request_key',gen_random_uuid(),'shipment_id',shipment->>'shipment_id','status','delivered','event_at',now(),'evidence_reference','SYNTHETIC QA NO ACTUAL DELIVERY'));
 saved:=admin_close_fulfilment_review(o.id,'partial_refund_verified','Synthetic Staging rehearsal: signed provider refund and independently approved product allocation match; synthetic delivery only; entire transaction rolls back');
 -- A true NULL hold remains the operating default and blocks confirmation.
 if (select commission_return_hold_days from affiliate_program_settings where id) is not null then raise exception 'EXPECTED_NULL_OPERATIONAL_HOLD';end if;
 perform affiliate_enqueue_due_confirmations();
 if exists(select 1 from affiliate_commission_ledger where order_line_id=line_id and transaction_type='confirmation') then raise exception 'NULL_HOLD_MUST_NOT_CONFIRM';end if;
 insert into affiliate_release_policies(kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values('return_hold','SYNTHETIC-SANDBOX-ROLLBACK-20261211','approved',now(),'Synthetic rollback-only rule; NOT operational or legal approval','{"days":0}',actor,reviewer);
 update affiliate_program_settings set commission_return_hold_days=0 where id;
 perform affiliate_enqueue_due_confirmations();
 for event in select id from affiliate_outbox where aggregate_id=o.id or payload->>'order_line_id'=line_id::text order by id loop
  if exists(select 1 from affiliate_outbox where id=event.id and status='processed') then continue;end if;
  update affiliate_outbox set status='processing',attempts=attempts+1,locked_at=now() where id=event.id;
  saved:=finish_affiliate_outbox(event.id);
  if not coalesce((saved->>'ok')::boolean,false) then raise exception 'SANDBOX_CONFIRMATION_EVENT_FAILED: %',saved;end if;
 end loop;
 select jsonb_build_object('count',count(*),'amount',sum(amount_minor)) into confirmation from affiliate_commission_ledger where order_line_id=line_id and transaction_type='confirmation';
 if (confirmation->>'count')::int<>1 then raise exception 'EXPECTED_ONE_CONFIRMATION';end if;
 select sum(amount_minor) into eligible from affiliate_commission_ledger where order_line_id=line_id and transaction_type in('accrual','adjustment','reversal');
 if eligible<>1500 then raise exception 'NET_COMMISSION_MISMATCH';end if;
 insert into sandbox_shipment_rehearsal values(jsonb_build_object('provider_order',o.id,'provider_capture','24135848AT251291H','provider_refund','37331606DG609644A','shipment_and_delivery','synthetic_rolled_back','null_hold_correctly_blocked_confirmation',true,'temporary_synthetic_hold_days',0,'one_confirmation',confirmation,'net_commission_minor',eligible,'no_actual_funds_or_shipping',true,'rolled_back',true));
end$$;
select result as sandbox_financial_rehearsal from sandbox_shipment_rehearsal;
rollback;
