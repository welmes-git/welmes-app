-- Set the owner-requested initial inventory (50 retail units for each SKU).
-- This is an owner-provided inventory value and has not been independently audited.
do $$
declare v_expected integer := 22; v_rules integer; v_changed integer;
begin
  select count(*) into v_rules from public.smily_price_rules;
  if v_rules <> v_expected then
    raise exception 'Expected 22 SMILY METHOD SKU rules; found %', v_rules;
  end if;
  update public.products p
  set stock = 50, status = 'active'
  from public.smily_price_rules r
  where r.product_id = p.id;
  get diagnostics v_changed = row_count;
  if v_changed <> v_expected then
    raise exception 'Expected to update 22 SMILY METHOD SKUs; updated %', v_changed;
  end if;
end $$;
