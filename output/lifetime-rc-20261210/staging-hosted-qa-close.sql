begin;
create temporary table close_result(result jsonb);
do $$
declare actor uuid;result jsonb;p record;
begin
 if (select max(version) from supabase_migrations.schema_migrations)<>'20270119' then raise exception 'STAGING_SCHEMA_DRIFT';end if;
 select auth_id into actor from members where email='welmes-test-admin-a@example.test' and is_admin and status='approved';
 if actor is null then raise exception 'QA_CLOSE_ADMIN_MISSING';end if;
 perform set_config('request.jwt.sub',actor::text,true);perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.role','authenticated',true);
 result:=admin_set_affiliate_flags('{"lifetime_acquisition_enabled":false,"invitation_links_enabled":false}','Close isolated Hosted Auth QA acquisition after evidence capture; preserve existing contracts, orders and ledger');
 for p in select id,submitted_by from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and status='approved' loop
  select auth_id into actor from members where is_admin and status='approved' and auth_id<>p.submitted_by order by id limit 1;
  if actor is null then raise exception 'INDEPENDENT_QA_CLOSE_REVIEWER_MISSING';end if;
  perform set_config('request.jwt.sub',actor::text,true);perform set_config('request.jwt.claim.sub',actor::text,true);
  perform admin_review_affiliate_release_policy(p.id,'suspended','Synthetic Hosted QA completed; not legal or operational approval; existing contracts retained');
 end loop;
 insert into close_result values(jsonb_build_object('flags_closed',(select not lifetime_acquisition_enabled and not invitation_links_enabled from affiliate_program_settings where id),'qa_policies_approved',(select count(*) from affiliate_release_policies where version='STAGING-HOSTED-AUTH-QA-20261211' and status='approved'),'retained_referrals',(select count(*) from affiliate_member_referrals),'ledger_rows',(select count(*) from affiliate_commission_ledger),'ledger_sum',(select sum(amount_minor) from affiliate_commission_ledger),'return_hold',(select commission_return_hold_days from affiliate_program_settings where id),'immutable_policy_boundary_retained',(select lifetime_policy_started_at is not null from affiliate_program_settings where id)));
end$$;
select result as staging_qa_closed from close_result;
commit;
