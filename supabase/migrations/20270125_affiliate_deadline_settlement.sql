begin;
-- One evidenced exception per commission line. No rule infers a service
-- acceptance date from registration, purchase, delivery or invoicing.
create table public.affiliate_payment_deadlines (
 line_id bigint primary key references public.affiliate_order_lines(id),
 received_on date not null, due_on date not null,
 evidence_reference text not null check(length(trim(evidence_reference)) between 3 and 500),
 recorded_by uuid not null, recorded_at timestamptz not null default now(),
 check(due_on between received_on and received_on+59)
);
alter table public.affiliate_payment_deadlines enable row level security;
revoke all on public.affiliate_payment_deadlines from public,anon,authenticated,service_role;
grant select on public.affiliate_payment_deadlines to authenticated;
create policy affiliate_deadlines_staff on public.affiliate_payment_deadlines for select to authenticated using ((select public.is_admin()));
create trigger affiliate_deadline_immutable before update or delete on public.affiliate_payment_deadlines
 for each row execute function public.reject_affiliate_record_mutation();

create function public.admin_record_affiliate_deadline(p_line bigint,p_received date,p_due date,p_evidence text)
returns date language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); due date;
begin
 if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_received is null or not isfinite(p_received) or p_received>(now() at time zone 'Asia/Tokyo')::date
   or p_due is null or not isfinite(p_due) or p_due<p_received then raise exception 'INVALID_SERVICE_DATES';end if;
 due:=least(p_received+59,p_due);
 perform 1 from public.affiliate_order_lines l where l.id=p_line and l.hold_reason is null for update;
 if not found or exists(select from public.affiliate_payout_allocations where order_line_id=p_line)
 then raise exception 'LINE_NOT_ELIGIBLE';end if;
 insert into public.affiliate_payment_deadlines(line_id,received_on,due_on,evidence_reference,recorded_by)
 values(p_line,p_received,due,trim(p_evidence),actor);
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(actor,'payment_deadline_recorded','order_line',p_line::text,'Documented payment deadline, expedited review',
  jsonb_build_object('received_on',p_received,'due_on',due,'specified_due',p_due));
 return due;
end $$;

-- Waive only elapsed hold time on the named line. Payment, return, dispute,
-- delivery and approved-policy checks stay in both the queue and the worker.
do $$declare s text; m text;begin
 s:=pg_get_functiondef('public.affiliate_enqueue_due_confirmations()'::regprocedure);
 m:='make_interval(days=>hold_days)';
 if position(m in s)=0 then raise exception 'QUEUE_DRIFT';end if;
 execute replace(s,m,'make_interval(days=>case when exists(select from public.affiliate_payment_deadlines where line_id=ol.id) then 0 else hold_days end)');
 s:=pg_get_functiondef('public.finish_affiliate_outbox(bigint)'::regprocedure);
 m:='make_interval(days=>public._affiliate_effective_hold_days())';
 if position(m in s)=0 then raise exception 'WORKER_DRIFT';end if;
 execute replace(s,m,'make_interval(days=>case when exists(select from public.affiliate_payment_deadlines where line_id=line_row.id) then 0 else public._affiliate_effective_hold_days() end)');
end $$;

-- A daily exception is a distinct batch, never a change to a sealed month.
alter table public.affiliate_payout_requests add column deadline_line_id bigint references public.affiliate_payment_deadlines(line_id),
 drop constraint affiliate_payout_requests_amount_minor_check,
 add constraint affiliate_request_positive check(amount_minor>=1000 or (deadline_line_id is not null and amount_minor>0));
alter table public.affiliate_payout_batch_items add column deadline_line_id bigint references public.affiliate_payment_deadlines(line_id),
 drop constraint affiliate_payout_batch_items_amount_minor_check,
 add constraint affiliate_item_positive check(amount_minor>=1000 or (deadline_line_id is not null and amount_minor>0));
alter table public.affiliate_payout_batches add column deadline_line_id bigint references public.affiliate_payment_deadlines(line_id);
drop index public.affiliate_payout_one_request_per_partner_month;
drop index public.affiliate_payout_one_batch_per_month;
create unique index affiliate_payout_one_request_per_partner_month on public.affiliate_payout_requests(partner_id,period_start,period_end) where deadline_line_id is null;
create unique index affiliate_payout_one_batch_per_month on public.affiliate_payout_batches(period_start,period_end,currency) where deadline_line_id is null;
create unique index affiliate_deadline_once on public.affiliate_payout_batches(deadline_line_id)
 where deadline_line_id is not null and status not in ('failed','cancelled');

-- Preserve the existing trigger and its monthly checks. Exception batches
-- snapshot only this line, rechecking net refunds at approval and start.
do $$declare s text;begin
 s:=pg_get_functiondef('public.guard_affiliate_settlement_cutoff()'::regprocedure);
 if position('if tg_table_name=''affiliate_payout_requests'' then' in s)=0 then raise exception 'CUTOFF_DRIFT';end if;
 execute replace(s,'if tg_table_name=''affiliate_payout_requests'' then',$body$
 if new.deadline_line_id is not null then
  if tg_table_name='affiliate_payout_batches' then
   if tg_op='INSERT' then new.cutoff_at:=now();
   elsif new.status in ('approved','processing') and new.status is distinct from old.status then
    if not exists(select from public.affiliate_program_settings where id and payout_requests_enabled)
     then raise exception 'PAYOUT_REQUESTS_CLOSED';end if;
    select * into strict item from public.affiliate_payout_batch_items where batch_id=new.id;
    if item.deadline_line_id is distinct from new.deadline_line_id or item.amount_minor<>new.total_minor
      or not public.affiliate_partner_policy_ready(item.partner_id,true)
      or not exists(select from public._affiliate_cutoff_lines(item.partner_id,new.cutoff_at,new.id) x
        where x.order_line_id=new.deadline_line_id and x.available_minor>=item.amount_minor)
     then raise exception 'PAYOUT_CUTOFF_BALANCE_CHANGED'; end if;
   end if;
  elsif tg_table_name='affiliate_payout_requests' then
   if tg_op='INSERT' then
    new.cutoff_at:=now();
    select x.available_minor into strict new.amount_minor from public._affiliate_cutoff_lines(new.partner_id,new.cutoff_at) x
      where x.order_line_id=new.deadline_line_id and x.available_minor>0;
   end if;
  else
   select b.cutoff_at into strict cutoff from public.affiliate_payout_batches b join public.affiliate_payout_requests r
    on r.id=new.payout_request_id and r.partner_id=new.partner_id and r.amount_minor=new.amount_minor
    where b.id=new.batch_id and b.deadline_line_id=new.deadline_line_id and r.deadline_line_id=b.deadline_line_id;
   insert into public.affiliate_payout_allocations(batch_item_id,order_line_id,confirmation_id,amount_minor,basis_ledger_ids)
    select new.id,x.order_line_id,x.confirmation_id,x.available_minor,x.basis_ids
     from public._affiliate_cutoff_lines(new.partner_id,cutoff) x
     where x.order_line_id=new.deadline_line_id and x.available_minor=new.amount_minor;
   if not found then raise exception 'PAYOUT_CUTOFF_ALLOCATION_CONFLICT';end if;
  end if;
  return new;
 end if;
 if tg_table_name='affiliate_payout_requests' then$body$);
end $$;

create function public.admin_prepare_affiliate_deadline_batch(p_line bigint)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); partner uuid; batch uuid; request_id uuid; amount bigint;
 today date:=(now() at time zone 'Asia/Tokyo')::date; key text:='deadline-'||gen_random_uuid()::text;
begin
 if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if not exists(select from public.affiliate_program_settings where id and payout_requests_enabled for share)
 then raise exception 'PAYOUT_REQUESTS_CLOSED';end if;
 select a.id into partner from public.affiliate_payment_deadlines d
 join public.affiliate_order_lines l on l.id=d.line_id
 join public.affiliate_order_attributions t on t.id=l.attribution_id
 join public.affiliate_accounts a on a.id=t.partner_id and a.status='active'
 where d.line_id=p_line for update of a;
 if partner is null or not public.affiliate_partner_policy_ready(partner,true) then raise exception 'AFFILIATE_POLICY_APPROVAL_REQUIRED';end if;
 select id into batch from public.affiliate_payout_batches where deadline_line_id=p_line and status not in ('failed','cancelled');
 if found then return batch;end if;
 if exists(select from public.affiliate_risk_flags where partner_id=partner and review_status in ('open','under_review','appealed') and severity in ('high','critical'))
  or exists(select from public.affiliate_order_attributions a join public.orders o on o.id=a.order_id where a.partner_id=partner
   and (coalesce(o.payment_review_required,false) or o.dispute_status in ('open','lost')))
 then raise exception 'PAYOUT_REVIEW_HOLD';end if;
 select available_minor into amount from public._affiliate_cutoff_lines(partner,now()) where order_line_id=p_line;
 if coalesce(amount,0)<=0 or amount>(public.affiliate_partner_balance(partner)->>'available_minor')::bigint
 then raise exception 'NO_CONFIRMED_DEADLINE_BALANCE';end if;
 insert into public.affiliate_payout_requests(partner_id,amount_minor,currency,status,period_start,period_end,idempotency_key,deadline_line_id)
 values(partner,amount,'JPY','requested',today,today,key,p_line) returning id into request_id;
 insert into public.affiliate_payout_batches(period_start,period_end,currency,status,total_minor,idempotency_key,created_by,reason,deadline_line_id)
 values(today,today,'JPY','draft',amount,key,actor,'Expedited payment deadline',p_line) returning id into batch;
 insert into public.affiliate_payout_batch_items(batch_id,payout_request_id,partner_id,amount_minor,currency,deadline_line_id)
 values(batch,request_id,partner,amount,'JPY',p_line);
 insert into public.affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
 values(partner,'payout_reservation','confirmed',-amount,'JPY','affiliate-payout-reserve:'||request_id::text,'affiliate_payout_batch','Deadline draft '||batch::text,actor);
 update public.affiliate_payout_requests set status='under_review' where id=request_id;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(actor,'deadline_batch_prepared','payout_batch',batch::text,'Pending independent payout review',
  jsonb_build_object('line',p_line,'amount_minor',amount,'request',request_id));
 return batch;
end $$;
revoke all on function public.admin_record_affiliate_deadline(bigint,date,date,text),public.admin_prepare_affiliate_deadline_batch(bigint) from public,anon;
grant execute on function public.admin_record_affiliate_deadline(bigint,date,date,text),public.admin_prepare_affiliate_deadline_batch(bigint) to authenticated;
commit;
