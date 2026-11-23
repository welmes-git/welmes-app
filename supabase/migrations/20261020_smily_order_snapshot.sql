CREATE OR REPLACE FUNCTION public.place_order(p_items jsonb, p_shipping jsonb, p_payment_method text DEFAULT 'bank_transfer'::text, p_po_number text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_charge_currency text DEFAULT NULL::text, p_fx_rate numeric DEFAULT NULL::numeric, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_member        members%rowtype;
  v_price         jsonb;
  v_line          jsonb;
  v_product       products%rowtype;
  v_order_id      text;
  v_existing      public.orders%rowtype;
  v_currency      text;
  v_fx            public.fx_rates%rowtype;
  v_rate          numeric;
  v_charge_amount numeric;
  v_decimals      int;
  v_attempt       int := 0;
  v_due_at        timestamptz;
  v_set           jsonb;
  c_fx_max_age    constant interval := interval '72 hours';
  c_wire_terms    constant interval := interval '7 days';
begin
  if p_payment_method not in ('bank_transfer','paypal') then
    raise exception 'INVALID_PAYMENT_METHOD';
  end if;

  select * into v_member from public.members where auth_id = auth.uid();
  if v_member.id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if v_member.status <> 'approved' then
    raise exception 'MEMBER_NOT_APPROVED';
  end if;

  if p_idempotency_key is not null then
    select * into v_existing from public.orders
      where member_id = v_member.id and idempotency_key = p_idempotency_key;
    if v_existing.id is not null then
      return jsonb_build_object(
        'order_id', v_existing.id, 'subtotal', v_existing.subtotal,
        'vat', v_existing.vat, 'shipping_fee', v_existing.shipping_fee,
        'total', v_existing.total, 'tax_rate', v_existing.tax_rate,
        'tax_mode', v_existing.tax_mode, 'tax_note_key', v_existing.tax_note_key,
        'incoterms', v_existing.incoterms,
        'charge_currency', v_existing.charge_currency,
        'charge_amount', v_existing.charge_amount, 'fx_rate', v_existing.fx_rate,
        'payment_due_at', v_existing.payment_due_at, 'reused', true
      );
    end if;
  end if;

  if p_shipping is null or coalesce(p_shipping->>'recipient','') = ''
     or coalesce(p_shipping->>'addressLine1','') = ''
     or coalesce(nullif(p_shipping->>'countryCode',''), p_shipping->>'country', '') = '' then
    raise exception 'INVALID_SHIPPING';
  end if;

  -- Price first: validation and tax resolution happen before any stock moves.
  v_price := public._price_order(p_items, p_shipping);

  v_currency := upper(coalesce(nullif(btrim(coalesce(p_charge_currency, '')), ''), 'JPY'));
  if v_currency = 'JPY' then
    v_rate := 1;
  else
    select * into v_fx from public.fx_rates where currency = v_currency;
    if v_fx.currency is null then
      raise exception 'FX_UNSUPPORTED:%', v_currency;
    end if;
    if v_fx.fetched_at < now() - c_fx_max_age then
      raise exception 'FX_STALE:% last updated %', v_currency, v_fx.fetched_at;
    end if;
    v_rate := v_fx.rate_jpy;
  end if;

  v_due_at := case when p_payment_method = 'bank_transfer' then now() + c_wire_terms end;

  loop
    v_attempt := v_attempt + 1;
    v_order_id := 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' ||
                  upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 5));
    exit when not exists (select 1 from public.orders where id = v_order_id);
    if v_attempt > 10 then
      raise exception 'ORDER_ID_COLLISION';
    end if;
  end loop;

  v_decimals := case when v_currency in ('JPY','KRW','CNY') then 0 else 2 end;
  v_charge_amount := round((v_price->>'total')::numeric * v_rate, v_decimals);
  if v_charge_amount <= 0 then
    raise exception 'INVALID_CHARGE_AMOUNT';
  end if;

  insert into public.orders (
    id, member_id, member_name, subtotal, vat, total, status, date,
    po_number, notes, shipping_address,
    payment_method, payment_status, payment_provider, idempotency_key, payment_due_at,
    tax_rate, tax_mode, tax_note_key, shipping_fee, incoterms, ship_to_country,
    charge_currency, charge_amount, fx_rate
  ) values (
    v_order_id, v_member.id, v_member.company_name,
    (v_price->>'subtotal')::numeric, (v_price->>'tax')::numeric, (v_price->>'total')::numeric,
    'pending', current_date,
    nullif(btrim(coalesce(p_po_number, '')), ''),
    nullif(btrim(coalesce(p_notes, '')), ''),
    p_shipping,
    p_payment_method, 'unpaid',
    case when p_payment_method = 'paypal' then 'paypal' else 'bank' end,
    nullif(btrim(coalesce(p_idempotency_key, '')), ''),
    v_due_at,
    (v_price->>'tax_rate')::numeric, v_price->>'tax_mode', v_price->>'tax_note_key',
    (v_price->>'shipping_fee')::int, v_price->>'incoterms', v_price->>'ship_to',
    v_currency, v_charge_amount, v_rate
  );

  -- Stock comes out here, against the lines `_price_order` already validated.
  for v_line in select * from jsonb_array_elements(v_price->'lines')
  loop
    select * into v_product from public.products
      where id = (v_line->>'product_id')::int for update;
    if v_product.id is null then
      raise exception 'PRODUCT_NOT_FOUND:%', (v_line->>'product_id');
    end if;
    if v_product.stock is null or v_product.stock < (v_line->>'units')::int then
      raise exception 'INSUFFICIENT_STOCK:%', v_product.id;
    end if;
    update public.products set stock = stock - (v_line->>'units')::int where id = v_product.id;

    v_set := null;
    if nullif(v_line->>'set_option_id','') is not null then
      select opt into v_set
        from jsonb_array_elements(coalesce(v_product.set_options, '[]'::jsonb)) as opt
        where opt->>'id' = v_line->>'set_option_id' limit 1;
    end if;

    if v_set is not null then
      v_set:=v_set||jsonb_build_object('wholesalePrice',(v_line->>'unit_price')::numeric,'priceVersion',v_line->>'price_version','smilyPercent',v_line->'smily_percent');
    end if;
    insert into public.order_items (order_id, product_snapshot, quantity, set_option)
    values (
      v_order_id,
      jsonb_build_object(
        'id', v_product.id, 'jan', v_product.jan, 'name', v_product.name,
        'nameEn', coalesce(v_product.name_en, ''),
        'nameI18n', coalesce(v_product.name_i18n, '{}'::jsonb),
        'brand', v_product.brand, 'category', v_product.category,
        'image', coalesce(v_product.image, ''),
        'originalPrice', v_product.original_price,
        'wholesalePrice', (v_line->>'unit_price')::numeric,
        'discount', coalesce(v_product.discount, 0),
        'description', coalesce(v_product.description, ''),
        'tags', coalesce(to_jsonb(v_product.tags), '[]'::jsonb),
        'rating', coalesce(v_product.rating, 0),
        'reviews', coalesce(v_product.reviews, 0),
        'stock', coalesce(v_product.stock, 0), 'status', v_product.status
      ),
      (v_line->>'quantity')::int,
      v_set
    );
  end loop;

  return jsonb_build_object(
    'order_id',        v_order_id,
    'subtotal',        (v_price->>'subtotal')::numeric,
    'vat',             (v_price->>'tax')::numeric,
    'shipping_fee',    (v_price->>'shipping_fee')::numeric,
    'total',           (v_price->>'total')::numeric,
    'tax_rate',        (v_price->>'tax_rate')::numeric,
    'tax_mode',        v_price->>'tax_mode',
    'tax_note_key',    v_price->>'tax_note_key',
    'incoterms',       v_price->>'incoterms',
    'charge_currency', v_currency,
    'charge_amount',   v_charge_amount,
    'fx_rate',         v_rate,
    'payment_due_at',  v_due_at,
    'reused',          false
  );
end;
$function$;
