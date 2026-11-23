-- Local implementation, not applied to a connected database.
begin;
alter table public.orders
 add column if not exists paypal_creation_inflight boolean not null default false,
 add column if not exists paypal_creation_started_at timestamptz,
 add column if not exists paypal_create_request_hash text;
create or replace function public.paypal_creation_recovery_version() returns integer language sql immutable as $$select 1$$;
create or replace function public.begin_paypal_order_creation(p_order_id text,p_request_hash text,p_reused boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders;
begin
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if o.payment_provider is distinct from 'paypal' then raise exception 'PAYPAL_PAYMENT_METHOD_REQUIRED';end if;
 if o.status='cancelled' or o.payment_status='refunded' or o.payment_review_required then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 if p_request_hash is null or p_request_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_CHECKOUT_HASH';end if;
 if o.paypal_create_request_hash is null then
  -- A lost place_order response cannot attach a different payload to a legacy order.
  if p_reused then raise exception 'CHECKOUT_CREATION_REVIEW_REQUIRED';end if;
 elsif o.paypal_create_request_hash is distinct from p_request_hash then raise exception 'CHECKOUT_IDEMPOTENCY_CONFLICT';end if;
 if o.payment_status='paid' then return jsonb_build_object('already_paid',true);end if;
 if o.paypal_order_id is not null then return jsonb_build_object('paypal_order_id',o.paypal_order_id);end if;
 if o.paypal_creation_inflight and (o.paypal_creation_started_at is null or o.paypal_creation_started_at<=now()-interval '6 hours' or o.paypal_creation_started_at>now()) then raise exception 'CHECKOUT_CREATION_REVIEW_REQUIRED';end if;
 update public.orders set paypal_create_request_hash=p_request_hash,paypal_creation_inflight=true,
  paypal_creation_started_at=coalesce(paypal_creation_started_at,now()) where id=o.id;
 return jsonb_build_object('retry_allowed',true);
end$$;
-- A persisted binding resolves creation uncertainty; capture has its own guard.
create or replace function public.bind_paypal_order(p_order_id text,p_paypal_order_id text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders;
begin
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if o.payment_provider is distinct from 'paypal' then raise exception 'PAYPAL_PAYMENT_METHOD_REQUIRED';end if;
 if nullif(trim(p_paypal_order_id),'') is null then raise exception 'INVALID_PAYPAL_ORDER_ID';end if;
 if o.status='cancelled' or o.payment_status in('paid','refunded') then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 if o.paypal_order_id is not null and o.paypal_order_id<>p_paypal_order_id then raise exception 'PAYPAL_ORDER_MISMATCH';end if;
 update public.orders set paypal_order_id=p_paypal_order_id,paypal_creation_inflight=false where id=o.id;
end$$;
create or replace function public.guard_paypal_creation() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if current_user not in('postgres','supabase_admin','service_role') and
  (new.paypal_creation_inflight,new.paypal_creation_started_at,new.paypal_create_request_hash) is distinct from
  (old.paypal_creation_inflight,old.paypal_creation_started_at,old.paypal_create_request_hash) then raise exception 'SETTLEMENT_SERVICE_REQUIRED' using errcode='42501';end if;
 if old.paypal_creation_inflight and old.payment_status not in('paid','refunded') and new.status='cancelled' and new.status is distinct from old.status and new.payment_status<>'refunded' then raise exception 'PAYPAL_CREATION_OUTCOME_UNKNOWN';end if;
 return new;
end$$;
create trigger guard_paypal_creation before update on public.orders for each row execute function public.guard_paypal_creation();
revoke all on function public.paypal_creation_recovery_version(),public.begin_paypal_order_creation(text,text,boolean),public.guard_paypal_creation() from public,anon,authenticated;
grant execute on function public.paypal_creation_recovery_version(),public.begin_paypal_order_creation(text,text,boolean) to service_role;
revoke all on function public.bind_paypal_order(text,text) from public,anon,authenticated;
grant execute on function public.bind_paypal_order(text,text) to service_role;
commit;
