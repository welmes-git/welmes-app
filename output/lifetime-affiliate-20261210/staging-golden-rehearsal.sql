-- ISOLATED STAGING ONLY. Full transaction is rolled back. No external actions.
begin;
do $$begin
 if md5(pg_get_functiondef('public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text)'::regprocedure))<>'6c4240a593f0f5a5f90eb87e0851b83e' then raise exception 'STAGING_BASELINE_FUNCTION_DRIFT';end if;
 if to_regclass('public.affiliate_member_referrals') is not null then raise exception 'LIFETIME_ALREADY_INSTALLED';end if;
end $$;
create temporary table lifetime_before as select
 (select count(*) from public.affiliate_commission_ledger) ledger,
 (select coalesce(sum(amount_minor),0) from public.affiliate_commission_ledger) ledger_minor,
 (select count(*) from public.affiliate_accounts) partners,
 (select count(*) from public.affiliate_links) links;





-- 20270114_affiliate_lifetime_acquisition.sql

-- New acquisition switches never disable contracts or financial processing.
alter table public.affiliate_program_settings
  add column lifetime_acquisition_enabled boolean not null default false,
  add column invitation_links_enabled boolean not null default false;
alter table public.affiliate_links drop constraint affiliate_links_link_type_check;
alter table public.affiliate_links add constraint affiliate_links_link_type_check
  check(link_type in ('product','category','campaign','collection','invitation'));
create unique index affiliate_one_invitation_link on public.affiliate_links(partner_id) where link_type='invitation';
alter table public.affiliate_release_policies drop constraint affiliate_release_policies_kind_check;
alter table public.affiliate_release_policies add constraint affiliate_release_policies_kind_check
  check(kind in ('country','privacy','disclosure','tax','return_hold','settlement','lifetime_referral'));
do $$declare s text;begin
 s:=pg_get_functiondef('public.admin_submit_affiliate_release_policy(text,text,text,timestamptz,timestamptz,text,jsonb)'::regprocedure);
 s:=replace(s,'p_kind in (''return_hold'',''settlement'')','p_kind in (''return_hold'',''settlement'',''lifetime_referral'')');
 s:=replace(s,'insert into public.affiliate_release_policies(kind',
  'if p_kind=''lifetime_referral'' and not (p_decision @> ''{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}''::jsonb) then raise exception ''INVALID_LIFETIME_POLICY'';end if; insert into public.affiliate_release_policies(kind');
 execute s;
end $$;

-- Immutable first touches are separate from the existing mutable last-click events.
-- Historical clicks are deliberately not backfilled.
create table public.affiliate_referral_touches (
  id bigint generated always as identity primary key,
  session_token_hash bytea not null check(octet_length(session_token_hash)=32),
  link_id uuid not null references public.affiliate_links(id) on delete restrict,
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  source text not null check(source in ('product','invitation')),
  product_id bigint references public.products(id) on delete restrict,
  occurred_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check(expires_at>occurred_at)
);
create index affiliate_referral_touch_session on public.affiliate_referral_touches(session_token_hash,occurred_at,id);
create table public.affiliate_signup_intents (
  token_hash bytea primary key check(octet_length(token_hash)=32),
  touch_id bigint not null references public.affiliate_referral_touches(id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index affiliate_signup_intent_touch on public.affiliate_signup_intents(touch_id,created_at);
-- Only auth INSERTs occurring while acquisition is enabled can enter this table.
create table public.affiliate_signup_claims (
  auth_user_id uuid primary key references auth.users(id) on delete restrict,
  registered_at timestamptz not null default now(),
  intent_hash bytea unique references public.affiliate_signup_intents(token_hash) on delete restrict
);
create index affiliate_signup_claim_pending on public.affiliate_signup_claims(registered_at,auth_user_id) where intent_hash is not null;
create table public.affiliate_member_referrals (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null unique references public.members(id) on delete restrict,
  partner_id uuid not null references public.affiliate_accounts(id) on delete restrict,
  touch_id bigint not null references public.affiliate_referral_touches(id) on delete restrict,
  source_link_id uuid not null references public.affiliate_links(id) on delete restrict,
  acquisition_source text not null check(acquisition_source in ('product','invitation')),
  initial_product_id bigint references public.products(id) on delete restrict,
  policy_id uuid not null references public.affiliate_release_policies(id) on delete restrict,
  policy_version text not null default 'lifetime-1' check(policy_version='lifetime-1'),
  rate_bps integer not null default 100 check(rate_bps=100),
  registered_at timestamptz not null,
  confirmed_at timestamptz not null default now()
  -- Deliberately no expiry, inactivity cutoff, or editable owner/status.
);
create index affiliate_member_referrals_partner on public.affiliate_member_referrals(partner_id,confirmed_at);
do $$declare n text;begin
 foreach n in array array['affiliate_referral_touches','affiliate_signup_intents','affiliate_signup_claims','affiliate_member_referrals'] loop
  execute format('alter table public.%I enable row level security',n);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',n);
 end loop;
 foreach n in array array['affiliate_referral_touches','affiliate_signup_intents','affiliate_member_referrals'] loop
  execute format('create trigger %I before update or delete on public.%I for each row execute function public.reject_affiliate_record_mutation()',n||'_immutable',n);
 end loop;
end $$;
grant select on public.affiliate_member_referrals to authenticated;
create policy affiliate_referrals_staff on public.affiliate_member_referrals for select to authenticated using((select public.is_admin()));

create function public.affiliate_lifetime_policy(p_partner uuid) returns uuid
language sql stable security definer set search_path=public,pg_temp as $$
 select p.id from public.affiliate_release_policies p
 join public.affiliate_accounts a on a.id=p_partner
 where p.id=public._affiliate_effective_policy('lifetime_referral','') and p.status='approved'
 and (p.expires_at is null or p.expires_at>now())
 and p.decision @> '{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}'::jsonb
 and public.affiliate_partner_policy_ready(a.id,false)
 and exists(select 1 from public.affiliate_terms_acceptances t where t.auth_user_id=a.auth_user_id and t.terms_version='lifetime-1')
$$;
create function public.accept_affiliate_lifetime_terms(p_version text) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or p_version is distinct from 'lifetime-1' or not exists(select 1 from public.affiliate_accounts where auth_user_id=auth.uid() and status='active') then raise exception 'ACTIVE_PARTNER_REQUIRED';end if;
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source) values(auth.uid(),p_version,'renewal') on conflict do nothing;
 return true;
end $$;

create function public.create_affiliate_invitation_link() returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.affiliate_accounts%rowtype;l public.affiliate_links%rowtype;
begin
 select * into a from public.affiliate_accounts where auth_user_id=auth.uid() and status='active' for update;
 if a.id is null then raise exception 'ACTIVE_PARTNER_REQUIRED';end if;
 if not exists(select 1 from public.affiliate_program_settings where id and invitation_links_enabled and lifetime_acquisition_enabled)
  or public.affiliate_lifetime_policy(a.id) is null then raise exception 'LIFETIME_ACQUISITION_CLOSED';end if;
 select * into l from public.affiliate_links where partner_id=a.id and link_type='invitation';
 if l.id is null then
  insert into public.affiliate_links(partner_id,code,link_type,idempotency_key)
  values(a.id,translate(rtrim(encode(public.gen_random_bytes(12),'base64'),'='),'+/','-_'),'invitation','lifetime-invitation') returning * into l;
 end if;
 return jsonb_build_object('id',l.id,'code',l.code,'link_type',l.link_type,'status',l.status,'created_at',l.created_at);
end $$;

-- Retain the product validation, cookie model and last-click ordering verbatim.
alter function public.affiliate_redirect_destination(text) rename to _affiliate_product_destination;
alter function public.affiliate_record_qualified_click(text,bytea) rename to _affiliate_product_click;
revoke all on function public._affiliate_product_destination(text),public._affiliate_product_click(text,bytea) from public,anon,authenticated,service_role;
create function public.affiliate_redirect_destination(p_code text) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare l public.affiliate_links%rowtype;r jsonb;acquire boolean;
begin
 select * into l from public.affiliate_links where code=p_code and status='active';
 if l.id is null then return jsonb_build_object('valid',false,'destination','/products');end if;
 select lifetime_acquisition_enabled and public.affiliate_lifetime_policy(l.partner_id) is not null into acquire from public.affiliate_program_settings where id;
 if l.link_type='invitation' then
  return jsonb_build_object('valid',true,'destination','/','trackable',coalesce(acquire,false),'lifetime',coalesce(acquire,false));
 end if;
 r:=public._affiliate_product_destination(p_code);
 return r||jsonb_build_object('trackable',coalesce((r->>'valid')::boolean,false) and (coalesce((r->>'trackable')::boolean,false) or coalesce(acquire,false)),
  'lifetime',coalesce((r->>'valid')::boolean,false) and coalesce(acquire,false));
end $$;
create function public.affiliate_record_qualified_click(p_code text,p_session_token_hash bytea) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare l public.affiliate_links%rowtype;r jsonb;decision jsonb;hours integer;
begin
 if p_session_token_hash is null or octet_length(p_session_token_hash)<>32 then raise exception 'INVALID_AFFILIATE_CLICK';end if;
 perform pg_advisory_xact_lock(hashtextextended(encode(p_session_token_hash,'hex'),0));
 if public.affiliate_session_is_revoked(encode(p_session_token_hash,'hex')) then return jsonb_build_object('trackable',false);end if;
 decision:=public.affiliate_redirect_destination(p_code);
 if not coalesce((decision->>'trackable')::boolean,false) then return jsonb_build_object('trackable',false);end if;
 select * into strict l from public.affiliate_links where code=p_code for share;
 if l.link_type='product' then r:=public._affiliate_product_click(p_code,p_session_token_hash);end if;
 if coalesce((decision->>'lifetime')::boolean,false) then
  select attribution_window_hours into hours from public.affiliate_program_settings where id;
  if not exists(select 1 from public.affiliate_referral_touches where session_token_hash=p_session_token_hash and link_id=l.id and expires_at>now()) then
   insert into public.affiliate_referral_touches(session_token_hash,link_id,partner_id,source,product_id,expires_at)
   values(p_session_token_hash,l.id,l.partner_id,l.link_type,l.product_id,now()+make_interval(hours=>hours));
  end if;
 end if;
 return coalesce(r,'{}'::jsonb)||jsonb_build_object('trackable',true);
end $$;

create function public.prepare_affiliate_signup(p_session_token_hash text) returns text
language plpgsql security definer set search_path=public,pg_temp as $$
declare touch bigint;receipt text;
begin
 if p_session_token_hash is null or p_session_token_hash !~ '^[a-f0-9]{64}$' or public.affiliate_session_is_revoked(p_session_token_hash)
  or not exists(select 1 from public.affiliate_program_settings where id and lifetime_acquisition_enabled) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_session_token_hash,0));
 select t.id into touch from public.affiliate_referral_touches t join public.affiliate_links l on l.id=t.link_id and l.status='active'
 where t.session_token_hash=decode(p_session_token_hash,'hex') and t.expires_at>now()
 and public.affiliate_lifetime_policy(t.partner_id) is not null
 order by t.occurred_at,t.id limit 1;
 if touch is null then return null;end if;
 if (select count(*) from public.affiliate_signup_intents where touch_id=touch)>=20 then raise exception 'AFFILIATE_SIGNUP_RATE_LIMIT';end if;
 receipt:=encode(public.gen_random_bytes(32),'hex');
 insert into public.affiliate_signup_intents(token_hash,touch_id,expires_at)
 select public.digest(receipt,'sha256'),touch,expires_at from public.affiliate_referral_touches where id=touch;
 return receipt;
end $$;

create function public._bind_affiliate_signup(p_user uuid,p_receipt text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.affiliate_signup_claims%rowtype;i public.affiliate_signup_intents%rowtype;t public.affiliate_referral_touches%rowtype;
begin
 if p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$' then return;end if;
 select * into c from public.affiliate_signup_claims where auth_user_id=p_user for update;
 if c.auth_user_id is null or c.intent_hash is not null then return;end if;
 select * into i from public.affiliate_signup_intents where token_hash=public.digest(p_receipt,'sha256') for update;
 if i.token_hash is null or i.expires_at<=c.registered_at then return;end if;
 select * into t from public.affiliate_referral_touches where id=i.touch_id;
 if t.occurred_at>c.registered_at or public.affiliate_session_is_revoked(encode(t.session_token_hash,'hex'))
  or exists(select 1 from public.affiliate_accounts where id=t.partner_id and auth_user_id=p_user)
  or exists(select 1 from public.affiliate_signup_claims where intent_hash=i.token_hash) then return;end if;
 update public.affiliate_signup_claims set intent_hash=i.token_hash where auth_user_id=p_user;
end $$;
create function public._finalize_affiliate_signup(p_user uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.affiliate_signup_claims%rowtype;t public.affiliate_referral_touches%rowtype;m public.members%rowtype;policy uuid;r uuid;
begin
 select * into c from public.affiliate_signup_claims where auth_user_id=p_user for update;
 if c.intent_hash is null or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then return;end if;
 select * into m from public.members where auth_id=p_user;
 if m.id is null or exists(select 1 from public.affiliate_member_referrals where member_id=m.id) then return;end if;
 select t0.* into t from public.affiliate_signup_intents i join public.affiliate_referral_touches t0 on t0.id=i.touch_id where i.token_hash=c.intent_hash;
 if public.affiliate_session_is_revoked(encode(t.session_token_hash,'hex')) then return;end if;
 if exists(select 1 from public.affiliate_accounts a join public.members own on own.auth_id=a.auth_user_id
  where a.id=t.partner_id and (a.auth_user_id=p_user or lower(own.email)=lower(m.email))) then return;end if;
 policy:=public.affiliate_lifetime_policy(t.partner_id);
 if policy is null then return;end if;
 insert into public.affiliate_member_referrals(member_id,partner_id,touch_id,source_link_id,acquisition_source,initial_product_id,policy_id,registered_at)
 values(m.id,t.partner_id,t.id,t.link_id,t.source,t.product_id,policy,c.registered_at)
 on conflict do nothing returning id into r;
 if r is not null then
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values(p_user,'lifetime_referral_confirmed','member_referral',r::text,'Verified new account; first valid touch; lifetime 100 bps',jsonb_build_object('partner_id',t.partner_id,'source',t.source,'policy_id',policy));
 end if;
end $$;
create function public.capture_affiliate_new_signup() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_op='INSERT' and exists(select 1 from public.affiliate_program_settings where id and lifetime_acquisition_enabled) then
  insert into public.affiliate_signup_claims(auth_user_id) values(new.id) on conflict do nothing;
  perform public._bind_affiliate_signup(new.id,new.raw_user_meta_data->>'affiliate_signup_receipt');
 end if;
 perform public._finalize_affiliate_signup(new.id);
 return new;
end $$;
create trigger zz_affiliate_new_signup after insert or update of email_confirmed_at on auth.users for each row execute function public.capture_affiliate_new_signup();

-- OAuth adapters may bind the server-issued receipt immediately after a NEW
-- account callback. Historical users have no signup claim and cannot be bound.
create function public.complete_affiliate_signup(p_user uuid,p_receipt text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public._bind_affiliate_signup(p_user,p_receipt);
 perform public._finalize_affiliate_signup(p_user);
end $$;
-- Retry verification finalization from the existing durable worker. Intent
-- expiry gates signup, never the later email/business approval or contract.
create function public.finalize_pending_affiliate_signups(p_limit integer default 100) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare c record;n integer:=0;
begin
 if p_limit not between 1 and 500 then raise exception 'INVALID_SIGNUP_LIMIT';end if;
 for c in select s.auth_user_id from public.affiliate_signup_claims s join auth.users u on u.id=s.auth_user_id
  where s.intent_hash is not null and u.email_confirmed_at is not null
   and not exists(select 1 from public.affiliate_member_referrals r join public.members m on m.id=r.member_id where m.auth_id=s.auth_user_id)
  order by s.registered_at,s.auth_user_id limit p_limit for update of s skip locked loop
  perform public._finalize_affiliate_signup(c.auth_user_id);n:=n+1;
 end loop;
 return n;
end $$;
do $$declare s text;begin
 s:=pg_get_functiondef('public.claim_affiliate_outbox(integer)'::regprocedure);
 s:=replace(s,'perform public.affiliate_enqueue_due_confirmations();','perform public.finalize_pending_affiliate_signups(100); perform public.affiliate_enqueue_due_confirmations();');
 execute s;
end $$;
revoke all on function public.affiliate_lifetime_policy(uuid),public._bind_affiliate_signup(uuid,text),public._finalize_affiliate_signup(uuid),public.capture_affiliate_new_signup() from public,anon,authenticated,service_role;
revoke all on function public.prepare_affiliate_signup(text),public.complete_affiliate_signup(uuid,text),public.affiliate_redirect_destination(text),public.affiliate_record_qualified_click(text,bytea) from public,anon,authenticated;
grant execute on function public.prepare_affiliate_signup(text),public.complete_affiliate_signup(uuid,text),public.affiliate_redirect_destination(text),public.affiliate_record_qualified_click(text,bytea) to service_role;
revoke all on function public.finalize_pending_affiliate_signups(integer) from public,anon,authenticated;
grant execute on function public.finalize_pending_affiliate_signups(integer) to service_role;
revoke all on function public.create_affiliate_invitation_link(),public.accept_affiliate_lifetime_terms(text) from public,anon;
grant execute on function public.create_affiliate_invitation_link(),public.accept_affiliate_lifetime_terms(text) to authenticated;

-- Supabase installs pgcrypto in extensions; disposable PostgreSQL/PGlite may
-- install it in public. Resolve it once at migration time, never from an
-- untrusted runtime search_path.
do $$declare crypto_schema text;signature text;s text;begin
 select n.nspname into strict crypto_schema from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='pgcrypto';
 foreach signature in array array['public.create_affiliate_invitation_link()','public.prepare_affiliate_signup(text)','public._bind_affiliate_signup(uuid,text)'] loop
  s:=pg_get_functiondef(signature::regprocedure);
  s:=replace(s,'public.gen_random_bytes(',format('%I.gen_random_bytes(',crypto_schema));
  s:=replace(s,'public.digest(',format('%I.digest(',crypto_schema));
  execute s;
 end loop;
end $$;

-- Extend existing, audited flags RPC and public status without changing old keys.
do $$declare s text;begin
 s:=pg_get_functiondef('public.admin_set_affiliate_flags(jsonb,text)'::regprocedure);
 if position('program_public=coalesce' in s)=0 then raise exception 'AFFILIATE_FLAG_DRIFT';end if;
 execute replace(s,'program_public=coalesce',
  'lifetime_acquisition_enabled=coalesce((p_flags->>''lifetime_acquisition_enabled'')::boolean,lifetime_acquisition_enabled), invitation_links_enabled=coalesce((p_flags->>''invitation_links_enabled'')::boolean,invitation_links_enabled), program_public=coalesce');
 s:=pg_get_functiondef('public.affiliate_public_status()'::regprocedure);
 execute replace(s,'''program_public'',s.program_public,','''lifetime_acquisition_enabled'',s.lifetime_acquisition_enabled,''invitation_links_enabled'',s.invitation_links_enabled,''program_public'',s.program_public,');
 s:=pg_get_functiondef('public.set_affiliate_link_status(uuid,text)'::regprocedure);
 s:=replace(s,'where id and program_public and link_creation_enabled',
  'where id and program_public and ((link_row.link_type=''invitation'' and invitation_links_enabled and lifetime_acquisition_enabled) or (link_row.link_type<>''invitation'' and link_creation_enabled))');
 s:=replace(s,'if not exists(select 1 from public.products p join lateral (',
  'if link_row.link_type=''invitation'' and public.affiliate_lifetime_policy(account.id) is null then raise exception ''LIFETIME_POLICY_APPROVAL_REQUIRED'';end if; if link_row.link_type<>''invitation'' and not exists(select 1 from public.products p join lateral (');
 execute s;
end $$;

-- 20270115_affiliate_lifetime_commission.sql

-- One product snapshot and one fallback snapshot may share an order, but never
-- the same economic line. Existing rows retain their original product meaning.
alter table public.affiliate_order_attributions
 add column commission_type text not null default 'product_affiliate' check(commission_type in ('product_affiliate','lifetime_referral')),
 add column member_referral_id uuid references public.affiliate_member_referrals(id) on delete restrict;
alter table public.affiliate_order_attributions drop constraint affiliate_order_attributions_order_id_key;
alter table public.affiliate_order_attributions add constraint affiliate_one_source_per_order unique(order_id,commission_type);
alter table public.affiliate_order_attributions drop constraint affiliate_order_attributions_attribution_model_check;
alter table public.affiliate_order_attributions add constraint affiliate_attribution_model_check
 check((commission_type='product_affiliate' and attribution_model='last_eligible_click' and member_referral_id is null)
    or (commission_type='lifetime_referral' and attribution_model='permanent_member_referral' and member_referral_id is not null));
create unique index affiliate_one_commission_per_item on public.affiliate_order_lines(order_item_id);
create unique index affiliate_one_accrual_per_line on public.affiliate_commission_ledger(order_line_id) where transaction_type='accrual';
create unique index affiliate_one_confirmation_per_line on public.affiliate_commission_ledger(order_line_id) where transaction_type='confirmation';

-- The existing policy gate applies to new product activity. A lifetime contract
-- remains snapshottable during a program/country/payout pause; payment stays
-- subject to the existing account, risk and independent finance approvals.
do $$declare s text;begin
 s:=pg_get_functiondef('public.guard_affiliate_policy_boundary()'::regprocedure);
 s:=replace(s,'elsif tg_table_name=''affiliate_order_attributions'' then partner:=new.partner_id;',
  'elsif tg_table_name=''affiliate_order_attributions'' then if new.commission_type=''lifetime_referral'' then return new;end if; partner:=new.partner_id;');
 execute s;
end $$;

create function public.guard_affiliate_lifetime_snapshot() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.affiliate_member_referrals%rowtype;a public.affiliate_order_attributions%rowtype;expected_partner uuid;
begin
 if tg_table_name='affiliate_order_attributions' then
  if new.commission_type='lifetime_referral' then
   select r0.* into r from public.affiliate_member_referrals r0 join public.orders o on o.member_id=r0.member_id and o.id=new.order_id;
   if r.id is null or r.id is distinct from new.member_referral_id or r.partner_id is distinct from new.partner_id
    or r.source_link_id is distinct from new.link_id or r.policy_version is distinct from new.policy_version then raise exception 'INVALID_LIFETIME_CONTRACT_SNAPSHOT';end if;
  end if;
 elsif tg_table_name='affiliate_order_lines' then
  select * into strict a from public.affiliate_order_attributions where id=new.attribution_id;
  if not exists(select 1 from public.order_items where id=new.order_item_id and order_id=a.order_id) then raise exception 'AFFILIATE_ITEM_ORDER_MISMATCH';end if;
  if a.commission_type='lifetime_referral' and (new.direct_rate_bps<>100 or new.indirect_rate_bps<>0 or new.policy_version<>a.policy_version) then raise exception 'LIFETIME_RATE_LOCKED';end if;
 else
  if new.order_line_id is not null then
   select a0.partner_id into expected_partner from public.affiliate_order_lines l join public.affiliate_order_attributions a0 on a0.id=l.attribution_id where l.id=new.order_line_id;
   if new.partner_id is distinct from expected_partner then raise exception 'AFFILIATE_LEDGER_OWNER_MISMATCH';end if;
  end if;
 end if;
 return new;
end $$;
create trigger affiliate_lifetime_snapshot_guard before insert on public.affiliate_order_attributions for each row execute function public.guard_affiliate_lifetime_snapshot();
create trigger affiliate_line_source_guard before insert on public.affiliate_order_lines for each row execute function public.guard_affiliate_lifetime_snapshot();
create trigger affiliate_ledger_owner_guard before insert on public.affiliate_commission_ledger for each row execute function public.guard_affiliate_lifetime_snapshot();
revoke all on function public.guard_affiliate_lifetime_snapshot() from public,anon,authenticated,service_role;

-- Preserve the existing order engine and product attribution rather than
-- duplicating pricing, stock, payment, shipment or refund logic.
alter function public.place_order(jsonb,jsonb,text,text,text,text,numeric,text) rename to _affiliate_base_place_order;
alter function public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) rename to _affiliate_product_place_order;
do $$declare s text;begin
 s:=pg_get_functiondef('public._affiliate_product_place_order(jsonb,jsonb,text,text,text,text,numeric,text,text)'::regprocedure);
 if position('result := public.place_order(' in s)=0 or position('on conflict(order_id) do nothing' in s)=0 then raise exception 'AFFILIATE_ORDER_FUNCTION_DRIFT';end if;
 s:=replace(s,'result := public.place_order(','result := public._affiliate_base_place_order(');
 s:=replace(s,'on conflict(order_id) do nothing','on conflict(order_id,commission_type) do nothing');
 execute s;
end $$;
revoke all on function public._affiliate_base_place_order(jsonb,jsonb,text,text,text,text,numeric,text),public._affiliate_product_place_order(jsonb,jsonb,text,text,text,text,numeric,text,text) from public,anon,authenticated,service_role;

create function public.place_order_with_affiliate(
 p_items jsonb,p_shipping jsonb,p_payment_method text default 'bank_transfer',p_po_number text default null,
 p_notes text default null,p_charge_currency text default null,p_fx_rate numeric default null,
 p_idempotency_key text default null,p_session_token_hash text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;o public.orders%rowtype;r public.affiliate_member_referrals%rowtype;attribution uuid;item record;net numeric;rule public.affiliate_product_rules%rowtype;conflicts integer;
begin
 result:=public._affiliate_product_place_order(p_items,p_shipping,p_payment_method,p_po_number,p_notes,p_charge_currency,p_fx_rate,p_idempotency_key,p_session_token_hash);
 if coalesce((result->>'reused')::boolean,false) then
  if exists(select 1 from public.affiliate_order_attributions where order_id=result->>'order_id') then
   insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
   values(auth.uid(),'affiliate_order_retry_deduplicated','order',result->>'order_id','Existing immutable attribution reused; no extra commission created',jsonb_build_object('reused',true));
  end if;
  return result;
 end if;
 select * into strict o from public.orders where id=result->>'order_id' for update;
 if o.charge_currency<>'JPY' or o.payment_status<>'unpaid' then return result;end if;
 select * into r from public.affiliate_member_referrals where member_id=o.member_id;
 if r.id is null then return result;end if;
 -- Never replace a failed product decision with a fallback at today's policy.
 if exists(select 1 from public.affiliate_outbox where aggregate_id=o.id and event_type='order_attribution_recovery') then return result;end if;
 if exists(select 1 from public.affiliate_accounts a join public.members m on m.id=o.member_id where a.id=r.partner_id and a.auth_user_id=m.auth_id) then return result;end if;
 for item in select oi.* from public.order_items oi where oi.order_id=o.id order by oi.id loop
  if exists(select 1 from public.affiliate_order_lines where order_item_id=item.id) then continue;end if;
  select * into rule from public.affiliate_product_rules p where p.product_id=(item.product_snapshot->>'id')::bigint
   and p.valid_from<=o.created_at and (p.valid_until is null or p.valid_until>o.created_at) order by p.valid_from desc,p.id desc limit 1;
  if not found or not rule.eligible then continue;end if;
  net:=coalesce(nullif(item.set_option->>'wholesalePrice','')::numeric,nullif(item.product_snapshot->>'wholesalePrice','')::numeric)*item.quantity;
  if net is null or net<0 or net<>trunc(net) or net>9000000000000000 then raise exception 'UNTRUSTED_ORDER_LINE_BASIS';end if;
  if attribution is null then
   insert into public.affiliate_order_attributions(order_id,partner_id,link_id,policy_version,attribution_model,attribution_window_hours,currency,reason,commission_type,member_referral_id)
   values(o.id,r.partner_id,r.source_link_id,r.policy_version,'permanent_member_referral',24,'JPY','No eligible product attribution for this order item; lifetime direct referral','lifetime_referral',r.id)
   returning id into attribution;
  end if;
  insert into public.affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,indirect_rate_bps,policy_version,currency)
  values(attribution,item.id,(item.product_snapshot->>'id')::bigint,net::bigint,r.rate_bps,0,r.policy_version,'JPY');
 end loop;
 select count(*) into conflicts from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=o.id and a.commission_type='product_affiliate';
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'lifetime_attribution_resolved','order',o.id,'Product attribution first; one commission per economic item',jsonb_build_object('member_referral_id',r.id,'product_priority_items',conflicts,'lifetime_attribution_id',attribution));
 return result||jsonb_build_object('lifetime_attributed',attribution is not null);
end $$;
create function public.place_order(
 p_items jsonb,p_shipping jsonb,p_payment_method text default 'bank_transfer',p_po_number text default null,
 p_notes text default null,p_charge_currency text default null,p_fx_rate numeric default null,p_idempotency_key text default null
) returns jsonb language sql security definer set search_path=public,pg_temp as $$
 select public.place_order_with_affiliate(p_items,p_shipping,p_payment_method,p_po_number,p_notes,p_charge_currency,p_fx_rate,p_idempotency_key,null)
$$;
revoke all on function public.place_order(jsonb,jsonb,text,text,text,text,numeric,text),public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) from public,anon;
grant execute on function public.place_order(jsonb,jsonb,text,text,text,text,numeric,text),public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) to authenticated;

-- A verified legal-business identity match is a review signal, not an automatic
-- account rejection. No IP, address, fingerprint or extra personal data is used.
create function public.review_affiliate_business_identity() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.affiliate_member_referrals%rowtype;other uuid;
begin
 if new.application_state<>'submitted' or nullif(new.business_number,'') is null then return new;end if;
 select * into r from public.affiliate_member_referrals where member_id=new.id;
 if r.id is null then return new;end if;
 select m.id into other from public.members m where m.id<>new.id and m.business_country=new.business_country
  and upper(regexp_replace(m.business_number,'[^[:alnum:]]','','g'))=upper(regexp_replace(new.business_number,'[^[:alnum:]]','','g'))
  and (exists(select 1 from public.affiliate_member_referrals where member_id=m.id)
    or exists(select 1 from public.affiliate_accounts where id=r.partner_id and auth_user_id=m.auth_id)) limit 1;
 if other is not null then
  insert into public.affiliate_risk_flags(partner_id,severity,reason_code,evidence,source_event)
  values(r.partner_id,'high','lifetime_business_identity_review',jsonb_build_object('referral_id',r.id,'matched_member_id',other),'lifetime-business:'||r.id)
  on conflict(source_event) where source_event is not null do nothing;
 end if;
 return new;
end $$;
create trigger affiliate_business_identity_review after update of application_state,business_number,business_country on public.members for each row execute function public.review_affiliate_business_identity();
revoke all on function public.review_affiliate_business_identity() from public,anon,authenticated,service_role;

-- 20270116_affiliate_lifetime_reporting.sql

-- The report only returns opaque referral IDs, signup dates and coarse activity.
-- Customer contact data and individual order contents never leave the server.
create function public.affiliate_lifetime_metrics(p_partner uuid default null) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() and not exists(select 1 from public.affiliate_accounts where id=p_partner and auth_user_id=auth.uid()) then raise exception 'AFFILIATE_REPORT_FORBIDDEN' using errcode='42501';end if;
 with referrals as (
  select r.* from public.affiliate_member_referrals r where p_partner is null or r.partner_id=p_partner
 ), activity as (
  select r.id,count(distinct o.id) filter(where l.id is not null) purchases,coalesce(sum(l.eligible_net_minor-coalesce((select sum(v.refunded_product_minor) from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'),0)),0) sales
  from referrals r left join public.orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at
   and o.payment_status in ('paid','refunded') and o.paid_amount>coalesce(o.refunded_amount,0) and o.status<>'cancelled'
  left join public.affiliate_order_attributions a on a.order_id=o.id
  left join public.affiliate_order_lines l on l.attribution_id=a.id
  group by r.id
 ), earnings as (
  select a.commission_type,coalesce(sum(c.amount_minor),0) amount
  from public.affiliate_commission_ledger c join public.affiliate_order_lines l on l.id=c.order_line_id
  join public.affiliate_order_attributions a on a.id=l.attribution_id
  where (p_partner is null or c.partner_id=p_partner) and c.transaction_type in ('accrual','adjustment','reversal') group by a.commission_type
 ) select jsonb_build_object(
  'referrals',(select count(*) from referrals),
  'product_signups',(select count(*) from referrals where acquisition_source='product'),
  'invitation_signups',(select count(*) from referrals where acquisition_source='invitation'),
  'product_referral_touches',(select count(*) from public.affiliate_referral_touches t where t.source='product' and (p_partner is null or t.partner_id=p_partner)),
  'invitation_referral_touches',(select count(*) from public.affiliate_referral_touches t where t.source='invitation' and (p_partner is null or t.partner_id=p_partner)),
  'purchasing_members',(select count(*) from activity where purchases>0),
  'repeat_purchasing_members',(select count(*) from activity where purchases>1),
  'eligible_sales_minor',(select coalesce(sum(sales),0) from activity),
  'product_commission_minor',(select coalesce(sum(amount),0) from earnings where commission_type='product_affiliate'),
  'lifetime_commission_minor',(select coalesce(sum(amount),0) from earnings where commission_type='lifetime_referral'),
  'total_earned_minor',(select coalesce(sum(amount),0) from earnings),
  'current_month_earned_minor',(select coalesce(sum(c.amount_minor),0) from public.affiliate_commission_ledger c
   where (p_partner is null or c.partner_id=p_partner) and c.transaction_type in ('accrual','adjustment','reversal')
   and c.created_at>=date_trunc('month',now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'),
  'gross_profit_after_commission_minor',null,
  'affiliate_eligible_sales_minor',(select coalesce(sum(l.eligible_net_minor-coalesce((select sum(v.refunded_product_minor) from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'),0)),0)
   from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id join public.orders o on o.id=a.order_id
   where (p_partner is null or a.partner_id=p_partner) and o.payment_status in ('paid','refunded') and o.paid_amount>coalesce(o.refunded_amount,0) and o.status<>'cancelled'),
  'referral_cohort_commission_minor',(select coalesce(sum(c.amount_minor),0) from referrals r join public.orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at
   join public.affiliate_order_attributions a on a.order_id=o.id join public.affiliate_order_lines l on l.attribution_id=a.id
   join public.affiliate_commission_ledger c on c.order_line_id=l.id and c.transaction_type in ('accrual','adjustment','reversal')),
  'by_source_link',coalesce((select jsonb_agg(to_jsonb(x)) from (
    select l.id link_id,l.code,l.link_type,
     (select count(*) from public.affiliate_referral_touches t where t.link_id=l.id) qualified_visits,
     (select count(*) from referrals r where r.source_link_id=l.id) new_members,
     (select coalesce(sum(a.sales),0) from referrals r join activity a on a.id=r.id where r.source_link_id=l.id) eligible_sales_minor
    from public.affiliate_links l where (p_partner is null or l.partner_id=p_partner) and l.link_type in ('product','invitation')
    order by l.created_at desc limit 100
   ) x),'[]'::jsonb),
  'members',coalesce((select jsonb_agg(jsonb_build_object('referral',r.id,'joined_at',r.confirmed_at,'source',r.acquisition_source,
   'activity',case when a.purchases>1 then 'repeat_buyer' when a.purchases>0 then 'buyer' else 'no_purchase' end) order by r.confirmed_at desc)
   from (select * from referrals order by confirmed_at desc limit 100) r join activity a on a.id=r.id),'[]'::jsonb),
  'monthly',coalesce((select jsonb_agg(jsonb_build_object('month',m."month",'new_members',n) order by m."month") from
   (select to_char(confirmed_at at time zone 'Asia/Tokyo','YYYY-MM') as "month",count(*) n from referrals group by 1) m),'[]'::jsonb),
  'monthly_sales',coalesce((select jsonb_agg(to_jsonb(m) order by m."month") from (
   select to_char(o.created_at at time zone 'Asia/Tokyo','YYYY-MM') as "month",
    sum(l.eligible_net_minor-coalesce((select sum(v.refunded_product_minor) from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'),0)) eligible_sales_minor
   from referrals r join public.orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at
   join public.affiliate_order_attributions a on a.order_id=o.id join public.affiliate_order_lines l on l.attribution_id=a.id
   where o.payment_status in ('paid','refunded') and o.paid_amount>coalesce(o.refunded_amount,0) and o.status<>'cancelled' group by 1
  ) m),'[]'::jsonb)
 ) into result;
 return result;
end $$;
revoke all on function public.affiliate_lifetime_metrics(uuid) from public,anon;
grant execute on function public.affiliate_lifetime_metrics(uuid) to authenticated;

-- Existing balances and payout reports are used as-is. These are causes and
-- dimensions of that same ledger, never an additional wallet or balance.
do $$declare s text;begin
 s:=pg_get_functiondef('public.affiliate_partner_report(integer)'::regprocedure);
 s:=replace(s,'count(*) from public.affiliate_order_attributions a','count(distinct a.order_id) from public.affiliate_order_attributions a');
 s:=replace(s,'''id'',l.id,''type'',l.transaction_type',
  '''id'',l.id,''commission_type'',(select a.commission_type from public.affiliate_order_attributions a where a.id=ol.attribution_id),''order_id'',(select a.order_id from public.affiliate_order_attributions a where a.id=ol.attribution_id),''type'',l.transaction_type');
 s:=replace(s,'''product_id'',ol.product_id',
  '''product_id'',case when (select a.commission_type from public.affiliate_order_attributions a where a.id=ol.attribution_id)=''lifetime_referral'' then null else ol.product_id end');
 s:=replace(s,'select count(*) orders,','select count(distinct at.order_id) orders,');
 s:=replace(s,'return result;','return result||jsonb_build_object(''lifetime'',public.affiliate_lifetime_metrics(partner));');
 execute s;
end $$;
create function public.affiliate_lifetime_admin_report() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 return public.affiliate_lifetime_metrics(null)||jsonb_build_object(
  'affiliates',(select count(*) from public.affiliate_accounts),
  'attribution_conflicts',(select count(*) from public.affiliate_audit_log where action='lifetime_attribution_resolved' and (new_value->>'product_priority_items')::integer>0),
  'deduplicated_order_retries',(select count(*) from public.affiliate_audit_log where action='affiliate_order_retry_deduplicated'),
  'fraud_reviews',(select count(*) from public.affiliate_risk_flags where reason_code like 'lifetime_%' and review_status in ('open','under_review','appealed')),
  'qualified_referral_touches',(select count(*) from public.affiliate_referral_touches),
  'by_affiliate',coalesce((select jsonb_agg(jsonb_build_object('partner_id',a.id,'metrics',public.affiliate_lifetime_metrics(a.id))) from public.affiliate_accounts a),'[]'::jsonb)
 );
end $$;
revoke all on function public.affiliate_lifetime_admin_report() from public,anon;
grant execute on function public.affiliate_lifetime_admin_report() to authenticated;

-- 20270117_affiliate_lifetime_rate_boundary.sql

-- Activation is a forward-only policy boundary. It cannot change the immutable
-- rates on previous orders, and stopping acquisition cannot undo the boundary.
alter table public.affiliate_program_settings add column lifetime_policy_started_at timestamptz;
create function public.guard_affiliate_lifetime_rate_boundary() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_table_name='affiliate_program_settings' then
  if old.lifetime_policy_started_at is not null and new.lifetime_policy_started_at is distinct from old.lifetime_policy_started_at then raise exception 'LIFETIME_POLICY_BOUNDARY_IMMUTABLE';end if;
  if new.lifetime_acquisition_enabled and old.lifetime_policy_started_at is null then
   if new.default_direct_rate_bps<>100 or new.indirect_commission_enabled or new.campaigns_enabled
    or exists(select 1 from (select distinct on(product_id) eligible,direct_rate_bps from public.affiliate_product_rules where valid_from<=now() and (valid_until is null or valid_until>now()) order by product_id,valid_from desc,id desc) r where r.eligible and r.direct_rate_bps<>100)
    then raise exception 'LIFETIME_REQUIRES_ONE_PERCENT_PRODUCT_POLICY';end if;
   if public._affiliate_effective_policy('lifetime_referral','') is null then raise exception 'LIFETIME_POLICY_APPROVAL_REQUIRED';end if;
   new.lifetime_policy_started_at:=clock_timestamp();
  end if;
  if new.lifetime_policy_started_at is not null and (new.default_direct_rate_bps<>100 or new.indirect_commission_enabled or new.campaigns_enabled) then raise exception 'LIFETIME_REQUIRES_ONE_PERCENT_DIRECT_ONLY';end if;
 else
  if exists(select 1 from public.affiliate_program_settings where id and lifetime_policy_started_at is not null) and new.eligible and new.direct_rate_bps<>100 then raise exception 'LIFETIME_PRODUCT_RATE_LOCKED';end if;
 end if;
 return new;
end $$;
create trigger affiliate_lifetime_rate_boundary before update on public.affiliate_program_settings for each row execute function public.guard_affiliate_lifetime_rate_boundary();
create trigger affiliate_product_lifetime_rate before insert or update on public.affiliate_product_rules for each row execute function public.guard_affiliate_lifetime_rate_boundary();
revoke all on function public.guard_affiliate_lifetime_rate_boundary() from public,anon,authenticated,service_role;
-- An old or future-scheduled product rule can never override the promised rate
-- after activation. Snapshot history before this boundary remains untouched.
do $$declare s text;begin
 s:=pg_get_functiondef('public._affiliate_product_place_order(jsonb,jsonb,text,text,text,text,numeric,text,text)'::regprocedure);
 s:=replace(s,'net_amount::bigint,selected_rule.direct_rate_bps,settings.policy_version',
  'net_amount::bigint,case when settings.lifetime_policy_started_at is not null then 100 else selected_rule.direct_rate_bps end,case when settings.lifetime_policy_started_at is not null then ''product-1-fixed100'' else settings.policy_version end');
 execute s;
 s:=pg_get_functiondef('public.affiliate_search_products(text,text,integer,integer,text,integer,integer)'::regprocedure);
 s:=replace(s,'select p, rule.direct_rate_bps,','select p, case when settings.lifetime_policy_started_at is not null then 100 else rule.direct_rate_bps end as direct_rate_bps,');
 execute s;
end $$;

-- A single audited admin action establishes the one-percent order policy before
-- it flips the irreversible policy boundary. Earlier line snapshots are intact.
alter function public.admin_set_affiliate_flags(jsonb,text) rename to _affiliate_set_flags_before_lifetime;
create function public.admin_set_affiliate_flags(p_flags jsonb,p_reason text) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid();started timestamptz;rule record;next_flags jsonb:=p_flags;result jsonb;prior jsonb;effective_at timestamptz:=now();
begin
 if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if jsonb_typeof(p_flags)<>'object' or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_FEATURE_FLAGS';end if;
 select lifetime_policy_started_at into started from public.affiliate_program_settings where id for update;
 if coalesce((p_flags->>'lifetime_acquisition_enabled')::boolean,false) then
  if not coalesce((p_flags->>'invitation_links_enabled')::boolean,(select invitation_links_enabled from public.affiliate_program_settings where id)) then raise exception 'LIFETIME_INVITATION_LINK_REQUIRED';end if;
  if coalesce((p_flags->>'indirect_commission_enabled')::boolean,false) or coalesce((p_flags->>'campaigns_enabled')::boolean,false) then raise exception 'LIFETIME_DIRECT_ONLY';end if;
  if not exists(select 1 from public.affiliate_release_policies p where p.id=public._affiliate_effective_policy('lifetime_referral','')
    and p.status='approved' and p.decision @> '{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}'::jsonb)
    then raise exception 'LIFETIME_POLICY_APPROVAL_REQUIRED';end if;
  if started is null then
   select to_jsonb(s) into prior from public.affiliate_program_settings s where id;
   for rule in select distinct on(product_id) product_id,eligible,direct_rate_bps,valid_from from public.affiliate_product_rules
    where valid_from<=now() and (valid_until is null or valid_until>now()) order by product_id,valid_from desc,id desc loop
    if rule.direct_rate_bps<>100 then
     update public.affiliate_product_rules set valid_until=effective_at where product_id=rule.product_id and valid_from=rule.valid_from;
     insert into public.affiliate_product_rules(product_id,eligible,direct_rate_bps,valid_from,policy_version,reason,actor_id)
      values(rule.product_id,rule.eligible,100,effective_at,'lifetime-1-product-100','Lifetime one-percent rate boundary: '||trim(p_reason),actor);
     insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
      values(actor,'affiliate_product_rule_updated','product',rule.product_id::text,'Lifetime one-percent rate boundary: '||trim(p_reason),
       jsonb_build_object('eligible',rule.eligible,'rate_bps',rule.direct_rate_bps,'valid_from',rule.valid_from),
       jsonb_build_object('eligible',rule.eligible,'rate_bps',100,'valid_from',effective_at,'policy_version','lifetime-1-product-100'));
    end if;
   end loop;
   update public.affiliate_program_settings set default_direct_rate_bps=100,indirect_commission_enabled=false,campaigns_enabled=false,updated_at=now(),updated_by=actor where id;
   insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
    values(actor,'lifetime_commission_rate_boundary_established','program_settings','true',trim(p_reason),prior,
     jsonb_build_object('default_direct_rate_bps',100,'indirect_commission_enabled',false,'campaigns_enabled',false,'effective_from',clock_timestamp()));
  end if;
  next_flags:=p_flags||jsonb_build_object('invitation_links_enabled',true,'direct_commission_enabled',true,'indirect_commission_enabled',false,'campaigns_enabled',false);
 end if;
 result:=public._affiliate_set_flags_before_lifetime(next_flags,p_reason);
 return result;
end $$;
revoke all on function public.admin_set_affiliate_flags(jsonb,text) from public,anon;
revoke all on function public._affiliate_set_flags_before_lifetime(jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.admin_set_affiliate_flags(jsonb,text) to authenticated;

-- B2B identity details can arrive after email verification. Review the company
-- number when either side becomes known without auto-rejecting shared-company users.
create function public.review_affiliate_referral_business_identity() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare target_member uuid;target_partner uuid;identity_member public.members%rowtype;matched uuid;referral_id uuid;
begin
 if tg_table_name='affiliate_member_referrals' then target_member:=new.member_id;target_partner:=new.partner_id;referral_id:=new.id;
 else target_member:=new.id;select partner_id,id into target_partner,referral_id from public.affiliate_member_referrals where member_id=target_member;
 end if;
 if target_partner is null then return new;end if;
 select * into identity_member from public.members where id=target_member;
 if nullif(identity_member.business_number,'') is null then return new;end if;
 select m.id into matched from public.members m where m.id<>target_member and m.business_country=identity_member.business_country
  and upper(regexp_replace(m.business_number,'[^[:alnum:]]','','g'))=upper(regexp_replace(identity_member.business_number,'[^[:alnum:]]','','g'))
  and (exists(select 1 from public.affiliate_member_referrals r where r.member_id=m.id)
    or exists(select 1 from public.affiliate_accounts a where a.auth_user_id=m.auth_id and a.id=target_partner)) limit 1;
 if matched is not null then
  insert into public.affiliate_risk_flags(partner_id,severity,reason_code,evidence,source_event)
  values(target_partner,'high','lifetime_business_identity_review',jsonb_build_object('member_referral_id',referral_id,'matched_member_id',matched),
   'lifetime-business:'||target_member||':'||matched)
  on conflict(source_event) where source_event is not null do nothing;
 end if;
 return new;
end $$;
create trigger affiliate_referral_business_identity after insert on public.affiliate_member_referrals for each row execute function public.review_affiliate_referral_business_identity();
create trigger affiliate_member_business_identity after update of application_state,business_number,business_country on public.members for each row execute function public.review_affiliate_referral_business_identity();
revoke all on function public.review_affiliate_referral_business_identity() from public,anon,authenticated,service_role;

-- Multi-beneficiary orders take the same stable partner-lock order as payouts.
create or replace function public.affiliate_lock_order_review_partner()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.affiliate_accounts p where exists(select 1 from public.affiliate_order_attributions a where a.partner_id=p.id and a.order_id=new.id)
 order by p.id for update;
 return new;
end $$;
revoke all on function public.affiliate_lock_order_review_partner() from public,anon,authenticated,service_role;
create temporary table lifetime_golden_result(result jsonb);
do $$
declare
 a public.affiliate_accounts%rowtype;
 b public.affiliate_accounts%rowtype;
 admin_a uuid;admin_b uuid;admin_c uuid;buyer uuid:=gen_random_uuid();invitee uuid:=gen_random_uuid();
 member uuid;invite_member uuid;product_link jsonb;invite_link jsonb;receipt text;ord jsonb;mix jsonb;
 direct_again jsonb;ship jsonb;availability uuid;line_id bigint;review uuid;refund_result jsonb;
 event record;processed jsonb;batch jsonb;period date:=(date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '6 months')::date;
 qa_policy uuid:=gen_random_uuid();country_policy uuid:=gen_random_uuid();partner_user_a uuid:=gen_random_uuid();partner_user_b uuid:=gen_random_uuid();app_a uuid;app_b uuid;result jsonb;identity_ok boolean;
 hash_a text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');hash_b text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 shipping jsonb:='{"company":"ROLLBACK ONLY SYNTHETIC","recipient":"Synthetic customer","phone":"+821012345678","addressLine1":"Synthetic test address","city":"Seoul","zipCode":"12345","countryCode":"KR","country":"South Korea"}';
begin
 if exists(select 1 from public.products where id in (990991,990992)) then raise exception 'SYNTHETIC_PRODUCT_ID_IN_USE';end if;
 select auth_id into admin_a from public.members where is_admin and status='approved' order by id limit 1;
 select auth_id into admin_b from public.members where is_admin and status='approved' and auth_id<>admin_a order by id limit 1;
 select auth_id into admin_c from public.members where is_admin and status='approved' and auth_id not in(admin_a,admin_b) order by id limit 1;
 if admin_a is null or admin_b is null then raise exception 'ISOLATED_QA_ADMINS_UNAVAILABLE';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 insert into public.affiliate_release_policies(id,kind,country_code,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values(country_policy,'country','JP','SYNTHETIC-ROLLBACK-ONLY','approved',now(),'Synthetic rollback fixture; NOT an operational approval','{"partner_types":["creator"],"payout_currency":"JPY"}',admin_a,admin_b);
 insert into public.affiliate_release_policies(kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 select k,'SYNTHETIC-ROLLBACK-ONLY','approved',now(),'Synthetic rollback fixture; NOT legal or tax approval',case when k='settlement' then '{"basis":"confirmed_before_month_end"}'::jsonb else '{}'::jsonb end,admin_a,admin_b
 from unnest(array['privacy','disclosure','tax','settlement']) k;
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',partner_user_a,'authenticated','authenticated','lifetime-rollback-partner-a@example.test','',now(),'{"provider":"email","providers":["email"]}','{}',now(),now()),
 ('00000000-0000-0000-0000-000000000000',partner_user_b,'authenticated','authenticated','lifetime-rollback-partner-b@example.test','',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
 insert into public.affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,status,terms_version)
 values(partner_user_a,'creator','JP','en','Synthetic partner A','lifetime-rollback-partner-a@example.test','[{"type":"website","url":"https://example.test"}]','approved','pilot-1') returning id into app_a;
 insert into public.affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,status,terms_version)
 values(partner_user_b,'creator','JP','en','Synthetic partner B','lifetime-rollback-partner-b@example.test','[{"type":"website","url":"https://example.test"}]','approved','pilot-1') returning id into app_b;
 insert into public.affiliate_accounts(auth_user_id,application_id,partner_type,approved_by) values(partner_user_a,app_a,'creator',admin_a) returning * into a;
 insert into public.affiliate_accounts(auth_user_id,application_id,partner_type,approved_by) values(partner_user_b,app_b,'creator',admin_a) returning * into b;
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source) values(partner_user_a,'pilot-1','application'),(partner_user_b,'pilot-1','application');
 insert into public.affiliate_partner_clearances(partner_id,country_policy_id,tax_reference,payout_profile_reference,status,submitted_by,reviewed_by)
 values(a.id,country_policy,'SYNTHETIC-ROLLBACK-NO-TAX','SYNTHETIC-NO-PAYOUT','approved',admin_a,admin_b),(b.id,country_policy,'SYNTHETIC-ROLLBACK-NO-TAX','SYNTHETIC-NO-PAYOUT','approved',admin_a,admin_b);
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 insert into public.affiliate_release_policies(id,kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values(qa_policy,'lifetime_referral','SYNTHETIC-ROLLBACK-ONLY','approved',now()-interval '1 second',
 'Synthetic rollback test only; NOT a legal or operational approval',
 '{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}',admin_a,admin_b);
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source) values(a.auth_user_id,'lifetime-1','renewal'),(b.auth_user_id,'lifetime-1','renewal');
 perform public.admin_set_affiliate_flags('{"lifetime_acquisition_enabled":true,"invitation_links_enabled":true}', 'Synthetic rollback-only lifetime activation; no production authorization');
 insert into public.products(id,name,name_en,name_en_status,brand,wholesale_price,stock,status,set_options)
 values(990991,'Synthetic product A','Synthetic product A','human_approved','SYNTHETIC-ROLLBACK',100000,1000,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":100000}]'),
 (990992,'Synthetic product B','Synthetic product B','human_approved','SYNTHETIC-ROLLBACK',200000,1000,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":200000}]');
 insert into public.affiliate_product_rules(product_id,eligible,direct_rate_bps,policy_version,reason,actor_id)
 values(990991,true,100,'synthetic-rollback', 'Synthetic rollback-only policy',admin_a),(990992,true,100,'synthetic-rollback','Synthetic rollback-only policy',admin_a);
 perform set_config('request.jwt.claim.sub',a.auth_user_id::text,true);perform set_config('request.jwt.sub',a.auth_user_id::text,true);
 product_link:=public.create_affiliate_product_link(990991,null,null,'lifetime-staging-rehearsal-product');
 invite_link:=public.create_affiliate_invitation_link();
 perform public.affiliate_record_qualified_click(product_link->>'code',decode(hash_a,'hex'));
 receipt:=public.prepare_affiliate_signup(hash_a);
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',buyer,'authenticated','authenticated','lifetime-rollback-c@example.test','',now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('affiliate_signup_receipt',receipt),now(),now());
 select id into member from public.members where auth_id=buyer;
 if not exists(select 1 from public.affiliate_member_referrals where member_id=member and partner_id=a.id and acquisition_source='product') then raise exception 'PRODUCT_SIGNUP_REFERRAL_MISSING';end if;
 perform public.affiliate_record_qualified_click(invite_link->>'code',decode(hash_b,'hex'));
 receipt:=public.prepare_affiliate_signup(hash_b);
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',invitee,'authenticated','authenticated','lifetime-rollback-d@example.test','',now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('affiliate_signup_receipt',receipt),now(),now());
 select id into invite_member from public.members where auth_id=invitee;
 if not exists(select 1 from public.affiliate_member_referrals where member_id=invite_member and partner_id=a.id and acquisition_source='invitation') then raise exception 'INVITATION_SIGNUP_REFERRAL_MISSING';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 update public.members set application_state='submitted',company_name='Synthetic rollback importer' where id in(member,invite_member);
 update public.members set status='approved' where id in(member,invite_member);
 -- Advance ONLY synthetic relation dates via a transaction-local trigger pause.
 alter table public.affiliate_member_referrals disable trigger affiliate_member_referrals_immutable;
 update public.affiliate_member_referrals set confirmed_at=now()-interval '10 years',registered_at=now()-interval '10 years' where member_id=member;
 alter table public.affiliate_member_referrals enable trigger affiliate_member_referrals_immutable;
 perform set_config('request.jwt.claim.sub',buyer::text,true);perform set_config('request.jwt.sub',buyer::text,true);
 ord:=public.place_order('[{"product_id":990992,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,null,'JPY',null,'lifetime-staging-rehearsal-order');
 if not exists(select 1 from public.affiliate_order_attributions where order_id=ord->>'order_id' and partner_id=a.id and commission_type='lifetime_referral') then raise exception 'LONG_TERM_LIFETIME_SNAPSHOT_MISSING';end if;
 -- Other affiliate's valid product click wins that line, with lifetime fallback.
 perform set_config('request.jwt.claim.sub',b.auth_user_id::text,true);perform set_config('request.jwt.sub',b.auth_user_id::text,true);
 product_link:=public.create_affiliate_product_link(990991,null,null,'lifetime-staging-conflict-product');
 perform public.affiliate_record_qualified_click(product_link->>'code',decode(hash_b,'hex'));
 perform set_config('request.jwt.claim.sub',buyer::text,true);perform set_config('request.jwt.sub',buyer::text,true);
 mix:=public.place_order_with_affiliate('[{"product_id":990991,"quantity":1,"set_option_id":"S"},{"product_id":990992,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,null,'JPY',null,'lifetime-staging-conflict-order',hash_b);
 if (select count(*) from public.affiliate_order_lines l join public.affiliate_order_attributions at on at.id=l.attribution_id where at.order_id=mix->>'order_id')<>2
  or not exists(select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions at on at.id=l.attribution_id where at.order_id=mix->>'order_id' and l.product_id=990991 and at.partner_id=b.id and at.commission_type='product_affiliate')
  or not exists(select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions at on at.id=l.attribution_id where at.order_id=mix->>'order_id' and l.product_id=990992 and at.partner_id=a.id and at.commission_type='lifetime_referral') then raise exception 'PER_ITEM_PRIORITY_FAILED';end if;
 direct_again:=public.place_order('[{"product_id":990992,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,null,'JPY',null,'lifetime-staging-later-direct');
 if not exists(select 1 from public.affiliate_order_attributions where order_id=direct_again->>'order_id' and partner_id=a.id and commission_type='lifetime_referral') then raise exception 'DIRECT_REFERRER_CHANGED';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 execute format('alter table public.affiliate_commission_ledger alter column created_at set default %L::timestamptz', (period+interval '1 month') at time zone 'Asia/Tokyo'-interval '1 second');
 result:=public.record_wire_payment(ord->>'order_id','SYNTHETIC-ROLLBACK-WIRE-LIFETIME',200000,'JPY',now(),0,0);
 if not coalesce((result->>'accepted')::boolean,false) then raise exception 'SYNTHETIC_PAYMENT_FAILED:%',result;end if;
 select id into line_id from public.order_items where order_id=ord->>'order_id';
 result:=public.supply_evidence_api(jsonb_build_object('action','save_availability','product_id',990992,'set_option_id','S','source_key','synthetic-lifetime-rollback','expected_revision',0,'status','confirmed','key',gen_random_uuid(),'checked_at',now()-interval '1 minute','valid_until',now()+interval '1 day','evidence_reference','SYNTHETIC NO PHYSICAL STOCK','data',jsonb_build_object('basis','physical','observed_quantity',10,'available_quantity',10)));
 availability:=(result->>'record_id')::uuid;
 ship:=public.order_fulfilment_api(jsonb_build_object('action','ship','order_id',ord->>'order_id','expected_revision',0,'request_key',gen_random_uuid(),'carrier','SYNTHETIC NO DISPATCH','tracking_number','SYNTHETIC-LIFETIME-ROLLBACK','transport_mode','air','shipped_at',now(),'checks',jsonb_build_object('allocation',jsonb_build_object('confirmed',true,'reference','Synthetic only'),'export_review',jsonb_build_object('confirmed',true,'reference','Synthetic only'),'packing',jsonb_build_object('confirmed',true,'reference','Synthetic only')),'lines',jsonb_build_array(jsonb_build_object('order_item_id',line_id,'quantity',1,'supply_evidence_id',availability,'allocation_reference','SYNTHETIC NO PHYSICAL DISPATCH'))));
 perform public.order_fulfilment_api(jsonb_build_object('action','delivery','order_id',ord->>'order_id','expected_revision',1,'request_key',gen_random_uuid(),'shipment_id',ship->>'shipment_id','status','delivered','event_at',now(),'evidence_reference','SYNTHETIC NO PHYSICAL DELIVERY'));
 -- Test-only approved hold fixture; whole policy and operational change rolls back.
 insert into public.affiliate_release_policies(kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values('return_hold','synthetic-lifetime-rollback','approved',now(),'SYNTHETIC ROLLBACK ONLY','{"days":0}',admin_a,admin_b);
 update public.affiliate_program_settings set commission_return_hold_days=0 where id;
 perform public.affiliate_enqueue_due_confirmations();
 for event in select id from public.affiliate_outbox where aggregate_id=ord->>'order_id' or payload->>'order_line_id' in(select id::text from public.affiliate_order_lines where order_item_id=line_id) order by id loop
  update public.affiliate_outbox set status='processing',attempts=attempts+1,locked_at=now() where id=event.id;
  processed:=public.finish_affiliate_outbox(event.id);if not coalesce((processed->>'ok')::boolean,false) then raise exception 'SYNTHETIC_WORKER_FAILED:%',processed;end if;
 end loop;
 select id into line_id from public.affiliate_order_lines where order_item_id=line_id;
 if (select sum(amount_minor) from public.affiliate_commission_ledger where order_line_id=line_id and transaction_type='accrual')<>2000 then raise exception 'SYNTHETIC_ACCRUAL_MISMATCH';end if;
 -- Only the brand-new synthetic partner may participate in this closed month.
 if exists(select 1 from public.affiliate_payout_requests where period_start=period and partner_id<>a.id) then raise exception 'QA_PAYOUT_MONTH_HAS_OTHER_REQUESTS';end if;
 perform set_config('request.jwt.claim.sub',a.auth_user_id::text,true);perform set_config('request.jwt.sub',a.auth_user_id::text,true);
 result:=public.affiliate_request_payout(period,'SYNTHETIC-LIFETIME-ROLLBACK-REQUEST');
 if (result->>'amount_minor')::bigint<>2000 then raise exception 'SYNTHETIC_REQUEST_AMOUNT_MISMATCH';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 batch:=public.admin_create_affiliate_payout_batch(period,'SYNTHETIC-LIFETIME-ROLLBACK-BATCH','SYNTHETIC ROLLBACK; no external transfer');
 if (batch->>'total_minor')::bigint<>2000 then raise exception 'SYNTHETIC_BATCH_AMOUNT_MISMATCH';end if;
 perform set_config('request.jwt.claim.sub',admin_b::text,true);perform set_config('request.jwt.sub',admin_b::text,true);
 perform public.admin_approve_affiliate_payout_batch((batch->>'batch_id')::uuid,'SYNTHETIC independent approval; no transfer');
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 perform public.admin_start_affiliate_payout_batch((batch->>'batch_id')::uuid,'SYNTHETIC processing; no funds');
 perform public.admin_record_affiliate_payout_result((batch->>'batch_id')::uuid,'paid','SYNTHETIC-LIFETIME-ROLLBACK-NO-TRANSFER','Synthetic rollback-only evidence; no real transfer','Synthetic recorded payout; everything rolls back');
 if (public.affiliate_partner_balance(a.id)->>'paid_minor')::bigint<>2000 then raise exception 'SYNTHETIC_PAID_BALANCE_MISMATCH';end if;
 insert into public.paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id)
 values('SYNTHETIC-LIFETIME-ROLLBACK-REFUND',ord->>'order_id','SYNTHETIC-NO-PROVIDER-CAPTURE',50000,'JPY','COMPLETED','SYNTHETIC-LIFETIME-ROLLBACK-EVENT');
 review:=public.submit_affiliate_refund_allocation('SYNTHETIC-LIFETIME-ROLLBACK-REFUND',line_id,50000,'SYNTHETIC NO ACTUAL REFUND','return_receipt');
 perform set_config('request.jwt.claim.sub',admin_b::text,true);perform set_config('request.jwt.sub',admin_b::text,true);
 refund_result:=public.approve_affiliate_refund_allocation(review,'Synthetic independent rollback-only review');
 if (refund_result->>'adjustment_minor')::bigint<>-500 then raise exception 'SYNTHETIC_REFUND_DELTA_MISMATCH';end if;
 if (public.affiliate_partner_balance(a.id)->>'net_balance_minor')::bigint<>-500 then raise exception 'SYNTHETIC_POST_PAYOUT_BALANCE_MISMATCH';end if;
 insert into lifetime_golden_result values(jsonb_build_object('scope','isolated hosted Staging; transaction rolled back; Auth delivery and provider omitted','product_signup',true,'invitation_signup',true,'ten_year_direct_purchase',true,'product_priority',true,'mixed_order_one_line_per_item',true,'subsequent_direct',true,'payment_delivery_confirmation',true,'one_percent_accrual_minor',2000,'monthly_settlement_payout_rolled_back',true,'paid_minor',2000,'refund_adjustment_minor',-500,'post_payout_net_minor',-500,'no_actual_funds',true));
end $$;
select result as staging_golden_rehearsal from lifetime_golden_result;
rollback;
