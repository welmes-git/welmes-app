begin;
create table public.affiliate_release_policies (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('country','privacy','disclosure','tax','return_hold','settlement')),
 country_code text not null default '' check(country_code='' or country_code~'^[A-Z]{2}$'),
 version text not null check(length(version) between 1 and 80),
 status text not null check(status in ('pending','approved','suspended')),
 effective_at timestamptz not null,
 expires_at timestamptz,
 evidence_reference text not null check(length(trim(evidence_reference)) between 3 and 2000),
 decision jsonb not null default '{}',
 submitted_by uuid not null,
 reviewed_by uuid,
 created_at timestamptz not null default now(),
 unique(kind,country_code,version),
 check(expires_at is null or expires_at>effective_at),
 check(status<>'approved' or (reviewed_by is not null and reviewed_by<>submitted_by))
);
create table public.affiliate_partner_clearances (
 partner_id uuid primary key references public.affiliate_accounts(id),
 country_policy_id uuid not null references public.affiliate_release_policies(id),
 tax_reference text not null check(length(trim(tax_reference)) between 3 and 2000),
 payout_profile_reference text not null check(length(trim(payout_profile_reference)) between 3 and 2000),
 status text not null check(status in ('pending','approved','suspended')),
 submitted_by uuid not null, reviewed_by uuid,
 updated_at timestamptz not null default now(),
 check(status<>'approved' or (reviewed_by is not null and reviewed_by<>submitted_by))
);
alter table public.affiliate_release_policies enable row level security;
alter table public.affiliate_partner_clearances enable row level security;
revoke all on public.affiliate_release_policies,public.affiliate_partner_clearances from public,anon,authenticated;
grant select on public.affiliate_release_policies,public.affiliate_partner_clearances to authenticated;
create policy affiliate_release_staff on public.affiliate_release_policies for select to authenticated using((select public.is_admin()));
create policy affiliate_clearance_staff on public.affiliate_partner_clearances for select to authenticated using((select public.is_admin()));

create function public.admin_submit_affiliate_release_policy(p_kind text,p_country text,p_version text,p_effective_at timestamptz,p_expires_at timestamptz,p_evidence text,p_decision jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare result uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_decision is null or jsonb_typeof(p_decision)<>'object' or octet_length(p_decision::text)>16000 then raise exception 'INVALID_POLICY_DECISION';end if;
 if p_kind in ('return_hold','settlement') and coalesce(p_country,'')<>'' then raise exception 'POLICY_KIND_REQUIRES_GLOBAL_SCOPE';end if;
 if p_kind='return_hold' and (p_decision->>'days' is null or p_decision->>'days'!~'^[0-9]+$' or (p_decision->>'days')::int not between 1 and 180) then raise exception 'INVALID_RETURN_HOLD_POLICY';end if;
 if p_kind='settlement' and p_decision->>'basis' is distinct from 'confirmed_before_month_end' then raise exception 'INVALID_SETTLEMENT_POLICY';end if;
 insert into public.affiliate_release_policies(kind,country_code,version,status,effective_at,expires_at,evidence_reference,decision,submitted_by)
 values(p_kind,coalesce(p_country,''),p_version,'pending',p_effective_at,p_expires_at,trim(p_evidence),p_decision,auth.uid()) returning id into result;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'release_policy_submitted','release_policy',result::text,trim(p_evidence),jsonb_build_object('kind',p_kind,'country',p_country,'version',p_version));
 return result;
end $$;
create function public.admin_review_affiliate_release_policy(p_policy_id uuid,p_decision text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.affiliate_release_policies%rowtype;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('approved','suspended') or length(trim(coalesce(p_reason,''))) not between 3 and 2000 then raise exception 'INVALID_POLICY_REVIEW';end if;
 select * into strict p from public.affiliate_release_policies where id=p_policy_id for update;
 if p.submitted_by=auth.uid() then raise exception 'POLICY_SECOND_ADMIN_REQUIRED';end if;
 update public.affiliate_release_policies set status=p_decision,reviewed_by=auth.uid() where id=p.id;
 if p.kind='return_hold' then
   if p_decision='approved' then perform public.affiliate_set_return_hold_days((p.decision->>'days')::integer,trim(p_reason));
   else perform public.affiliate_set_return_hold_days(null,trim(p_reason));end if;
 end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
 values(auth.uid(),'release_policy_'||p_decision,'release_policy',p.id::text,trim(p_reason),jsonb_build_object('status',p.status),jsonb_build_object('status',p_decision));
 return jsonb_build_object('id',p.id,'status',p_decision);
end $$;
create function public.admin_submit_affiliate_partner_clearance(p_partner_id uuid,p_country_policy_id uuid,p_tax_reference text,p_payout_reference text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 insert into public.affiliate_partner_clearances(partner_id,country_policy_id,tax_reference,payout_profile_reference,status,submitted_by)
 values(p_partner_id,p_country_policy_id,trim(p_tax_reference),trim(p_payout_reference),'pending',auth.uid())
 on conflict(partner_id) do update set country_policy_id=excluded.country_policy_id,tax_reference=excluded.tax_reference,
 payout_profile_reference=excluded.payout_profile_reference,status='pending',submitted_by=auth.uid(),reviewed_by=null,updated_at=now();
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason)
 values(auth.uid(),'partner_clearance_submitted','partner',p_partner_id::text,'Tax and payout references submitted for independent review');
end $$;
create function public.admin_review_affiliate_partner_clearance(p_partner_id uuid,p_decision text,p_reason text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.affiliate_partner_clearances%rowtype;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('approved','suspended') or length(trim(coalesce(p_reason,''))) not between 3 and 2000 then raise exception 'INVALID_POLICY_REVIEW';end if;
 select * into strict c from public.affiliate_partner_clearances where partner_id=p_partner_id for update;
 if c.submitted_by=auth.uid() then raise exception 'POLICY_SECOND_ADMIN_REQUIRED';end if;
 update public.affiliate_partner_clearances set status=p_decision,reviewed_by=auth.uid(),updated_at=now() where partner_id=c.partner_id;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'partner_clearance_'||p_decision,'partner',p_partner_id::text,trim(p_reason),jsonb_build_object('status',p_decision));
end $$;

create function public.affiliate_partner_policy_ready(p_partner_id uuid,p_payout boolean default false)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.affiliate_accounts a join public.affiliate_applications app on app.id=a.application_id
 join public.affiliate_partner_clearances c on c.partner_id=a.id and c.status='approved'
 join public.affiliate_release_policies country on country.id=c.country_policy_id and country.kind='country'
   and country.country_code=app.country_code and country.status='approved' and country.effective_at<=now()
   and (country.expires_at is null or country.expires_at>now())
 where a.id=p_partner_id and a.status='active'
   and country.decision->'partner_types' ? a.partner_type
   and (not p_payout or country.decision->>'payout_currency'='JPY')
   and (not p_payout or app.country_code='JP' or (select international_payouts_enabled from public.affiliate_program_settings where id))
   and not exists(select k from unnest(case when p_payout then array['privacy','disclosure','tax','settlement','return_hold'] else array['privacy','disclosure'] end) k
     where not exists(select 1 from public.affiliate_release_policies p where p.kind=k and p.country_code in ('',app.country_code)
       and p.status='approved' and p.effective_at<=now() and (p.expires_at is null or p.expires_at>now())))
 );
$$;
revoke all on function public.affiliate_partner_policy_ready(uuid,boolean) from public,anon,authenticated;

create function public.guard_affiliate_policy_boundary() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare partner uuid; needs_payout boolean:=false;
begin
 if tg_table_name='affiliate_links' then partner:=new.partner_id;if new.status<>'active' then return new;end if;
 elsif tg_table_name='affiliate_order_attributions' then partner:=new.partner_id;
 elsif tg_table_name='affiliate_commission_ledger' then
   if new.transaction_type<>'accrual' then return new;end if;
   -- Existing attributed orders retain their agreed rate even if country policy is paused.
   return new;
 elsif tg_table_name='affiliate_accounts' then
   if new.status<>'active' then return new;end if;
   if not exists(select 1 from public.affiliate_release_policies p join public.affiliate_applications app on app.id=new.application_id
     where p.kind='country' and p.country_code=app.country_code and p.status='approved' and p.effective_at<=now()
       and (p.expires_at is null or p.expires_at>now()) and p.decision->'partner_types' ? new.partner_type) then
     raise exception 'AFFILIATE_COUNTRY_POLICY_PENDING';end if;
   return new;
 else partner:=new.partner_id;needs_payout:=true;
   if new.status in ('failed','cancelled','reconciliation_required','paid') then return new;end if;
 end if;
 if not public.affiliate_partner_policy_ready(partner,needs_payout) then raise exception 'AFFILIATE_POLICY_APPROVAL_REQUIRED';end if;
 return new;
end $$;
create trigger affiliate_links_policy before insert or update of status on public.affiliate_links for each row execute function public.guard_affiliate_policy_boundary();
create trigger affiliate_attribution_policy before insert on public.affiliate_order_attributions for each row execute function public.guard_affiliate_policy_boundary();
create trigger affiliate_accounts_policy before insert or update of status on public.affiliate_accounts for each row execute function public.guard_affiliate_policy_boundary();
create trigger affiliate_payout_policy before insert or update of status on public.affiliate_payout_requests for each row execute function public.guard_affiliate_policy_boundary();

-- Paused countries no longer issue qualified clicks. Existing orders still refund/reconcile.
do $$declare s text; marker text;begin
 foreach marker in array array['public.affiliate_redirect_destination(text)','public.affiliate_record_qualified_click(text,bytea)'] loop
  s:=pg_get_functiondef(marker::regprocedure);
  if position('a.status = ''active''' in s)=0 then raise exception 'AFFILIATE_POLICY_FUNCTION_DRIFT';end if;
  execute replace(s,'a.status = ''active''','a.status = ''active'' and public.affiliate_partner_policy_ready(a.id,false)');
 end loop;
end $$;
revoke all on function public.guard_affiliate_policy_boundary() from public,anon,authenticated;
revoke all on function public.admin_submit_affiliate_release_policy(text,text,text,timestamptz,timestamptz,text,jsonb),
 public.admin_review_affiliate_release_policy(uuid,text,text),public.admin_submit_affiliate_partner_clearance(uuid,uuid,text,text),
 public.admin_review_affiliate_partner_clearance(uuid,text,text) from public,anon;
grant execute on function public.admin_submit_affiliate_release_policy(text,text,text,timestamptz,timestamptz,text,jsonb),
 public.admin_review_affiliate_release_policy(uuid,text,text),public.admin_submit_affiliate_partner_clearance(uuid,uuid,text,text),
 public.admin_review_affiliate_partner_clearance(uuid,text,text) to authenticated;
commit;
