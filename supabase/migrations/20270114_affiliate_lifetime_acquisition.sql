begin;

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
commit;
