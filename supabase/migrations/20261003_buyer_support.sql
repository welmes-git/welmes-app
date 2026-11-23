begin;
create sequence if not exists public.buyer_support_number_seq;
create table if not exists public.buyer_support_rooms (
 id uuid primary key default gen_random_uuid(), number text unique not null default ('W-'||lpad(nextval('public.buyer_support_number_seq')::text,6,'0')),
 member_id uuid references auth.users(id), guest text, email text not null, data jsonb not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 continuation_hash text, continuation_expires timestamptz
);
create index if not exists buyer_support_member_idx on public.buyer_support_rooms(member_id,updated_at desc);
create index if not exists buyer_support_guest_idx on public.buyer_support_rooms(guest,updated_at desc) where member_id is null;
create index if not exists buyer_support_updated_idx on public.buyer_support_rooms(updated_at desc);
create table if not exists public.buyer_support_messages (
 id uuid primary key default gen_random_uuid(), room_id uuid not null references public.buyer_support_rooms(id), owner text not null, client_key text not null,
 data jsonb not null, created_at timestamptz not null default now(), unique(owner,client_key)
);
create index if not exists buyer_support_messages_room_idx on public.buyer_support_messages(room_id,created_at,id);
create table if not exists public.buyer_support_files (
 id uuid primary key, member_id uuid references auth.users(id), guest text, room_id uuid references public.buyer_support_rooms(id),
 data jsonb not null, ready boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.buyer_support_continuations (hash text primary key,room_id uuid not null references public.buyer_support_rooms(id),expires timestamptz not null default now()+interval '7 days');
alter table public.buyer_support_files add column if not exists expired boolean not null default false;
create table if not exists public.buyer_support_presence (actor_id uuid primary key references auth.users(id), accepting boolean not null, heartbeat timestamptz not null default now());
create table if not exists public.buyer_support_audit (id bigint generated always as identity primary key, room_id uuid references public.buyer_support_rooms(id), actor_id uuid not null, action text not null, created_at timestamptz not null default now());
create table if not exists public.buyer_support_mail (
 id uuid primary key default gen_random_uuid(), room_id uuid not null references public.buyer_support_rooms(id), kind text not null,
 payload jsonb not null, status text not null default 'pending' check(status in ('pending','processing','sent','failed')),
 attempts integer not null default 0, available_at timestamptz not null default now(), locked_at timestamptz, sent_at timestamptz,last_error text,created_at timestamptz not null default now()
);
create index if not exists buyer_support_mail_pending_idx on public.buyer_support_mail(available_at) where status <> 'sent';
create table if not exists public.buyer_support_rate (key text primary key, count integer not null, expires timestamptz not null);
-- All API operations use verified server actors; no direct browser/table access.
do $$ declare t text; begin foreach t in array array['buyer_support_rooms','buyer_support_messages','buyer_support_files','buyer_support_presence','buyer_support_audit','buyer_support_mail','buyer_support_rate','buyer_support_continuations'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant all on public.%I to service_role',t);
end loop; end $$;
grant usage,select on sequence public.buyer_support_number_seq, public.buyer_support_audit_id_seq to service_role;

create or replace function public.buyer_support_limit(p_key text,p_max integer,p_seconds integer) returns boolean language plpgsql security definer set search_path=public as $$
declare n integer;begin
 insert into buyer_support_rate(key,count,expires) values(p_key,1,now()+make_interval(secs=>p_seconds))
 on conflict(key) do update set count=case when buyer_support_rate.expires<=now() then 1 else buyer_support_rate.count+1 end,
 expires=case when buyer_support_rate.expires<=now() then now()+make_interval(secs=>p_seconds) else buyer_support_rate.expires end returning count into n;
 return n<=p_max;
end $$;

create or replace function public.buyer_support_room_view(p_data jsonb,p_id uuid,p_number text,p_email text,p_admin boolean,p_detail boolean) returns jsonb language plpgsql immutable set search_path=public as $$
declare result jsonb; field text; values_json jsonb;
begin
 result:=p_data-'notes'-'quotes'-'context'||jsonb_build_object('id',p_id,'number',p_number,'email',p_email,'lastMessage',left(p_data->>'lastMessage',240),'context',case when p_detail then coalesce(p_data->'context','{}') else '{}'::jsonb end);
 if not p_admin then result:=result-'assignee'; end if;
 if p_admin and p_detail then
  foreach field in array array['notes','quotes'] loop
   select coalesce(jsonb_agg(value order by ordinal),'[]') into values_json from jsonb_array_elements(coalesce(p_data->field,'[]')) with ordinality as x(value,ordinal) where ordinal>greatest(jsonb_array_length(coalesce(p_data->field,'[]'))-100,0);
   result:=jsonb_set(result,array[field],values_json);
  end loop;
 end if;
 return result;
end $$;
revoke all on function public.buyer_support_room_view(jsonb,uuid,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.buyer_support_room_view(jsonb,uuid,text,text,boolean,boolean) to service_role;

create or replace function public.buyer_support_api(p_actor jsonb,p_guest text,p_body jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare
 aid uuid := nullif(p_actor->>'id','')::uuid; adm boolean := coalesce((p_actor->>'admin')::boolean,false);
 act text := p_body->>'action'; rid uuid := nullif(p_body->>'roomId','')::uuid; r buyer_support_rooms%rowtype;
 m buyer_support_messages%rowtype; f buyer_support_files%rowtype; fid uuid; fs jsonb:='[]'; rd jsonb; msg jsonb; owner_key text:=coalesce(aid::text,p_guest);
 ids jsonb:=coalesce(p_body->'files','[]'); n integer; rooms jsonb; messages jsonb; extra jsonb:='{}'; boundary timestamptz; bid uuid; online boolean; before_id uuid; count_before integer;
 token text; stamp text:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'); cursor_created timestamptz; cursor_id uuid;
begin
 -- Defense in depth: administrator status is rechecked against the database.
 adm := adm and exists(select 1 from members where auth_id=aid and is_admin=true);
 if act in ('manage','presence','note','quote') or p_body->>'role'='admin' or (act='snapshot' and p_body->>'admin'='true') then
  if not adm then raise exception 'forbidden'; end if;
 end if;
 adm:=adm and coalesce((act in ('manage','presence','note','quote') or p_body->>'role'='admin' or p_body->>'admin'='true'),false);
 if act='resume' then
  select br.* into r from buyer_support_rooms br join buyer_support_continuations c on c.room_id=br.id where c.hash=p_body->>'tokenHash' and c.expires>now() for update of br,c;
  if not found then raise exception 'expired';end if;
  if r.member_id is not null and r.member_id is distinct from aid then raise exception 'unauthorized';end if;
  update buyer_support_rooms set guest=p_guest where id=r.id;
  delete from buyer_support_continuations where hash=p_body->>'tokenHash';
  return jsonb_build_object('id',r.id);
 end if;
 if act='presence' then
  insert into buyer_support_presence(actor_id,accepting) values(aid,(p_body->>'accepting')::boolean) on conflict(actor_id) do update set accepting=excluded.accepting,heartbeat=now();
  return '{"ok":true}';
 end if;
 if act='snapshot' and coalesce((p_actor->>'verified')::boolean,false) then
  update buyer_support_rooms set member_id=aid where member_id is null and guest=p_guest and lower(email)=lower(p_actor->>'email');
 end if;
 if rid is not null then
  select * into r from buyer_support_rooms where id=rid for update;
  if not found or not adm and not coalesce((case when r.member_id is not null then r.member_id=aid else r.guest=p_guest end),false) then raise exception 'not_found';end if;
 end if;
 if act='snapshot' then
  -- Only an explicit admin request exposes the staff view, even for administrator accounts.
  adm:=adm and p_body->>'admin'='true';
  if rid is not null and not adm and not coalesce((case when r.member_id is not null then r.member_id=aid else r.guest=p_guest end),false) then raise exception 'not_found';end if;
  if rid is not null then
   update buyer_support_rooms set data=jsonb_set(data,(case when adm then '{unreadAdmin}' else '{unreadBuyer}' end)::text[],'0'::jsonb) where id=rid and coalesce((data->>(case when adm then 'unreadAdmin' else 'unreadBuyer' end))::integer,0)>0;
  end if;
  select coalesce(jsonb_agg(x.summary order by x.updated_at desc),'[]') into rooms from (
   select buyer_support_room_view(data,id,number,email,adm,coalesce(id=rid,false)) as summary,updated_at
   from buyer_support_rooms where (adm or case when member_id is not null then member_id=aid else guest=p_guest end)
   order by updated_at desc limit 200
  ) x;
  if rid is not null and not exists(select 1 from jsonb_array_elements(rooms) x where x->>'id'=rid::text) then
   rooms:=rooms||jsonb_build_array(buyer_support_room_view(r.data,r.id,r.number,r.email,adm,true));
  end if;
  before_id:=nullif(p_body->>'before','')::uuid;
  if before_id is not null then
   select created_at,id into cursor_created,cursor_id from buyer_support_messages where id=before_id and room_id=rid;
   if not found then raise exception 'invalid';end if;
  end if;
  select coalesce(jsonb_agg(x.data order by x.created_at,x.id),'[]') into messages from (
   select data,created_at,id from buyer_support_messages where room_id=rid and (before_id is null or (created_at,id)<(cursor_created,cursor_id)) order by created_at desc,id desc limit 50
  )x;
  select count(*) into count_before from (select 1 from buyer_support_messages where room_id=rid and (before_id is null or (created_at,id)<(cursor_created,cursor_id)) limit 51)x;
  select exists(select 1 from buyer_support_presence where accepting and heartbeat>now()-interval '75 seconds') into online;
  if adm then
   select jsonb_build_object('metrics',jsonb_build_object('inquiries',count(*),'unassigned',count(*) filter(where data->>'status'='unassigned'),
    'overdue',count(*) filter(where data->>'status'<>'resolved' and data->>'firstReplyAt' is null and created_at<now()-interval '24 hours'),
    'quotes',coalesce(sum(jsonb_array_length(coalesce(data->'quotes','[]'))),0),
    'firstReplyMedianMinutes',round((percentile_cont(0.5) within group(order by extract(epoch from ((data->>'firstReplyAt')::timestamptz-created_at))/60))::numeric),
    'firstReplyP90Minutes',round((percentile_cont(0.9) within group(order by extract(epoch from ((data->>'firstReplyAt')::timestamptz-created_at))/60))::numeric),
    'byLanguage',(select coalesce(jsonb_object_agg(l.language,l.n),'{}') from (select data->>'language' language,count(*) n from buyer_support_rooms group by data->>'language')l)
   )) into extra from buyer_support_rooms;
   extra:=extra||jsonb_build_object('outbox',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'roomId',x.room_id,'number',x.payload->>'number','email',x.payload->>'email','kind',x.kind,'status',x.status,'language',x.payload->>'language','link','')),'[]') from(select * from buyer_support_mail order by created_at desc limit 30)x));
  end if;
  return jsonb_build_object('rooms',rooms,'messages',messages,'online',online,'hasOlder',count_before>50)||extra;
 end if;
 if act in ('file','file_pending','discard','upload_complete') then
  select * into f from buyer_support_files where id=(p_body->>'id')::uuid for update;
  if not found or f.expired then raise exception 'not_found';end if;
  if f.room_id is not null then
   select * into r from buyer_support_rooms where id=f.room_id;
   if not adm and not coalesce((case when r.member_id is not null then r.member_id=aid else r.guest=p_guest end),false) then raise exception 'not_found';end if;
  elsif not coalesce((case when f.member_id is not null then f.member_id=aid else f.guest=p_guest end),false) then raise exception 'not_found';end if;
  if act='discard' then if f.room_id is not null then raise exception 'forbidden';end if;delete from buyer_support_files where id=f.id;
  elsif act='upload_complete' then
   if f.room_id is not null then raise exception 'forbidden';end if;
   update buyer_support_files set ready=true where id=f.id;
  elsif act='file' and not f.ready then raise exception 'not_found';end if;
  return f.data;
 end if;
 if act='upload_prepare' then
  perform pg_advisory_xact_lock(hashtextextended('file:'||owner_key,0));
  select count(*) into n from buyer_support_files where room_id is null and created_at>now()-interval '1 day' and (case when member_id is not null then member_id=aid else guest=p_guest end);
  if n>=5 then raise exception 'file_limit';end if;
  insert into buyer_support_files(id,member_id,guest,data) values((p_body->>'id')::uuid,aid,p_guest,p_body->'file');
  return p_body->'file';
 end if;
 if act='manage' then
  if rid is null or p_body->>'status' not in ('unassigned','welmes','buyer','resolved') then raise exception 'invalid';end if;
  rd:=r.data||jsonb_build_object('status',p_body->>'status');
  if p_body->>'assign'='true' then rd:=rd||jsonb_build_object('assignee',aid,'assigneeName',p_actor->>'name');end if;
  update buyer_support_rooms set data=rd,updated_at=now() where id=rid;
  insert into buyer_support_audit(room_id,actor_id,action) values(rid,aid,case when p_body->>'assign'='true' then 'assigned' else p_body->>'status' end);
  return '{"ok":true}';
 end if;
 if act in ('note','quote') then
  if rid is null then raise exception 'invalid';end if;
  if act='note' then rd:=jsonb_set(r.data,'{notes}',coalesce(r.data->'notes','[]')||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'content',p_body->>'content','author',p_actor->>'name','createdAt',stamp)));
  else rd:=jsonb_set(r.data,'{quotes}',coalesce(r.data->'quotes','[]')||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'amount',p_body->'amount','currency',p_body->>'currency','status','draft','author',p_actor->>'name','createdAt',stamp)));end if;
  update buyer_support_rooms set data=rd where id=rid;
  insert into buyer_support_audit(room_id,actor_id,action) values(rid,aid,act);
  return '{"ok":true}';
 end if;
 if act<>'send' then raise exception 'invalid';end if;
 -- Serializing just this actor/key prevents duplicate thread creation across server instances.
 perform pg_advisory_xact_lock(hashtextextended(owner_key||':'||(p_body->>'key'),0));
 select * into m from buyer_support_messages where owner=owner_key and client_key=p_body->>'key';
 if found then return jsonb_build_object('roomId',m.room_id,'message',m.data);end if;
 if rid is null then
  if adm and p_body->>'role'='admin' then raise exception 'invalid';end if;
  rd:=jsonb_build_object('name',p_body->>'name','language',p_body->>'language','topic',p_body->>'topic','context',p_body->'context','status','unassigned','createdAt',stamp,'updatedAt',stamp,'unreadAdmin',0,'unreadBuyer',0);
  insert into buyer_support_rooms(member_id,guest,email,data) values(aid,p_guest,p_body->>'email',rd) returning * into r;rid:=r.id;
  token:=p_body->>'tokenHash';
  insert into buyer_support_continuations(hash,room_id) values(token,rid);
  insert into buyer_support_mail(room_id,kind,payload) values(rid,'receipt',jsonb_build_object('email',r.email,'number',r.number,'language',rd->>'language','link','/'||(rd->>'language')||(p_body->>'link')));
  insert into buyer_support_mail(room_id,kind,payload) values(rid,'staff',jsonb_build_object('email',r.email,'number',r.number,'language',rd->>'language','link','/admin?tab=support'));
 end if;
 if jsonb_array_length(ids)>5 then raise exception 'file_limit';end if;
 for fid in select distinct value::text::uuid from jsonb_array_elements_text(ids) loop
  select * into f from buyer_support_files where id=fid for update;
  if not found or not f.ready or f.expired or (f.room_id is not null and f.room_id<>rid) or not coalesce((case when f.member_id is not null then f.member_id=aid else f.guest=p_guest end),false) then raise exception 'file_owner';end if;
  update buyer_support_files set room_id=rid where id=fid;fs:=fs||jsonb_build_array(f.data);
 end loop;
 bid:=gen_random_uuid();
 msg:=jsonb_build_object('id',bid,'roomId',rid,'content',p_body->>'content','role',case when p_body->>'role'='admin' then 'admin' else 'member' end,'senderName',case when p_body->>'role'='admin' then p_actor->>'name' else r.data->>'name' end,'createdAt',stamp,'files',fs);
 insert into buyer_support_messages(id,room_id,owner,client_key,data) values(bid,rid,owner_key,p_body->>'key',msg);
 rd:=r.data||jsonb_build_object('updatedAt',stamp,'lastMessage',p_body->>'content');
 if p_body->>'role'='admin' then
  rd:=rd||jsonb_build_object('unreadBuyer',coalesce((rd->>'unreadBuyer')::integer,0)+1,'status','buyer','firstReplyAt',coalesce(rd->>'firstReplyAt',stamp));
  insert into buyer_support_continuations(hash,room_id) values(p_body->>'tokenHash',rid);
  insert into buyer_support_mail(room_id,kind,payload) values(rid,'reply',jsonb_build_object('email',r.email,'number',r.number,'language',rd->>'language','link','/'||(rd->>'language')||(p_body->>'link')));
 else
  rd:=rd||jsonb_build_object('unreadAdmin',coalesce((rd->>'unreadAdmin')::integer,0)+1,'status',case when rd->>'assignee' is null then 'unassigned' else 'welmes' end);
  if r.data->>'lastMessage' is not null then insert into buyer_support_mail(room_id,kind,payload) values(rid,'staff',jsonb_build_object('email',r.email,'number',r.number,'language',rd->>'language','link','/admin?tab=support'));end if;
 end if;
 update buyer_support_rooms set data=rd,updated_at=now() where id=rid;
 return jsonb_build_object('roomId',rid,'message',msg);
end $$;

create or replace function public.expire_buyer_support_files() returns table(id uuid) language sql security definer set search_path=public as $$
 update buyer_support_files set expired=true,ready=false where buyer_support_files.id in (select f.id from buyer_support_files f where f.room_id is null and f.created_at<now()-interval '1 day' order by f.created_at limit 50 for update skip locked) returning buyer_support_files.id;
$$;
revoke all on function public.expire_buyer_support_files() from public,anon,authenticated;
grant execute on function public.expire_buyer_support_files() to service_role;

create or replace function public.claim_buyer_support_mail(p_limit integer default 10) returns setof public.buyer_support_mail language sql security definer set search_path=public as $$
 update buyer_support_mail set status='processing',attempts=attempts+1,locked_at=now()
 where id in (select id from buyer_support_mail where ((status in ('pending','failed') and available_at<=now()) or (status='processing' and locked_at<now()-interval '5 minutes')) and attempts<8 order by created_at limit least(p_limit,20) for update skip locked) returning *;
$$;
revoke all on function public.buyer_support_limit(text,integer,integer),public.buyer_support_api(jsonb,text,jsonb),public.claim_buyer_support_mail(integer) from public,anon,authenticated;
grant execute on function public.buyer_support_limit(text,integer,integer),public.buyer_support_api(jsonb,text,jsonb),public.claim_buyer_support_mail(integer) to service_role;
-- Preserve legacy IDs and conversation history. Empty test rooms are retained without sending mail.
insert into buyer_support_rooms(id,member_id,email,created_at,updated_at,data)
select r.id,r.member_id,r.member_email,r.created_at,coalesce(r.last_message_at,r.created_at),
 jsonb_build_object('name',r.member_name,'language','en','topic','other','context','{}'::jsonb,'status',case when r.status='closed' then 'resolved' else 'unassigned' end,'createdAt',r.created_at,'updatedAt',coalesce(r.last_message_at,r.created_at),'lastMessage',r.last_message,'unreadAdmin',coalesce(r.unread_admin,0),'unreadBuyer',0)
from support_rooms r on conflict(id) do nothing;
insert into buyer_support_messages(id,room_id,owner,client_key,created_at,data)
select m.id,m.room_id,m.sender_id::text,'legacy-'||m.id,m.created_at,jsonb_build_object('id',m.id,'roomId',m.room_id,'content',m.content,'role',m.role,'senderName',m.sender_name,'createdAt',m.created_at,'files','[]'::jsonb)
from support_messages m on conflict(id) do nothing;
-- Private attachments, immutable signed uploads, maximum 10 MB.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('buyer-support','buyer-support',false,10485760,array['image/png','image/jpeg','application/pdf']) on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
-- Keep the executive overview's unread queue consistent with the new inbox.
do $patch$ declare definition text; begin
 if to_regprocedure('public.admin_console_snapshot(integer)') is not null then
  select pg_get_functiondef('public.admin_console_snapshot(integer)'::regprocedure) into definition;
  definition:=replace(definition,'(select count(*) from public.support_rooms where status=''open'' and unread_admin>0)', '(select count(*) from public.buyer_support_rooms where data->>''status''<>''resolved'' and coalesce((data->>''unreadAdmin'')::integer,0)>0)');
  execute definition;
 end if;
end $patch$;
commit;
