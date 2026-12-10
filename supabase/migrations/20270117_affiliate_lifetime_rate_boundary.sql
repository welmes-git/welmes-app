begin;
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
commit;
