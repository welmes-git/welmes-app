begin;
-- An authorized company administrator may adopt a NEW operating policy under
-- the operator's delegation. This is explicitly distinct from independent review.
alter table public.affiliate_release_policies add column approval_mode text not null default 'independent'
 check(approval_mode in ('independent','authorized_operator'));
do $$declare c record;begin
 for c in select conname from pg_constraint where conrelid='public.affiliate_release_policies'::regclass
  and contype='c' and pg_get_constraintdef(oid) like '%reviewed_by%' loop
  execute format('alter table public.affiliate_release_policies drop constraint %I',c.conname);
 end loop;
end $$;
alter table public.affiliate_release_policies add constraint affiliate_policy_approval_identity check(
 status<>'approved' or (reviewed_by is not null and
 ((approval_mode='independent' and reviewed_by<>submitted_by)
 or (approval_mode='authorized_operator' and reviewed_by=submitted_by))));

create function public.admin_authorize_affiliate_operating_policy(
 p_kind text,p_country text,p_version text,p_effective_at timestamptz,p_expires_at timestamptz,
 p_evidence text,p_decision jsonb,p_reason text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid();policy_id uuid;
begin
 if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_version not like 'OPERATOR-%' or length(trim(coalesce(p_reason,''))) not between 3 and 2000 then
  raise exception 'NEW_OPERATOR_POLICY_AND_REASON_REQUIRED';end if;
 -- Existing validation for country, duration, settlement and one-percent terms.
 policy_id:=public.admin_submit_affiliate_release_policy(p_kind,p_country,p_version,p_effective_at,
  p_expires_at,p_evidence,p_decision);
 update public.affiliate_release_policies set approval_mode='authorized_operator',reviewed_by=actor,status='approved'
 where id=policy_id;
 if p_kind='return_hold' then perform public.affiliate_set_return_hold_days((p_decision->>'days')::integer,trim(p_reason));end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(actor,'operating_policy_authorized','release_policy',policy_id::text,trim(p_reason),
  jsonb_build_object('approval_mode','authorized_operator','status','approved','authority','Operator-delegated company administrator; not independent or professional approval'));
 return jsonb_build_object('id',policy_id,'status','approved','approval_mode','authorized_operator');
end $$;
revoke all on function public.admin_authorize_affiliate_operating_policy(text,text,text,timestamptz,timestamptz,text,jsonb,text) from public,anon;
grant execute on function public.admin_authorize_affiliate_operating_policy(text,text,text,timestamptz,timestamptz,text,jsonb,text) to authenticated;
-- No change to payee clearance, refund approval, payout batches or money movement.
commit;
