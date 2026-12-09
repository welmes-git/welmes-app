begin;
create or replace function public._affiliate_cutoff_lines(p_partner uuid,p_cutoff timestamptz,p_exclude_batch uuid default null)
returns table(order_line_id bigint,confirmation_id bigint,available_minor bigint,basis_ids bigint[])
language sql stable security definer set search_path=public,pg_temp as $$
 with confirmations as (
   select c.order_line_id,min(c.id) confirmation_id,min(c.created_at) confirmed_at
   from public.affiliate_commission_ledger c where c.partner_id=p_partner and c.transaction_type='confirmation' and c.created_at<p_cutoff group by c.order_line_id
 ), lines as (
   select l.order_line_id,c.confirmation_id,c.confirmed_at,
     coalesce(sum(l.amount_minor) filter(where l.created_at<p_cutoff or l.amount_minor<0),0)::bigint as net,
     array_agg(l.id order by l.id) filter(where l.created_at<p_cutoff or l.amount_minor<0) as basis_ids
   from public.affiliate_commission_ledger l join confirmations c on c.order_line_id=l.order_line_id
   where l.partner_id=p_partner and l.transaction_type in ('accrual','adjustment','reversal')
   group by l.order_line_id,c.confirmation_id,c.confirmed_at
 ), remaining as (
   select x.*,x.net-coalesce((select sum(a.amount_minor) from public.affiliate_payout_allocations a
     join public.affiliate_payout_batch_items i on i.id=a.batch_item_id join public.affiliate_payout_batches b on b.id=i.batch_id
     where a.order_line_id=x.order_line_id and b.status not in ('failed','cancelled') and b.id is distinct from p_exclude_batch),0) as amount
   from lines x
 ), legacy as (
   select greatest(0,-coalesce(sum(l.amount_minor),0)) as consumed
   from public.affiliate_commission_ledger l where l.partner_id=p_partner
     and l.transaction_type in ('payout_reservation','payout_release','payout')
     and not exists(select 1 from public.affiliate_payout_requests r join public.affiliate_payout_batch_items i on i.payout_request_id=r.id
       where r.partner_id=p_partner and exists(select 1 from public.affiliate_payout_allocations a where a.batch_item_id=i.id)
       and l.idempotency_key in ('affiliate-payout-reserve:'||r.id,'affiliate-payout-release:'||r.id,'affiliate-payout-paid:'||r.id,'affiliate-payout-failed-release:'||r.id))
 ), debt as (select legacy.consumed+coalesce((select -sum(amount) from remaining where amount<0),0) consumed from legacy)
 select r.order_line_id,r.confirmation_id,
   greatest(0,greatest(0,r.amount)-greatest(0,debt.consumed-coalesce(sum(greatest(0,r.amount)) over(order by r.confirmed_at,r.order_line_id rows between unbounded preceding and 1 preceding),0)))::bigint,
   r.basis_ids
 from remaining r cross join debt order by r.confirmed_at,r.order_line_id;
$$;
commit;
