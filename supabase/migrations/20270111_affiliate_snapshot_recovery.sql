-- A policy refusal is an expected checkout outcome, not a retryable snapshot
-- failure. Unexpected failures become durable staff reviews; order-time rates
-- and attribution must never be reconstructed from today's policies.
begin;
do $$declare s text; old text; replacement text;begin
 s:=pg_get_functiondef('public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text)'::regprocedure);
 old:='if not found then return result; end if;'||chr(10)||'    if exists(select 1 from public.members';
 replacement:='if not found then return result; end if;'||chr(10)||
  '    if not public.affiliate_partner_policy_ready(selected.partner_id,false) then return result; end if;'||chr(10)||
  '    if exists(select 1 from public.members';
 if position(old in s)=0 then raise exception 'AFFILIATE_SNAPSHOT_FUNCTION_DRIFT';end if;
 s:=replace(s,old,replacement);
 s:=replace(s,'exception when others then'||chr(10)||'    insert into public.affiliate_outbox',
  'exception when others then'||chr(10)||
  '    if sqlerrm=''AFFILIATE_POLICY_APPROVAL_REQUIRED'' then return result; end if;'||chr(10)||
  '    insert into public.affiliate_outbox');
 s:=replace(s,'jsonb_build_object(''session_token_hash'',p_session_token_hash),sqlstate||'':AFFILIATE_SNAPSHOT_PENDING'')',
  'jsonb_build_object(''session_token_hash'',p_session_token_hash,''partner_id'',selected.partner_id,''click_event_id'',selected.click_id,''failure_code'',sqlstate),sqlstate||'':AFFILIATE_SNAPSHOT_PENDING'')');
 execute s;
end $$;

create function public.review_affiliate_attribution_recovery(p_event_id bigint)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare e public.affiliate_outbox%rowtype;o public.orders%rowtype;partner uuid;resolution text;
begin
 select * into strict e from public.affiliate_outbox where id=p_event_id for update;
 if e.event_type<>'order_attribution_recovery' or e.status<>'processing' then raise exception 'INVALID_ATTRIBUTION_REVIEW_EVENT';end if;
 select * into strict o from public.orders where id=e.aggregate_id;
 if exists(select 1 from public.affiliate_order_attributions where order_id=o.id) then
  resolution:='existing_atomic_snapshot';
 elsif o.payment_status='refunded' and o.paid_amount>0 and o.refunded_amount=o.paid_amount
  and o.refund_currency=o.paid_currency and o.payment_provider='paypal'
  and (select coalesce(sum(amount),0) from public.paypal_refunds where order_id=o.id and status='COMPLETED' and currency=o.paid_currency)=o.paid_amount then
  resolution:='fully_refunded_without_attribution';
 else
  -- New events identify the original selected partner. Historical events only
  -- identify a consent token; use its eligible click at the original order time
  -- to route a review, never to create a financial snapshot.
  select coalesce(nullif(e.payload->>'partner_id','')::uuid,
   (select l.partner_id from public.affiliate_click_events c join public.affiliate_links l on l.id=c.link_id
    where c.session_token_hash=decode(e.payload->>'session_token_hash','hex') and c.event_kind='qualified'
     and c.consent_state='granted' and c.occurred_at<=o.created_at and c.expires_at>o.created_at
    order by c.occurred_at desc,c.id desc limit 1)) into partner;
  if partner is null then raise exception 'ATTRIBUTION_REVIEW_PARTNER_NOT_FOUND';end if;
  insert into public.affiliate_risk_flags(partner_id,order_id,severity,reason_code,evidence,source_event)
  values(partner,o.id,'high','attribution_snapshot_review',
   jsonb_build_object('outbox_event_id',e.id,'resolution','manual_review_required'),e.event_key)
  on conflict(source_event) where source_event is not null do nothing;
  resolution:='manual_review_required';
 end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values('00000000-0000-0000-0000-000000000000','attribution_recovery_reviewed','order',o.id,'System worker: snapshot recovery disposition; no attribution or commission was reconstructed',
  jsonb_build_object('event_id',e.id,'resolution',resolution));
 return jsonb_build_object('resolution',resolution);
end $$;
revoke all on function public.review_affiliate_attribution_recovery(bigint) from public,anon,authenticated;

do $$declare s text;begin
 s:=pg_get_functiondef('public.finish_affiliate_outbox(bigint)'::regprocedure);
 if position('if event_row.event_type=''affiliate_order_paid'' then' in s)=0 then raise exception 'AFFILIATE_WORKER_FUNCTION_DRIFT';end if;
 s:=replace(s,'if event_row.event_type=''affiliate_order_paid'' then',
  'if event_row.event_type=''order_attribution_recovery'' then'||chr(10)||
  '      perform public.review_affiliate_attribution_recovery(event_row.id);'||chr(10)||
  '    elsif event_row.event_type=''affiliate_order_paid'' then');
 execute s;
end $$;
commit;
