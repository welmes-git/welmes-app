begin;
-- Evidence is private, append-only, and distinct from release policy decisions.
create table public.affiliate_operating_checks (
 id bigint generated always as identity primary key,
 refs jsonb not null, confirmed boolean not null, actor uuid not null,
 recorded_at timestamptz not null default clock_timestamp()
);
create table public.affiliate_paid_offers (
 id uuid primary key default gen_random_uuid(), partner_id uuid not null references public.affiliate_accounts(id),
 version text not null check(length(trim(version)) between 1 and 80),
 terms text not null check(length(trim(terms)) between 30 and 100000),
 actor uuid not null, issued_at timestamptz not null default clock_timestamp(), unique(partner_id,version)
);
create index affiliate_latest_offer on public.affiliate_paid_offers(partner_id,issued_at desc,id desc);
do $$declare t text;begin
 foreach t in array array['affiliate_operating_checks','affiliate_paid_offers'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger immutable before update or delete on public.%I for each row execute function public.reject_affiliate_record_mutation()',t);
 end loop;
end $$;

create function public.admin_issue_affiliate_offer(p_partner uuid,p_version text,p_terms text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare offer uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 perform 1 from public.affiliate_accounts where id=p_partner and status='active' for update;
 if not found then raise exception 'ACTIVE_PARTNER_REQUIRED';end if;
 insert into public.affiliate_paid_offers(partner_id,version,terms,actor) values(p_partner,trim(p_version),p_terms,auth.uid()) returning id into offer;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'paid_offer_issued','partner',p_partner::text,'Partner agreement offered, awaiting acceptance',
  jsonb_build_object('offer',offer,'version',p_version));
 return offer;
end $$;

create function public.affiliate_my_offer() returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('id',o.id,'version',o.version,'terms',o.terms,'issued_at',o.issued_at,'accepted_at',t.accepted_at,'ready',public.affiliate_lifetime_policy(a.id) is not null and exists(select from public.affiliate_program_settings where id and lifetime_acquisition_enabled))
 from public.affiliate_accounts a join public.affiliate_paid_offers o on o.partner_id=a.id
 left join public.affiliate_terms_acceptances t on t.auth_user_id=a.auth_user_id and t.source='renewal' and t.terms_version='offer-'||o.id
 where a.auth_user_id=auth.uid() and a.status='active' order by o.issued_at desc,o.id desc limit 1
$$;

-- Require the exact document displayed to this user. The fixed policy receipt
-- is retained for the existing product and lifetime engines, never on its own.
create or replace function public.accept_affiliate_lifetime_terms(p_version text) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare partner uuid; offer uuid;
begin
 select id into partner from public.affiliate_accounts where auth_user_id=auth.uid() and status='active' for update;
 if partner is null then raise exception 'ACTIVE_PARTNER_REQUIRED';end if;
 select id into offer from public.affiliate_paid_offers where partner_id=partner order by issued_at desc,id desc limit 1;
 if offer is null or p_version is distinct from 'offer-'||offer then raise exception 'CURRENT_PAID_OFFER_REQUIRED';end if;
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source)
 values(auth.uid(),p_version,'renewal'),(auth.uid(),'lifetime-1','renewal') on conflict do nothing;
 return true;
end $$;
create function public._affiliate_signed(p_partner uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from public.affiliate_accounts a join public.affiliate_terms_acceptances t on t.auth_user_id=a.auth_user_id
  where a.id=p_partner and t.source='renewal' and t.terms_version='offer-'||(select o.id from public.affiliate_paid_offers o
   where o.partner_id=a.id order by o.issued_at desc,o.id desc limit 1))
$$;

-- Preserve normal monthly cutoff and deadline guards while removing a second
-- hardcoded 1000-yen threshold. Only privileged routines can write these tables.
alter table public.affiliate_payout_requests drop constraint affiliate_request_positive,
 add constraint affiliate_request_positive check(amount_minor>0);
alter table public.affiliate_payout_batch_items drop constraint affiliate_item_positive,
 add constraint affiliate_item_positive check(amount_minor>0);
create function public.admin_affiliate_minimum(p_minimum bigint,p_reason text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare prior bigint;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_minimum is null or p_minimum not between 1 and 100000000 or length(trim(coalesce(p_reason,''))) not between 3 and 1000
 then raise exception 'INVALID_MINIMUM';end if;
 select minimum_payout_minor into strict prior from public.affiliate_program_settings where id for update;
 update public.affiliate_program_settings set minimum_payout_minor=p_minimum,updated_at=now(),updated_by=auth.uid() where id;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
 values(auth.uid(),'minimum_payout_changed','program_settings','true',trim(p_reason),to_jsonb(prior),to_jsonb(p_minimum));
end $$;

create function public.admin_record_affiliate_checks(p_refs jsonb,p_confirmed boolean,p_reason text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare rid bigint;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_reason,''))) not between 3 and 1000 or p_confirmed is null or jsonb_typeof(p_refs) is distinct from 'object'
  or octet_length(p_refs::text)>8000 or (p_confirmed and exists(select from unnest(array['supabase','resend','privacy','payment']) k
   where jsonb_typeof(p_refs->k) is distinct from 'string' or length(trim(p_refs->>k)) not between 3 and 500))
 then raise exception 'OPERATING_EVIDENCE_REQUIRED';end if;
 perform 1 from public.affiliate_program_settings where id for update;
 insert into public.affiliate_operating_checks(refs,confirmed,actor) values(p_refs,p_confirmed,auth.uid()) returning id into rid;
 if not p_confirmed then
  perform public.admin_set_affiliate_flags('{"lifetime_acquisition_enabled":false,"invitation_links_enabled":false,"link_creation_enabled":false,"attribution_enabled":false,"direct_commission_enabled":false}',p_reason);
 end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'affiliate_operating_checks','program_settings','true',trim(p_reason),jsonb_build_object('record',rid,'confirmed',p_confirmed));
end $$;

-- The first money-movement release is distinct from earning and from a
-- monthly request. This records evidence only. The app has no bank adapter.
create function public.admin_affiliate_first_payout(p_checks jsonb,p_release boolean,p_reason text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_release is null or length(trim(coalesce(p_reason,''))) not between 3 and 900
  or jsonb_typeof(p_checks) is distinct from 'object' or octet_length(p_checks::text)>8000
  or (p_release and exists(select from unnest(array['monthly','simulation','refund','reconciliation','approval']) k
    where jsonb_typeof(p_checks->k) is distinct from 'string' or length(trim(p_checks->>k)) not between 3 and 500))
 then raise exception 'FIRST_PAYOUT_EVIDENCE_REQUIRED';end if;
 perform 1 from public.affiliate_program_settings where id for update;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'first_payout_gate','program_settings','true',trim(p_reason),jsonb_build_object('released',p_release,'evidence',p_checks));
end $$;
create function public._affiliate_first_released() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select (new_value->>'released')::boolean from public.affiliate_audit_log where action='first_payout_gate'
  order by id desc limit 1),false)
$$;
create function public.guard_affiliate_first_payout() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status='processing' and old.status is distinct from new.status then
  perform 1 from public.affiliate_program_settings where id for share;
  if not public._affiliate_first_released() then raise exception 'FIRST_PAYOUT_GATE';end if;
 end if;
 return new;
end $$;
create trigger zz_first_payout_gate before update of status on public.affiliate_payout_batches
 for each row execute function public.guard_affiliate_first_payout();
revoke all on function public._affiliate_first_released(),public.guard_affiliate_first_payout() from public,anon,authenticated,service_role;
revoke all on function public.admin_affiliate_first_payout(jsonb,boolean,text) from public,anon;
grant execute on function public.admin_affiliate_first_payout(jsonb,boolean,text) to authenticated;

-- Include jurisdiction-specific policy overrides, and keep payout eligibility
-- independent of new-acquisition pauses and subsequent agreement revisions.
create function public._affiliate_launch_status(p_international boolean) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare checks record; missing text[]:='{}'; partners jsonb; counts record; lifetime_ok boolean;
begin
 select * into checks from public.affiliate_operating_checks order by id desc limit 1;
 if checks.confirmed is not true then missing:=missing||array['evidence'];end if;
 select exists(select from public.affiliate_release_policies p where p.id=public._affiliate_effective_policy('lifetime_referral','')
  and p.status='approved' and (p.expires_at is null or p.expires_at>now())
  and p.decision @> '{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}') into lifetime_ok;
 if not lifetime_ok then missing:=missing||array['lifetime_referral'];end if;
 if public._affiliate_effective_hold_days() is null then missing:=missing||array['return_hold'];end if;
 select count(*) filter(where r.eligible) products,count(*) filter(where coalesce(r.lifetime_eligible,r.eligible)) lifetime into counts
 from (select distinct on(product_id) * from public.affiliate_product_rules where valid_from<=now() and (valid_until is null or valid_until>now())
  order by product_id,valid_from desc,id desc) r join public.products pr on pr.id=r.product_id where pr.status='active' and pr.stock>0
  and (r.eligible or r.lifetime_eligible) and public.product_supply_status(pr.id)='order';
 if counts.lifetime=0 then missing:=missing||array['catalog'];end if;
 with candidates as (
 select a.id,a.partner_type,app.country_code,app.contact_name,app.business_name,o.version,o.id offer,t.accepted_at,
 array_remove(array[
 case when app.country_code<>'JP' and not p_international then 'international' end,
 case when p.id is null then 'country' end,
 case when c.partner_id is null then 'clearance' end,
 case when o.id is null then 'offer' when t.accepted_at is null then 'consent' end
 ],null)||array(select k from unnest(array['privacy','tax','disclosure','settlement','return_hold']) k where not exists(
 select from public.affiliate_release_policies q where q.id=public._affiliate_effective_policy(k,app.country_code)
 and q.status='approved' and (q.expires_at is null or q.expires_at>now()))) blockers
 from public.affiliate_accounts a join public.affiliate_applications app on app.id=a.application_id
 left join public.affiliate_release_policies p on p.id=public._affiliate_effective_policy('country',app.country_code)
  and p.country_code=app.country_code and p.status='approved' and (p.expires_at is null or p.expires_at>now())
  and p.decision->'partner_types' ? a.partner_type and p.decision->>'payout_currency'='JPY'
 left join public.affiliate_partner_clearances c on c.partner_id=a.id and c.country_policy_id=p.id and c.status='approved'
 left join lateral (select id,version from public.affiliate_paid_offers where partner_id=a.id order by issued_at desc,id desc limit 1) o on true
 left join public.affiliate_terms_acceptances t on t.auth_user_id=a.auth_user_id and t.terms_version='offer-'||o.id and t.source='renewal'
 where a.status='active')
 select coalesce(jsonb_agg(to_jsonb(x) order by id),'[]') into partners from candidates x;
 if not exists(select from jsonb_array_elements(partners) x where x->'blockers'='[]'::jsonb) then missing:=missing||array['partner'];end if;
 return jsonb_build_object('released',public._affiliate_first_released(),'missing',missing,'partners',partners,'checks',to_jsonb(checks),'products',counts.products,'lifetime',counts.lifetime,
  'hold',public._affiliate_effective_hold_days(),'policies',(select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'country',country_code,'version',version,
  'id',id,'types',decision->'partner_types') order by kind,country_code),'[]') from public.affiliate_release_policies
  where id=public._affiliate_effective_policy(kind,country_code) and status='approved' and (expires_at is null or expires_at>now())));
end $$;
create function public.admin_affiliate_launch_status(p_international boolean)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 return public._affiliate_launch_status(coalesce(p_international,false));
end $$;

-- An application or a stale receipt cannot enable new business. A payout
-- still uses its own controls, including when acquisition has stopped.
do $$declare s text;begin
 s:=pg_get_functiondef('public.affiliate_partner_policy_ready(uuid,boolean)'::regprocedure);
 if position('where a.id=p_partner_id' in s)=0 then raise exception 'PARTNER_POLICY_DRIFT';end if;
 s:=replace(s,'where a.id=p_partner_id',$guard$where a.id=p_partner_id
   and (case when p_payout or not exists(select from public.affiliate_program_settings where id and lifetime_policy_started_at is not null) then true
    else (public._affiliate_signed(a.id) and (select confirmed from public.affiliate_operating_checks order by id desc limit 1)
    and public.affiliate_partner_policy_ready(p_partner_id,true)
    and exists(select from public.affiliate_release_policies lp where lp.id=public._affiliate_effective_policy('lifetime_referral','')
      and lp.status='approved' and (lp.expires_at is null or lp.expires_at>now()))) end)$guard$);
 execute s;
end $$;

-- Check transitions inside the same serialization lock as the original
-- activation RPC. Turning switches off never depends on launch readiness.
do $$declare s text;begin
 s:=pg_get_functiondef('public.admin_set_affiliate_flags(jsonb,text)'::regprocedure);
 if position('LIFETIME_INVITATION_LINK_REQUIRED' in s)=0 then raise exception 'ACTIVATION_DRIFT';end if;
 s:=replace(s,' select lifetime_policy_started_at into started', $guard$
 declare cur public.affiliate_program_settings%rowtype; proposed public.affiliate_program_settings%rowtype; report jsonb;
 begin
  select * into strict cur from public.affiliate_program_settings where id for update;
  proposed:=jsonb_populate_record(cur,p_flags);
  if (proposed.lifetime_acquisition_enabled and not cur.lifetime_acquisition_enabled)
   or (proposed.invitation_links_enabled and not cur.invitation_links_enabled)
   or (proposed.direct_commission_enabled and not cur.direct_commission_enabled)
   or (proposed.attribution_enabled and not cur.attribution_enabled)
   or (proposed.link_creation_enabled and not cur.link_creation_enabled) then
   if not coalesce(proposed.program_public and proposed.lifetime_acquisition_enabled and proposed.attribution_enabled and
     (proposed.invitation_links_enabled or proposed.link_creation_enabled),false) then raise exception 'INCOMPLETE_ACTIVATION';end if;
   report:=public._affiliate_launch_status(coalesce(proposed.international_payouts_enabled,false));
   if report->'missing'<>'[]'::jsonb or (proposed.link_creation_enabled and (report->>'products')::int=0)
    then raise exception 'AFFILIATE_NOT_READY %',report->'missing';end if;
  end if;
  if cur.lifetime_acquisition_enabled and not proposed.lifetime_acquisition_enabled then
    next_flags:=p_flags||'{"invitation_links_enabled":false,"link_creation_enabled":false,"attribution_enabled":false,"direct_commission_enabled":false}'::jsonb;
  end if;
  if proposed.indirect_commission_enabled or proposed.campaigns_enabled then raise exception 'LIFETIME_DIRECT_ONLY';end if;
  if proposed.lifetime_acquisition_enabled and (not proposed.program_public or not proposed.attribution_enabled or
    not coalesce((p_flags->>'direct_commission_enabled')::boolean,true) or not (proposed.invitation_links_enabled or proposed.link_creation_enabled))
   then raise exception 'INCOMPLETE_ACTIVATION';end if;
 end;
 select lifetime_policy_started_at into started$guard$);
 s:=replace(s,$old$if not coalesce((p_flags->>'invitation_links_enabled')::boolean,(select invitation_links_enabled from public.affiliate_program_settings where id)) then raise exception 'LIFETIME_INVITATION_LINK_REQUIRED';end if;$old$,'');
 s:=replace(s,$old$jsonb_build_object('invitation_links_enabled',true,'direct_commission_enabled',true$old$,$new$jsonb_build_object('direct_commission_enabled',true$new$);
 if position('AFFILIATE_NOT_READY' in s)=0 or position('LIFETIME_INVITATION_LINK_REQUIRED' in s)>0 then raise exception 'ACTIVATION_DRIFT';end if;
 execute s;
 s:=pg_get_functiondef('public._affiliate_product_destination(text)'::regprocedure);
 if position('coalesce(s.attribution_enabled,false)' in s)=0 then raise exception 'PRODUCT_REDIRECT_DRIFT';end if;
 execute replace(s,'coalesce(s.attribution_enabled,false)','s.program_public and s.link_creation_enabled and coalesce(s.attribution_enabled,false)');
 -- Respect independently paused invitation and product acquisition on old URLs too.
 s:=pg_get_functiondef('public.affiliate_redirect_destination(text)'::regprocedure);
 if position('select lifetime_acquisition_enabled and' in s)=0 then raise exception 'REDIRECT_DRIFT';end if;
 execute replace(s,'select lifetime_acquisition_enabled and',
 'select program_public and lifetime_acquisition_enabled and case when l.link_type=''invitation'' then invitation_links_enabled else link_creation_enabled end and');
end $$;
revoke all on function public._affiliate_signed(uuid),public._affiliate_launch_status(boolean) from public,anon,authenticated,service_role;
revoke all on function public.admin_affiliate_launch_status(boolean),public.admin_issue_affiliate_offer(uuid,text,text),public.affiliate_my_offer(),
 public.admin_record_affiliate_checks(jsonb,boolean,text),public.admin_affiliate_minimum(bigint,text) from public,anon;
grant execute on function public.admin_affiliate_launch_status(boolean),public.admin_issue_affiliate_offer(uuid,text,text),public.affiliate_my_offer(),
 public.admin_record_affiliate_checks(jsonb,boolean,text),public.admin_affiliate_minimum(bigint,text) to authenticated;
-- Execute the same strictly scoped retention routines as the scheduled jobs.
create function public.admin_affiliate_retention(p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_reason,''))) not between 3 and 900 then raise exception 'RETENTION_REASON_REQUIRED';end if;
 result:=jsonb_build_object('applications',public.purge_affiliate_intake(),'slots',public.purge_affiliate_unbound_signups());
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'manual_affiliate_retention','program_settings','true',trim(p_reason),result);
 return result;
end $$;
revoke all on function public.admin_affiliate_retention(text) from public,anon;
grant execute on function public.admin_affiliate_retention(text) to authenticated;
commit;
