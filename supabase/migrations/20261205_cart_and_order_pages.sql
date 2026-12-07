begin;
create table public.cart_add_requests (
 member_id uuid not null references public.members(id) on delete cascade,
 request_id uuid not null, payload jsonb not null, created_at timestamptz not null default now(),
 primary key(member_id,request_id)
);
alter table public.cart_add_requests enable row level security;
revoke all on public.cart_add_requests from public,anon,authenticated;

create function public._cart_result(owner_id uuid) returns jsonb language sql stable set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('product_snapshot',c.product_snapshot,'quantity',c.quantity,'set_option',c.set_option) order by c.updated_at,c.product_id,c.set_option_id),'[]') from public.cart_items c where c.member_id=owner_id
$$;
revoke all on function public._cart_result(uuid) from public,anon,authenticated;
create function public.add_cart_batch(p_key uuid,p_items jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare buyer uuid; prior jsonb; line jsonb; prod public.products; choice jsonb; option_id text; qty integer;
begin
 select id into buyer from public.members where auth_id=auth.uid() and status='approved' for update;
 if buyer is null then raise exception 'APPROVED_MEMBER_REQUIRED' using errcode='42501'; end if;
 if octet_length(p_items::text)>80000 or p_key is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then raise exception 'INVALID_CART_BATCH';end if;
 select payload into prior from public.cart_add_requests where member_id=buyer and request_id=p_key;
 if found then
  if prior<>p_items then raise exception 'CART_REQUEST_CONFLICT'; end if;
  return public._cart_result(buyer);
 end if;
 for line in select value from jsonb_array_elements(p_items) order by (value->>'product_id')::bigint,value->>'set_option_id' loop
  if jsonb_typeof(line)<>'object' or (line-'product_id'-'set_option_id'-'quantity')<>'{}' then raise exception 'INVALID_CART_LINE';end if;
  select * into prod from public.products where id=(line->>'product_id')::bigint and status='active' for share;
  if not found or 'quote-only'=any(prod.tags) then raise exception 'PRODUCT_UNAVAILABLE';end if;
  qty:=(line->>'quantity')::integer; option_id:=coalesce(line->>'set_option_id','');choice:=null;
  if qty is null or qty not between 1 and 10000 then raise exception 'INVALID_QUANTITY';end if;
  if option_id<>'' then
   select opt-'sourcePrice' into choice from jsonb_array_elements(prod.set_options) opt where opt->>'id'=option_id;
   if choice is null or coalesce((choice->>'unitsPerSet')::int,0)<1 then raise exception 'INVALID_CART_OPTION';end if;
  elsif jsonb_array_length(coalesce(prod.set_options,'[]'))>0 then raise exception 'CART_OPTION_REQUIRED';end if;
  if coalesce((choice->>'wholesalePrice')::numeric,prod.wholesale_price,0)<=0 then raise exception 'INVALID_PRICE';end if;
  insert into public.cart_items as c(member_id,product_id,set_option_id,quantity,set_option,product_snapshot)
  values(buyer,prod.id,option_id,qty,choice, public.catalog_detail_json(prod,true)||'{"catalog_schema":1}'::jsonb)
  on conflict(member_id,product_id,set_option_id) do update set quantity=c.quantity+excluded.quantity,
   product_snapshot=excluded.product_snapshot,set_option=excluded.set_option,updated_at=now();
 end loop;
 -- Validate the resulting cart across all lines sharing a physical pool or online allowance.
 if exists (
  with requested as (select distinct (x->>'product_id')::bigint id from jsonb_array_elements(p_items) x),
  lines as (
   select p.id,p.stock,c.quantity,coalesce((opt->>'unitsPerSet')::int,1) pack,
    coalesce(pol.option_key,'') pool,pol.order_policy,pol.available_units,pol.online_limit,pol.valid_until,
    c.set_option_id<>'' and (opt is null or opt->>'unitsPerSet' is distinct from c.set_option->>'unitsPerSet') invalid
   from requested join public.products p using(id) join public.cart_items c on c.product_id=p.id and c.member_id=buyer
   left join lateral (select value opt from jsonb_array_elements(p.set_options) where value->>'id'=c.set_option_id limit 1) o on true
   left join lateral (select * from public.product_supply_policies where product_id=p.id and option_key in ('',c.set_option_id) order by option_key desc limit 1) pol on true
  ) select from lines group by id,pool,stock,order_policy,available_units,online_limit,valid_until
   having bool_or(invalid) or valid_until<=now() or sum(quantity::bigint*pack)>case
    when order_policy is null then coalesce(stock,0) when order_policy='conditional' then online_limit
    when order_policy='immediate' then least(available_units,online_limit) else 0 end
 ) then raise exception 'CART_SUPPLY_LIMIT';end if;
 insert into public.cart_add_requests(member_id,request_id,payload) values(buyer,p_key,p_items);
 return public._cart_result(buyer);
end$$;

create index orders_member_cursor on public.orders(member_id,coalesce(created_at,'-infinity'::timestamptz) desc,id desc);
create function public.member_order_page(p_search text default '',p_status text default 'all',p_from date default null,p_to date default null,
 p_before timestamptz default null,p_id text default null,p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare buyer uuid; q text:=lower(trim(coalesce(p_search,''))); size integer:=least(greatest(coalesce(p_limit,20),1),50); result jsonb;
begin
 select id into buyer from public.members where auth_id=auth.uid();
 if buyer is null then raise exception 'APPROVED_MEMBER_REQUIRED' using errcode='42501';end if;
 if length(q)>200 or (p_before is null)<>(p_id is null) or p_to<p_from then raise exception 'INVALID_ORDER_QUERY';end if;
 with hits as materialized (
  select o.*,coalesce(o.created_at,'-infinity'::timestamptz) as cursor_time from public.orders o where o.member_id=buyer and (p_before is null or (coalesce(o.created_at,'-infinity'::timestamptz),o.id)<(p_before,p_id))
  and (p_from is null or o.date>=p_from) and (p_to is null or o.date<=p_to)
  and (p_status='all' or o.status=p_status or (p_status='active' and o.status in ('pending','processing','shipped')) or (p_status='unpaid' and o.payment_status='unpaid' and o.status<>'cancelled'))
  and (q='' or strpos(lower(concat_ws(' ',o.id,o.po_number,o.tracking_number)),q)>0 or exists(select from public.order_items i where i.order_id=o.id
   and strpos(lower(concat_ws(' ',i.product_snapshot->>'name',i.product_snapshot->>'nameEn',i.product_snapshot->>'nameI18n')),q)>0))
  order by cursor_time desc,o.id desc limit size+1),
 page as (select * from hits order by cursor_time desc,id desc limit size)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('order_items',coalesce((select jsonb_agg(to_jsonb(i)||jsonb_build_object('supply_confirmation',case when a.order_item_id is not null then
   jsonb_build_object('state',a.state,'confirmed',a.confirmed_units,'requested',a.units) end) order by i.id)
   from public.order_items i left join public.order_supply_allocations a on a.order_item_id=i.id where i.order_id=p.id),'[]')) order by p.cursor_time desc,p.id desc) from page p),'[]'),
 'more',(select count(*)>size from hits),'counts',(select jsonb_build_object('all',count(*),'active',count(*) filter(where status in ('pending','processing','shipped')),'unpaid',count(*) filter(where status<>'cancelled' and payment_status='unpaid')) from public.orders where member_id=buyer)) into result;
 return result;
end$$;
-- The original offset-based executive-console RPC remains callable by existing releases.
create function public.admin_order_page(p_search text,p_filter text,p_from date,p_to date,p_before timestamptz,p_id text) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if length(p_search)>200 or (p_before is null)<>(p_id is null) or p_to<p_from then raise exception 'INVALID_ORDER_QUERY';end if;
 with filtered as materialized (
  select o.id,coalesce(o.created_at,'-infinity'::timestamptz) cursor_time from public.orders o
  where (p_from is null or o.date>=p_from) and (p_to is null or o.date<=p_to) and case when p_filter='all' then true when p_filter='shipping' then o.payment_status='paid' and o.status in ('pending','processing')
   when p_filter='wire' then o.payment_method='bank_transfer' and o.payment_status='unpaid' and o.status<>'cancelled'
   when p_filter='overdue_wire' then o.payment_method='bank_transfer' and o.payment_status='unpaid' and o.status<>'cancelled' and o.payment_due_at<now()
   when p_filter in ('paid','unpaid','failed','refunded') then o.payment_status=p_filter else o.status=p_filter end and
   (trim(p_search)='' or position(lower(trim(p_search)) in lower(o.id||' '||coalesce(o.member_name,'')||' '||coalesce(o.po_number,'')||' '||coalesce(o.tracking_number,'')))>0)
 ), page as (
  select * from filtered where p_before is null or (cursor_time,id)<(p_before,p_id)
  order by cursor_time desc,id desc limit 25)
 select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((select jsonb_agg(to_jsonb(o)||jsonb_build_object(
  'cursor_time',page.cursor_time,'order_items',coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from public.order_items i where i.order_id=o.id),'[]'))
  order by page.cursor_time desc,page.id desc) from page join public.orders o using(id)),'[]')) into result;
 return result;
end$$;
revoke all on function public.admin_order_page(text,text,date,date,timestamptz,text) from public,anon,authenticated;
grant execute on function public.admin_order_page(text,text,date,date,timestamptz,text) to authenticated;
revoke all on function public.member_order_page(text,text,date,date,timestamptz,text,integer),public.add_cart_batch(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.member_order_page(text,text,date,date,timestamptz,text,integer),public.add_cart_batch(uuid,jsonb) to authenticated;
commit;
