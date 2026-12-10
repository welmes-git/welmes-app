begin;
create function public._affiliate_effective_policy(p_kind text,p_country text)
returns uuid language sql stable security definer set search_path=public,pg_temp as $$
 select p.id from public.affiliate_release_policies p where p.kind=p_kind and p.country_code in ('',p_country)
 and p.status<>'pending' and p.effective_at<=now()
 order by (p.country_code=p_country) desc,p.effective_at desc,p.created_at desc,p.id desc limit 1;
$$;
create or replace function public.affiliate_partner_policy_ready(p_partner_id uuid,p_payout boolean default false)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.affiliate_accounts a join public.affiliate_applications app on app.id=a.application_id
 join public.affiliate_partner_clearances c on c.partner_id=a.id and c.status='approved'
 join public.affiliate_release_policies country on country.id=c.country_policy_id and country.kind='country'
   and country.id=public._affiliate_effective_policy('country',app.country_code)
   and country.country_code=app.country_code and country.status='approved'
   and (country.expires_at is null or country.expires_at>now())
 where a.id=p_partner_id and a.status='active' and country.decision->'partner_types' ? a.partner_type
   and (not p_payout or country.decision->>'payout_currency'='JPY')
   and (not p_payout or app.country_code='JP' or (select international_payouts_enabled from public.affiliate_program_settings where id))
   and not exists(select k from unnest(case when p_payout then array['privacy','disclosure','tax','settlement','return_hold'] else array['privacy','disclosure'] end) k
     where not exists(select 1 from public.affiliate_release_policies p where p.id=public._affiliate_effective_policy(k,app.country_code)
       and p.status='approved' and (p.expires_at is null or p.expires_at>now())))
 );
$$;
-- Policy pauses must allow the operator to retain a request in review, cancel
-- it, or reconcile external evidence; only new/approved/processing states gate.
do $$declare s text;begin
 s:=pg_get_functiondef('public.guard_affiliate_policy_boundary()'::regprocedure);
 s:=replace(s,$a$if new.status in ('failed','cancelled','reconciliation_required','paid') then return new;end if;$a$,
   $b$if new.status not in ('requested','approved','processing') then return new;end if;$b$);
 execute s;
end $$;
-- Make country suspension/revision take effect at application approval too.
do $$declare s text;begin
 s:=pg_get_functiondef('public.guard_affiliate_policy_boundary()'::regprocedure);
 s:=replace(s,$a$where p.kind='country' and p.country_code=app.country_code and p.status='approved'$a$,
  $b$where p.id=public._affiliate_effective_policy('country',app.country_code) and p.kind='country' and p.country_code=app.country_code and p.status='approved'$b$);
 execute s;
end $$;
revoke all on function public._affiliate_effective_policy(text,text) from public,anon,authenticated;
commit;
