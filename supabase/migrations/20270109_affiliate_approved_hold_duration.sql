begin;
create function public._affiliate_approved_hold_days() returns integer
language sql stable security definer set search_path=public,pg_temp as $$
 select (p.decision->>'days')::integer from public.affiliate_release_policies p
 where p.id=public._affiliate_effective_policy('return_hold','') and p.status='approved'
   and (p.expires_at is null or p.expires_at>now());
$$;
create function public._affiliate_effective_hold_days() returns integer
language sql stable security definer set search_path=public,pg_temp as $$
 select case when s.commission_return_hold_days is null or public._affiliate_approved_hold_days() is null then null
   else greatest(s.commission_return_hold_days,public._affiliate_approved_hold_days()) end
 from public.affiliate_program_settings s where s.id;
$$;
do $$declare s text;begin
 s:=pg_get_functiondef('public.affiliate_set_return_hold_days(integer,text)'::regprocedure);
 s:=replace(s,$a$if p_days not between 0 and 180$a$,
 $b$if (p_days is not null and (public._affiliate_approved_hold_days() is null or p_days<public._affiliate_approved_hold_days() or p_days>180))$b$);
 execute s;
 s:=pg_get_functiondef('public.affiliate_enqueue_due_confirmations()'::regprocedure);
 s:=replace(s,'select commission_return_hold_days into hold_days from public.affiliate_program_settings where id;',
   'select public._affiliate_effective_hold_days() into hold_days;');execute s;
 s:=pg_get_functiondef('public.finish_affiliate_outbox(bigint)'::regprocedure);
 s:=replace(s,'(select commission_return_hold_days from public.affiliate_program_settings where id)','public._affiliate_effective_hold_days()');execute s;
 s:=pg_get_functiondef('public.admin_review_affiliate_release_policy(uuid,text,text)'::regprocedure);
 s:=replace(s,$a$if p.kind='return_hold' then$a$,$b$if p.kind='return_hold' and p.effective_at<=now() then$b$);execute s;
end $$;
revoke all on function public._affiliate_approved_hold_days(),public._affiliate_effective_hold_days() from public,anon,authenticated;
commit;
