begin;
-- This one deployment uses the operator's explicit directive. It is neither
-- an authenticated administrator review nor an independent approval. No app
-- role has direct write access. Preserve the two existing review checks.
alter table public.affiliate_release_policies
 drop constraint affiliate_policy_approval_identity,
 drop constraint affiliate_release_policies_approval_mode_check,
 add constraint affiliate_release_policies_approval_mode_check check (
  approval_mode in ('independent','authorized_operator') or
  (approval_mode='operator_instruction' and version='WELMES-OPS-20261212' and
   submitted_by='00000000-0000-0000-0000-000000000000'::uuid and
   ((kind='country' and country_code='JP') or (kind<>'country' and country_code='')))),
 add constraint affiliate_policy_approval_identity check (
  status<>'approved' or (approval_mode='operator_instruction' and reviewed_by is null)
  or (reviewed_by is not null and ((approval_mode='independent' and reviewed_by<>submitted_by)
   or (approval_mode='authorized_operator' and reviewed_by=submitted_by))));

-- A standing instruction does not enable any monetization flags. Only the
-- first fully eligible domestic partner can consume it, exactly once.
alter table public.affiliate_program_settings add column launch_armed boolean not null default false,
 add constraint affiliate_armed_inactive check(not launch_armed or
  not (lifetime_acquisition_enabled or invitation_links_enabled or attribution_enabled or direct_commission_enabled or link_creation_enabled));

create function public._affiliate_domestic_setup() returns text[]
language sql stable security definer set search_path=public,pg_temp as $$
 select array(select k from unnest(array['privacy','disclosure','tax','settlement','return_hold','country','lifetime_referral']) k
 where not exists(select from public.affiliate_release_policies p
 where p.id=public._affiliate_effective_policy(k,case when k in ('settlement','return_hold','lifetime_referral') then '' else 'JP' end)
 and p.status='approved' and (p.expires_at is null or p.expires_at>now())
 and (k<>'country' or (p.country_code='JP' and p.decision->>'payout_currency'='JPY'
 and p.decision->'partner_types' ?| array['individual','creator','business']))))
$$;

create function public._affiliate_consume_instruction() returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare current_settings public.affiliate_program_settings%rowtype; report jsonb; beneficiary uuid;
 system_actor constant uuid:='00000000-0000-0000-0000-000000000000';
begin
 select * into current_settings from public.affiliate_program_settings where id and launch_armed for update;
 if not found or not current_settings.program_public or current_settings.international_payouts_enabled
  or current_settings.default_direct_rate_bps<>100 or current_settings.indirect_commission_enabled or current_settings.campaigns_enabled
  or cardinality(public._affiliate_domestic_setup())<>0 then return false;end if;
 report:=public._affiliate_launch_status(false);
 if report->'missing' is distinct from '[]'::jsonb or coalesce((report->>'products')::int,0)<1 then return false;end if;
 select (p->>'id')::uuid into beneficiary from jsonb_array_elements(report->'partners') p
 where p->>'country_code'='JP' and p->'blockers'='[]'::jsonb and public._affiliate_signed((p->>'id')::uuid)
 and public.affiliate_lifetime_policy((p->>'id')::uuid) is not null
 and public.affiliate_partner_policy_ready((p->>'id')::uuid,true) limit 1;
 if beneficiary is null then return false;end if;
 -- The same immutable rate / version triggers run on this update. No payout
 -- batch can start without the separate FIRST PAYOUT GATE and batch review.
 update public.affiliate_program_settings set launch_armed=false,lifetime_acquisition_enabled=true,
  invitation_links_enabled=true,link_creation_enabled=true,attribution_enabled=true,direct_commission_enabled=true,
  payout_requests_enabled=true,updated_by=system_actor,updated_at=clock_timestamp() where id and launch_armed;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
 select system_actor,'affiliate_launch_executed','program_settings','true','Standing launch instruction satisfied by signed and cleared domestic partner',
  to_jsonb(current_settings),to_jsonb(s)||jsonb_build_object('qualifying_partner',beneficiary)
 from public.affiliate_program_settings s where s.id;
 return true;
end $$;
create function public._affiliate_check_instruction() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if exists(select from public.affiliate_program_settings where id and launch_armed) then
  perform public._affiliate_consume_instruction();
 end if;
 return null;
end $$;
-- Either event may be last. Re-evaluate only at a real paid receipt or
-- independent clearance, never at application submission / buyer signup.
create trigger affiliate_signed_launch after insert on public.affiliate_terms_acceptances
 for each row when (new.source='renewal' and new.terms_version like 'offer-%')
 execute function public._affiliate_check_instruction();
create trigger affiliate_cleared_launch after update of status on public.affiliate_partner_clearances
 for each row when (new.status='approved') execute function public._affiliate_check_instruction();

-- Cancel a pending instruction on explicit stop, revocation or manual launch.
do $$declare s text;begin
 s:=pg_get_functiondef('public.admin_set_affiliate_flags(jsonb,text)'::regprocedure);
 if position('proposed:=jsonb_populate_record(cur,p_flags);' in s)=0 then raise exception 'FLAGS_DRIFT';end if;
 execute replace(s,'proposed:=jsonb_populate_record(cur,p_flags);',$mode$
  if cur.launch_armed and (p_flags ? 'lifetime_acquisition_enabled'
    or (p_flags->>'program_public')::boolean is false or (p_flags->>'international_payouts_enabled')::boolean is true) then
   update public.affiliate_program_settings set launch_armed=false where id;
   insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason)
   values(actor,'affiliate_instruction_cleared','program_settings','true',trim(p_reason));
  end if;
  proposed:=jsonb_populate_record(cur,p_flags);$mode$);
end $$;

create function public.admin_switch_affiliate_program(p_enable boolean,p_reason text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare s public.affiliate_program_settings%rowtype; report jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_enable is null or length(trim(coalesce(p_reason,''))) not between 3 and 900 then raise exception 'REASON_REQUIRED';end if;
 select * into strict s from public.affiliate_program_settings where id for update;
 if not p_enable then
  perform public.admin_set_affiliate_flags('{"lifetime_acquisition_enabled":false,"invitation_links_enabled":false,"link_creation_enabled":false,"attribution_enabled":false,"direct_commission_enabled":false}',p_reason);
  return 'stopped';
 end if;
 if s.lifetime_acquisition_enabled then return 'active';end if;
 report:=public._affiliate_launch_status(s.international_payouts_enabled);
 if report->'missing'='[]'::jsonb and (report->>'products')::int>0 then
  perform public.admin_set_affiliate_flags('{"program_public":true,"lifetime_acquisition_enabled":true,"invitation_links_enabled":true,"link_creation_enabled":true,"attribution_enabled":true,"direct_commission_enabled":true,"payout_requests_enabled":true}',p_reason);
  return 'active';
 end if;
 if report->'missing' is distinct from '["partner"]'::jsonb or not s.program_public or s.international_payouts_enabled or
  s.default_direct_rate_bps<>100 or s.indirect_commission_enabled or s.campaigns_enabled or coalesce((report->>'products')::int,0)<1 or cardinality(public._affiliate_domestic_setup())<>0
  then raise exception 'AFFILIATE_NOT_READY';end if;
 if not s.launch_armed then
  update public.affiliate_program_settings set launch_armed=true,updated_at=clock_timestamp(),updated_by=auth.uid() where id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values(auth.uid(),'affiliate_launch_requested','program_settings','true',trim(p_reason),'{"country":"JP","requires_signed_and_cleared_partner":true}');
 end if;
 return 'waiting';
end $$;
revoke all on function public._affiliate_domestic_setup(),public._affiliate_consume_instruction(),public._affiliate_check_instruction() from public,anon,authenticated,service_role;
revoke all on function public.admin_switch_affiliate_program(boolean,text) from public,anon;
grant execute on function public.admin_switch_affiliate_program(boolean,text) to authenticated;
-- Only return the operational summary here. Evidence remains in the
-- existing restricted settings view.
create function public.admin_affiliate_home() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare s public.affiliate_program_settings%rowtype; report jsonb; needs text[];
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select * into strict s from public.affiliate_program_settings where id;
 report:=public._affiliate_launch_status(s.international_payouts_enabled);
 needs:=array(select jsonb_array_elements_text(report->'missing') except select 'partner');
 if (report->>'products')::int=0 then needs:=array_append(needs,'products');end if;
 if report->'missing' ? 'partner' then
  needs:=needs||public._affiliate_domestic_setup();
  if not s.program_public then needs:=array_append(needs,'public');end if;
  if s.international_payouts_enabled then needs:=array_append(needs,'international');end if;
  if s.default_direct_rate_bps<>100 then needs:=array_append(needs,'rate');end if;
  if s.campaigns_enabled or s.indirect_commission_enabled then needs:=array_append(needs,'campaigns');end if;
 end if;
 return (report-'checks'-'partners'-'policies')||jsonb_build_object(
  'setup',array(select distinct unnest(needs) order by 1),
  'partner_steps',array(select distinct jsonb_array_elements_text(p->'blockers') from jsonb_array_elements(report->'partners') p),
  'armed',s.launch_armed,'active',s.lifetime_acquisition_enabled,
  'earning',s.direct_commission_enabled and s.attribution_enabled,
  'product_links',s.link_creation_enabled,'invites',s.invitation_links_enabled,
  'international',s.international_payouts_enabled,'minimum',s.minimum_payout_minor,'bps',s.default_direct_rate_bps);
end $$;
revoke all on function public.admin_affiliate_home() from public,anon;
grant execute on function public.admin_affiliate_home() to authenticated;
commit;
