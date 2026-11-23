-- Local product-document and country/carriage review records; not a legal authorization.
begin;
create table public.product_review_records(
 id uuid primary key default gen_random_uuid(),product_id bigint not null references public.products(id),
 kind text not null check(kind in('facts','clearance')),destination text not null default '',transport_mode text not null default '',
 revision integer not null check(revision>0),source_hash text not null,body jsonb not null check(jsonb_typeof(body)='object'),
 checked_at timestamptz not null,valid_until timestamptz not null,actor_id uuid references public.members(id) on delete set null,
 request_key uuid not null,created_at timestamptz not null default now(),
 unique(product_id,kind,destination,transport_mode,revision),unique(actor_id,request_key),
 check((kind='facts' and destination='' and transport_mode='') or(kind='clearance' and destination~'^[A-Z]{2}$' and transport_mode in('air','sea','courier'))),
 check(valid_until>checked_at)
);
create table public.quotation_product_reviews(
 id uuid primary key default gen_random_uuid(),quotation_id uuid not null references public.commercial_quotations(id),
 transport_mode text not null check(transport_mode in('air','sea','courier')),carrier text not null,
 records jsonb not null,actor_id uuid references public.members(id) on delete set null,created_at timestamptz not null default now()
);
alter table public.commercial_quotations add column product_review_bundle_id uuid references public.quotation_product_reviews(id);
alter table public.orders add column product_review_snapshot jsonb;
alter table public.product_review_records enable row level security;
alter table public.quotation_product_reviews enable row level security;
revoke all on public.product_review_records,public.quotation_product_reviews from public,anon,authenticated;
grant select on public.product_review_records,public.quotation_product_reviews to authenticated;
create policy product_review_admin on public.product_review_records for select to authenticated using(public.is_admin());
create policy quotation_product_review_admin on public.quotation_product_reviews for select to authenticated using(public.is_admin());
create or replace function public._product_review_country(p text) returns boolean language sql immutable set search_path=public,pg_temp as $$ select coalesce(p=any(array['KR','JP','CN','TW','HK','PH','US','GB','CA','AU','SG','AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AW','AX','AZ','BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS','BT','BV','BW','BY','BZ','CC','CD','CF','CG','CH','CI','CK','CL','CM','CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE','EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GD','GE','GF','GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HM','HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM','JO','KE','KG','KH','KI','KM','KN','KP','KW','KY','KZ','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK','ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA','NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW','SA','SB','SC','SD','SE','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS','ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO','TR','TT','TV','TZ','UA','UG','UM','UY','UZ','VA','VC','VE','VG','VI','VN','VU','WF','WS','YE','YT','ZA','ZM','ZW']::text[]),false)$$;
revoke all on function public._product_review_country(text) from public,anon,authenticated;
create or replace function public.product_review_source_hash(p_product_id bigint) returns text language sql stable security definer set search_path=public,pg_temp as $$
 select encode(sha256(convert_to(jsonb_build_object('id',id,'name',name,'name_en',name_en,'name_i18n',name_i18n,'name_en_status',name_en_status,'brand',brand,'category',category,'jan',jan,'description',description,'description_i18n',description_i18n,'description_i18n_status',description_i18n_status,'image',image,'images',images,'pack',coalesce((select jsonb_agg(jsonb_build_object('id',o->>'id','units',o->>'unitsPerSet')) from jsonb_array_elements(coalesce(set_options,'[]')) o),'[]'::jsonb))::text,'UTF8')),'hex') from public.products where id=p_product_id
$$;
create or replace function public._product_review_projection(p_record public.product_review_records,p_admin boolean default false) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare fresh boolean:=p_record.source_hash=public.product_review_source_hash(p_record.product_id) and p_record.valid_until>now() and p_record.checked_at<=now(); data jsonb:='{}';item record;state text;
begin
 if p_record.kind='facts' then
  for item in select * from jsonb_each(p_record.body) loop
   state:=case when fresh then item.value->>'status' else 'NEEDS_REVIEW' end;
   data:=data||jsonb_build_object(item.key,jsonb_build_object('status',state,'value',case when state='VERIFIED' then item.value->'value' else 'null'::jsonb end));
  end loop;
 else
  data:=jsonb_build_object('export_status',case when fresh then p_record.body->>'export_status' else 'NEEDS_REVIEW' end,'import_status',case when fresh then p_record.body->>'import_status' else 'NEEDS_REVIEW' end,'carriage_status',case when fresh then p_record.body->>'carriage_status' else 'NEEDS_REVIEW' end,'carrier',p_record.body->>'carrier');
 end if;
 return jsonb_build_object('id',p_record.id,'product_id',p_record.product_id,'kind',p_record.kind,'destination',p_record.destination,'transport_mode',p_record.transport_mode,'revision',p_record.revision,'checked_at',p_record.checked_at,'valid_until',p_record.valid_until,'current',fresh,'body',case when p_admin then p_record.body else data end);
end$$;
create or replace function public._assert_product_review_bundle(p_bundle_id uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare b public.quotation_product_reviews;r public.product_review_records;entry jsonb;latest uuid;output jsonb:='[]';
begin
 select * into b from public.quotation_product_reviews where id=p_bundle_id;
 if b.id is null then raise exception 'PRODUCT_REVIEW_REQUIRED';end if;
 for entry in select value from jsonb_array_elements(b.records) loop
  perform 1 from public.products where id=(entry->>'product_id')::bigint for share;
  select * into r from public.product_review_records where id=(entry->>'record_id')::uuid;
  select id into latest from public.product_review_records where product_id=r.product_id and kind=r.kind and destination=r.destination and transport_mode=r.transport_mode order by revision desc limit 1;
  if r.id is null or r.id is distinct from latest or r.source_hash is distinct from public.product_review_source_hash(r.product_id) or r.checked_at>now() or r.valid_until<=now()
   or r.body->>'export_status' is distinct from 'VERIFIED' or r.body->>'import_status' is distinct from 'VERIFIED' or r.body->>'carriage_status' is distinct from 'VERIFIED' or r.body->>'carrier' is distinct from b.carrier then raise exception 'PRODUCT_REVIEW_REQUIRED';end if;
  output:=output||jsonb_build_array(public._product_review_projection(r,false));
 end loop;
 if jsonb_array_length(output)=0 then raise exception 'PRODUCT_REVIEW_REQUIRED';end if;
 return jsonb_build_object('bundle_id',b.id,'transport_mode',b.transport_mode,'carrier',b.carrier,'records',output);
end$$;
create or replace function public.product_review_api(p_body jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
#variable_conflict use_column
<<review>>
declare actor public.members;product public.products;record public.product_review_records;last public.product_review_records;saved public.product_review_records;
 action text:=p_body->>'action';kind text:=p_body->>'kind';destination text:=coalesce(p_body->>'destination','');mode text:=coalesce(p_body->>'transport_mode','');
 data jsonb:=p_body->'body';now_at timestamptz:=now();checked timestamptz;expires timestamptz;state text;field record;k text;revision integer;request_id uuid;
 rows jsonb:='[]';q public.commercial_quotations;rfq public.commercial_rfqs;bundle_id uuid;bindings jsonb:='[]';pid bigint;carrier text;
begin
 if p_body is null or jsonb_typeof(p_body) is distinct from 'object' or octet_length(p_body::text)>150000 then raise exception 'REVIEW_BODY_INVALID' using errcode='22023';end if;
 if jsonb_typeof(p_body->'action') is distinct from 'string' or action is null or action not in('list','save','bind_quotation','queue','quotation') then raise exception 'REVIEW_ACTION_INVALID' using errcode='22023';end if;
 select * into actor from public.members where auth_id=auth.uid();
 actor.is_admin:=coalesce(actor.is_admin,false);
 if actor.id is null or (actor.status is distinct from 'approved' and not actor.is_admin) then raise exception 'MEMBER_NOT_APPROVED' using errcode='42501';end if;
 if action in('save','bind_quotation','queue') and not coalesce(public.is_admin(),false) then raise exception 'ADMIN_ONLY' using errcode='42501';end if;
 if action='queue' then
  select coalesce(jsonb_agg(t),'[]') into rows from(select p.id,p.name,p.brand,p.jan,array_remove(array[case when nullif(trim(p.jan),'') is null then 'JAN_MISSING' end,case when nullif(trim(p.description),'') is null then 'DESCRIPTION_MISSING' end,case when nullif(trim(p.image),'') is null then 'IMAGE_MISSING' end,case when not exists(select 1 from public.product_review_records r where r.product_id=p.id and r.kind='facts') then 'FACTS_UNREVIEWED' end],null) as blockers from public.products p order by p.id limit least(100,greatest(1,coalesce((p_body->>'limit')::integer,25))) offset greatest(0,coalesce((p_body->>'offset')::integer,0)))t;
  return jsonb_build_object('items',rows,'total',(select count(*) from public.products));
 elsif action='bind_quotation' then
  select * into q from public.commercial_quotations where id=(p_body->>'quotation_id')::uuid for update;
  select * into rfq from public.commercial_rfqs where id=q.rfq_id;
  if q.id is null or q.status<>'draft' then raise exception 'QUOTATION_DRAFT_REQUIRED';end if;
  if q.product_review_bundle_id is distinct from nullif(p_body->>'expected_bundle_id','')::uuid then raise exception 'REVIEW_BINDING_CONFLICT';end if;
  mode:=p_body->>'transport_mode';carrier:=trim(coalesce(p_body->>'carrier',''));
  if mode not in('air','sea','courier') or length(carrier) not between 2 and 200 then raise exception 'TRANSPORT_REVIEW_REQUIRED';end if;
  for pid in select distinct (value->>'product_id')::bigint from jsonb_array_elements(q.lines) order by 1 loop
   perform 1 from public.products where id=pid for share;
   select * into record from public.product_review_records where product_id=pid and kind='clearance' and destination=rfq.destination and transport_mode=mode order by revision desc limit 1;
   if record.id is null then raise exception 'PRODUCT_REVIEW_REQUIRED';end if;
   bindings:=bindings||jsonb_build_array(jsonb_build_object('product_id',pid,'record_id',record.id));
  end loop;
  insert into public.quotation_product_reviews(quotation_id,transport_mode,carrier,records,actor_id) values(q.id,mode,carrier,bindings,actor.id) returning id into bundle_id;
  perform public._assert_product_review_bundle(bundle_id);
  update public.commercial_quotations set product_review_bundle_id=bundle_id where id=q.id;
  return jsonb_build_object('bundle_id',bundle_id);
 elsif action='quotation' then
  select * into q from public.commercial_quotations where id=(p_body->>'quotation_id')::uuid;
  select * into rfq from public.commercial_rfqs where id=q.rfq_id;
  if q.id is null or (not actor.is_admin and (rfq.member_id<>actor.id or q.status='draft')) then raise exception 'QUOTATION_NOT_FOUND' using errcode='42501';end if;
  if q.product_review_bundle_id is null then return jsonb_build_object('state','UNLINKED_NEEDS_REVIEW');end if;
  begin return jsonb_build_object('state','LINKED_CURRENT','bundle_id',q.product_review_bundle_id,'snapshot',public._assert_product_review_bundle(q.product_review_bundle_id));exception when raise_exception then return jsonb_build_object('state','NEEDS_REVIEW','bundle_id',q.product_review_bundle_id);end;
 end if;
 select * into product from public.products where id=(p_body->>'product_id')::bigint;
 if product.id is null then raise exception 'PRODUCT_NOT_FOUND';end if;
 if action='list' then
  for record in select distinct on(kind,destination,transport_mode) * from public.product_review_records where product_id=product.id order by kind,destination,transport_mode,revision desc loop rows:=rows||jsonb_build_array(public._product_review_projection(record,actor.is_admin));end loop;
  return jsonb_build_object('product',jsonb_build_object('id',product.id,'name',product.name,'brand',product.brand,'jan',product.jan,'category',product.category),'reviews',rows);
 elsif action is distinct from 'save' then raise exception 'UNKNOWN_ACTION';end if;
 -- Authorization is repeated at the write boundary so an action-dispatch change
 -- cannot turn a nullable/unknown action into a non-administrator save.
 if not coalesce(public.is_admin(),false) then raise exception 'ADMIN_ONLY' using errcode='42501';end if;
 perform 1 from public.products where id=product.id for update;
 if kind is null or kind not in('facts','clearance') then raise exception 'REVIEW_KIND_INVALID';end if;
 if kind='facts' then destination:='';mode:='';elsif not public._product_review_country(destination) or mode not in('air','sea','courier') then raise exception 'REVIEW_DESTINATION_INVALID';end if;
 if jsonb_typeof(data) is distinct from 'object' then raise exception 'REVIEW_DATA_INVALID';end if;
 checked:=(p_body->>'checked_at')::timestamptz;expires:=(p_body->>'valid_until')::timestamptz;request_id:=(p_body->>'request_key')::uuid;
 if checked is null or expires is null or not isfinite(checked) or not isfinite(expires) or checked>now_at or expires<=checked or expires<=now_at or request_id is null then raise exception 'REVIEW_DATES_INVALID';end if;
 select * into saved from public.product_review_records where actor_id=actor.id and request_key=request_id;
 if saved.id is not null then
  if (saved.product_id,saved.kind,saved.destination,saved.transport_mode,saved.body,saved.checked_at,saved.valid_until) is distinct from (product.id,kind,destination,mode,data,checked,expires) then raise exception 'REVIEW_IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('record_id',saved.id,'revision',saved.revision,'reused',true);
 end if;
 select * into last from public.product_review_records where product_id=product.id and product_review_records.kind=review.kind and product_review_records.destination=review.destination and product_review_records.transport_mode=mode order by revision desc limit 1;
 if coalesce(last.revision,0) is distinct from (p_body->>'expected_revision')::integer then raise exception 'REVIEW_REVISION_CONFLICT';end if;
 if kind='facts' then
  for field in select * from jsonb_each(data) loop
   if field.key not in('manufacturer','origin','ingredients','specifications','dimensions','net_weight_kg','gross_weight_kg','image_identity','translation','jan','expiry') or jsonb_typeof(field.value) is distinct from 'object' then raise exception 'REVIEW_FIELD_INVALID';end if;
   state:=field.value->>'status';if state is null or state not in('UNKNOWN','NEEDS_REVIEW','VERIFIED','RESTRICTED') then raise exception 'REVIEW_STATE_INVALID';end if;
   if state in('VERIFIED','RESTRICTED') then
    if length(trim(coalesce(field.value->>'value','')))=0 or trim(field.value->>'value')~*'^(unknown|pending|tbd|n/a)$' or (length(trim(coalesce(field.value->>'evidence','')))<10 or trim(field.value->>'evidence')~*'^(unknown|needs_verification|needs_review|not_verified|pending|tbd|n/a)$') then raise exception 'REVIEW_EVIDENCE_REQUIRED';end if;
    if field.key='origin' and state='VERIFIED' and not public._product_review_country(field.value->>'value') then raise exception 'REVIEW_ORIGIN_INVALID';end if;
    if field.key in('net_weight_kg','gross_weight_kg') and state='VERIFIED' then
     if field.value->>'value' !~ '^[0-9]+([.][0-9]+)?$' or (field.value->>'value')::numeric<=0 then raise exception 'REVIEW_WEIGHT_INVALID';end if;
    end if;
   end if;
   if length(field.value::text)>8000 then raise exception 'REVIEW_DATA_TOO_LARGE';end if;
  end loop;
  if data#>>'{net_weight_kg,status}'='VERIFIED' and data#>>'{gross_weight_kg,status}'='VERIFIED' and (data#>>'{net_weight_kg,value}')::numeric>(data#>>'{gross_weight_kg,value}')::numeric then raise exception 'REVIEW_WEIGHT_INVALID';end if;
 else
  foreach k in array array['export','import','carriage'] loop
   state:=data->>(k||'_status');if state is null or state not in('UNKNOWN','NEEDS_REVIEW','VERIFIED','RESTRICTED') then raise exception 'REVIEW_STATE_INVALID';end if;
   if state in('VERIFIED','RESTRICTED') and (length(trim(coalesce(data->>(k||'_evidence'),'')))<10 or trim(data->>(k||'_evidence'))~*'^(unknown|needs_verification|needs_review|not_verified|pending|tbd|n/a)$') then raise exception 'REVIEW_EVIDENCE_REQUIRED';end if;
  end loop;
  if data->>'carriage_status'='VERIFIED' and length(trim(coalesce(data->>'carrier','')))<2 then raise exception 'CARRIER_EVIDENCE_REQUIRED';end if;
  if length(data::text)>16000 then raise exception 'REVIEW_DATA_TOO_LARGE';end if;
 end if;
 revision:=coalesce(last.revision,0)+1;
 insert into public.product_review_records(product_id,kind,destination,transport_mode,revision,source_hash,body,checked_at,valid_until,actor_id,request_key) values(product.id,kind,destination,mode,revision,public.product_review_source_hash(product.id),data,checked,expires,actor.id,request_id) returning * into record;
 return jsonb_build_object('record_id',record.id,'revision',revision,'reused',false);
end$$;
create or replace function public.guard_product_reviews() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_table_name in('product_review_records','quotation_product_reviews') then raise exception 'REVIEW_IMMUTABLE';end if;
 if tg_table_name='commercial_quotations' then
  if old.status<>'draft' and new.product_review_bundle_id is distinct from old.product_review_bundle_id then raise exception 'ISSUED_REVIEW_IMMUTABLE';end if;
  if new.product_review_bundle_id is not null and not exists(select 1 from public.quotation_product_reviews b where b.id=new.product_review_bundle_id and b.quotation_id=new.id) then raise exception 'REVIEW_BINDING_CONFLICT';end if;
  if new.product_review_bundle_id is not null and new.status in('issued','accepted') then perform public._assert_product_review_bundle(new.product_review_bundle_id);end if;
 elsif tg_op='INSERT' then
  new.product_review_snapshot:=null;
  if new.rfq_quotation_id is not null then select public._assert_product_review_bundle(product_review_bundle_id) into new.product_review_snapshot from public.commercial_quotations where id=new.rfq_quotation_id and product_review_bundle_id is not null;end if;
 else
  if new.product_review_snapshot is distinct from old.product_review_snapshot then raise exception 'ORDER_REVIEW_SNAPSHOT_IMMUTABLE';end if;
  if new.product_review_snapshot is not null and new.status in('shipped','completed') and new.status is distinct from old.status then
   perform public.assert_product_review_for_order(new.id,new.product_review_snapshot->>'transport_mode',new.tracking_carrier);
  end if;
 end if;
 return new;
end$$;
create trigger product_review_immutable before update or delete on public.product_review_records for each row execute function public.guard_product_reviews();
create trigger quotation_review_immutable before update or delete on public.quotation_product_reviews for each row execute function public.guard_product_reviews();
create trigger quotation_product_review_gate before update on public.commercial_quotations for each row execute function public.guard_product_reviews();
create trigger order_product_review_gate before insert or update on public.orders for each row execute function public.guard_product_reviews();
create or replace function public.assert_product_review_for_order(p_order_id text,p_transport_mode text default null,p_carrier text default null) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders;entry jsonb;r public.product_review_records;result jsonb:='[]';actor uuid;
begin
 select id into actor from public.members where auth_id=auth.uid();
 select * into o from public.orders where id=p_order_id;
 if o.id is null or(not public.is_admin() and o.member_id is distinct from actor) then raise exception 'ORDER_NOT_FOUND' using errcode='42501';end if;
 if o.product_review_snapshot is null then return jsonb_build_object('state','UNLINKED_NEEDS_REVIEW');end if;
 if p_transport_mode is null or p_carrier is null or o.product_review_snapshot->>'transport_mode' is distinct from p_transport_mode or o.product_review_snapshot->>'carrier' is distinct from p_carrier then raise exception 'PRODUCT_REVIEW_REQUIRED';end if;
 for entry in select value from jsonb_array_elements(o.product_review_snapshot->'records') loop
  perform 1 from public.products where id=(entry->>'product_id')::bigint for share;
  select * into r from public.product_review_records where product_id=(entry->>'product_id')::bigint and kind='clearance' and destination=entry->>'destination' and transport_mode=p_transport_mode order by revision desc limit 1;
  if r.id is null or r.source_hash is distinct from public.product_review_source_hash(r.product_id) or r.checked_at>now() or r.valid_until<=now() or r.body->>'export_status' is distinct from 'VERIFIED' or r.body->>'import_status' is distinct from 'VERIFIED' or r.body->>'carriage_status' is distinct from 'VERIFIED' or r.body->>'carrier' is distinct from p_carrier then raise exception 'PRODUCT_REVIEW_REQUIRED';end if;
  result:=result||jsonb_build_array(public._product_review_projection(r,false));
 end loop;
 return jsonb_build_object('state','LINKED_CURRENT','records',result);
end$$;
revoke all on function public.product_review_source_hash(bigint),public._product_review_projection(public.product_review_records,boolean),public._assert_product_review_bundle(uuid),public.guard_product_reviews() from public,anon,authenticated;
revoke all on function public.product_review_api(jsonb),public.assert_product_review_for_order(text,text,text) from public,anon;
grant execute on function public.product_review_api(jsonb),public.assert_product_review_for_order(text,text,text) to authenticated;
commit;
