begin;

alter table public.affiliate_links
  add column idempotency_key text,
  add constraint affiliate_links_partner_idempotency_unique unique (partner_id, idempotency_key);
create index affiliate_products_search_trgm_idx on public.products using gin(search_text extensions.gin_trgm_ops);
create index affiliate_products_category_page_idx on public.products(category,id desc) where status='active';
create index affiliate_daily_stats_product_popularity_idx on public.affiliate_daily_stats(partner_id,link_id,qualified_clicks desc);
create unique index affiliate_click_session_link_unique on public.affiliate_click_events(link_id,session_token_hash)
  where event_kind='qualified' and session_token_hash is not null;
create table public.affiliate_session_revocations (
  session_token_hash bytea primary key check(octet_length(session_token_hash)=32),
  revoked_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.affiliate_session_revocations enable row level security;
revoke all on public.affiliate_session_revocations from public,anon,authenticated;

create or replace function public.affiliate_search_products(
  p_search text default null,
  p_category text default null,
  p_min_rate_bps integer default null,
  p_max_rate_bps integer default null,
  p_sort text default 'newest',
  p_limit integer default 24,
  p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  actor uuid := auth.uid();
  settings public.affiliate_program_settings%rowtype;
  tokens text[] := public.catalog_search_tokens(p_search);
  result jsonb;
begin
  if actor is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into settings from public.affiliate_program_settings where id;
  if not coalesce(settings.program_public, false) or not coalesce(settings.link_creation_enabled, false) then
    raise exception 'AFFILIATE_MARKETPLACE_CLOSED' using errcode = '55000';
  end if;
  if not exists(select 1 from public.affiliate_accounts a where a.auth_user_id = actor and a.status = 'active') then
    raise exception 'ACTIVE_PARTNER_REQUIRED' using errcode = '42501';
  end if;
  if not exists(select 1 from public.affiliate_terms_acceptances t where t.auth_user_id = actor and t.terms_version = settings.policy_version) then
    raise exception 'CURRENT_TERMS_REQUIRED' using errcode = '42501';
  end if;
  if p_min_rate_bps is not null and p_min_rate_bps not between 100 and 300
     or p_max_rate_bps is not null and p_max_rate_bps not between 100 and 300
     or p_min_rate_bps is not null and p_max_rate_bps is not null and p_min_rate_bps > p_max_rate_bps
     or coalesce(p_sort, 'newest') not in ('newest','commission','popular') then
    raise exception 'INVALID_PRODUCT_FILTER' using errcode = '22023';
  end if;

  with eligible as (
    select p, rule.direct_rate_bps,
      coalesce((select sum(s.qualified_clicks) from public.affiliate_daily_stats s where s.link_id in (
        select l.id from public.affiliate_links l where l.product_id = p.id and l.status = 'active'
      )), 0) as qualified_clicks
    from public.products p
    join lateral (
      select r.eligible, r.direct_rate_bps
      from public.affiliate_product_rules r
      where r.product_id = p.id and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
      order by r.valid_from desc, r.id desc limit 1
    ) rule on rule.eligible
    where p.status = 'active'
      and (tokens is null or (
        (coalesce(p.search_text,'') ilike '%' || tokens[1] || '%'
          or coalesce(p.jan,'') ilike '%' || tokens[1] || '%'
          or p.id::text ilike '%' || tokens[1] || '%')
        and not exists (
          select 1 from unnest(tokens) token
          where strpos(coalesce(p.search_text, ''), token) = 0
            and coalesce(p.jan, '') not ilike '%' || token || '%'
            and p.id::text not ilike '%' || token || '%'
        )
      ))
      and (nullif(btrim(p_category), '') is null or p.category = btrim(p_category))
      and (p_min_rate_bps is null or rule.direct_rate_bps >= p_min_rate_bps)
      and (p_max_rate_bps is null or rule.direct_rate_bps <= p_max_rate_bps)
      and public.product_supply_status(p.id) = 'order'
  ), page as (
    select (p.p).id as id, p.direct_rate_bps, p.qualified_clicks,
      public.catalog_card_json(p.p, public.catalog_can_see_prices())
        || jsonb_build_object('jan', (p.p).jan, 'supply_status', public.product_supply_status((p.p).id)) as product,
      row_number() over (order by
        case when coalesce(p_sort,'newest') = 'commission' then p.direct_rate_bps end desc nulls last,
        case when coalesce(p_sort,'newest') = 'popular' then p.qualified_clicks end desc nulls last,
        case when coalesce(p_sort,'newest') = 'newest' then (p.p).id end desc nulls last,
        (p.p).id desc) as ord
    from eligible p
    order by
      case when coalesce(p_sort,'newest') = 'commission' then p.direct_rate_bps end desc nulls last,
      case when coalesce(p_sort,'newest') = 'popular' then p.qualified_clicks end desc nulls last,
      case when coalesce(p_sort,'newest') = 'newest' then (p.p).id end desc nulls last,
      (p.p).id desc
    limit least(greatest(coalesce(p_limit,24),1),48) offset greatest(coalesce(p_offset,0),0)
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('product', product, 'direct_rate_bps', direct_rate_bps) order by ord) from page), '[]'::jsonb),
    'total', (select count(*) from eligible),
    'refreshed_at', now()
  ) into result;
  return result;
end;
$$;
revoke all on function public.affiliate_search_products(text,text,integer,integer,text,integer,integer) from public, anon;
grant execute on function public.affiliate_search_products(text,text,integer,integer,text,integer,integer) to authenticated;

create or replace function public.create_affiliate_product_link(
  p_product_id bigint,
  p_channel_label text,
  p_campaign_label text,
  p_idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  actor uuid := auth.uid();
  partner public.affiliate_accounts%rowtype;
  settings public.affiliate_program_settings%rowtype;
  product public.products%rowtype;
  rule public.affiliate_product_rules%rowtype;
  saved public.affiliate_links%rowtype;
  code_value text;
  attempts integer := 0;
begin
  if actor is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_product_id is null or p_product_id <= 0 or p_idempotency_key is null or length(p_idempotency_key) not between 16 and 100
     or length(coalesce(p_channel_label,'')) > 80 or length(coalesce(p_campaign_label,'')) > 100 then
    raise exception 'INVALID_LINK_REQUEST' using errcode = '22023';
  end if;
  select * into settings from public.affiliate_program_settings where id;
  if not coalesce(settings.program_public,false) or not coalesce(settings.link_creation_enabled,false) then
    raise exception 'AFFILIATE_LINKS_CLOSED' using errcode = '55000';
  end if;
  select * into partner from public.affiliate_accounts where auth_user_id = actor and status = 'active' for share;
  if not found then raise exception 'ACTIVE_PARTNER_REQUIRED' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(partner.id::text || ':' || p_idempotency_key, 0));
  if not exists(select 1 from public.affiliate_terms_acceptances t where t.auth_user_id = actor and t.terms_version = settings.policy_version) then
    raise exception 'CURRENT_TERMS_REQUIRED' using errcode = '42501';
  end if;

  select * into saved from public.affiliate_links where partner_id = partner.id and idempotency_key = p_idempotency_key;
  if found then
    if saved.product_id is distinct from p_product_id or saved.channel_label is distinct from nullif(btrim(p_channel_label),'')
       or saved.campaign_label is distinct from nullif(btrim(p_campaign_label),'') then
      raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode = '22023';
    end if;
    return jsonb_build_object('id',saved.id,'code',saved.code,'product_id',saved.product_id,'status',saved.status,'created_at',saved.created_at,'reused',true);
  end if;

  select * into product from public.products where id = p_product_id and status = 'active';
  if not found or public.product_supply_status(p_product_id) <> 'order' then
    raise exception 'PRODUCT_NOT_PROMOTABLE' using errcode = '22023';
  end if;
  select * into rule from public.affiliate_product_rules r
   where r.product_id = p_product_id and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
   order by r.valid_from desc, r.id desc limit 1;
  if not found or not rule.eligible then raise exception 'PRODUCT_NOT_ELIGIBLE' using errcode = '22023'; end if;

  loop
    attempts := attempts + 1;
    if attempts > 5 then raise exception 'LINK_CODE_UNAVAILABLE' using errcode = '23505'; end if;
    code_value := translate(rtrim(encode(gen_random_bytes(12),'base64'),'='),'+/','-_');
    insert into public.affiliate_links(partner_id,code,product_id,channel_label,campaign_label,idempotency_key)
    values(partner.id,code_value,p_product_id,nullif(btrim(p_channel_label),''),nullif(btrim(p_campaign_label),''),p_idempotency_key)
    on conflict(code) do nothing
    returning * into saved;
    if found then exit; end if;
  end loop;
  return jsonb_build_object('id',saved.id,'code',saved.code,'product_id',saved.product_id,'status',saved.status,'created_at',saved.created_at,'reused',false);
end;
$$;
revoke all on function public.create_affiliate_product_link(bigint,text,text,text) from public, anon;
grant execute on function public.create_affiliate_product_link(bigint,text,text,text) to authenticated;

create or replace function public.affiliate_redirect_destination(p_code text)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  destination text;
  trackable boolean := false;
begin
  select '/products/' || p.id::text,
    coalesce(s.attribution_enabled,false) and coalesce(s.direct_commission_enabled,false)
  into destination, trackable
  from public.affiliate_links l
  join public.affiliate_accounts a on a.id = l.partner_id and a.status = 'active'
  join public.products p on p.id = l.product_id and p.status = 'active'
  cross join public.affiliate_program_settings s
  join lateral (
    select r.eligible from public.affiliate_product_rules r
    where r.product_id = p.id and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
    order by r.valid_from desc, r.id desc limit 1
  ) rule on rule.eligible
  where s.id and l.code = p_code and l.link_type = 'product' and l.status = 'active'
    and public.product_supply_status(p.id) = 'order'
  limit 1;
  if destination is null then
    return jsonb_build_object('valid',false,'destination','/products');
  end if;
  return jsonb_build_object('valid',true,'destination',destination,'trackable',trackable);
end;
$$;
revoke all on function public.affiliate_redirect_destination(text) from public, anon, authenticated;
grant execute on function public.affiliate_redirect_destination(text) to service_role;

create or replace function public.affiliate_record_qualified_click(p_code text, p_session_token_hash bytea)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  settings public.affiliate_program_settings%rowtype;
  selected_link public.affiliate_links%rowtype;
  event_id bigint;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9_-]{12,32}$' or octet_length(p_session_token_hash) <> 32 then
    raise exception 'INVALID_AFFILIATE_CLICK' using errcode = '22023';
  end if;
  select * into settings from public.affiliate_program_settings where id;
  if not coalesce(settings.attribution_enabled,false) or not coalesce(settings.direct_commission_enabled,false) then
    return jsonb_build_object('trackable',false);
  end if;
  select l.* into selected_link
  from public.affiliate_links l
  join public.affiliate_accounts a on a.id = l.partner_id and a.status = 'active'
  join public.products p on p.id = l.product_id and p.status = 'active'
  join lateral (
    select r.eligible from public.affiliate_product_rules r
    where r.product_id = p.id and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
    order by r.valid_from desc, r.id desc limit 1
  ) rule on rule.eligible
  where l.code = p_code and l.status = 'active' and public.product_supply_status(p.id) = 'order'
  for share of l;
  if not found then return jsonb_build_object('trackable',false); end if;
  insert into public.affiliate_click_events(link_id,session_token_hash,event_kind,consent_state,expires_at)
  values(selected_link.id,p_session_token_hash,'qualified','granted',now()+make_interval(hours=>settings.attribution_window_hours))
  on conflict(link_id,session_token_hash) where event_kind='qualified' and session_token_hash is not null
  do update set occurred_at=now(),expires_at=excluded.expires_at,consent_state='granted'
  returning id into event_id;
  return jsonb_build_object('trackable',true,'event_id',event_id,'expires_at',now()+make_interval(hours=>settings.attribution_window_hours));
end;
$$;
revoke all on function public.affiliate_record_qualified_click(text,bytea) from public, anon, authenticated;
grant execute on function public.affiliate_record_qualified_click(text,bytea) to service_role;

create or replace function public.affiliate_revoke_session(p_session_token_hash text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if p_session_token_hash is null or p_session_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'INVALID_AFFILIATE_SESSION' using errcode='22023';
  end if;
  insert into public.affiliate_session_revocations(session_token_hash,expires_at)
  values(decode(p_session_token_hash,'hex'),now()+interval '8 days')
  on conflict(session_token_hash) do update set revoked_at=now(),expires_at=greatest(affiliate_session_revocations.expires_at,excluded.expires_at);
  return true;
end;
$$;
revoke all on function public.affiliate_revoke_session(text) from public,anon,authenticated;
grant execute on function public.affiliate_revoke_session(text) to service_role;

create or replace function public.place_order_with_affiliate(
  p_items jsonb,
  p_shipping jsonb,
  p_payment_method text default 'bank_transfer',
  p_po_number text default null,
  p_notes text default null,
  p_charge_currency text default null,
  p_fx_rate numeric default null,
  p_idempotency_key text default null,
  p_session_token_hash text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  result jsonb;
  settings public.affiliate_program_settings%rowtype;
  selected record;
  order_record public.orders%rowtype;
  attribution_id uuid;
  item record;
  selected_rule public.affiliate_product_rules%rowtype;
  item_product_id bigint;
  net_amount numeric;
begin
  result := public.place_order(p_items,p_shipping,p_payment_method,p_po_number,p_notes,p_charge_currency,p_fx_rate,p_idempotency_key);
  if coalesce((result->>'reused')::boolean,false) or coalesce(p_session_token_hash,'') !~ '^[a-f0-9]{64}$' then
    return result;
  end if;
  select * into settings from public.affiliate_program_settings where id;
  if not coalesce(settings.attribution_enabled,false) or not coalesce(settings.direct_commission_enabled,false) then return result; end if;
  select * into order_record from public.orders where id = result->>'order_id';
  if order_record.charge_currency <> 'JPY' or order_record.payment_status <> 'unpaid' then return result; end if;

  begin
    select e.id as click_id, l.id as link_id, l.partner_id, l.product_id, a.auth_user_id
      into selected
      from public.affiliate_click_events e
      join public.affiliate_links l on l.id = e.link_id and l.status = 'active'
      join public.affiliate_accounts a on a.id = l.partner_id and a.status = 'active'
      join public.products p on p.id = l.product_id and p.status = 'active'
      join lateral (
        select r.eligible from public.affiliate_product_rules r
        where r.product_id = p.id and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
        order by r.valid_from desc, r.id desc limit 1
      ) rule on rule.eligible
     where e.session_token_hash = decode(p_session_token_hash,'hex') and e.event_kind = 'qualified'
       and e.consent_state = 'granted' and e.expires_at > now()
       and not exists(select 1 from public.affiliate_session_revocations r where r.session_token_hash=e.session_token_hash and r.expires_at>now())
       and public.product_supply_status(p.id) = 'order'
     order by e.occurred_at desc,e.id desc limit 1;
    if not found then return result; end if;
    if exists(select 1 from public.members m where m.id = order_record.member_id and m.auth_id = selected.auth_user_id) then return result; end if;
    if not exists(select 1 from public.order_items oi where oi.order_id = order_record.id and (oi.product_snapshot->>'id')::bigint = selected.product_id) then return result; end if;

    insert into public.affiliate_order_attributions(order_id,partner_id,link_id,click_event_id,policy_version,attribution_window_hours,currency,reason)
    values(order_record.id,selected.partner_id,selected.link_id,selected.click_id,settings.policy_version,settings.attribution_window_hours,'JPY','eligible_link_product_click')
    on conflict(order_id) do nothing
    returning id into attribution_id;
    if attribution_id is null then return result; end if;

    for item in select oi.id,oi.product_snapshot,oi.set_option,oi.quantity
      from public.order_items oi where oi.order_id = order_record.id
        and (oi.product_snapshot->>'id')::bigint = selected.product_id
    loop
      item_product_id := (item.product_snapshot->>'id')::bigint;
      select r.* into selected_rule from public.affiliate_product_rules r
       where r.product_id = item_product_id and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
       order by r.valid_from desc,r.id desc limit 1;
      if not found or not selected_rule.eligible then raise exception 'PRODUCT_POLICY_CHANGED'; end if;
      net_amount := coalesce(nullif(item.set_option->>'wholesalePrice','')::numeric,nullif(item.product_snapshot->>'wholesalePrice','')::numeric) * item.quantity;
      if net_amount is null or net_amount < 0 or net_amount <> trunc(net_amount) or net_amount > 9000000000000000 then
        raise exception 'UNTRUSTED_ORDER_LINE_BASIS';
      end if;
      insert into public.affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,policy_version,currency,hold_reason)
      values(attribution_id,item.id,item_product_id,net_amount::bigint,selected_rule.direct_rate_bps,settings.policy_version,'JPY',null);
    end loop;
    result := result || jsonb_build_object('affiliate_attributed',true);
  exception when others then
    insert into public.affiliate_outbox(event_key,event_type,aggregate_id,payload,last_error)
    values('affiliate-attribution:'||coalesce(result->>'order_id','unknown'),'order_attribution_recovery',coalesce(result->>'order_id','unknown'),
      jsonb_build_object('session_token_hash',p_session_token_hash),sqlstate||':AFFILIATE_SNAPSHOT_PENDING')
    on conflict(event_key) do nothing;
  end;
  return result;
end;
$$;
revoke all on function public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) from public, anon;
grant execute on function public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) to authenticated;

create or replace function public.set_affiliate_link_status(p_link_id uuid,p_status text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  actor uuid := auth.uid();
  link_row public.affiliate_links%rowtype;
  account public.affiliate_accounts%rowtype;
begin
  if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  if p_status not in ('active','disabled') then raise exception 'INVALID_LINK_STATUS' using errcode='22023'; end if;
  select * into account from public.affiliate_accounts where auth_user_id=actor for share;
  if not found then raise exception 'ACTIVE_PARTNER_REQUIRED' using errcode='42501'; end if;
  select * into link_row from public.affiliate_links where id=p_link_id and partner_id=account.id for update;
  if not found then raise exception 'AFFILIATE_LINK_NOT_FOUND' using errcode='P0002'; end if;
  if p_status='active' then
    if account.status<>'active' then raise exception 'ACTIVE_PARTNER_REQUIRED' using errcode='42501'; end if;
    if not exists(select 1 from public.affiliate_program_settings where id and program_public and link_creation_enabled) then
      raise exception 'AFFILIATE_LINKS_CLOSED' using errcode='55000';
    end if;
    if not exists(select 1 from public.products p join lateral (
      select r.eligible from public.affiliate_product_rules r where r.product_id=p.id and r.valid_from<=now()
       and (r.valid_until is null or r.valid_until>now()) order by r.valid_from desc,r.id desc limit 1
    ) rule on rule.eligible where p.id=link_row.product_id and p.status='active' and public.product_supply_status(p.id)='order') then
      raise exception 'PRODUCT_NOT_PROMOTABLE' using errcode='22023';
    end if;
  end if;
  update public.affiliate_links set status=p_status,disabled_at=case when p_status='disabled' then now() else null end
   where id=link_row.id;
  return p_status;
end;
$$;
revoke all on function public.set_affiliate_link_status(uuid,text) from public,anon;
grant execute on function public.set_affiliate_link_status(uuid,text) to authenticated;

create or replace function public.record_affiliate_verified_payment()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
    insert into public.affiliate_commission_ledger(
      partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason
    )
    select a.partner_id,l.id,'accrual','pending',
      floor(l.eligible_net_minor::numeric*l.direct_rate_bps/10000)::bigint,'JPY',
      'affiliate-accrual:'||l.id::text,'verified_order_payment','Verified eligible product line commission accrual'
    from public.affiliate_order_attributions a
    join public.affiliate_order_lines l on l.attribution_id=a.id
    where a.order_id=new.id and l.currency='JPY' and l.hold_reason is null
      and floor(l.eligible_net_minor::numeric*l.direct_rate_bps/10000)>0
    on conflict(idempotency_key) do nothing;

    insert into public.affiliate_outbox(event_key,event_type,aggregate_id,payload)
    select 'affiliate-paid:'||new.id,'affiliate_order_paid',new.id,
      jsonb_build_object('order_id',new.id,'payment_status',new.payment_status,'paid_at',new.paid_at)
    where exists(select 1 from public.affiliate_order_attributions a where a.order_id=new.id)
    on conflict(event_key) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.record_affiliate_verified_payment() from public, anon, authenticated;
create trigger affiliate_verified_payment_ledger
  after update of payment_status on public.orders
  for each row execute function public.record_affiliate_verified_payment();

create or replace function public.record_affiliate_refund_review()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'COMPLETED' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    insert into public.affiliate_outbox(event_key,event_type,aggregate_id,payload,last_error)
    select 'affiliate-refund:'||new.refund_id,'affiliate_refund_review',new.order_id,
      jsonb_build_object('order_id',new.order_id,'refund_id',new.refund_id,'currency',new.currency),
      'Product-level refund allocation is not available from this payment record'
    where exists(select 1 from public.affiliate_order_attributions a where a.order_id=new.order_id)
    on conflict(event_key) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.record_affiliate_refund_review() from public, anon, authenticated;
create trigger affiliate_refund_requires_line_allocation
  after insert or update of status on public.paypal_refunds
  for each row execute function public.record_affiliate_refund_review();

commit;
