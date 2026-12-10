-- Final installed-schema Staging SQL rehearsal; no Auth delivery, provider payment or funds.
begin;
set local statement_timeout='60s';
do $$begin
 if (select max(version) from supabase_migrations.schema_migrations)<>'20270119' then raise exception 'UNEXPECTED_STAGING_HEAD';end if;
 if exists(select 1 from affiliate_program_settings where lifetime_acquisition_enabled or invitation_links_enabled) then raise exception 'STAGING_ACQUISITION_ALREADY_ACTIVE';end if;
end$$;
create temporary table lifetime_golden_result(result jsonb);
do $$
declare
 a public.affiliate_accounts%rowtype;
 b public.affiliate_accounts%rowtype;
 admin_a uuid;admin_b uuid;admin_c uuid;buyer uuid:=gen_random_uuid();invitee uuid:=gen_random_uuid();
 member uuid;invite_member uuid;product_link jsonb;invite_link jsonb;receipt text;ord jsonb;mix jsonb;
 direct_again jsonb;ship jsonb;availability uuid;line_id bigint;review uuid;refund_result jsonb;
 event record;processed jsonb;batch jsonb;period date:=(date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '6 months')::date;
 qa_policy uuid:=gen_random_uuid();country_policy uuid:=gen_random_uuid();partner_user_a uuid:=gen_random_uuid();partner_user_b uuid:=gen_random_uuid();app_a uuid;app_b uuid;result jsonb;identity_ok boolean;
 hash_a text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');hash_b text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 shipping jsonb:='{"company":"ROLLBACK ONLY SYNTHETIC","recipient":"Synthetic customer","phone":"+821012345678","addressLine1":"Synthetic test address","city":"Seoul","zipCode":"12345","countryCode":"KR","country":"South Korea"}';
begin
 if exists(select 1 from public.products where id in (990993,990994)) then raise exception 'SYNTHETIC_PRODUCT_ID_IN_USE';end if;
 select auth_id into admin_a from public.members where is_admin and status='approved' order by id limit 1;
 select auth_id into admin_b from public.members where is_admin and status='approved' and auth_id<>admin_a order by id limit 1;
 select auth_id into admin_c from public.members where is_admin and status='approved' and auth_id not in(admin_a,admin_b) order by id limit 1;
 if admin_a is null or admin_b is null then raise exception 'ISOLATED_QA_ADMINS_UNAVAILABLE';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 insert into public.affiliate_release_policies(id,kind,country_code,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values(country_policy,'country','JP','SYNTHETIC-ROLLBACK-ONLY','approved',now(),'Synthetic rollback fixture; NOT an operational approval','{"partner_types":["creator"],"payout_currency":"JPY"}',admin_a,admin_b);
 insert into public.affiliate_release_policies(kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 select k,'SYNTHETIC-ROLLBACK-ONLY','approved',now(),'Synthetic rollback fixture; NOT legal or tax approval',case when k='settlement' then '{"basis":"confirmed_before_month_end"}'::jsonb else '{}'::jsonb end,admin_a,admin_b
 from unnest(array['privacy','disclosure','tax','settlement']) k;
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',partner_user_a,'authenticated','authenticated','lifetime-rollback-partner-a@example.test','',now(),'{"provider":"email","providers":["email"]}','{}',now(),now()),
 ('00000000-0000-0000-0000-000000000000',partner_user_b,'authenticated','authenticated','lifetime-rollback-partner-b@example.test','',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
 insert into public.affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,status,terms_version)
 values(partner_user_a,'creator','JP','en','Synthetic partner A','lifetime-rollback-partner-a@example.test','[{"type":"website","url":"https://example.test"}]','approved','pilot-1') returning id into app_a;
 insert into public.affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,status,terms_version)
 values(partner_user_b,'creator','JP','en','Synthetic partner B','lifetime-rollback-partner-b@example.test','[{"type":"website","url":"https://example.test"}]','approved','pilot-1') returning id into app_b;
 insert into public.affiliate_accounts(auth_user_id,application_id,partner_type,approved_by) values(partner_user_a,app_a,'creator',admin_a) returning * into a;
 insert into public.affiliate_accounts(auth_user_id,application_id,partner_type,approved_by) values(partner_user_b,app_b,'creator',admin_a) returning * into b;
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source) values(partner_user_a,'pilot-1','application'),(partner_user_b,'pilot-1','application');
 insert into public.affiliate_partner_clearances(partner_id,country_policy_id,tax_reference,payout_profile_reference,status,submitted_by,reviewed_by)
 values(a.id,country_policy,'SYNTHETIC-ROLLBACK-NO-TAX','SYNTHETIC-NO-PAYOUT','approved',admin_a,admin_b),(b.id,country_policy,'SYNTHETIC-ROLLBACK-NO-TAX','SYNTHETIC-NO-PAYOUT','approved',admin_a,admin_b);
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 insert into public.affiliate_release_policies(id,kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values(qa_policy,'lifetime_referral','SYNTHETIC-ROLLBACK-ONLY','approved',now()-interval '1 second',
 'Synthetic rollback test only; NOT a legal or operational approval',
 '{"rate_bps":100,"duration":"lifetime","referral_model":"first_valid_touch","priority":"product_first","terms_version":"lifetime-1"}',admin_a,admin_b);
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source) values(a.auth_user_id,'lifetime-1','renewal'),(b.auth_user_id,'lifetime-1','renewal');
 perform public.admin_set_affiliate_flags('{"lifetime_acquisition_enabled":true,"invitation_links_enabled":true}', 'Synthetic rollback-only lifetime activation; no production authorization');
 insert into public.products(id,name,name_en,name_en_status,brand,wholesale_price,stock,status,set_options)
 values(990993,'Synthetic product A','Synthetic product A','human_approved','SYNTHETIC-ROLLBACK',100000,1000,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":100000}]'),
 (990994,'Synthetic product B','Synthetic product B','human_approved','SYNTHETIC-ROLLBACK',200000,1000,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":200000}]');
 insert into public.affiliate_product_rules(product_id,eligible,direct_rate_bps,policy_version,reason,actor_id)
 values(990993,true,100,'synthetic-rollback', 'Synthetic rollback-only policy',admin_a),(990994,true,100,'synthetic-rollback','Synthetic rollback-only policy',admin_a);
 perform set_config('request.jwt.claim.sub',a.auth_user_id::text,true);perform set_config('request.jwt.sub',a.auth_user_id::text,true);
 product_link:=public.create_affiliate_product_link(990993,null,null,'lifetime-staging-rehearsal-product');
 invite_link:=public.create_affiliate_invitation_link();
 perform public.affiliate_record_qualified_click(product_link->>'code',decode(hash_a,'hex'));
 receipt:=public.prepare_affiliate_signup(hash_a);
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',buyer,'authenticated','authenticated','lifetime-rollback-c@example.test','',now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('affiliate_signup_receipt',receipt),now(),now());
 select id into member from public.members where auth_id=buyer;
 if not exists(select 1 from public.affiliate_member_referrals where member_id=member and partner_id=a.id and acquisition_source='product') then raise exception 'PRODUCT_SIGNUP_REFERRAL_MISSING';end if;
 perform public.affiliate_record_qualified_click(invite_link->>'code',decode(hash_b,'hex'));
 receipt:=public.prepare_affiliate_signup(hash_b);
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
 values('00000000-0000-0000-0000-000000000000',invitee,'authenticated','authenticated','lifetime-rollback-d@example.test','',now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('affiliate_signup_receipt',receipt),now(),now());
 select id into invite_member from public.members where auth_id=invitee;
 if not exists(select 1 from public.affiliate_member_referrals where member_id=invite_member and partner_id=a.id and acquisition_source='invitation') then raise exception 'INVITATION_SIGNUP_REFERRAL_MISSING';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 update public.members set application_state='submitted',company_name='Synthetic rollback importer' where id in(member,invite_member);
 update public.members set status='approved' where id in(member,invite_member);
 -- Advance ONLY synthetic relation dates via a transaction-local trigger pause.
 alter table public.affiliate_member_referrals disable trigger affiliate_member_referrals_immutable;
 update public.affiliate_member_referrals set confirmed_at=now()-interval '10 years',registered_at=now()-interval '10 years' where member_id=member;
 alter table public.affiliate_member_referrals enable trigger affiliate_member_referrals_immutable;
 perform set_config('request.jwt.claim.sub',buyer::text,true);perform set_config('request.jwt.sub',buyer::text,true);
 ord:=public.place_order('[{"product_id":990994,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,null,'JPY',null,'lifetime-staging-rehearsal-order');
 if not exists(select 1 from public.affiliate_order_attributions where order_id=ord->>'order_id' and partner_id=a.id and commission_type='lifetime_referral') then raise exception 'LONG_TERM_LIFETIME_SNAPSHOT_MISSING';end if;
 -- Other affiliate's valid product click wins that line, with lifetime fallback.
 perform set_config('request.jwt.claim.sub',b.auth_user_id::text,true);perform set_config('request.jwt.sub',b.auth_user_id::text,true);
 product_link:=public.create_affiliate_product_link(990993,null,null,'lifetime-staging-conflict-product');
 perform public.affiliate_record_qualified_click(product_link->>'code',decode(hash_b,'hex'));
 perform set_config('request.jwt.claim.sub',buyer::text,true);perform set_config('request.jwt.sub',buyer::text,true);
 mix:=public.place_order_with_affiliate('[{"product_id":990993,"quantity":1,"set_option_id":"S"},{"product_id":990994,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,null,'JPY',null,'lifetime-staging-conflict-order',hash_b);
 if (select count(*) from public.affiliate_order_lines l join public.affiliate_order_attributions at on at.id=l.attribution_id where at.order_id=mix->>'order_id')<>2
  or not exists(select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions at on at.id=l.attribution_id where at.order_id=mix->>'order_id' and l.product_id=990993 and at.partner_id=b.id and at.commission_type='product_affiliate')
  or not exists(select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions at on at.id=l.attribution_id where at.order_id=mix->>'order_id' and l.product_id=990994 and at.partner_id=a.id and at.commission_type='lifetime_referral') then raise exception 'PER_ITEM_PRIORITY_FAILED';end if;
 direct_again:=public.place_order('[{"product_id":990994,"quantity":1,"set_option_id":"S"}]',shipping,'bank_transfer',null,null,'JPY',null,'lifetime-staging-later-direct');
 if not exists(select 1 from public.affiliate_order_attributions where order_id=direct_again->>'order_id' and partner_id=a.id and commission_type='lifetime_referral') then raise exception 'DIRECT_REFERRER_CHANGED';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 execute format('alter table public.affiliate_commission_ledger alter column created_at set default %L::timestamptz', (period+interval '1 month') at time zone 'Asia/Tokyo'-interval '1 second');
 result:=public.record_wire_payment(ord->>'order_id','SYNTHETIC-ROLLBACK-WIRE-LIFETIME',200000,'JPY',now(),0,0);
 if not coalesce((result->>'accepted')::boolean,false) then raise exception 'SYNTHETIC_PAYMENT_FAILED:%',result;end if;
 select id into line_id from public.order_items where order_id=ord->>'order_id';
 result:=public.supply_evidence_api(jsonb_build_object('action','save_availability','product_id',990994,'set_option_id','S','source_key','synthetic-lifetime-rollback','expected_revision',0,'status','confirmed','key',gen_random_uuid(),'checked_at',now()-interval '1 minute','valid_until',now()+interval '1 day','evidence_reference','SYNTHETIC NO PHYSICAL STOCK','data',jsonb_build_object('basis','physical','observed_quantity',10,'available_quantity',10)));
 availability:=(result->>'record_id')::uuid;
 ship:=public.order_fulfilment_api(jsonb_build_object('action','ship','order_id',ord->>'order_id','expected_revision',0,'request_key',gen_random_uuid(),'carrier','SYNTHETIC NO DISPATCH','tracking_number','SYNTHETIC-LIFETIME-ROLLBACK','transport_mode','air','shipped_at',now(),'checks',jsonb_build_object('allocation',jsonb_build_object('confirmed',true,'reference','Synthetic only'),'export_review',jsonb_build_object('confirmed',true,'reference','Synthetic only'),'packing',jsonb_build_object('confirmed',true,'reference','Synthetic only')),'lines',jsonb_build_array(jsonb_build_object('order_item_id',line_id,'quantity',1,'supply_evidence_id',availability,'allocation_reference','SYNTHETIC NO PHYSICAL DISPATCH'))));
 perform public.order_fulfilment_api(jsonb_build_object('action','delivery','order_id',ord->>'order_id','expected_revision',1,'request_key',gen_random_uuid(),'shipment_id',ship->>'shipment_id','status','delivered','event_at',now(),'evidence_reference','SYNTHETIC NO PHYSICAL DELIVERY'));
 -- Test-only approved hold fixture; whole policy and operational change rolls back.
 insert into public.affiliate_release_policies(kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values('return_hold','synthetic-lifetime-rollback','approved',now(),'SYNTHETIC ROLLBACK ONLY','{"days":0}',admin_a,admin_b);
 update public.affiliate_program_settings set commission_return_hold_days=0 where id;
 perform public.affiliate_enqueue_due_confirmations();
 for event in select id from public.affiliate_outbox where aggregate_id=ord->>'order_id' or payload->>'order_line_id' in(select id::text from public.affiliate_order_lines where order_item_id=line_id) order by id loop
  update public.affiliate_outbox set status='processing',attempts=attempts+1,locked_at=now() where id=event.id;
  processed:=public.finish_affiliate_outbox(event.id);if not coalesce((processed->>'ok')::boolean,false) then raise exception 'SYNTHETIC_WORKER_FAILED:%',processed;end if;
 end loop;
 select id into line_id from public.affiliate_order_lines where order_item_id=line_id;
 if (select sum(amount_minor) from public.affiliate_commission_ledger where order_line_id=line_id and transaction_type='accrual')<>2000 then raise exception 'SYNTHETIC_ACCRUAL_MISMATCH';end if;
 -- Only the brand-new synthetic partner may participate in this closed month.
 if exists(select 1 from public.affiliate_payout_requests where period_start=period and partner_id<>a.id) then raise exception 'QA_PAYOUT_MONTH_HAS_OTHER_REQUESTS';end if;
 perform set_config('request.jwt.claim.sub',a.auth_user_id::text,true);perform set_config('request.jwt.sub',a.auth_user_id::text,true);
 result:=public.affiliate_request_payout(period,'SYNTHETIC-LIFETIME-ROLLBACK-REQUEST');
 if (result->>'amount_minor')::bigint<>2000 then raise exception 'SYNTHETIC_REQUEST_AMOUNT_MISMATCH';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 batch:=public.admin_create_affiliate_payout_batch(period,'SYNTHETIC-LIFETIME-ROLLBACK-BATCH','SYNTHETIC ROLLBACK; no external transfer');
 if (batch->>'total_minor')::bigint<>2000 then raise exception 'SYNTHETIC_BATCH_AMOUNT_MISMATCH';end if;
 perform set_config('request.jwt.claim.sub',admin_b::text,true);perform set_config('request.jwt.sub',admin_b::text,true);
 perform public.admin_approve_affiliate_payout_batch((batch->>'batch_id')::uuid,'SYNTHETIC independent approval; no transfer');
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 perform public.admin_start_affiliate_payout_batch((batch->>'batch_id')::uuid,'SYNTHETIC processing; no funds');
 perform public.admin_record_affiliate_payout_result((batch->>'batch_id')::uuid,'paid','SYNTHETIC-LIFETIME-ROLLBACK-NO-TRANSFER','Synthetic rollback-only evidence; no real transfer','Synthetic recorded payout; everything rolls back');
 if (public.affiliate_partner_balance(a.id)->>'paid_minor')::bigint<>2000 then raise exception 'SYNTHETIC_PAID_BALANCE_MISMATCH';end if;
 insert into public.paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,event_id)
 values('SYNTHETIC-LIFETIME-ROLLBACK-REFUND',ord->>'order_id','SYNTHETIC-NO-PROVIDER-CAPTURE',50000,'JPY','COMPLETED','SYNTHETIC-LIFETIME-ROLLBACK-EVENT');
 review:=public.submit_affiliate_refund_allocation('SYNTHETIC-LIFETIME-ROLLBACK-REFUND',line_id,50000,'SYNTHETIC NO ACTUAL REFUND','return_receipt');
 perform set_config('request.jwt.claim.sub',admin_b::text,true);perform set_config('request.jwt.sub',admin_b::text,true);
 refund_result:=public.approve_affiliate_refund_allocation(review,'Synthetic independent rollback-only review');
 if (refund_result->>'adjustment_minor')::bigint<>-500 then raise exception 'SYNTHETIC_REFUND_DELTA_MISMATCH';end if;
 if (public.affiliate_partner_balance(a.id)->>'net_balance_minor')::bigint<>-500 then raise exception 'SYNTHETIC_POST_PAYOUT_BALANCE_MISMATCH';end if;
 perform set_config('request.jwt.claim.sub',admin_a::text,true);perform set_config('request.jwt.sub',admin_a::text,true);
 result:=public.affiliate_lifetime_admin_report();
 if result->'by_affiliate'<>'[]'::jsonb or (result->>'referrals')::int<>4 then raise exception 'ADMIN_GLOBAL_REPORT_MISMATCH';end if;
 result:=public.affiliate_lifetime_admin_partners(1,0);
 if jsonb_array_length(result->'rows')<>1 then raise exception 'ADMIN_PAGE_LIMIT_FAILED';end if;
 insert into lifetime_golden_result values(jsonb_build_object('scope','isolated hosted Staging; transaction rolled back; Auth delivery and provider omitted','product_signup',true,'invitation_signup',true,'ten_year_direct_purchase',true,'product_priority',true,'mixed_order_one_line_per_item',true,'subsequent_direct',true,'payment_delivery_confirmation',true,'one_percent_accrual_minor',2000,'monthly_settlement_payout_rolled_back',true,'paid_minor',2000,'refund_adjustment_minor',-500,'post_payout_net_minor',-500,'no_actual_funds',true));
end $$;
select result as staging_golden_rehearsal from lifetime_golden_result;
rollback;
