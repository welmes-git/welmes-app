-- Trade document records, created from an accepted RFQ order and issued only after manual evidence review.
-- NOT applied to production. A populated field is recorded evidence, not a legal classification guarantee.
create table if not exists public.commercial_trade_documents(
 id uuid primary key default gen_random_uuid(),order_id text not null references public.orders(id),
 kind text not null check(kind in('proforma','commercial_invoice','packing_list')),
 revision integer not null check(revision>0),status text not null default 'draft' check(status in('draft','issued')),
 document_number text not null,order_snapshot jsonb not null,data jsonb not null,
 created_by uuid not null,created_at timestamptz not null default now(),issued_by uuid,issued_at timestamptz,
 unique(order_id,kind,revision),unique(kind,document_number,revision)
);
alter table public.commercial_trade_documents enable row level security;
create policy commercial_trade_documents_read on public.commercial_trade_documents for select to authenticated using(public.is_admin() or (status='issued' and order_id in(select id from public.orders where member_id in(select id from public.members where auth_id=auth.uid()))));
revoke all on public.commercial_trade_documents from public,anon,authenticated;
grant select on public.commercial_trade_documents to authenticated;

create or replace function public._validate_trade_document(p_document public.commercial_trade_documents)
returns void language plpgsql set search_path=public as $$
declare d jsonb:=p_document.data;s jsonb:=p_document.order_snapshot;o jsonb;line jsonb;goods jsonb;field text;i integer:=0;net numeric;gross numeric;packages integer; subtotal bigint:=0; qty integer;
begin
 o:=s->'order';
 if o->'rfq_acceptance' is null or o->'rfq_acceptance'='null'::jsonb then raise exception 'TRADE_ACCEPTED_RFQ_REQUIRED';end if;
 if o->>'charge_currency' is distinct from 'JPY' then raise exception 'TRADE_CURRENCY_MISMATCH';end if;
 if coalesce(p_document.document_number,'') !~ '^[A-Za-z0-9][A-Za-z0-9._/-]{2,79}$' then raise exception 'TRADE_INVALID_DOCUMENT_NUMBER';end if;
 foreach field in array array['issue_date','shipment_reference','shipment_date'] loop
  if length(btrim(coalesce(d->>field,'')))<3 or upper(btrim(d->>field)) in('UNKNOWN','PENDING','N/A') then raise exception 'TRADE_FIELD_PENDING:%',field;end if;
 end loop;
 perform (d->>'issue_date')::date;perform (d->>'shipment_date')::date;
 foreach field in array array['legal_name','address','country_code','registration_number'] loop
  if length(btrim(coalesce(d#>>array['issuer',field],'')))<2 or upper(btrim(d#>>array['issuer',field])) in('UNKNOWN','PENDING','N/A') then raise exception 'TRADE_ISSUER_PENDING:%',field;end if;
 end loop;
 foreach field in array array['legal_name','address','country_code'] loop
  if length(btrim(coalesce(d#>>array['consignee',field],'')))<2 or upper(btrim(d#>>array['consignee',field])) in('UNKNOWN','PENDING','N/A') then raise exception 'TRADE_CONSIGNEE_PENDING:%',field;end if;
 end loop;
 if coalesce(d#>>'{issuer,country_code}','') !~ '^[A-Z]{2}$' then raise exception 'TRADE_ISSUER_COUNTRY_PENDING';end if;
 if d#>>'{issuer,legal_name}' is distinct from o#>>'{rfq_acceptance,terms,exporter}' or d#>>'{consignee,legal_name}' is distinct from o#>>'{rfq_acceptance,terms,importer}' then raise exception 'TRADE_PARTY_MISMATCH';end if;
 if d#>>'{consignee,country_code}' is distinct from o#>>'{shipping_address,countryCode}' then raise exception 'TRADE_DESTINATION_MISMATCH';end if;
 if d#>>'{review,confirmed}' is distinct from 'true' or length(btrim(coalesce(d#>>'{review,evidence}','')))<3 or upper(btrim(d#>>'{review,evidence}')) in('UNKNOWN','PENDING','N/A') then raise exception 'TRADE_REVIEW_PENDING';end if;
 if jsonb_typeof(d->'lines') is distinct from 'array' or jsonb_array_length(d->'lines')<>jsonb_array_length(s->'items') then raise exception 'TRADE_LINE_MISMATCH';end if;
 for goods in select value from jsonb_array_elements(s->'items') loop
  line:=d->'lines'->i;
  if (line->>'product_id')::bigint is distinct from (goods#>>'{product_snapshot,id}')::bigint or coalesce(line->>'set_option_id','')<>coalesce(goods#>>'{set_option,id}','') then raise exception 'TRADE_LINE_MISMATCH';end if;
  if coalesce(line->>'hs_code','') !~ '^[0-9]{6,12}$' then raise exception 'TRADE_HS_PENDING';end if;
  if coalesce(line->>'country_of_origin','') !~ '^[A-Z]{2}$' then raise exception 'TRADE_ORIGIN_PENDING';end if;
  foreach field in array array['classification_evidence','origin_evidence','weight_evidence','packaging_evidence'] loop
   if length(btrim(coalesce(line->>field,'')))<3 or upper(btrim(line->>field)) in('UNKNOWN','PENDING','N/A') then raise exception 'TRADE_LINE_EVIDENCE_PENDING:%',field;end if;
  end loop;
  if coalesce(line->>'net_weight_kg','') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(line->>'gross_weight_kg','') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(line->>'cartons','') !~ '^[0-9]+$' then raise exception 'TRADE_PACKAGING_PENDING';end if;
  net:=(line->>'net_weight_kg')::numeric;gross:=(line->>'gross_weight_kg')::numeric;packages:=(line->>'cartons')::integer;
  if net<=0 or gross<net or packages<=0 or net>1000000 or gross>1000000 or packages>100000 then raise exception 'TRADE_PACKAGING_INVALID';end if;
  qty:=(goods->>'quantity')::integer;
  subtotal:=subtotal+qty*coalesce((goods#>>'{set_option,wholesalePrice}')::bigint,(goods#>>'{product_snapshot,wholesalePrice}')::bigint);
  i:=i+1;
 end loop;
 if subtotal is distinct from (o->>'subtotal')::bigint or subtotal+(o->>'vat')::bigint+(o->>'shipping_fee')::bigint is distinct from (o->>'total')::bigint or (o->>'total')::numeric is distinct from (o->>'charge_amount')::numeric then raise exception 'TRADE_AMOUNT_MISMATCH';end if;
end;$$;
revoke all on function public._validate_trade_document(public.commercial_trade_documents) from public,anon,authenticated;

create or replace function public.commercial_trade_document_api(p_body jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare actor public.members%rowtype;o public.orders%rowtype;doc public.commercial_trade_documents%rowtype;action text:=p_body->>'action';snapshot jsonb;next_revision integer;requested_kind text;
begin
 select * into actor from public.members where auth_id=auth.uid();
 if actor.id is null or (actor.status<>'approved' and not coalesce(actor.is_admin,false)) then raise exception 'TRADE_UNAUTHORIZED';end if;
 if p_body is null or octet_length(p_body::text)>250000 then raise exception 'TRADE_INVALID_BODY';end if;
 if action='snapshot' then
  if coalesce((p_body->>'admin')::boolean,false) and not coalesce(actor.is_admin,false) then raise exception 'TRADE_FORBIDDEN';end if;
  return jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
   select d.* from public.commercial_trade_documents d join public.orders ro on ro.id=d.order_id
   where ((coalesce((p_body->>'admin')::boolean,false) and actor.is_admin) or (ro.member_id=actor.id and d.status='issued'))
    and (nullif(p_body->>'order_id','') is null or d.order_id=p_body->>'order_id')
    and (nullif(p_body->>'document_id','') is null or d.id=(p_body->>'document_id')::uuid)
   order by d.created_at desc limit 100
  ) x),'[]'));
 end if;
 if not coalesce(actor.is_admin,false) then raise exception 'TRADE_FORBIDDEN';end if;
 if action='draft' then
  select * into o from public.orders where id=p_body->>'order_id' for update;
  if o.id is null then raise exception 'TRADE_ORDER_NOT_FOUND';end if;
  if o.status='cancelled' then raise exception 'TRADE_ORDER_CANCELLED';end if;
  if o.rfq_acceptance is null then raise exception 'TRADE_ACCEPTED_RFQ_REQUIRED';end if;
  requested_kind:=p_body->>'kind';if requested_kind is null or requested_kind not in('proforma','commercial_invoice','packing_list') then raise exception 'TRADE_INVALID_KIND';end if;
  select coalesce(max(d.revision),0) into next_revision from public.commercial_trade_documents d where d.order_id=o.id and d.kind=requested_kind;
  if (p_body->>'expected_revision')::integer is distinct from next_revision then raise exception 'TRADE_REVISION_CONFLICT';end if;
  snapshot:=jsonb_build_object('order',jsonb_build_object('id',o.id,'date',o.date,'member_name',o.member_name,'subtotal',o.subtotal,'vat',o.vat,'shipping_fee',o.shipping_fee,'total',o.total,'charge_currency',o.charge_currency,'charge_amount',o.charge_amount,'shipping_address',o.shipping_address,'rfq_acceptance',o.rfq_acceptance),
   'items',(select coalesce(jsonb_agg(jsonb_build_object('product_snapshot',line->'product_snapshot'||jsonb_build_object('wholesalePrice',(line->>'unit_price')::bigint),'quantity',(line->>'quantity')::integer,'set_option',case when line->'set_option'='null'::jsonb then null else line->'set_option'||jsonb_build_object('wholesalePrice',(line->>'unit_price')::bigint) end) order by ord),'[]') from jsonb_array_elements(o.rfq_acceptance->'lines') with ordinality as accepted(line,ord)));
  if jsonb_array_length(snapshot->'items')=0 then raise exception 'TRADE_EMPTY_ORDER';end if;
  if jsonb_typeof(p_body->'data') is distinct from 'object' then raise exception 'TRADE_INVALID_DATA';end if;
  insert into public.commercial_trade_documents(order_id,kind,revision,document_number,order_snapshot,data,created_by)
  values(o.id,requested_kind,next_revision+1,coalesce(p_body->>'document_number',''),snapshot,p_body->'data',actor.id) returning * into doc;
 elsif action='issue' then
  select * into doc from public.commercial_trade_documents where id=(p_body->>'document_id')::uuid;
  if doc.id is null then raise exception 'TRADE_DOCUMENT_NOT_FOUND';end if;
  select * into o from public.orders where id=doc.order_id for update;
  select * into doc from public.commercial_trade_documents where id=doc.id for update;
  if doc.status='issued' then return jsonb_build_object('document_id',doc.id,'reused',true);end if;
  if o.status='cancelled' then raise exception 'TRADE_ORDER_CANCELLED';end if;
  if doc.revision<>(select max(d.revision) from public.commercial_trade_documents d where d.order_id=doc.order_id and d.kind=doc.kind) then raise exception 'TRADE_REVISION_CONFLICT';end if;
  perform public._validate_trade_document(doc);
  update public.commercial_trade_documents set status='issued',issued_by=actor.id,issued_at=now() where id=doc.id;
 else raise exception 'TRADE_INVALID_ACTION';end if;
 return jsonb_build_object('document_id',doc.id,'revision',doc.revision);
end;$$;
revoke all on function public.commercial_trade_document_api(jsonb) from public,anon;
grant execute on function public.commercial_trade_document_api(jsonb) to authenticated;

create or replace function public.guard_issued_trade_document() returns trigger language plpgsql as $$
begin
 if old.status='issued' then raise exception 'TRADE_ISSUED_IMMUTABLE';end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end;$$;
create trigger issued_trade_document_guard before update or delete on public.commercial_trade_documents for each row execute function public.guard_issued_trade_document();
revoke all on function public.guard_issued_trade_document() from public,anon,authenticated;
