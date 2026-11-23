CREATE OR REPLACE FUNCTION public.generate_purchase_orders(p_order_id text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  created integer := 0;
  sup     record;
  po_id   uuid;
begin
  if not public.is_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  for sup in
    select distinct ps.supplier_id
    from order_items oi
    join product_supply ps on ps.product_id = (oi.product_snapshot->>'id')::bigint
    join suppliers s on s.id = ps.supplier_id and not s.is_internal
    where oi.order_id = p_order_id and not (coalesce(oi.set_option->>'id','') like 'SMILY_TEST_%' and exists(select 1 from public.smily_price_rules r where r.product_id=(oi.product_snapshot->>'id')::bigint))
  loop
    insert into purchase_orders (order_id, supplier_id)
    values (p_order_id, sup.supplier_id)
    on conflict (order_id, supplier_id) do nothing
    returning id into po_id;

    if po_id is null then
      continue;
    end if;

    insert into purchase_order_items (purchase_order_id, product_id, product_name, set_label, qty, unit_cost)
    select po_id,
           (oi.product_snapshot->>'id')::bigint,
           coalesce(oi.product_snapshot->>'nameEn', oi.product_snapshot->>'name'),
           oi.set_option->>'description',
           oi.quantity * coalesce((oi.set_option->>'unitsPerSet')::int, 1),
           ps.cost_price
    from order_items oi
    join product_supply ps on ps.product_id = (oi.product_snapshot->>'id')::bigint
    where oi.order_id = p_order_id and not (coalesce(oi.set_option->>'id','') like 'SMILY_TEST_%' and exists(select 1 from public.smily_price_rules r where r.product_id=(oi.product_snapshot->>'id')::bigint)) and ps.supplier_id = sup.supplier_id;

    created := created + 1;
  end loop;

  return created;
end;
$function$;
