begin;

create table public.affiliate_program_settings (
  id boolean primary key default true check (id),
  program_public boolean not null default false,
  applications_open boolean not null default false,
  link_creation_enabled boolean not null default false,
  attribution_enabled boolean not null default false,
  direct_commission_enabled boolean not null default false,
  indirect_commission_enabled boolean not null default false,
  campaigns_enabled boolean not null default false,
  payout_requests_enabled boolean not null default false,
  cross_device_enabled boolean not null default false,
  international_payouts_enabled boolean not null default false,
  b2b_quote_attribution_enabled boolean not null default false,
  policy_version text not null default 'pilot-1',
  default_direct_rate_bps integer not null default 200 check (default_direct_rate_bps between 100 and 300),
  default_indirect_rate_bps integer not null default 100 check (default_indirect_rate_bps between 0 and 300),
  attribution_window_hours integer not null default 24 check (attribution_window_hours between 1 and 168),
  minimum_payout_minor bigint not null default 1000 check (minimum_payout_minor >= 0),
  settlement_currency text not null default 'JPY' check (settlement_currency = 'JPY'),
  settlement_timezone text not null default 'Asia/Tokyo' check (settlement_timezone = 'Asia/Tokyo'),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.affiliate_program_settings(id) values (true) on conflict (id) do nothing;
alter table public.affiliate_program_settings enable row level security;
revoke all on public.affiliate_program_settings from public, anon, authenticated;
grant select on public.affiliate_program_settings to authenticated;
create policy affiliate_settings_staff_read on public.affiliate_program_settings
  for select to authenticated using ((select public.is_admin()));

create table public.affiliate_applications (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null references auth.users(id) on delete restrict,
  partner_type text not null check (partner_type in ('individual','creator','business','agency','invited')),
  country_code text not null check (country_code ~ '^[A-Z]{2,5}$'),
  preferred_language text not null check (preferred_language in ('en','ja','ko','zh','zh-TW','de','es','fil','fr','id','ru','th','vi')),
  contact_name text not null check (length(btrim(contact_name)) between 1 and 120),
  contact_email text not null check (length(contact_email) between 3 and 254),
  business_name text,
  channels jsonb not null check (jsonb_typeof(channels) = 'array' and jsonb_array_length(channels) between 1 and 10),
  status text not null default 'submitted' check (status in ('submitted','under_review','changes_requested','approved','rejected','suspended','terminated')),
  review_reason text,
  terms_version text not null,
  terms_accepted_at timestamptz not null default now(),
  disclosure_accepted_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index affiliate_applications_user_created_idx on public.affiliate_applications(auth_user_id, created_at desc);
create index affiliate_applications_review_idx on public.affiliate_applications(status, created_at);
alter table public.affiliate_applications enable row level security;
revoke all on public.affiliate_applications from public, anon, authenticated;
grant select on public.affiliate_applications to authenticated;
create policy affiliate_applications_owner_read on public.affiliate_applications
  for select to authenticated using (auth_user_id = (select auth.uid()) or (select public.is_admin()));

create table public.affiliate_accounts (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete restrict,
  application_id uuid not null unique references public.affiliate_applications(id) on delete restrict,
  partner_type text not null check (partner_type in ('individual','creator','business','agency','invited')),
  status text not null default 'active' check (status in ('active','suspended','terminated')),
  approved_at timestamptz not null default now(),
  approved_by uuid not null,
  created_at timestamptz not null default now()
);
alter table public.affiliate_accounts enable row level security;
revoke all on public.affiliate_accounts from public, anon, authenticated;
grant select on public.affiliate_accounts to authenticated;
create policy affiliate_accounts_owner_read on public.affiliate_accounts
  for select to authenticated using (auth_user_id = (select auth.uid()) or (select public.is_admin()));

create table public.affiliate_terms_acceptances (
  id bigint generated always as identity primary key,
  auth_user_id uuid not null references auth.users(id) on delete restrict,
  terms_version text not null,
  accepted_at timestamptz not null default now(),
  source text not null check (source in ('application','renewal')),
  unique(auth_user_id, terms_version, source)
);
alter table public.affiliate_terms_acceptances enable row level security;
revoke all on public.affiliate_terms_acceptances from public, anon, authenticated;
grant select on public.affiliate_terms_acceptances to authenticated;
create policy affiliate_terms_owner_read on public.affiliate_terms_acceptances
  for select to authenticated using (auth_user_id = (select auth.uid()) or (select public.is_admin()));

create table public.affiliate_product_rules (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products(id) on delete restrict,
  eligible boolean not null default false,
  direct_rate_bps integer not null check (direct_rate_bps between 100 and 300),
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  policy_version text not null,
  reason text not null,
  actor_id uuid not null,
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until > valid_from)
);
create index affiliate_product_rules_lookup_idx on public.affiliate_product_rules(product_id, valid_from desc, valid_until);
alter table public.affiliate_product_rules enable row level security;
revoke all on public.affiliate_product_rules from public, anon, authenticated;
grant select on public.affiliate_product_rules to authenticated;
create policy affiliate_rules_staff_read on public.affiliate_product_rules
  for select to authenticated using ((select public.is_admin()));

create table public.affiliate_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  status text not null default 'draft' check (status in ('draft','scheduled','active','paused','ended')),
  direct_rate_bps integer not null check (direct_rate_bps between 100 and 300),
  starts_at timestamptz not null,
  ends_at timestamptz,
  policy_version text not null,
  terms text not null,
  actor_id uuid not null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index affiliate_campaigns_status_period_idx on public.affiliate_campaigns(status, starts_at, ends_at);
alter table public.affiliate_campaigns enable row level security;
revoke all on public.affiliate_campaigns from public, anon, authenticated;
grant select on public.affiliate_campaigns to authenticated;
create policy affiliate_campaigns_staff_read on public.affiliate_campaigns
  for select to authenticated using ((select public.is_admin()));

create table public.affiliate_campaign_products (
  campaign_id uuid not null references public.affiliate_campaigns(id) on delete restrict,
  product_id bigint not null references public.products(id) on delete restrict,
  eligible boolean not null default true,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key(campaign_id, product_id)
);
create index affiliate_campaign_products_product_idx on public.affiliate_campaign_products(product_id, campaign_id);
alter table public.affiliate_campaign_products enable row level security;
revoke all on public.affiliate_campaign_products from public, anon, authenticated;
grant select on public.affiliate_campaign_products to authenticated;
create policy affiliate_campaign_products_staff_read on public.affiliate_campaign_products
  for select to authenticated using ((select public.is_admin()));

create table public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  code text not null unique check (code ~ '^[A-Za-z0-9_-]{12,32}$'),
  link_type text not null default 'product' check (link_type in ('product','category','campaign','collection')),
  product_id bigint references public.products(id) on delete restrict,
  channel_label text check (channel_label is null or length(channel_label) <= 80),
  campaign_label text check (campaign_label is null or length(campaign_label) <= 100),
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now(),
  disabled_at timestamptz,
  check ((link_type = 'product' and product_id is not null) or (link_type <> 'product' and product_id is null))
);
create index affiliate_links_partner_created_idx on public.affiliate_links(partner_id, created_at desc);
create index affiliate_links_product_idx on public.affiliate_links(product_id) where status = 'active';
alter table public.affiliate_links enable row level security;
revoke all on public.affiliate_links from public, anon, authenticated;
grant select on public.affiliate_links to authenticated;
create policy affiliate_links_owner_read on public.affiliate_links
  for select to authenticated using (
    exists(select 1 from public.affiliate_accounts a where a.id = partner_id and a.auth_user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create table public.affiliate_click_events (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.affiliate_links(id) on delete restrict,
  session_token_hash bytea,
  event_kind text not null check (event_kind in ('request','qualified','bot','preview','prefetch','head')),
  consent_state text not null check (consent_state in ('granted','denied','unknown')),
  occurred_at timestamptz not null default now(),
  expires_at timestamptz,
  risk_reason text,
  created_at timestamptz not null default now()
);
create index affiliate_click_events_link_time_idx on public.affiliate_click_events(link_id, occurred_at desc);
create index affiliate_click_events_session_idx on public.affiliate_click_events(session_token_hash) where session_token_hash is not null;
alter table public.affiliate_click_events enable row level security;
revoke all on public.affiliate_click_events from public, anon, authenticated;

create table public.affiliate_order_attributions (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique references public.orders(id) on delete restrict,
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  link_id uuid not null references public.affiliate_links(id) on delete restrict,
  click_event_id bigint references public.affiliate_click_events(id) on delete set null,
  attributed_at timestamptz not null default now(),
  policy_version text not null,
  attribution_model text not null default 'last_eligible_click' check (attribution_model = 'last_eligible_click'),
  attribution_window_hours integer not null check (attribution_window_hours between 1 and 168),
  currency text not null check (currency = 'JPY'),
  reason text not null default 'eligible_click',
  created_at timestamptz not null default now()
);
create index affiliate_attributions_partner_date_idx on public.affiliate_order_attributions(partner_id, attributed_at desc);
alter table public.affiliate_order_attributions enable row level security;
revoke all on public.affiliate_order_attributions from public, anon, authenticated;

create table public.affiliate_order_lines (
  id bigint generated always as identity primary key,
  attribution_id uuid not null references public.affiliate_order_attributions(id) on delete restrict,
  order_item_id bigint not null references public.order_items(id) on delete restrict,
  product_id bigint not null references public.products(id) on delete restrict,
  eligible_net_minor bigint not null check (eligible_net_minor >= 0),
  direct_rate_bps integer not null check (direct_rate_bps between 100 and 300),
  indirect_rate_bps integer not null default 0 check (indirect_rate_bps between 0 and 300),
  currency text not null check (currency = 'JPY'),
  policy_version text not null,
  hold_reason text,
  created_at timestamptz not null default now(),
  unique(attribution_id, order_item_id)
);
create index affiliate_order_lines_product_idx on public.affiliate_order_lines(product_id);
alter table public.affiliate_order_lines enable row level security;
revoke all on public.affiliate_order_lines from public, anon, authenticated;

create table public.affiliate_commission_ledger (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  order_line_id bigint references public.affiliate_order_lines(id) on delete restrict,
  transaction_type text not null check (transaction_type in ('accrual','confirmation','adjustment','reversal','payout_reservation','payout_release','payout')),
  commission_status text not null check (commission_status in ('pending','on_hold','confirmed','reversed')),
  amount_minor bigint not null check (amount_minor <> 0),
  currency text not null check (currency = 'JPY'),
  idempotency_key text not null unique,
  source_event text not null,
  reason text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index affiliate_ledger_partner_date_idx on public.affiliate_commission_ledger(partner_id, created_at desc, id desc);
create index affiliate_ledger_line_idx on public.affiliate_commission_ledger(order_line_id, created_at desc);
alter table public.affiliate_commission_ledger enable row level security;
revoke all on public.affiliate_commission_ledger from public, anon, authenticated;
grant select on public.affiliate_commission_ledger to authenticated;
create policy affiliate_ledger_owner_read on public.affiliate_commission_ledger
  for select to authenticated using (
    exists(select 1 from public.affiliate_accounts a where a.id = partner_id and a.auth_user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create table public.affiliate_daily_stats (
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  stat_date date not null,
  link_id uuid references public.affiliate_links(id) on delete restrict,
  currency text not null check (currency = 'JPY'),
  requests bigint not null default 0 check (requests >= 0),
  qualified_clicks bigint not null default 0 check (qualified_clicks >= 0),
  attributed_orders bigint not null default 0 check (attributed_orders >= 0),
  paid_orders bigint not null default 0 check (paid_orders >= 0),
  net_sales_minor bigint not null default 0 check (net_sales_minor >= 0),
  commission_minor bigint not null default 0 check (commission_minor >= 0),
  refreshed_at timestamptz not null default now(),
  primary key(partner_id, stat_date, link_id)
);
create index affiliate_daily_stats_date_idx on public.affiliate_daily_stats(partner_id, stat_date desc);
alter table public.affiliate_daily_stats enable row level security;
revoke all on public.affiliate_daily_stats from public, anon, authenticated;
grant select on public.affiliate_daily_stats to authenticated;
create policy affiliate_daily_stats_owner_read on public.affiliate_daily_stats
  for select to authenticated using (
    exists(select 1 from public.affiliate_accounts a where a.id = partner_id and a.auth_user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create table public.affiliate_payout_requests (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  amount_minor bigint not null check (amount_minor >= 1000),
  currency text not null check (currency = 'JPY'),
  status text not null default 'requested' check (status in ('requested','under_review','approved','processing','paid','failed','cancelled')),
  period_start date not null,
  period_end date not null,
  transfer_reference text,
  evidence_reference text,
  reason text,
  requested_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  paid_at timestamptz,
  check (period_end >= period_start),
  check (status <> 'paid' or (paid_at is not null and transfer_reference is not null and evidence_reference is not null))
);
create index affiliate_payouts_partner_date_idx on public.affiliate_payout_requests(partner_id, requested_at desc);
alter table public.affiliate_payout_requests enable row level security;
revoke all on public.affiliate_payout_requests from public, anon, authenticated;
grant select on public.affiliate_payout_requests to authenticated;
create policy affiliate_payouts_owner_read on public.affiliate_payout_requests
  for select to authenticated using (
    exists(select 1 from public.affiliate_accounts a where a.id = partner_id and a.auth_user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create table public.affiliate_payout_batches (
  id uuid primary key default gen_random_uuid(),
  period_start date not null,
  period_end date not null,
  currency text not null check (currency = 'JPY'),
  status text not null default 'draft' check (status in ('draft','under_review','approved','processing','paid','failed','reconciliation_required','cancelled')),
  total_minor bigint not null default 0 check (total_minor >= 0),
  idempotency_key text not null unique,
  transfer_reference text unique,
  evidence_reference text,
  reason text,
  created_by uuid not null,
  approved_by uuid,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  paid_at timestamptz,
  check (period_end >= period_start),
  check (status <> 'paid' or (paid_at is not null and transfer_reference is not null and evidence_reference is not null))
);
create index affiliate_payout_batches_period_idx on public.affiliate_payout_batches(period_start desc, status);
alter table public.affiliate_payout_batches enable row level security;
revoke all on public.affiliate_payout_batches from public, anon, authenticated;

create table public.affiliate_payout_batch_items (
  id bigint generated always as identity primary key,
  batch_id uuid not null references public.affiliate_payout_batches(id) on delete restrict,
  payout_request_id uuid not null unique references public.affiliate_payout_requests(id) on delete restrict,
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  amount_minor bigint not null check (amount_minor >= 1000),
  currency text not null check (currency = 'JPY'),
  created_at timestamptz not null default now(),
  unique(batch_id, partner_id)
);
create index affiliate_payout_batch_items_partner_idx on public.affiliate_payout_batch_items(partner_id, batch_id);
alter table public.affiliate_payout_batch_items enable row level security;
revoke all on public.affiliate_payout_batch_items from public, anon, authenticated;

create table public.affiliate_risk_flags (
  id bigint generated always as identity primary key,
  partner_id uuid references public.affiliate_accounts(id) on delete restrict,
  order_id text references public.orders(id) on delete restrict,
  severity text not null check (severity in ('low','medium','high','critical')),
  reason_code text not null,
  evidence jsonb not null default '{}'::jsonb,
  review_status text not null default 'open' check (review_status in ('open','under_review','cleared','actioned','appealed')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index affiliate_risk_review_idx on public.affiliate_risk_flags(review_status, severity, created_at desc);
alter table public.affiliate_risk_flags enable row level security;
revoke all on public.affiliate_risk_flags from public, anon, authenticated;

create table public.affiliate_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  reason text not null,
  prior_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);
create index affiliate_audit_entity_idx on public.affiliate_audit_log(entity_type, entity_id, created_at desc);
alter table public.affiliate_audit_log enable row level security;
revoke all on public.affiliate_audit_log from public, anon, authenticated;
grant select on public.affiliate_audit_log to authenticated;
create policy affiliate_audit_staff_read on public.affiliate_audit_log
  for select to authenticated using ((select public.is_admin()));

create table public.affiliate_outbox (
  id bigint generated always as identity primary key,
  event_key text not null unique,
  event_type text not null,
  aggregate_id text not null,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','processing','processed','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index affiliate_outbox_due_idx on public.affiliate_outbox(status, available_at, id) where status in ('pending','failed');
alter table public.affiliate_outbox enable row level security;
revoke all on public.affiliate_outbox from public, anon, authenticated;

create or replace function public.reject_affiliate_record_mutation()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'AFFILIATE_RECORD_IMMUTABLE' using errcode = '55000';
end;
$$;
revoke all on function public.reject_affiliate_record_mutation() from public, anon, authenticated;

do $$
declare relation_name text;
begin
  foreach relation_name in array array[
    'affiliate_terms_acceptances',
    'affiliate_order_attributions',
    'affiliate_order_lines',
    'affiliate_commission_ledger',
    'affiliate_audit_log'
  ] loop
    execute format(
      'create trigger %I before update or delete on public.%I for each row execute function public.reject_affiliate_record_mutation()',
      relation_name || '_immutable', relation_name
    );
  end loop;
end;
$$;

create or replace function public.submit_affiliate_application(
  p_partner_type text,
  p_country_code text,
  p_language text,
  p_contact_name text,
  p_contact_email text,
  p_business_name text,
  p_channels jsonb,
  p_terms_version text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare actor uuid := auth.uid(); application_id uuid;
begin
  if actor is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not exists(select 1 from public.affiliate_program_settings where id and applications_open and program_public) then
    raise exception 'AFFILIATE_APPLICATIONS_CLOSED' using errcode = '55000';
  end if;
  if p_partner_type not in ('individual','creator','business','agency','invited')
     or p_country_code !~ '^[A-Z]{2,5}$'
     or p_language not in ('en','ja','ko','zh','zh-TW','de','es','fil','fr','id','ru','th','vi')
     or length(btrim(p_contact_name)) not between 1 and 120
     or length(p_contact_email) not between 3 and 254
     or jsonb_typeof(p_channels) is distinct from 'array'
     or jsonb_array_length(p_channels) not between 1 and 10
     or p_terms_version is null or length(p_terms_version) > 40 then
    raise exception 'INVALID_AFFILIATE_APPLICATION' using errcode = '22023';
  end if;
  if exists(select 1 from public.affiliate_applications where auth_user_id = actor and status in ('submitted','under_review','approved','suspended')) then
    raise exception 'APPLICATION_ALREADY_ACTIVE' using errcode = '23505';
  end if;
  if exists(select 1 from jsonb_array_elements(p_channels) c where jsonb_typeof(c) <> 'object'
    or length(coalesce(c->>'type','')) > 40 or length(coalesce(c->>'url','')) > 2048
    or coalesce(c->>'url','') !~ '^https://') then
    raise exception 'INVALID_AFFILIATE_CHANNEL' using errcode = '22023';
  end if;
  insert into public.affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,business_name,channels,terms_version)
  values(actor,p_partner_type,p_country_code,p_language,btrim(p_contact_name),lower(btrim(p_contact_email)),nullif(btrim(p_business_name),''),p_channels,p_terms_version)
  returning id into application_id;
  insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source)
  values(actor,p_terms_version,'application') on conflict do nothing;
  return application_id;
end;
$$;
revoke all on function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text) from public, anon;
grant execute on function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text) to authenticated;

create or replace function public.review_affiliate_application(p_application_id uuid, p_decision text, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare actor uuid := auth.uid(); item public.affiliate_applications%rowtype; account_id uuid;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode = '42501'; end if;
  if p_decision not in ('under_review','changes_requested','approved','rejected','suspended','terminated')
     or length(btrim(p_reason)) not between 3 and 1000 then raise exception 'INVALID_REVIEW' using errcode = '22023'; end if;
  select * into item from public.affiliate_applications where id = p_application_id for update;
  if not found then raise exception 'APPLICATION_NOT_FOUND' using errcode = 'P0002'; end if;
  if item.status in ('terminated','rejected') and p_decision not in ('under_review') then raise exception 'INVALID_STATE_TRANSITION' using errcode = '55000'; end if;
  update public.affiliate_applications set status = p_decision, review_reason = btrim(p_reason), reviewed_by = actor, reviewed_at = now(), updated_at = now()
    where id = item.id;
  if p_decision = 'approved' then
    insert into public.affiliate_accounts(auth_user_id,application_id,partner_type,approved_by)
    values(item.auth_user_id,item.id,item.partner_type,actor)
    on conflict (auth_user_id) do update set status = 'active'
    returning id into account_id;
  elsif p_decision in ('suspended','terminated') then
    update public.affiliate_accounts set status = p_decision where auth_user_id = item.auth_user_id returning id into account_id;
  end if;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'application_'||p_decision,'application',item.id::text,btrim(p_reason),jsonb_build_object('status',item.status),jsonb_build_object('status',p_decision));
  return jsonb_build_object('application_id',item.id,'status',p_decision,'partner_id',account_id);
end;
$$;
revoke all on function public.review_affiliate_application(uuid,text,text) from public, anon;
grant execute on function public.review_affiliate_application(uuid,text,text) to authenticated;

commit;
