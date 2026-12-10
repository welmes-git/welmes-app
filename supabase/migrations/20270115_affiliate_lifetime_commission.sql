begin;

-- One product snapshot and one fallback snapshot may share an order, but never
-- the same economic line. Existing rows retain their original product meaning.
alter table public.affiliate_order_attributions
 add column commission_type text not null default 'product_affiliate' check(commission_type in ('product_affiliate','lifetime_referral')),
 add column member_referral_id uuid references public.affiliate_member_referrals(id) on delete restrict;
alter table public.affiliate_order_attributions drop constraint affiliate_order_attributions_order_id_key;
alter table public.affiliate_order_attributions add constraint affiliate_one_source_per_order unique(order_id,commission_type);
alter table public.affiliate_order_attributions drop constraint affiliate_order_attributions_attribution_model_check;
alter table public.affiliate_order_attributions add constraint affiliate_attribution_model_check
 check((commission_type='product_affiliate' and attribution_model='last_eligible_click' and member_referral_id is null)
    or (commission_type='lifetime_referral' and attribution_model='permanent_member_referral' and member_referral_id is not null));
create unique index affiliate_one_commission_per_item on public.affiliate_order_lines(order_item_id);
create unique index affiliate_one_accrual_per_line on public.affiliate_commission_ledger(order_line_id) where transaction_type='accrual';
create unique index affiliate_one_confirmation_per_line on public.affiliate_commission_ledger(order_line_id) where transaction_type='confirmation';

-- The existing policy gate applies to new product activity. A lifetime contract
-- remains snapshottable during a program/country/payout pause; payment stays
-- subject to the existing account, risk and independent finance approvals.
do $$declare s text;begin
 s:=pg_get_functiondef('public.guard_affiliate_policy_boundary()'::regprocedure);
 s:=replace(s,'elsif tg_table_name=''affiliate_order_attributions'' then partner:=new.partner_id;',
  'elsif tg_table_name=''affiliate_order_attributions'' then if new.commission_type=''lifetime_referral'' then return new;end if; partner:=new.partner_id;');
 execute s;
end $$;

create function public.guard_affiliate_lifetime_snapshot() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.affiliate_member_referrals%rowtype;a public.affiliate_order_attributions%rowtype;expected_partner uuid;
begin
 if tg_table_name='affiliate_order_attributions' then
  if new.commission_type='lifetime_referral' then
   select r0.* into r from public.affiliate_member_referrals r0 join public.orders o on o.member_id=r0.member_id and o.id=new.order_id;
   if r.id is null or r.id is distinct from new.member_referral_id or r.partner_id is distinct from new.partner_id
    or r.source_link_id is distinct from new.link_id or r.policy_version is distinct from new.policy_version then raise exception 'INVALID_LIFETIME_CONTRACT_SNAPSHOT';end if;
  end if;
 elsif tg_table_name='affiliate_order_lines' then
  select * into strict a from public.affiliate_order_attributions where id=new.attribution_id;
  if not exists(select 1 from public.order_items where id=new.order_item_id and order_id=a.order_id) then raise exception 'AFFILIATE_ITEM_ORDER_MISMATCH';end if;
  if a.commission_type='lifetime_referral' and (new.direct_rate_bps<>100 or new.indirect_rate_bps<>0 or new.policy_version<>a.policy_version) then raise exception 'LIFETIME_RATE_LOCKED';end if;
 else
  if new.order_line_id is not null then
   select a0.partner_id into expected_partner from public.affiliate_order_lines l join public.affiliate_order_attributions a0 on a0.id=l.attribution_id where l.id=new.order_line_id;
   if new.partner_id is distinct from expected_partner then raise exception 'AFFILIATE_LEDGER_OWNER_MISMATCH';end if;
  end if;
 end if;
 return new;
end $$;
create trigger affiliate_lifetime_snapshot_guard before insert on public.affiliate_order_attributions for each row execute function public.guard_affiliate_lifetime_snapshot();
create trigger affiliate_line_source_guard before insert on public.affiliate_order_lines for each row execute function public.guard_affiliate_lifetime_snapshot();
create trigger affiliate_ledger_owner_guard before insert on public.affiliate_commission_ledger for each row execute function public.guard_affiliate_lifetime_snapshot();
revoke all on function public.guard_affiliate_lifetime_snapshot() from public,anon,authenticated,service_role;

-- Preserve the existing order engine and product attribution rather than
-- duplicating pricing, stock, payment, shipment or refund logic.
alter function public.place_order(jsonb,jsonb,text,text,text,text,numeric,text) rename to _affiliate_base_place_order;
alter function public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) rename to _affiliate_product_place_order;
do $$declare s text;begin
 s:=pg_get_functiondef('public._affiliate_product_place_order(jsonb,jsonb,text,text,text,text,numeric,text,text)'::regprocedure);
 if position('result := public.place_order(' in s)=0 or position('on conflict(order_id) do nothing' in s)=0 then raise exception 'AFFILIATE_ORDER_FUNCTION_DRIFT';end if;
 s:=replace(s,'result := public.place_order(','result := public._affiliate_base_place_order(');
 s:=replace(s,'on conflict(order_id) do nothing','on conflict(order_id,commission_type) do nothing');
 execute s;
end $$;
revoke all on function public._affiliate_base_place_order(jsonb,jsonb,text,text,text,text,numeric,text),public._affiliate_product_place_order(jsonb,jsonb,text,text,text,text,numeric,text,text) from public,anon,authenticated,service_role;

create function public.place_order_with_affiliate(
 p_items jsonb,p_shipping jsonb,p_payment_method text default 'bank_transfer',p_po_number text default null,
 p_notes text default null,p_charge_currency text default null,p_fx_rate numeric default null,
 p_idempotency_key text default null,p_session_token_hash text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;o public.orders%rowtype;r public.affiliate_member_referrals%rowtype;attribution uuid;item record;net numeric;rule public.affiliate_product_rules%rowtype;conflicts integer;
begin
 result:=public._affiliate_product_place_order(p_items,p_shipping,p_payment_method,p_po_number,p_notes,p_charge_currency,p_fx_rate,p_idempotency_key,p_session_token_hash);
 if coalesce((result->>'reused')::boolean,false) then
  if exists(select 1 from public.affiliate_order_attributions where order_id=result->>'order_id') then
   insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
   values(auth.uid(),'affiliate_order_retry_deduplicated','order',result->>'order_id','Existing immutable attribution reused; no extra commission created',jsonb_build_object('reused',true));
  end if;
  return result;
 end if;
 select * into strict o from public.orders where id=result->>'order_id' for update;
 if o.charge_currency<>'JPY' or o.payment_status<>'unpaid' then return result;end if;
 select * into r from public.affiliate_member_referrals where member_id=o.member_id;
 if r.id is null then return result;end if;
 -- Never replace a failed product decision with a fallback at today's policy.
 if exists(select 1 from public.affiliate_outbox where aggregate_id=o.id and event_type='order_attribution_recovery') then return result;end if;
 if exists(select 1 from public.affiliate_accounts a join public.members m on m.id=o.member_id where a.id=r.partner_id and a.auth_user_id=m.auth_id) then return result;end if;
 for item in select oi.* from public.order_items oi where oi.order_id=o.id order by oi.id loop
  if exists(select 1 from public.affiliate_order_lines where order_item_id=item.id) then continue;end if;
  select * into rule from public.affiliate_product_rules p where p.product_id=(item.product_snapshot->>'id')::bigint
   and p.valid_from<=o.created_at and (p.valid_until is null or p.valid_until>o.created_at) order by p.valid_from desc,p.id desc limit 1;
  if not found or not rule.eligible then continue;end if;
  net:=coalesce(nullif(item.set_option->>'wholesalePrice','')::numeric,nullif(item.product_snapshot->>'wholesalePrice','')::numeric)*item.quantity;
  if net is null or net<0 or net<>trunc(net) or net>9000000000000000 then raise exception 'UNTRUSTED_ORDER_LINE_BASIS';end if;
  if attribution is null then
   insert into public.affiliate_order_attributions(order_id,partner_id,link_id,policy_version,attribution_model,attribution_window_hours,currency,reason,commission_type,member_referral_id)
   values(o.id,r.partner_id,r.source_link_id,r.policy_version,'permanent_member_referral',24,'JPY','No eligible product attribution for this order item; lifetime direct referral','lifetime_referral',r.id)
   returning id into attribution;
  end if;
  insert into public.affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,indirect_rate_bps,policy_version,currency)
  values(attribution,item.id,(item.product_snapshot->>'id')::bigint,net::bigint,r.rate_bps,0,r.policy_version,'JPY');
 end loop;
 select count(*) into conflicts from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=o.id and a.commission_type='product_affiliate';
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'lifetime_attribution_resolved','order',o.id,'Product attribution first; one commission per economic item',jsonb_build_object('member_referral_id',r.id,'product_priority_items',conflicts,'lifetime_attribution_id',attribution));
 return result||jsonb_build_object('lifetime_attributed',attribution is not null);
end $$;
create function public.place_order(
 p_items jsonb,p_shipping jsonb,p_payment_method text default 'bank_transfer',p_po_number text default null,
 p_notes text default null,p_charge_currency text default null,p_fx_rate numeric default null,p_idempotency_key text default null
) returns jsonb language sql security definer set search_path=public,pg_temp as $$
 select public.place_order_with_affiliate(p_items,p_shipping,p_payment_method,p_po_number,p_notes,p_charge_currency,p_fx_rate,p_idempotency_key,null)
$$;
revoke all on function public.place_order(jsonb,jsonb,text,text,text,text,numeric,text),public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) from public,anon;
grant execute on function public.place_order(jsonb,jsonb,text,text,text,text,numeric,text),public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text) to authenticated;

-- A verified legal-business identity match is a review signal, not an automatic
-- account rejection. No IP, address, fingerprint or extra personal data is used.
create function public.review_affiliate_business_identity() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.affiliate_member_referrals%rowtype;other uuid;
begin
 if new.application_state<>'submitted' or nullif(new.business_number,'') is null then return new;end if;
 select * into r from public.affiliate_member_referrals where member_id=new.id;
 if r.id is null then return new;end if;
 select m.id into other from public.members m where m.id<>new.id and m.business_country=new.business_country
  and upper(regexp_replace(m.business_number,'[^[:alnum:]]','','g'))=upper(regexp_replace(new.business_number,'[^[:alnum:]]','','g'))
  and (exists(select 1 from public.affiliate_member_referrals where member_id=m.id)
    or exists(select 1 from public.affiliate_accounts where id=r.partner_id and auth_user_id=m.auth_id)) limit 1;
 if other is not null then
  insert into public.affiliate_risk_flags(partner_id,severity,reason_code,evidence,source_event)
  values(r.partner_id,'high','lifetime_business_identity_review',jsonb_build_object('referral_id',r.id,'matched_member_id',other),'lifetime-business:'||r.id)
  on conflict(source_event) where source_event is not null do nothing;
 end if;
 return new;
end $$;
create trigger affiliate_business_identity_review after update of application_state,business_number,business_country on public.members for each row execute function public.review_affiliate_business_identity();
revoke all on function public.review_affiliate_business_identity() from public,anon,authenticated,service_role;
commit;
