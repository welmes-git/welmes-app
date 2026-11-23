-- Commercial RFQ workflow. Review and apply separately; this file has NOT been applied to production.
-- auth.uid(), member approval and admin status are resolved inside each RPC.
-- No supplier cost/bank data is stored in buyer-readable RFQ/quotation rows.
create table if not exists public.commercial_rfqs (
 id uuid primary key default gen_random_uuid(),
 number text not null unique default ('RFQ-'||to_char(now(),'YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
 member_id uuid not null references public.members(id),
 request_key uuid not null,
 request_payload jsonb not null,
 buyer_snapshot jsonb not null,
 destination text not null check(destination ~ '^[A-Z]{2}$'),
 buyer_note text not null default '',
 lines jsonb not null check(jsonb_typeof(lines)='array' and jsonb_array_length(lines) between 1 and 100),
 status text not null default 'requested' check(status in('requested','under_review','quoted','accepted','declined')),
 current_revision integer not null default 0,
 created_at timestamptz not null default now(),
 unique(member_id,request_key)
);
create index if not exists commercial_rfqs_member_idx on public.commercial_rfqs(member_id,created_at desc);
create table if not exists public.commercial_quotations (
 id uuid primary key default gen_random_uuid(),
 rfq_id uuid not null references public.commercial_rfqs(id),
 revision integer not null check(revision>0),
 status text not null default 'draft' check(status in('draft','issued','superseded','accepted','declined')),
 lines jsonb not null,
 terms jsonb not null default '{}',
 subtotal bigint not null default 0 check(subtotal>=0),
 total bigint not null default 0 check(total>=0),
 expires_at timestamptz,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 issued_at timestamptz,
 accepted_at timestamptz,
 acceptance_snapshot jsonb,
 unique(rfq_id,revision)
);
create table if not exists public.commercial_rfq_events (
 id bigint generated always as identity primary key,
 rfq_id uuid not null references public.commercial_rfqs(id),
 quotation_id uuid references public.commercial_quotations(id),
 actor_id uuid not null,
 action text not null,
 created_at timestamptz not null default now()
);
alter table public.commercial_rfqs enable row level security;
alter table public.commercial_quotations enable row level security;
alter table public.commercial_rfq_events enable row level security;
create policy commercial_rfqs_read on public.commercial_rfqs for select to authenticated using(public.is_admin() or member_id in(select id from public.members where auth_id=auth.uid()));
create policy commercial_quotations_read on public.commercial_quotations for select to authenticated using(public.is_admin() or (status<>'draft' and rfq_id in(select id from public.commercial_rfqs where member_id in(select id from public.members where auth_id=auth.uid()))));
create policy commercial_rfq_events_read on public.commercial_rfq_events for select to authenticated using(public.is_admin());
revoke all on public.commercial_rfqs,public.commercial_quotations,public.commercial_rfq_events from anon,authenticated;
grant select on public.commercial_rfqs,public.commercial_quotations,public.commercial_rfq_events to authenticated;

-- Explicit, evidenced review of every commercial gate. Defaults remain pending.
create or replace function public._validate_commercial_quotation(p_lines jsonb,p_terms jsonb,p_expires timestamptz)
returns jsonb language plpgsql set search_path=public as $$
declare l jsonb; k text; subtotal bigint:=0; freight bigint; tax bigint; price numeric;
begin
 if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines)=0 then raise exception 'RFQ_EMPTY_LINES';end if;
 for l in select value from jsonb_array_elements(p_lines) loop
  price:=(l->>'unit_price')::numeric;
  if price is null or price<=0 or price<>trunc(price) or price>100000000 then raise exception 'RFQ_INVALID_JPY_PRICE';end if;
  if length(btrim(coalesce(l->>'supply_reference','')))<3 or upper(btrim(l->>'supply_reference')) in('UNKNOWN','PENDING','N/A') then raise exception 'RFQ_LINE_SUPPLY_UNCONFIRMED';end if;
  subtotal:=subtotal+price*(l->>'quantity')::integer;
 end loop;
 if p_terms->>'currency' is distinct from 'JPY' then raise exception 'RFQ_JPY_ONLY';end if;
 if p_terms->>'payment_method' is distinct from 'bank_transfer' then raise exception 'RFQ_PAYMENT_METHOD_UNCONFIRMED';end if;
 foreach k in array array['supply','freight','regulatory','tax','payment'] loop
  if p_terms#>>array['checks',k,'confirmed'] is distinct from 'true' or length(btrim(coalesce(p_terms#>>array['checks',k,'evidence'],'')))<3 or upper(btrim(p_terms#>>array['checks',k,'evidence'])) in('UNKNOWN','PENDING','N/A') then raise exception 'RFQ_TERMS_PENDING:%',k;end if;
 end loop;
 foreach k in array array['named_place','exporter','importer','payment_terms','lead_time','import_duties_responsibility','insurance_terms'] loop
  if length(btrim(coalesce(p_terms->>k,'')))<2 or upper(btrim(p_terms->>k)) in('UNKNOWN','PENDING','N/A') then raise exception 'RFQ_TERMS_PENDING:%',k;end if;
 end loop;
 if p_terms->>'incoterm' is null or p_terms->>'incoterm' not in('EXW','FCA','FAS','FOB','CFR','CIF','CPT','CIP','DAP','DPU','DDP') or p_terms->>'incoterm_version' is distinct from '2020' then raise exception 'RFQ_INVALID_INCOTERM';end if;
 if coalesce(p_terms->>'freight_amount','') !~ '^[0-9]+$' or coalesce(p_terms->>'tax_amount','') !~ '^[0-9]+$' then raise exception 'RFQ_INVALID_CHARGES';end if;
 freight:=(p_terms->>'freight_amount')::bigint;tax:=(p_terms->>'tax_amount')::bigint;
 if p_expires is null or p_expires<=now() then raise exception 'RFQ_EXPIRED';end if;
 if subtotal+freight+tax>2000000000 then raise exception 'RFQ_AMOUNT_TOO_LARGE';end if;
 return jsonb_build_object('subtotal',subtotal,'total',subtotal+freight+tax);
end;$$;
revoke all on function public._validate_commercial_quotation(jsonb,jsonb,timestamptz) from public,anon,authenticated;

create or replace function public.commercial_rfq_api(p_body jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
 actor public.members%rowtype;r public.commercial_rfqs%rowtype;q public.commercial_quotations%rowtype;
 product public.products%rowtype;line jsonb;prices jsonb; opt jsonb;lines jsonb:='[]';terms jsonb;priced jsonb; payload jsonb;
 action text:=p_body->>'action';staff boolean:=false;pid bigint;qty integer;units integer;option_id text;key uuid;rid uuid;revision integer; n integer:=0;
begin
 select * into actor from public.members where auth_id=auth.uid();
 if actor.id is null then raise exception 'RFQ_UNAUTHORIZED';end if;
 staff:=coalesce(actor.is_admin,false);
 if actor.status<>'approved' and not staff then raise exception 'RFQ_MEMBER_NOT_APPROVED';end if;
 if p_body is null or octet_length(p_body::text)>150000 then raise exception 'RFQ_INVALID_BODY';end if;
 if action='snapshot' then
  if coalesce((p_body->>'admin')::boolean,false) and not staff then raise exception 'RFQ_FORBIDDEN';end if;
  return jsonb_build_object('rfqs',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
   select cr.id,cr.number,cr.destination,cr.buyer_note,cr.buyer_snapshot,cr.lines,cr.status,cr.current_revision,cr.created_at,
    coalesce((select jsonb_agg(to_jsonb(cq) || jsonb_build_object('expired',cq.expires_at<=now()) order by cq.revision desc)
      from public.commercial_quotations cq where cq.rfq_id=cr.id and (coalesce((p_body->>'admin')::boolean,false) or cq.status<>'draft')),'[]') quotations
   from public.commercial_rfqs cr where ((coalesce((p_body->>'admin')::boolean,false) and staff) or cr.member_id=actor.id)
    and (nullif(p_body->>'rfq_id','') is null or cr.id=(p_body->>'rfq_id')::uuid)
   order by cr.created_at desc limit 100
  ) x),'[]'));
 end if;
 if action='request' then
  key:=(p_body->>'key')::uuid;if key is null then raise exception 'RFQ_KEY_REQUIRED';end if;
  payload:=jsonb_build_object('destination',upper(btrim(p_body->>'destination')),'note',left(coalesce(p_body->>'note',''),4000),'items',p_body->'items');
  -- Serialize retries before checking uniqueness; distinct buyers use distinct locks.
  perform pg_advisory_xact_lock(hashtextextended(actor.id::text||key::text,0));
  select * into r from public.commercial_rfqs where member_id=actor.id and request_key=key;
  if r.id is not null then
   if r.request_payload<>payload then raise exception 'RFQ_IDEMPOTENCY_CONFLICT';end if;
   return jsonb_build_object('rfq_id',r.id,'number',r.number,'reused',true);
  end if;
  if coalesce(payload->>'destination','') !~ '^[A-Z]{2}$' then raise exception 'RFQ_INVALID_DESTINATION';end if;
  if jsonb_typeof(p_body->'items') is distinct from 'array' then raise exception 'RFQ_INVALID_ITEMS';end if;
  if jsonb_array_length(p_body->'items') not between 1 and 100 then raise exception 'RFQ_INVALID_ITEMS';end if;
  for line in select value from jsonb_array_elements(p_body->'items') loop
   pid:=(line->>'product_id')::bigint;qty:=(line->>'quantity')::integer;option_id:=nullif(line->>'set_option_id','');
   if qty is null or qty not between 1 and 10000 then raise exception 'RFQ_INVALID_QUANTITY';end if;
   if exists(select 1 from jsonb_array_elements(lines) x where (x->>'product_id')::bigint=pid and coalesce(x->>'set_option_id','')=coalesce(option_id,'')) then raise exception 'RFQ_DUPLICATE_LINE';end if;
   select * into product from public.products where id=pid and status='active';
   if product.id is null then raise exception 'RFQ_PRODUCT_UNAVAILABLE';end if;
   opt:=null;units:=1;
   if option_id is not null then
    select value into opt from jsonb_array_elements(coalesce(product.set_options,'[]')) where value->>'id'=option_id;
    if opt is null then raise exception 'RFQ_OPTION_UNAVAILABLE';end if;
    units:=coalesce((opt->>'unitsPerSet')::integer,1);
   end if;
   if units<=0 or qty::bigint*units>1000000 then raise exception 'RFQ_INVALID_UNITS';end if;
   -- Only the approved public projection is snapshotted. Never to_jsonb(products).
   lines:=lines||jsonb_build_array(jsonb_build_object('product_id',pid,'quantity',qty,'set_option_id',option_id,'units_per_set',units,
    'product_snapshot',jsonb_build_object('id',pid,'name',product.name,'brand',product.brand,'image',product.image,'status',product.status),
    'set_option',case when opt is null then null else jsonb_build_object('id',option_id,'unitsPerSet',units,'description',opt->>'description') end));
  end loop;
  insert into public.commercial_rfqs(member_id,request_key,request_payload,buyer_snapshot,destination,buyer_note,lines)
  values(actor.id,key,payload,jsonb_build_object('company',actor.company_name,'email',actor.email),payload->>'destination',payload->>'note',lines) returning * into r;
  insert into public.commercial_rfq_events(rfq_id,actor_id,action) values(r.id,actor.id,'requested');
  return jsonb_build_object('rfq_id',r.id,'number',r.number);
 end if;
 rid:=(p_body->>'rfq_id')::uuid;
 select * into r from public.commercial_rfqs where id=rid for update;
 if r.id is null or (r.member_id<>actor.id and not staff) then raise exception 'RFQ_NOT_FOUND';end if;
 if action in('review','draft','issue') and not staff then raise exception 'RFQ_FORBIDDEN';end if;
 if action='review' then
  if r.status not in('requested','under_review') then raise exception 'RFQ_STATE_CONFLICT';end if;
  update public.commercial_rfqs set status='under_review' where id=r.id;
 elsif action='draft' then
  if r.status in('accepted','declined') then raise exception 'RFQ_STATE_CONFLICT';end if;
  -- A new revision cannot overwrite anything already sent to a buyer.
  if (p_body->>'expected_revision')::integer is distinct from r.current_revision then raise exception 'RFQ_REVISION_CONFLICT';end if;
  prices:=p_body->'prices';terms:=coalesce(p_body->'terms','{}');
  if jsonb_typeof(prices) is distinct from 'array' or jsonb_array_length(prices)<>jsonb_array_length(r.lines) then raise exception 'RFQ_LINE_MISMATCH';end if;
  lines:='[]';
  for line in select value from jsonb_array_elements(r.lines) loop
   priced:=prices->n;
   if (priced->>'product_id')::bigint is distinct from (line->>'product_id')::bigint or coalesce(priced->>'set_option_id','')<>coalesce(line->>'set_option_id','') then raise exception 'RFQ_LINE_MISMATCH';end if;
   if coalesce(priced->>'unit_price','') !~ '^[0-9]+$' then raise exception 'RFQ_INVALID_JPY_PRICE';end if;
   lines:=lines||jsonb_build_array(line||jsonb_build_object('unit_price',(priced->>'unit_price')::bigint,'supply_reference',left(coalesce(priced->>'supply_reference',''),2000)));
   n:=n+1;
  end loop;
  revision:=r.current_revision+1;
  insert into public.commercial_quotations(rfq_id,revision,lines,terms,expires_at,created_by)
  values(r.id,revision,lines,terms,nullif(p_body->>'expires_at','')::timestamptz,actor.id) returning * into q;
  update public.commercial_rfqs set current_revision=revision,status='under_review' where id=r.id;
 elsif action in('issue','accept','decline') then
  select * into q from public.commercial_quotations where id=(p_body->>'quotation_id')::uuid and rfq_id=r.id for update;
  if q.id is null then raise exception 'RFQ_NOT_FOUND';end if;
  if q.revision<>r.current_revision then raise exception 'RFQ_REVISION_CONFLICT';end if;
  if action='issue' then
   if q.status='issued' then return jsonb_build_object('quotation_id',q.id,'reused',true);end if;
   if q.status<>'draft' or r.status in('accepted','declined') then raise exception 'RFQ_STATE_CONFLICT';end if;
   priced:=public._validate_commercial_quotation(q.lines,q.terms,q.expires_at);
   update public.commercial_quotations set status='superseded' where rfq_id=r.id and status='issued';
   update public.commercial_quotations set status='issued',issued_at=now(),subtotal=(priced->>'subtotal')::bigint,total=(priced->>'total')::bigint where id=q.id;
   update public.commercial_rfqs set status='quoted' where id=r.id;
  else
   if r.member_id<>actor.id then raise exception 'RFQ_BUYER_ONLY';end if;
   if action='accept' and q.status='accepted' then return jsonb_build_object('quotation_id',q.id,'reused',true);end if;
   if q.status<>'issued' or r.status<>'quoted' then raise exception 'RFQ_STATE_CONFLICT';end if;
   priced:=public._validate_commercial_quotation(q.lines,q.terms,q.expires_at);
   if action='accept' then
    update public.commercial_quotations set status='accepted',accepted_at=now(),acceptance_snapshot=jsonb_build_object('rfq_id',r.id,'quotation_id',q.id,'revision',q.revision,'accepted_at',now(),'buyer_snapshot',r.buyer_snapshot,'destination',r.destination,'lines',q.lines,'terms',q.terms,'subtotal',q.subtotal,'total',q.total) where id=q.id;
    update public.commercial_rfqs set status='accepted' where id=r.id;
   else
    update public.commercial_quotations set status='declined' where id=q.id;
    update public.commercial_rfqs set status='declined' where id=r.id;
   end if;
  end if;
 else raise exception 'RFQ_INVALID_ACTION';end if;
 insert into public.commercial_rfq_events(rfq_id,quotation_id,actor_id,action) values(r.id,q.id,actor.id,action);
 return jsonb_build_object('rfq_id',r.id,'quotation_id',q.id,'revision',q.revision);
end;$$;
revoke all on function public.commercial_rfq_api(jsonb) from public,anon;
grant execute on function public.commercial_rfq_api(jsonb) to authenticated;

-- Immutable commercial record and an order reference. Existing checkout remains independent.
alter table public.orders add column if not exists rfq_quotation_id uuid unique references public.commercial_quotations(id),add column if not exists rfq_acceptance jsonb;
alter table public.orders drop constraint if exists orders_incoterms_check;
alter table public.orders add constraint orders_incoterms_check check(incoterms is null or incoterms in('EXW','FCA','FAS','FOB','CFR','CIF','CPT','CIP','DAP','DPU','DDP'));
create or replace function public._guard_commercial_snapshot() returns trigger language plpgsql as $$
begin
 if tg_table_name='commercial_quotations' then
  if old.status<>'draft' and (new.lines,new.terms,new.expires_at,new.revision,new.rfq_id,new.subtotal,new.total) is distinct from (old.lines,old.terms,old.expires_at,old.revision,old.rfq_id,old.subtotal,old.total) then raise exception 'RFQ_ISSUED_IMMUTABLE';end if;
  if old.status='accepted' and to_jsonb(new) is distinct from to_jsonb(old) then raise exception 'RFQ_ACCEPTED_IMMUTABLE';end if;
 else
  if old.rfq_acceptance is not null and (new.rfq_acceptance,new.rfq_quotation_id,new.subtotal,new.vat,new.shipping_fee,new.total,new.charge_currency,new.charge_amount,new.shipping_address) is distinct from (old.rfq_acceptance,old.rfq_quotation_id,old.subtotal,old.vat,old.shipping_fee,old.total,old.charge_currency,old.charge_amount,old.shipping_address) then raise exception 'RFQ_ORDER_IMMUTABLE';end if;
 end if;
 return new;
end;$$;
create trigger commercial_quotation_snapshot_guard before update on public.commercial_quotations for each row execute function public._guard_commercial_snapshot();
create trigger commercial_order_snapshot_guard before update on public.orders for each row execute function public._guard_commercial_snapshot();
revoke all on function public._guard_commercial_snapshot() from public,anon,authenticated;

create or replace function public.convert_commercial_rfq(p_quotation_id uuid,p_shipping jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare actor public.members%rowtype;r public.commercial_rfqs%rowtype;q public.commercial_quotations%rowtype;p public.products%rowtype;
 line jsonb;opt jsonb;snapshot jsonb;oid text;existing text;required text;units integer;priced jsonb;
begin
 select * into actor from public.members where auth_id=auth.uid();
 if actor.id is null or actor.status<>'approved' then raise exception 'RFQ_MEMBER_NOT_APPROVED';end if;
 -- Always take RFQ then quotation locks in the same order as accept/revise.
 select cr.* into r from public.commercial_rfqs cr join public.commercial_quotations cq on cq.rfq_id=cr.id where cq.id=p_quotation_id for update of cr;
 if r.id is null or r.member_id<>actor.id then raise exception 'RFQ_NOT_FOUND';end if;
 select * into q from public.commercial_quotations where id=p_quotation_id for update;
 select id into existing from public.orders where rfq_quotation_id=q.id;
 if existing is not null then return jsonb_build_object('order_id',existing,'reused',true);end if;
 if q.status<>'accepted' or r.status<>'accepted' or q.revision<>r.current_revision or q.acceptance_snapshot is null then raise exception 'RFQ_NOT_ACCEPTED';end if;
 priced:=public._validate_commercial_quotation(q.lines,q.terms,q.expires_at);
 if (priced->>'subtotal')::bigint<>q.subtotal or (priced->>'total')::bigint<>q.total then raise exception 'RFQ_AMOUNT_MISMATCH';end if;
 if p_shipping->>'countryCode' is distinct from r.destination then raise exception 'RFQ_DESTINATION_MISMATCH';end if;
 foreach required in array array['recipient','phone','addressLine1','city','zipCode','country'] loop
  if length(btrim(coalesce(p_shipping->>required,'')))=0 then raise exception 'RFQ_INVALID_SHIPPING:%',required;end if;
 end loop;
 if octet_length(p_shipping::text)>15000 then raise exception 'RFQ_INVALID_SHIPPING';end if;
 -- Ordered row locks also handle two variants consuming the same physical stock.
 perform id from public.products where id in(select (value->>'product_id')::bigint from jsonb_array_elements(q.lines)) order by id for update;
 for line in select value from jsonb_array_elements(q.lines) loop
  select * into p from public.products where id=(line->>'product_id')::bigint;
  if p.id is null or p.status<>'active' then raise exception 'RFQ_PRODUCT_UNAVAILABLE';end if;
  opt:=null;units:=1;
  if nullif(line->>'set_option_id','') is not null then
   select value into opt from jsonb_array_elements(coalesce(p.set_options,'[]')) where value->>'id'=line->>'set_option_id';
   if opt is null then raise exception 'RFQ_OPTION_UNAVAILABLE';end if;
   units:=coalesce((opt->>'unitsPerSet')::integer,1);
  end if;
  if units is distinct from (line->>'units_per_set')::integer then raise exception 'RFQ_OPTION_CHANGED';end if;
  units:=units*(line->>'quantity')::integer;
  if p.stock is null or p.stock<units then raise exception 'RFQ_INSUFFICIENT_STOCK';end if;
  update public.products set stock=stock-units where id=p.id;
 end loop;
 oid:='ORD-'||to_char(now(),'YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.orders(id,member_id,member_name,subtotal,vat,total,status,date,notes,shipping_address,payment_method,payment_status,payment_provider,charge_currency,charge_amount,fx_rate,shipping_fee,incoterms,ship_to_country,rfq_quotation_id,rfq_acceptance)
 values(oid,actor.id,r.buyer_snapshot->>'company',q.subtotal,(q.terms->>'tax_amount')::integer,q.total,'pending',current_date,'Accepted quotation '||r.number||' revision '||q.revision,p_shipping,'bank_transfer','unpaid','bank','JPY',q.total,1,(q.terms->>'freight_amount')::integer,q.terms->>'incoterm',r.destination,q.id,q.acceptance_snapshot);
 for line in select value from jsonb_array_elements(q.lines) loop
  snapshot:=line->'product_snapshot'||jsonb_build_object('wholesalePrice',(line->>'unit_price')::integer);
  opt:=case when line->'set_option'='null'::jsonb then null else line->'set_option'||jsonb_build_object('wholesalePrice',(line->>'unit_price')::integer) end;
  insert into public.order_items(order_id,product_snapshot,quantity,set_option) values(oid,snapshot,(line->>'quantity')::integer,opt);
 end loop;
 insert into public.commercial_rfq_events(rfq_id,quotation_id,actor_id,action) values(r.id,q.id,actor.id,'order_created');
 return jsonb_build_object('order_id',oid,'subtotal',q.subtotal,'vat',(q.terms->>'tax_amount')::integer,'shipping_fee',(q.terms->>'freight_amount')::integer,'total',q.total,'charge_currency','JPY','charge_amount',q.total);
end;$$;
revoke all on function public.convert_commercial_rfq(uuid,jsonb) from public,anon;
grant execute on function public.convert_commercial_rfq(uuid,jsonb) to authenticated;
