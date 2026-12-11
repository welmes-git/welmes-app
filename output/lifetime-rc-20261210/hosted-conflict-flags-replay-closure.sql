-- Actual installed Hosted Staging RPCs; synthetic rollback-only orders/payments.
-- No external wire, PayPal capture, customer communication or ledger retention.
begin;
set local statement_timeout='40s';
create temporary table gate_conflict_results(result jsonb);
do $$declare
 oid jsonb; same_a jsonb; later jsonb; p jsonb; evt record; rr jsonb;
 ha text:=repeat('a9',32);hb text:=repeat('b9',32);buyer uuid:='7d88ecfd-8c2e-4bea-9208-cbb183245311';
 shipping jsonb:='{"company":"SYNTHETIC STAGING QA","recipient":"Synthetic QA","phone":"+821000000000","addressLine1":"Synthetic address","city":"Seoul","zipCode":"12345","countryCode":"KR","country":"South Korea"}';
 ids bigint[];amount bigint;baseline bigint;ref uuid;mix_lines jsonb;
begin
if (select lifetime_acquisition_enabled or invitation_links_enabled from affiliate_program_settings where id) then raise exception 'QA_ACQUISITION_MUST_STAY_CLOSED';end if;
select count(*) into baseline from affiliate_commission_ledger;
perform set_config('request.jwt.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);perform set_config('request.jwt.claim.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);
for evt in select id from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and kind in ('country','privacy','disclosure') loop
 perform admin_review_affiliate_release_policy(evt.id,'approved','Rollback-only product compatibility verification; no operational approval');
end loop;
perform affiliate_record_qualified_click('Ux2K_Z1Pewk5vUS-',decode(hb,'hex'));
perform affiliate_record_qualified_click('xWKq4izKaW4Amb-8',decode(ha,'hex'));
perform set_config('request.jwt.sub',buyer::text,true);perform set_config('request.jwt.claim.sub',buyer::text,true);
oid:=place_order_with_affiliate('[{"product_id":990991,"quantity":1,"set_option_id":"S"},{"product_id":990992,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,'SYNTHETIC ROLLBACK QA','JPY',null,'release-gate-mixed-order-20261211',hb);
same_a:=place_order_with_affiliate('[{"product_id":990991,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,'SYNTHETIC ROLLBACK QA','JPY',null,'release-gate-same-a-order-20261211',ha);
later:=place_order_with_affiliate('[{"product_id":990992,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,'SYNTHETIC ROLLBACK QA','JPY',null,'release-gate-direct-order-20261211',null);
select jsonb_agg(jsonb_build_object('item_id',l.order_item_id,'product_id',l.product_id,'type',a.commission_type,'partner_id',a.partner_id,'rate_bps',l.direct_rate_bps) order by l.product_id),array_agg(l.id) into mix_lines,ids from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=oid->>'order_id';
if jsonb_array_length(mix_lines)<>2 or mix_lines#>>'{0,type}'<>'product_affiliate' or mix_lines#>>'{0,partner_id}'<>'d07b7932-9f5e-4a10-af1e-91a46e3b0ba3' or mix_lines#>>'{1,type}'<>'lifetime_referral' or mix_lines#>>'{1,partner_id}'<>'83d91386-2462-4e59-8166-755d8f747410' then raise exception 'MIXED_LINE_PRIORITY_FAILED:%',mix_lines;end if;
if (select count(*) from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=same_a->>'order_id')<>1 then raise exception 'SAME_A_DUPLICATED';end if;
if not exists(select 1 from affiliate_order_attributions a where a.order_id=later->>'order_id' and a.commission_type='lifetime_referral' and a.partner_id='83d91386-2462-4e59-8166-755d8f747410') then raise exception 'FLAGS_OFF_EXISTING_CONTRACT_BROKEN';end if;
perform set_config('request.jwt.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);perform set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
p:=record_wire_payment(oid->>'order_id','SYNTHETIC-ROLLBACK-NO-WIRE-20261211',300000,'JPY',now(),0,0);
if not coalesce((p->>'accepted')::boolean,false) then raise exception 'SYNTHETIC_WIRE_REJECTED:%',p;end if;
for evt in select * from claim_affiliate_outbox(100) loop rr:=finish_affiliate_outbox(evt.id);if not coalesce((rr->>'ok')::boolean,false) then raise exception 'WORKER_FAILED:%',rr;end if;end loop;
select sum(amount_minor) into amount from affiliate_commission_ledger where order_line_id=any(ids) and transaction_type='accrual';
if amount<>3000 or exists(select 1 from affiliate_commission_ledger where order_line_id=any(ids) and transaction_type='accrual' group by order_line_id having count(*)<>1) then raise exception 'MIXED_COMMISSION_INVARIANT_FAILED';end if;
-- Exercise both uniqueness protections inside exception subtransactions.
begin
 insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason)
 select partner_id,order_line_id,'accrual','pending',amount_minor,'JPY','release-gate-duplicate-accrual-probe','synthetic-rollback','Intentional uniqueness probe' from affiliate_commission_ledger where order_line_id=ids[1] and transaction_type='accrual';
 raise exception 'DUPLICATE_ACCRUAL_ALLOWED';
exception when unique_violation then null;end;
begin
 insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,indirect_rate_bps,policy_version,currency)
 select attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,0,policy_version,currency from affiliate_order_lines where id=ids[1];
 raise exception 'DUPLICATE_ECONOMIC_LINE_ALLOWED';
exception when unique_violation then null;end;
select partner_id into ref from affiliate_member_referrals where member_id='182aad07-16b3-4ada-889d-8ae963166060';
if ref<>'83d91386-2462-4e59-8166-755d8f747410' then raise exception 'PERMANENT_REFERRER_CHANGED';end if;
-- Reuse an actually verified provider event; apply RPC returns before mutation.
select payload into p from paypal_webhook_events where event_id='WH-1TX30410CG8608216-7XC68513P6583822L';
if p is null then raise exception 'SIGNED_PROVIDER_EVENT_MISSING';end if;
rr:=apply_paypal_webhook_event(p,'{"action":"ignore"}');
if rr->>'duplicate'<>'true' then raise exception 'PROVIDER_EVENT_REPLAY_NOT_DEDUPED';end if;
insert into gate_conflict_results values(jsonb_build_object('scope','real Hosted Staging PostgreSQL with normal installed RPCs; synthetic order/wire; entire transaction rolled back','code_sha','eba65223431052aaeb25b1450e733e00ac724bff','mixed_order',oid->>'order_id','mixed_lines',mix_lines,'mixed_accrual_minor',amount,'same_affiliate_product_priority_single_line',true,'existing_lifetime_contract_with_acquisition_off',true,'permanent_referrer_preserved',ref,'duplicate_line_and_accrual_rejected',true,'actual_saved_provider_event_duplicate',rr,'prior_ledger_rows',baseline,'external_funds',false));
end$$;
select result evidence from gate_conflict_results;
rollback;
