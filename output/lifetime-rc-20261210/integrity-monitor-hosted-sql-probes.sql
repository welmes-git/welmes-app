-- Installed Hosted SQL, synthetic omission/adjustment fixtures, full rollback.
begin;
set local statement_timeout='30s';
create temporary table integrity_probe_result(result jsonb);
do $$declare attribution uuid;line bigint;item bigint;r jsonb;h jsonb;e record;base_ref bigint;base_ledger bigint;test_uid uuid:='7ea8680c-0e76-479b-b387-6f66e852011c';receipt text;begin
select count(*) into base_ref from affiliate_member_referrals;select count(*) into base_ledger from affiliate_commission_ledger;
perform set_config('request.jwt.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);perform set_config('request.jwt.claim.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);
for e in select id from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and kind in ('country','privacy','disclosure') loop perform admin_review_affiliate_release_policy(e.id,'approved','Rollback-only nonfinancial missing accrual detection probe');end loop;
insert into orders(id,member_id,member_name,total,subtotal,status,payment_status,payment_method,payment_provider,charge_amount,charge_currency,paid_amount,paid_currency,payment_reference,paypal_order_id,created_at,paid_at)
 values('QA-RELEASE-INTEGRITY-MISSING','182aad07-16b3-4ada-889d-8ae963166060','Synthetic QA only',200000,200000,'processing','paid','paypal','paypal',200000,'JPY',200000,'JPY','QA-NO-PROVIDER-CAPTURE','QA-NO-PROVIDER-ORDER',now()-interval '21 minutes',now()-interval '20 minutes');
insert into order_items(order_id,product_snapshot,quantity,set_option) values('QA-RELEASE-INTEGRITY-MISSING','{"id":990992,"name":"Synthetic QA"}',1,'{"id":"S","unitsPerSet":1,"wholesalePrice":200000}') returning id into item;
insert into affiliate_order_attributions(order_id,partner_id,link_id,policy_version,attribution_window_hours,currency) values('QA-RELEASE-INTEGRITY-MISSING','83d91386-2462-4e59-8166-755d8f747410','9f872d74-f691-4dea-b9b9-ddaff1cced83','lifetime-1',24,'JPY') returning id into attribution;
insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,policy_version,currency) values(attribution,item,990992,200000,100,'lifetime-1','JPY') returning id into line;
h:=affiliate_integrity_health();if (h->>'missing_accruals')::int<>1 then raise exception 'MISSING_ACCRUAL_NOT_DETECTED:%',h;end if;
perform evaluate_affiliate_alerts();perform evaluate_affiliate_alerts();
if (select count(*) from affiliate_operational_alerts where alert_key='missing_accruals' and status='open')<>1 then raise exception 'ALERT_NOT_DEDUPED';end if;
insert into affiliate_outbox(event_key,event_type,aggregate_id,payload) values('QA-RELEASE-INTEGRITY-MISSING','affiliate_order_paid','QA-RELEASE-INTEGRITY-MISSING','{"order_id":"QA-RELEASE-INTEGRITY-MISSING"}');
for e in select * from claim_affiliate_outbox(100) loop r:=finish_affiliate_outbox(e.id);if r->>'ok'<>'true' then raise exception 'RECOVERY_FAILED:%',r;end if;end loop;
if (affiliate_integrity_health()->>'missing_accruals')::int<>0 then raise exception 'MISSING_ACCRUAL_NOT_RECOVERED';end if;
perform evaluate_affiliate_alerts();
if (select count(*) from affiliate_commission_ledger where order_line_id=line and transaction_type='accrual')<>1 then raise exception 'RECOVERY_DUPLICATED';end if;
insert into paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id) values('QA-RELEASE-INTEGRITY-REFUND','QA-RELEASE-INTEGRITY-MISSING','QA-NO-PROVIDER-CAPTURE',50000,'JPY','COMPLETED','QA-NO-PROVIDER-REFUND');
insert into affiliate_refund_reviews(refund_id,order_id,order_line_id,refunded_product_minor,evidence_reference,allocation_basis,status,submitted_by,reviewed_by,reviewed_at) values('QA-RELEASE-INTEGRITY-REFUND','QA-RELEASE-INTEGRITY-MISSING',line,50000,'Synthetic missing adjustment probe','return_receipt','approved','4c309c07-3a3e-43ac-aa71-95c2a8588516','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',now());
if (affiliate_integrity_health()->>'refund_net_mismatches')::int<>1 then raise exception 'MISSING_REFUND_NOT_DETECTED';end if;
insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason) values('83d91386-2462-4e59-8166-755d8f747410',line,'adjustment','confirmed',-500,'JPY','QA-RELEASE-INTEGRITY-ADJUSTMENT','qa','Synthetic correction; entire transaction rollback');
if (affiliate_integrity_health()->>'refund_net_mismatches')::int<>0 then raise exception 'REFUND_RECOVERY_NOT_DETECTED';end if;

-- Simulate only a new synthetic claim's age. The immutable real referrals,
-- source touches and earned rights are never modified.
perform set_config('request.jwt.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);perform set_config('request.jwt.claim.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);
for e in select id from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and kind='lifetime_referral' loop perform admin_review_affiliate_release_policy(e.id,'approved','Synthetic rollback-only pending verified referral probe');end loop;
perform set_config('request.jwt.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);perform set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
perform admin_set_affiliate_flags('{"lifetime_acquisition_enabled":true,"invitation_links_enabled":true}', 'Synthetic rollback-only claim probe; no public activation');
perform affiliate_record_qualified_click('kfEdgBdcl3M3sOeN',decode(repeat('c9',32),'hex'));
receipt:=prepare_affiliate_signup(repeat('c9',32));
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',test_uid,'authenticated','authenticated','qa-release-claim@example.test','','{"provider":"email","providers":["email"]}',jsonb_build_object('affiliate_signup_receipt',receipt),now(),now());
perform set_config('request.jwt.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);perform set_config('request.jwt.claim.sub','b8ccd4b7-44ba-4d25-9c49-9cb86fc7086e',true);
for e in select id from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and kind='lifetime_referral' loop perform admin_review_affiliate_release_policy(e.id,'suspended','Temporarily pause synthetic finalization');end loop;
update affiliate_signup_claims set registered_at=now()-interval '20 minutes' where auth_user_id=test_uid;
update auth.users set email_confirmed_at=now()-interval '20 minutes' where id=test_uid;
if (affiliate_integrity_health()->>'pending_verified_referrals')::int<>0 then raise exception 'PAUSED_POLICY_FALSE_POSITIVE';end if;
for e in select id from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and kind='lifetime_referral' loop perform admin_review_affiliate_release_policy(e.id,'approved','Resume synthetic eligible finalization');end loop;
if (affiliate_integrity_health()->>'pending_verified_referrals')::int<>1 then raise exception 'PENDING_REFERRAL_NOT_DETECTED';end if;
perform finalize_pending_affiliate_signups(100);
if (affiliate_integrity_health()->>'pending_verified_referrals')::int<>0 then raise exception 'PENDING_REFERRAL_NOT_RECOVERED';end if;
insert into integrity_probe_result values(jsonb_build_object('scope','real installed Hosted PostgreSQL, synthetic paid order/approval/adjustment fixture, full rollback; no provider or funds','pending_verified_referral_detected_and_finalized',true,'paused_policy_false_positive_excluded',true,'missing_accrual_detected',true,'duplicate_alert_suppressed',true,'normal_outbox_worker_recovered_once',true,'refund_net_mismatch_detected_and_resolved',true,'base_referral_count',base_ref,'base_ledger_count',base_ledger));
end$$;
select result evidence from integrity_probe_result;
rollback;
