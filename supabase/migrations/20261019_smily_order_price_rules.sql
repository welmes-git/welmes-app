begin;
CREATE OR REPLACE FUNCTION public._price_order_before_smily(p_items jsonb, p_shipping jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_item       jsonb;
  v_product    products%rowtype;
  v_set        jsonb;
  v_set_id     text;
  v_qty        int;
  v_units      int;
  v_unit_price numeric;
  v_ups        int;
  v_subtotal   numeric := 0;
  v_units_tot  int := 0;
  v_country    text;
  v_rule       public.tax_rules%rowtype;
  v_tax        numeric;
  v_shipping   numeric := 0;
  v_lines      jsonb := '[]'::jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 200 then
    raise exception 'TOO_MANY_LINES';
  end if;

  -- Prefer the explicit code; fall back to whatever the address holds so a quote
  -- can still be produced while the client is being updated.
  v_country := upper(coalesce(nullif(btrim(coalesce(p_shipping->>'countryCode','')), ''),
                              nullif(btrim(coalesce(p_shipping->>'country','')), ''),
                              ''));

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    if v_qty <= 0 or v_qty > 10000 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select * into v_product from public.products where id = (v_item->>'product_id')::int;
    if v_product.id is null then
      raise exception 'PRODUCT_NOT_FOUND:%', (v_item->>'product_id');
    end if;
    if v_product.status <> 'active' then
      raise exception 'PRODUCT_INACTIVE:%', v_product.id;
    end if;

    v_set_id := nullif(v_item->>'set_option_id', '');
    v_set := null;
    if v_set_id is not null then
      select opt into v_set
        from jsonb_array_elements(coalesce(v_product.set_options, '[]'::jsonb)) as opt
        where opt->>'id' = v_set_id limit 1;
      if v_set is null then
        raise exception 'SET_OPTION_NOT_FOUND:%', v_set_id;
      end if;
      v_unit_price := (v_set->>'wholesalePrice')::numeric;
      v_ups        := coalesce((v_set->>'unitsPerSet')::int, 1);
    else
      v_unit_price := v_product.wholesale_price::numeric;
      v_ups        := 1;
    end if;

    if v_unit_price is null or v_unit_price <= 0 then
      raise exception 'INVALID_PRICE:%', v_product.id;
    end if;

    v_units     := v_qty * greatest(v_ups, 1);
    v_units_tot := v_units_tot + v_units;
    v_subtotal  := v_subtotal + v_unit_price * v_qty;

    v_lines := v_lines || jsonb_build_object(
      'product_id',    v_product.id,
      'set_option_id', v_set_id,
      'quantity',      v_qty,
      'unit_price',    v_unit_price,
      'units',         v_units,
      'line_total',    v_unit_price * v_qty
    );
  end loop;

  -- Most specific active rule first: a row naming the country beats the catch-all.
  select * into v_rule from public.tax_rules
   where active
     and effective_from <= current_date
     and (ship_to is null or ship_to = v_country)
   order by (ship_to is null), priority, id
   limit 1;

  if v_rule.id is null then
    -- No rule at all: charge nothing rather than guess. A missing rule is a
    -- configuration bug, and over-charging tax is worse than under-charging.
    v_tax := 0;
    v_rule.mode := 'none';
    v_rule.rate := 0;
  else
    v_tax := round(v_subtotal * v_rule.rate);
  end if;

  -- Freight is not computed yet: carrier rates are not in the system, and a
  -- guessed number would either lose money or drive buyers away. Orders record 0
  -- and freight is invoiced separately until `shipping_rates` exists.
  v_shipping := 0;

  return jsonb_build_object(
    'subtotal',     v_subtotal,
    'shipping_fee', v_shipping,
    'tax',          v_tax,
    'tax_rate',     v_rule.rate,
    'tax_mode',     v_rule.mode,
    'tax_note_key', v_rule.note_key,
    'total',        v_subtotal + v_shipping + v_tax,
    'total_units',  v_units_tot,
    'ship_to',      nullif(v_country, ''),
    'incoterms',    'DAP',
    'lines',        v_lines
  );
end;
$function$;

revoke all on function public._price_order_before_smily(jsonb,jsonb) from public,anon,authenticated;
create or replace function public._price_order(p_items jsonb,p_shipping jsonb) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_result jsonb;v_line jsonb;v_lines jsonb:='[]';v_rule public.smily_price_rules%rowtype;v_base numeric:=0;v_trial numeric:=0;v_has_trial boolean:=false;v_percent integer;v_price numeric;v_subtotal numeric:=0;v_tax numeric;v_stock integer;
begin
 v_result:=public._price_order_before_smily(p_items,p_shipping);
 for v_line in select * from jsonb_array_elements(v_result->'lines') loop
  select * into v_rule from public.smily_price_rules where product_id=(v_line->>'product_id')::bigint;
  if v_rule.product_id is null then continue;end if;
  if v_line->>'set_option_id'='SMILY_CASE' then
   if (v_line->>'units')::integer<>(v_line->>'quantity')::integer*v_rule.case_units then raise exception 'SMILY_INVALID_CASE';end if;
   v_base:=v_base+ceil(v_rule.reference_price::numeric*55/100)*(v_line->>'units')::integer;
  elsif v_line->>'set_option_id' in ('SMILY_TEST_6','SMILY_TEST_12') then
   select stock into v_stock from public.products where id=v_rule.product_id;
   if not v_rule.test_eligible or not v_rule.test_enabled or v_stock<=0 then raise exception 'SMILY_TEST_UNAVAILABLE';end if;
   if (v_line->>'units')::integer<>(v_line->>'quantity')::integer*(case when v_line->>'set_option_id'='SMILY_TEST_6' then 6 else 12 end) then raise exception 'SMILY_INVALID_TEST';end if;
   v_has_trial:=true;v_trial:=v_trial+ceil(v_rule.reference_price::numeric*65/100)*(v_line->>'units')::integer;
  else raise exception 'SMILY_CASE_REQUIRED';end if;
 end loop;
 if v_has_trial and v_trial+v_base<10000 then raise exception 'SMILY_TEST_MINIMUM_10000';end if;
 v_percent:=case when v_base>=500000 then 50 when v_base>=200000 then 52 else 55 end;
 for v_line in select * from jsonb_array_elements(v_result->'lines') loop
  select * into v_rule from public.smily_price_rules where product_id=(v_line->>'product_id')::bigint;
  if v_rule.product_id is not null then
   v_price:=ceil(v_rule.reference_price::numeric*case when v_line->>'set_option_id'='SMILY_CASE' then v_percent else 65 end/100)*(v_line->>'units')::integer/(v_line->>'quantity')::integer;
   v_line:=v_line||jsonb_build_object('unit_price',v_price,'line_total',v_price*(v_line->>'quantity')::integer,'price_version',v_rule.version,'smily_percent',case when v_line->>'set_option_id'='SMILY_CASE' then v_percent else 65 end);
  end if;
  v_subtotal:=v_subtotal+(v_line->>'line_total')::numeric;v_lines:=v_lines||v_line;
 end loop;
 v_tax:=round(v_subtotal*coalesce((v_result->>'tax_rate')::numeric,0));
 return v_result||jsonb_build_object('lines',v_lines,'subtotal',v_subtotal,'tax',v_tax,'total',v_subtotal+v_tax+(v_result->>'shipping_fee')::numeric,'smily_standard_subtotal',v_base,'smily_percent',v_percent);
end $$;
revoke all on function public._price_order(jsonb,jsonb) from public,anon,authenticated;
create or replace function public.quote_order(p_items jsonb,p_shipping jsonb default '{}'::jsonb) returns jsonb language plpgsql stable security definer set search_path=public as $$begin
 if not public.catalog_can_see_prices() then raise exception 'MEMBER_NOT_APPROVED';end if;
 return public._price_order(p_items,p_shipping);
end $$;
revoke all on function public.quote_order(jsonb,jsonb) from public,anon;
grant execute on function public.quote_order(jsonb,jsonb) to authenticated;
create or replace function public.smily_sync_options() returns trigger language plpgsql security definer set search_path=public as $$declare opts jsonb;begin
 opts:=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case ('||new.case_units||' pcs)','unitsPerSet',new.case_units,'wholesalePrice',ceil(new.reference_price::numeric*55/100)*new.case_units,'originalPrice',new.reference_price*new.case_units));
 if new.test_eligible and new.test_enabled then
  opts:=opts||jsonb_build_array(jsonb_build_object('id','SMILY_TEST_6','description','Test (6 pcs)','unitsPerSet',6,'wholesalePrice',ceil(new.reference_price::numeric*65/100)*6,'originalPrice',new.reference_price*6),jsonb_build_object('id','SMILY_TEST_12','description','Test (12 pcs)','unitsPerSet',12,'wholesalePrice',ceil(new.reference_price::numeric*65/100)*12,'originalPrice',new.reference_price*12));
 end if;
 update public.products set original_price=new.reference_price,wholesale_price=ceil(new.reference_price::numeric*55/100),set_options=opts where id=new.product_id;
 return new;
end $$;
revoke all on function public.smily_sync_options() from public,anon,authenticated;
create trigger smily_options_sync after insert or update on public.smily_price_rules for each row execute function public.smily_sync_options();
-- Retain all pre-existing catalogue and stock guards. No fictitious stock is created.
commit;
