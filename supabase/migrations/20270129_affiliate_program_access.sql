begin;
-- Program readiness is independent of applicant counts. Existing partner
-- checks remain in link issuance, redirect, signup and order/ledger guards.
drop trigger affiliate_signed_launch on public.affiliate_terms_acceptances;
drop trigger affiliate_cleared_launch on public.affiliate_partner_clearances;
create or replace function public._affiliate_consume_instruction() returns boolean
language sql security definer set search_path=public,pg_temp as $$ select false $$;
do $$declare definition text;begin
 definition:=pg_get_functiondef('public._affiliate_launch_status(boolean)'::regprocedure);
 if position($fragment$if not exists(select from jsonb_array_elements(partners) x where x->'blockers'='[]'::jsonb) then missing:=missing||array['partner'];end if;$fragment$ in definition)=0 then raise exception 'STATUS_DRIFT';end if;
 execute replace(definition,$fragment$if not exists(select from jsonb_array_elements(partners) x where x->'blockers'='[]'::jsonb) then missing:=missing||array['partner'];end if;$fragment$,'');
end $$;
do $$declare definition text;begin
 definition:=pg_get_functiondef('public.admin_set_affiliate_flags(jsonb,text)'::regprocedure);
 if position($fragment$if report->'missing'<>'[]'::jsonb$fragment$ in definition)=0 then raise exception 'FLAGS_DRIFT';end if;
 execute replace(definition,$fragment$if report->'missing'<>'[]'::jsonb$fragment$, $fragment$if (not proposed.international_payouts_enabled and cardinality(public._affiliate_domestic_setup())<>0) or report->'missing'<>'[]'::jsonb$fragment$);
end $$;
create or replace function public.admin_switch_affiliate_program(p_enable boolean,p_reason text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_enable is null or length(trim(coalesce(p_reason,''))) not between 3 and 900 then raise exception 'REASON_REQUIRED';end if;
 if p_enable then
  perform public.admin_set_affiliate_flags('{"program_public":true,"lifetime_acquisition_enabled":true,"invitation_links_enabled":true,"link_creation_enabled":true,"attribution_enabled":true,"direct_commission_enabled":true,"payout_requests_enabled":true}',p_reason);
  return 'active';
 end if;
 perform public.admin_set_affiliate_flags('{"lifetime_acquisition_enabled":false,"invitation_links_enabled":false,"link_creation_enabled":false,"attribution_enabled":false,"direct_commission_enabled":false}',p_reason);
 return 'stopped';
end $$;
do $$declare definition text;begin
 definition:=pg_get_functiondef('public.admin_affiliate_home()'::regprocedure);
 definition:=replace(definition,$fragment$if report->'missing' ? 'partner' then$fragment$,'if true then');
 definition:=replace(definition,$fragment$'armed',s.launch_armed,$fragment$, $fragment$'partner_count',jsonb_array_length(report->'partners'),'eligible_partners',(select count(*) from jsonb_array_elements(report->'partners') p where p->'blockers'='[]'::jsonb),'armed',false,$fragment$);
 execute definition;
end $$;
commit;
