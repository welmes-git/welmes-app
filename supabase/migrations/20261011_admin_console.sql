begin;
create index if not exists orders_console_paid_day_idx on public.orders ((coalesce((paid_at at time zone 'Asia/Tokyo')::date,date))) where payment_status='paid' and status<>'cancelled' and total>0;
create or replace function public.admin_console_snapshot(p_days integer default 30) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Tokyo')::date; first_day date; result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 if p_days not in (7,30,90) then raise exception 'INVALID_PERIOD'; end if;
 first_day:=today-p_days+1;
 with paid as (
  select o.*,coalesce((o.paid_at at time zone 'Asia/Tokyo')::date,o.date::date) as payment_day from public.orders o
  where o.payment_status='paid' and o.status<>'cancelled' and o.total>0 and coalesce((o.paid_at at time zone 'Asia/Tokyo')::date,o.date::date) between first_day-p_days and today
 ), current_paid as (select * from paid where payment_day between first_day and today), previous_paid as (select * from paid where payment_day between first_day-p_days and first_day-1),
 daily as (select d::date as day,coalesce(sum(o.total),0) as total,count(o.id) as orders from generate_series(first_day::timestamp,today::timestamp,interval '1 day') d left join current_paid o on o.payment_day=d::date group by d order by d),
 customers as (select member_id as id,max(member_name) as name,sum(total) as total,count(*) as orders from current_paid group by member_id order by sum(total) desc,member_id limit 5),
 catalogue as (select p.*,public.growth_product_blockers(p) as blockers from public.products p where p.status='active')
 select jsonb_build_object('generated_at',now(),'days',p_days,'start',first_day,'end',today,
 'paid_total',(select coalesce(sum(total),0) from current_paid),'previous_paid_total',(select coalesce(sum(total),0) from previous_paid),
 'paid_orders',(select count(*) from current_paid),'previous_paid_orders',(select count(*) from previous_paid),'buyers',(select count(distinct member_id) from current_paid),'average_order',(select coalesce(avg(total),0) from current_paid),
 'daily',(select coalesce(jsonb_agg(to_jsonb(daily)),'[]') from daily),'customers',(select coalesce(jsonb_agg(to_jsonb(customers)),'[]') from customers),
 'queues',jsonb_build_object(
 'reviews',(select count(*) from public.members where status='pending' and application_state='submitted' and not is_admin),
 'drafts',(select count(*) from public.members where status='pending' and coalesce(application_state,'draft')='draft' and not is_admin),
 'changes',(select count(*) from public.members where status='pending' and application_state='changes_requested' and not is_admin),
 'wire',(select count(*) from public.orders where payment_method='bank_transfer' and payment_status='unpaid' and status<>'cancelled'),
 'overdue_wire',(select count(*) from public.orders where payment_method='bank_transfer' and payment_status='unpaid' and status<>'cancelled' and payment_due_at<now()),
 'shipping',(select count(*) from public.orders where payment_status='paid' and status in ('pending','processing')),
 'failed_payments',(select count(*) from public.orders where payment_status='failed' and status<>'cancelled'),
 'support',(select count(*) from public.support_rooms where status='open' and unread_admin>0),
 'mail',(select count(*) from public.member_mail_outbox where status='failed'),
 'supplier_changes',(select count(*) from public.sd_product_changes where acknowledged=false)),
 'catalogue',(select jsonb_build_object('total',(select count(*) from public.products),'active',count(*),'ready_active',count(*) filter(where status='active' and cardinality(blockers)=0),'blocked_active',count(*) filter(where status='active' and cardinality(blockers)>0),'published',count(*) filter(where status='active' and name_en_status in ('auto_approved','human_approved') and nullif(seo_slug,'') is not null and nullif(name_en,'') is not null and not public.contains_japanese(name_en))) from catalogue),
 'members',(select jsonb_build_object('total',count(*),'approved',count(*) filter(where status='approved'),'rejected',count(*) filter(where status='rejected')) from public.members where not is_admin)) into result;
 return result;
end $$;

create or replace function public.admin_console_page(p_kind text,p_offset integer default 0,p_limit integer default 25,p_filter text default 'all',p_search text default '') returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 if length(coalesce(p_search,''))>200 then raise exception 'QUERY_TOO_LONG'; end if;
 if p_kind='members' then
  if p_filter not in ('all','pending','approved','rejected','submitted','draft','changes_requested') then raise exception 'INVALID_FILTER'; end if;
  with filtered as (select m.* from public.members m where not m.is_admin and
   (p_filter='all' or (p_filter in ('pending','approved','rejected') and m.status=p_filter) or (m.status='pending' and coalesce(m.application_state,'draft')=p_filter)) and
   (trim(p_search)='' or position(lower(trim(p_search)) in lower(coalesce(m.company_name,'')||' '||coalesce(m.email,'')||' '||coalesce(m.business_number,'')||' '||coalesce(m.representative,'')||' '||coalesce(m.business_country,'')||' '||m.id::text))>0)),
   page as (select * from filtered order by created_at desc,id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))
  select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]')) into result;
 elsif p_kind='orders' then
  if p_filter not in ('all','pending','processing','shipped','completed','cancelled','paid','unpaid','failed','refunded','shipping','wire','overdue_wire') then raise exception 'INVALID_FILTER'; end if;
  with filtered as (select o.* from public.orders o where
   case when p_filter='all' then true when p_filter='shipping' then o.payment_status='paid' and o.status in ('pending','processing')
   when p_filter='wire' then o.payment_method='bank_transfer' and o.payment_status='unpaid' and o.status<>'cancelled'
   when p_filter='overdue_wire' then o.payment_method='bank_transfer' and o.payment_status='unpaid' and o.status<>'cancelled' and o.payment_due_at<now()
   when p_filter in ('paid','unpaid','failed','refunded') then o.payment_status=p_filter else o.status=p_filter end and
   (trim(p_search)='' or position(lower(trim(p_search)) in lower(o.id||' '||coalesce(o.member_name,'')||' '||coalesce(o.po_number,'')||' '||coalesce(o.tracking_number,'')))>0)),
   page as (select * from filtered order by created_at desc,id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))
  select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((select jsonb_agg(to_jsonb(page)||jsonb_build_object('order_items',coalesce((select jsonb_agg(to_jsonb(oi)) from public.order_items oi where oi.order_id=page.id),'[]'))) from page),'[]')) into result;
 else raise exception 'INVALID_KIND'; end if;
 return result;
end $$;
revoke all on function public.admin_console_snapshot(integer),public.admin_console_page(text,integer,integer,text,text) from public,anon;
grant execute on function public.admin_console_snapshot(integer),public.admin_console_page(text,integer,integer,text,text) to authenticated;

create table if not exists public.admin_order_events(id bigint generated always as identity primary key,order_id text references public.orders(id) on delete set null,actor_id uuid,previous_status text not null,next_status text not null,tracking_carrier text,tracking_number text,created_at timestamptz not null default now());
alter table public.admin_order_events enable row level security;
revoke all on public.admin_order_events from anon,authenticated;
grant select on public.admin_order_events to authenticated;
drop policy if exists admin_order_events_read on public.admin_order_events;
create policy admin_order_events_read on public.admin_order_events for select to authenticated using(public.is_admin());
create or replace function public.admin_update_order(p_id text,p_status text,p_expected_status text,p_carrier text default null,p_tracking text default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare row public.orders; previous text;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select * into row from public.orders where id=p_id for update;
 if row.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if row.status is distinct from p_expected_status then raise exception 'ORDER_CHANGED_RELOAD';end if;
 previous:=row.status;
 if p_status not in ('processing','shipped','completed','cancelled') then raise exception 'INVALID_ORDER_STATUS';end if;
 if not ((row.status='pending' and p_status in ('processing','shipped','cancelled')) or (row.status='processing' and p_status in ('shipped','cancelled')) or (row.status='shipped' and p_status in ('shipped','completed'))) then raise exception 'INVALID_ORDER_TRANSITION';end if;
 if p_status in ('processing','shipped','completed') and row.payment_status is distinct from 'paid' then raise exception 'PAYMENT_REQUIRED';end if;
 if p_status='cancelled' then
  if row.payment_status in ('paid','refunded') then raise exception 'PAID_ORDER_REQUIRES_REFUND_REVIEW';end if;
  perform public.cancel_unpaid_order(p_id,'Cancelled by WELMES administrator');
 elsif p_status='shipped' then
  if nullif(trim(p_carrier),'') is null or nullif(trim(p_tracking),'') is null or length(p_tracking)>120 or length(p_carrier)>80 then raise exception 'TRACKING_REQUIRED';end if;
  update public.orders set status='shipped',tracking_carrier=trim(p_carrier),tracking_number=trim(p_tracking),tracking_shipped_at=now() where id=p_id;
 else update public.orders set status=p_status where id=p_id;end if;
 insert into public.admin_order_events(order_id,actor_id,previous_status,next_status,tracking_carrier,tracking_number) values(p_id,auth.uid(),previous,p_status,p_carrier,p_tracking);
 return jsonb_build_object('id',p_id,'status',p_status);
end $$;
revoke all on function public.admin_update_order(text,text,text,text,text) from public,anon;
grant execute on function public.admin_update_order(text,text,text,text,text) to authenticated;
commit;
