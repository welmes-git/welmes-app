-- Warehouse receipts: cumulative quantities, atomic delta ledger and retry binding.
-- Review and apply separately. No production execution is performed by this migration file.
-- Receiving does NOT increment products.stock: sales checkout already reserves that stock,
-- and whether a receipt is free inventory or allocated inventory requires a separate allocation decision.
alter table public.purchase_orders drop constraint if exists purchase_orders_status_check;
alter table public.purchase_orders add constraint purchase_orders_status_check check(status in('draft','sent','accepted','partially_received','received','cancelled'));
-- NOT VALID preserves pre-existing anomalies for reconciliation; new/changed rows are checked.
alter table public.purchase_order_items add constraint purchase_order_received_ceiling check(qty_received is null or qty_received<=qty) not valid;
create table if not exists public.purchase_receipts(
 id uuid primary key default gen_random_uuid(),purchase_order_id uuid not null references public.purchase_orders(id),
 request_key uuid not null,payload jsonb not null,actor_id uuid not null,created_at timestamptz not null default now(),
 unique(purchase_order_id,request_key)
);
create table if not exists public.purchase_receipt_lines(
 receipt_id uuid not null references public.purchase_receipts(id),item_id uuid not null references public.purchase_order_items(id),
 previous_qty integer not null check(previous_qty>=0),received_delta integer not null check(received_delta>0),total_qty integer not null,
 primary key(receipt_id,item_id),check(total_qty=previous_qty+received_delta)
);
alter table public.purchase_receipts enable row level security;
alter table public.purchase_receipt_lines enable row level security;
create policy purchase_receipts_admin on public.purchase_receipts for select to authenticated using(public.is_admin());
create policy purchase_receipt_lines_admin on public.purchase_receipt_lines for select to authenticated using(public.is_admin());
revoke all on public.purchase_receipts,public.purchase_receipt_lines from public,anon,authenticated;
grant select on public.purchase_receipts,public.purchase_receipt_lines to authenticated;

create or replace function public.receive_purchase_order(p_purchase_order_id uuid,p_received jsonb,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare po public.purchase_orders%rowtype;item public.purchase_order_items%rowtype;entry jsonb;payload jsonb;receipt public.purchase_receipts%rowtype;
 total integer;previous integer;delta integer;count_items integer;final_status text;actor uuid;has_delta boolean:=false;
begin
 if not public.is_admin() then raise exception 'ADMIN_ONLY';end if;
 select id into actor from public.members where auth_id=auth.uid() and is_admin;
 if actor is null then raise exception 'ADMIN_ONLY';end if;
 if p_request_key is null or p_received is null or jsonb_typeof(p_received)<>'array' or jsonb_array_length(p_received)=0 then raise exception 'RECEIPT_INVALID_INPUT';end if;
 select * into po from public.purchase_orders where id=p_purchase_order_id for update;
 if po.id is null then raise exception 'RECEIPT_PO_NOT_FOUND';end if;
 select jsonb_agg(value order by value->>'item_id') into payload from jsonb_array_elements(p_received);
 select * into receipt from public.purchase_receipts where purchase_order_id=po.id and request_key=p_request_key;
 if receipt.id is not null then
  if receipt.payload<>payload then raise exception 'RECEIPT_IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('receipt_id',receipt.id,'status',po.status,'reused',true);
 end if;
 if po.status not in('sent','accepted','partially_received') then raise exception 'RECEIPT_STATE_CONFLICT';end if;
 select count(*) into count_items from public.purchase_order_items where purchase_order_id=po.id;
 if jsonb_array_length(p_received)<>count_items or (select count(distinct value->>'item_id') from jsonb_array_elements(p_received))<>count_items then raise exception 'RECEIPT_LINE_MISMATCH';end if;
 -- All checks occur under the parent lock. Any later failure rolls back the ledger and every line.
 for entry in select value from jsonb_array_elements(payload) loop
  select * into item from public.purchase_order_items where id=(entry->>'item_id')::uuid and purchase_order_id=po.id for update;
  if item.id is null then raise exception 'RECEIPT_LINE_MISMATCH';end if;
  if coalesce(entry->>'qty','') !~ '^[0-9]+$' then raise exception 'RECEIPT_INVALID_QUANTITY';end if;
  total:=(entry->>'qty')::integer;previous:=coalesce(item.qty_received,0);
  if total<previous then raise exception 'RECEIPT_CANNOT_DECREASE';end if;
  if total>item.qty then raise exception 'RECEIPT_EXCEEDS_ORDERED';end if;
  if total>previous then has_delta:=true;end if;
 end loop;
 if not has_delta then raise exception 'RECEIPT_NO_CHANGE';end if;
 insert into public.purchase_receipts(purchase_order_id,request_key,payload,actor_id) values(po.id,p_request_key,payload,actor) returning * into receipt;
 perform set_config('welmes.receiving_rpc','true',true);
 for entry in select value from jsonb_array_elements(payload) loop
  select * into item from public.purchase_order_items where id=(entry->>'item_id')::uuid and purchase_order_id=po.id;
  total:=(entry->>'qty')::integer;previous:=coalesce(item.qty_received,0);delta:=total-previous;
  if delta>0 then
   insert into public.purchase_receipt_lines(receipt_id,item_id,previous_qty,received_delta,total_qty) values(receipt.id,item.id,previous,delta,total);
   update public.purchase_order_items set qty_received=total where id=item.id;
  end if;
 end loop;
 select case when bool_and(coalesce(qty_received,0)=qty) then 'received' else 'partially_received' end into final_status from public.purchase_order_items where purchase_order_id=po.id;
 update public.purchase_orders set status=final_status,received_at=case when final_status='received' then now() else null end where id=po.id;
 perform set_config('welmes.receiving_rpc','false',true);
 return jsonb_build_object('receipt_id',receipt.id,'status',final_status,'reused',false);
end;$$;
revoke all on function public.receive_purchase_order(uuid,jsonb,uuid) from public,anon;
grant execute on function public.receive_purchase_order(uuid,jsonb,uuid) to authenticated;

-- Route ordinary admin clients through the RPC; a single-line direct PATCH cannot bypass the ledger.
create or replace function public.guard_purchase_receiving() returns trigger language plpgsql as $$
begin
 if tg_table_name='purchase_order_items' then
  if coalesce(old.qty_received,0)>0 and (new.qty,new.unit_cost,new.product_id,new.purchase_order_id) is distinct from (old.qty,old.unit_cost,old.product_id,old.purchase_order_id) then raise exception 'RECEIPT_LINE_IMMUTABLE';end if;
  if new.qty_received is distinct from old.qty_received and current_setting('welmes.receiving_rpc',true) is distinct from 'true' then raise exception 'RECEIPT_RPC_REQUIRED';end if;
 else
  if (new.status in('received','partially_received') or old.status in('received','partially_received')) and (new.status,new.received_at) is distinct from (old.status,old.received_at) and current_setting('welmes.receiving_rpc',true) is distinct from 'true' then raise exception 'RECEIPT_RPC_REQUIRED';end if;
 end if;
 return new;
end;$$;
create trigger purchase_item_receipt_guard before update on public.purchase_order_items for each row execute function public.guard_purchase_receiving();
create trigger purchase_order_receipt_guard before update on public.purchase_orders for each row execute function public.guard_purchase_receiving();
revoke all on function public.guard_purchase_receiving() from public,anon,authenticated;

-- A missing or paused supplier is an exception requiring review, never inferred internal inventory.
create or replace function public.generate_purchase_orders(p_order_id text)
returns integer language plpgsql security definer set search_path=public as $$
declare created integer:=0;sup record;po_id uuid;order_status text;
begin
 if not public.is_admin() then raise exception 'ADMIN_ONLY';end if;
 select status into order_status from public.orders where id=p_order_id for update;
 if order_status is null then raise exception 'SUPPLY_ORDER_NOT_FOUND';end if;
 if order_status in('cancelled','completed') then raise exception 'SUPPLY_ORDER_CLOSED';end if;
 if exists(select 1 from public.order_items oi left join public.product_supply ps on ps.product_id=(oi.product_snapshot->>'id')::bigint
  where oi.order_id=p_order_id and ps.product_id is null and not(coalesce(oi.set_option->>'id','') like 'SMILY_TEST_%' and exists(select 1 from public.smily_price_rules r where r.product_id=(oi.product_snapshot->>'id')::bigint))) then raise exception 'SUPPLY_UNMAPPED_REQUIRES_REVIEW';end if;
 if exists(select 1 from public.order_items oi join public.product_supply ps on ps.product_id=(oi.product_snapshot->>'id')::bigint join public.suppliers s on s.id=ps.supplier_id
  where oi.order_id=p_order_id and s.status='paused' and not(coalesce(oi.set_option->>'id','') like 'SMILY_TEST_%' and exists(select 1 from public.smily_price_rules r where r.product_id=(oi.product_snapshot->>'id')::bigint))) then raise exception 'SUPPLY_PAUSED_REQUIRES_REVIEW';end if;
 for sup in select distinct ps.supplier_id from public.order_items oi join public.product_supply ps on ps.product_id=(oi.product_snapshot->>'id')::bigint join public.suppliers s on s.id=ps.supplier_id and not s.is_internal and s.status<>'paused'
  where oi.order_id=p_order_id and not(coalesce(oi.set_option->>'id','') like 'SMILY_TEST_%' and exists(select 1 from public.smily_price_rules r where r.product_id=(oi.product_snapshot->>'id')::bigint)) loop
  po_id:=null;
  insert into public.purchase_orders(order_id,supplier_id) values(p_order_id,sup.supplier_id) on conflict(order_id,supplier_id) do nothing returning id into po_id;
  if po_id is null then continue;end if;
  insert into public.purchase_order_items(purchase_order_id,product_id,product_name,set_label,qty,unit_cost)
  select po_id,(oi.product_snapshot->>'id')::bigint,coalesce(oi.product_snapshot->>'nameEn',oi.product_snapshot->>'name'),oi.set_option->>'description',oi.quantity*coalesce((oi.set_option->>'unitsPerSet')::integer,1),ps.cost_price
  from public.order_items oi join public.product_supply ps on ps.product_id=(oi.product_snapshot->>'id')::bigint
  where oi.order_id=p_order_id and ps.supplier_id=sup.supplier_id and not(coalesce(oi.set_option->>'id','') like 'SMILY_TEST_%' and exists(select 1 from public.smily_price_rules r where r.product_id=(oi.product_snapshot->>'id')::bigint));
  created:=created+1;
 end loop;
 return created;
end;$$;
revoke all on function public.generate_purchase_orders(text) from public,anon;
grant execute on function public.generate_purchase_orders(text) to authenticated;
