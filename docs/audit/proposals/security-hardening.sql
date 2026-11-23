-- AUDIT PROPOSAL ONLY — NOT APPLIED TO ANY CONNECTED DATABASE.
-- Review on a database clone, back up, and deploy separately after approval.
-- Existing selling prices, tax rules, stock and payment terms are unchanged.
begin;

-- SEC-004: order snapshots are buyer-readable and must not contain supplier cost.
create or replace function public.guard_order_item_supplier_cost()
returns trigger language plpgsql set search_path=public as $$
begin
  new.set_option := new.set_option - 'sourcePrice';
  return new;
end;
$$;
revoke all on function public.guard_order_item_supplier_cost() from public, anon, authenticated;
drop trigger if exists guard_order_item_supplier_cost on public.order_items;
create trigger guard_order_item_supplier_cost
  before insert or update of set_option on public.order_items
  for each row execute function public.guard_order_item_supplier_cost();

-- Remove the same confidential key from previously created buyer snapshots.
update public.order_items set set_option = set_option - 'sourcePrice'
where set_option ? 'sourcePrice';

-- SEC-005: the webhook schema already states open disputes must block fulfilment.
-- Enforce this at the table so an alternative admin write path cannot bypass it.
create or replace function public.guard_disputed_order_fulfilment()
returns trigger language plpgsql set search_path=public as $$
begin
  if new.status is distinct from old.status
     and new.status in ('processing', 'shipped', 'completed')
     and new.dispute_status in ('open', 'lost') then
    raise exception 'DISPUTE_REQUIRES_REVIEW';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_disputed_order_fulfilment() from public, anon, authenticated;
drop trigger if exists guard_disputed_order_fulfilment on public.orders;
create trigger guard_disputed_order_fulfilment
  before update of status on public.orders
  for each row execute function public.guard_disputed_order_fulfilment();

commit;
