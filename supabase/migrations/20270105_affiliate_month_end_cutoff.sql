begin;
alter table public.affiliate_payout_requests add column cutoff_at timestamptz;
alter table public.affiliate_payout_batches add column cutoff_at timestamptz;
create table public.affiliate_payout_allocations (
 batch_item_id bigint not null references public.affiliate_payout_batch_items(id),
 order_line_id bigint not null references public.affiliate_order_lines(id),
 confirmation_id bigint not null references public.affiliate_commission_ledger(id),
 amount_minor bigint not null check(amount_minor>0),
 basis_ledger_ids bigint[] not null,
 created_at timestamptz not null default now(),primary key(batch_item_id,order_line_id)
);
alter table public.affiliate_payout_allocations enable row level security;
revoke all on public.affiliate_payout_allocations from public,anon,authenticated;
grant select on public.affiliate_payout_allocations to authenticated;
create policy affiliate_allocations_staff on public.affiliate_payout_allocations for select to authenticated using((select public.is_admin()));
create trigger affiliate_allocations_immutable before update or delete on public.affiliate_payout_allocations for each row execute function public.reject_affiliate_record_mutation();
create index affiliate_allocations_line on public.affiliate_payout_allocations(order_line_id);
create index affiliate_confirmation_cutoff on public.affiliate_commission_ledger(partner_id,created_at,order_line_id) where transaction_type='confirmation';

create function public._affiliate_cutoff_lines(p_partner uuid,p_cutoff timestamptz,p_exclude_batch uuid default null)
returns table(order_line_id bigint,confirmation_id bigint,available_minor bigint,basis_ids bigint[])
language sql stable security definer set search_path=public,pg_temp as $$
 with lines as (
   select l.order_line_id,min(c.id) as confirmation_id,min(c.created_at) as confirmed_at,
     greatest(0,sum(l.amount_minor) filter(where l.created_at<p_cutoff or l.amount_minor<0))::bigint as net,
     array_agg(distinct l.id order by l.id) filter(where l.created_at<p_cutoff or l.amount_minor<0) as basis_ids
   from public.affiliate_commission_ledger l join public.affiliate_commission_ledger c
     on c.order_line_id=l.order_line_id and c.transaction_type='confirmation' and c.created_at<p_cutoff
   where l.partner_id=p_partner and l.transaction_type in ('accrual','adjustment','reversal')
   group by l.order_line_id
 ), remaining as (
   select x.*,greatest(0,x.net-coalesce((select sum(a.amount_minor) from public.affiliate_payout_allocations a
     join public.affiliate_payout_batch_items i on i.id=a.batch_item_id join public.affiliate_payout_batches b on b.id=i.batch_id
     where a.order_line_id=x.order_line_id and b.status not in ('failed','cancelled') and b.id is distinct from p_exclude_batch),0)) as amount
   from lines x
 ), legacy as (
   select greatest(0,-coalesce(sum(l.amount_minor),0)) as consumed
   from public.affiliate_commission_ledger l where l.partner_id=p_partner
     and l.transaction_type in ('payout_reservation','payout_release','payout')
     and not exists(select 1 from public.affiliate_payout_requests r join public.affiliate_payout_batch_items i on i.payout_request_id=r.id
       where r.partner_id=p_partner and exists(select 1 from public.affiliate_payout_allocations a where a.batch_item_id=i.id)
       and l.idempotency_key in ('affiliate-payout-reserve:'||r.id,'affiliate-payout-release:'||r.id,'affiliate-payout-paid:'||r.id,'affiliate-payout-failed-release:'||r.id))
 )
 select r.order_line_id,r.confirmation_id,
   greatest(0,r.amount-greatest(0,legacy.consumed-coalesce(sum(r.amount) over(order by r.confirmed_at,r.order_line_id rows between unbounded preceding and 1 preceding),0)))::bigint,
   r.basis_ids
 from remaining r cross join legacy order by r.confirmed_at,r.order_line_id;
$$;

create function public.affiliate_settlement_balance(p_partner_id uuid,p_period_start date)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare cutoff timestamptz;eligible bigint;current_available bigint;
begin
 if auth.uid() is null or not exists(select 1 from public.affiliate_accounts where id=p_partner_id and (auth_user_id=auth.uid() or public.is_admin())) then raise exception 'AFFILIATE_BALANCE_FORBIDDEN' using errcode='42501';end if;
 if p_period_start is null or p_period_start<>date_trunc('month',p_period_start)::date or p_period_start>=date_trunc('month',now() at time zone 'Asia/Tokyo')::date then raise exception 'INVALID_PAYOUT_PERIOD_OR_KEY';end if;
 cutoff:=(p_period_start+interval '1 month') at time zone 'Asia/Tokyo';
 select coalesce(sum(available_minor),0) into eligible from public._affiliate_cutoff_lines(p_partner_id,cutoff);
 current_available:=(public.affiliate_partner_balance(p_partner_id)->>'available_minor')::bigint;
 return jsonb_build_object('period_start',p_period_start,'cutoff_at',cutoff,'currency','JPY',
   'eligible_minor',least(eligible,current_available),'current_available_minor',current_available,
   'policy_basis','confirmed_before_month_end','policy_ready',public.affiliate_partner_policy_ready(p_partner_id,true));
end $$;

create function public.guard_affiliate_settlement_cutoff() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare cutoff timestamptz;eligible bigint;item record;remaining bigint;take bigint;own bigint;
begin
 if tg_table_name='affiliate_payout_requests' then
  if tg_op='UPDATE' then return new;end if;
  new.cutoff_at:=(new.period_start+interval '1 month') at time zone 'Asia/Tokyo';
  new.amount_minor:=(public.affiliate_settlement_balance(new.partner_id,new.period_start)->>'eligible_minor')::bigint;
  if new.amount_minor<(select minimum_payout_minor from public.affiliate_program_settings where id) then raise exception 'PAYOUT_MINIMUM_NOT_MET';end if;
 elsif tg_table_name='affiliate_payout_batch_items' then
  select (b.period_start+interval '1 month') at time zone 'Asia/Tokyo' into cutoff from public.affiliate_payout_batches b where b.id=new.batch_id;
  remaining:=new.amount_minor;
  for item in select * from public._affiliate_cutoff_lines(new.partner_id,cutoff) loop
   take:=least(remaining,item.available_minor);
   if take>0 then insert into public.affiliate_payout_allocations(batch_item_id,order_line_id,confirmation_id,amount_minor,basis_ledger_ids)
    values(new.id,item.order_line_id,item.confirmation_id,take,item.basis_ids);remaining:=remaining-take;end if;
   exit when remaining=0;
  end loop;
  if remaining<>0 then raise exception 'PAYOUT_CUTOFF_ALLOCATION_CONFLICT';end if;
 else
  new.cutoff_at:=(new.period_start+interval '1 month') at time zone 'Asia/Tokyo';
  if new.status in ('approved','processing') and new.status is distinct from old.status then
   for item in select * from public.affiliate_payout_batch_items where batch_id=new.id order by partner_id loop
    if not public.affiliate_partner_policy_ready(item.partner_id,true) then raise exception 'AFFILIATE_POLICY_APPROVAL_REQUIRED';end if;
    select coalesce(sum(available_minor),0) into eligible from public._affiliate_cutoff_lines(item.partner_id,new.cutoff_at,new.id);
    own:=(public.affiliate_partner_balance(item.partner_id)->>'available_minor')::bigint+item.amount_minor;
    if least(eligible,own)<item.amount_minor then raise exception 'PAYOUT_CUTOFF_BALANCE_CHANGED';end if;
   end loop;
  end if;
 end if;
 return new;
end $$;
create trigger affiliate_request_cutoff before insert on public.affiliate_payout_requests for each row execute function public.guard_affiliate_settlement_cutoff();
create trigger affiliate_allocation_snapshot after insert on public.affiliate_payout_batch_items for each row execute function public.guard_affiliate_settlement_cutoff();
create trigger affiliate_batch_cutoff before insert or update of status on public.affiliate_payout_batches for each row execute function public.guard_affiliate_settlement_cutoff();
do $$declare s text;begin
 s:=pg_get_functiondef('public.affiliate_request_payout(date,text)'::regprocedure);
 s:=replace(s,$old$amount:=(public.affiliate_partner_balance(partner_row.id)->>'available_minor')::bigint;$old$,
   $new$amount:=(public.affiliate_settlement_balance(partner_row.id,p_period_start)->>'eligible_minor')::bigint;$new$);
 if position('affiliate_settlement_balance' in s)=0 then raise exception 'PAYOUT_REQUEST_CUTOFF_REWRITE_FAILED';end if;
 execute s;
 s:=pg_get_functiondef('public.admin_create_affiliate_payout_batch(date,text,text)'::regprocedure);
 s:=replace(s,$old$balance:=(public.affiliate_partner_balance(request_row.partner_id)->>'available_minor')::bigint;$old$,
   $new$balance:=(public.affiliate_settlement_balance(request_row.partner_id,p_period_start)->>'eligible_minor')::bigint;$new$);
 -- Exclude unapproved countries individually; they must not break approved partners' batches.
 s:=replace(s,$old$if exists(select 1 from public.affiliate_risk_flags f where f.partner_id=request_row.partner_id$old$,
   $new$if not public.affiliate_partner_policy_ready(request_row.partner_id,true) or exists(select 1 from public.affiliate_risk_flags f where f.partner_id=request_row.partner_id$new$);
 if position('affiliate_settlement_balance' in s)=0 or position('affiliate_partner_policy_ready' in s)=0 then raise exception 'PAYOUT_BATCH_CUTOFF_REWRITE_FAILED';end if;
 execute s;
end $$;
revoke all on function public._affiliate_cutoff_lines(uuid,timestamptz,uuid),public.guard_affiliate_settlement_cutoff() from public,anon,authenticated;
revoke all on function public.affiliate_settlement_balance(uuid,date) from public,anon;
grant execute on function public.affiliate_settlement_balance(uuid,date) to authenticated;
commit;
