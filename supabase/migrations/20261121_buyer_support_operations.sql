begin;
-- Additive migration: existing conversations are never moved or deleted here.
alter table public.buyer_support_rooms
 add column if not exists revision bigint not null default 0,
 add column if not exists archived_at timestamptz,
 add column if not exists deleted_at timestamptz,
 add column if not exists deleted_by uuid,
 add column if not exists deleted_reason text,
 add column if not exists deleted_detail text,
 add column if not exists read_admin_seq bigint not null default 0,
 add column if not exists read_buyer_seq bigint not null default 0;
create sequence if not exists public.buyer_support_message_seq;
alter table public.buyer_support_messages add column if not exists seq bigint;
do $$ begin
 if exists(select 1 from buyer_support_messages where seq is null) then
  with numbered as(select id,row_number() over(order by created_at,id)+(select coalesce(max(seq),0) from buyer_support_messages) n from buyer_support_messages where seq is null)
  update buyer_support_messages m set seq=n.n from numbered n where n.id=m.id;
  perform setval('buyer_support_message_seq',greatest(1,(select coalesce(max(seq),0) from buyer_support_messages)),exists(select 1 from buyer_support_messages));
  update buyer_support_rooms r set
   read_admin_seq=coalesce((select seq from buyer_support_messages m where m.room_id=r.id and m.data->>'role'='member' order by seq desc offset coalesce((r.data->>'unreadAdmin')::integer,0) limit 1),0),
   read_buyer_seq=coalesce((select seq from buyer_support_messages m where m.room_id=r.id and m.data->>'role'='admin' order by seq desc offset coalesce((r.data->>'unreadBuyer')::integer,0) limit 1),0);
 end if;
end $$;
alter table public.buyer_support_messages alter column seq set default nextval('public.buyer_support_message_seq'),alter column seq set not null;
create unique index if not exists buyer_support_message_seq_idx on public.buyer_support_messages(seq);
create index if not exists buyer_support_room_seq_idx on public.buyer_support_messages(room_id,seq);
create index if not exists buyer_support_lifecycle_idx on public.buyer_support_rooms(deleted_at,archived_at,updated_at desc,id);
alter table public.buyer_support_mail drop constraint if exists buyer_support_mail_status_check;
alter table public.buyer_support_mail add constraint buyer_support_mail_status_check check(status in('pending','processing','sent','failed','cancelled','exhausted','uncertain'));
alter table public.buyer_support_mail add column if not exists first_attempt_at timestamptz,add column if not exists dispatch_started_at timestamptz,add column if not exists provider_id text;
update public.buyer_support_mail set first_attempt_at=coalesce(sent_at,locked_at,created_at) where first_attempt_at is null and attempts>0;
create table if not exists public.buyer_support_permissions(actor_id uuid primary key,can_purge boolean not null default false);
-- A single existing administrator is the initial designated operator. Never grant all future administrators.
insert into public.buyer_support_permissions(actor_id,can_purge)
 select auth_id,true from public.members where is_admin and auth_id is not null and (select count(*) from public.members where is_admin)=1 on conflict do nothing;
create table if not exists public.buyer_support_actions(
 actor_id uuid not null,request_key uuid not null,request_hash text not null,room_id uuid not null,result jsonb not null,created_at timestamptz not null default now(),primary key(actor_id,request_key));
create table if not exists public.buyer_support_tombstones(
 owner_key text not null,client_key text not null,primary key(owner_key,client_key));
create table if not exists public.buyer_support_deletions(
 id uuid primary key default gen_random_uuid(),room_id uuid unique not null,number text not null,actor_id uuid not null,
 status text not null default 'pending' check(status in('pending','complete')),created_at timestamptz not null default now(),completed_at timestamptz);
create table if not exists public.buyer_support_file_cleanup(
 id uuid primary key,file_id text unique not null,job_id uuid references public.buyer_support_deletions(id),
 attempts integer not null default 0,available_at timestamptz not null default now(),locked_at timestamptz,last_error text,
 verify_after timestamptz not null default now(),done_at timestamptz);
create table if not exists public.buyer_support_conversions(room_id uuid not null,conversion_key text primary key);
create table if not exists public.buyer_support_legacy_map(room_id uuid primary key);
insert into public.buyer_support_legacy_map select b.id from public.buyer_support_rooms b join public.support_rooms s on s.id=b.id on conflict do nothing;
do $$ declare t text;begin
 foreach t in array array['buyer_support_permissions','buyer_support_actions','buyer_support_tombstones','buyer_support_deletions','buyer_support_file_cleanup','buyer_support_conversions','buyer_support_legacy_map'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
grant usage,select on sequence public.buyer_support_message_seq to service_role;

create or replace function public.buyer_support_view(r public.buyer_support_rooms,adm boolean,detail boolean) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if adm then
  result:=public.buyer_support_room_view(r.data,r.id,r.number,r.email,true,detail)||jsonb_build_object('revision',r.revision,'archivedAt',r.archived_at,'deletedAt',r.deleted_at,'deletedBy',r.deleted_by,'deletedReason',r.deleted_reason,'deletedDetail',r.deleted_detail);
 else
  select coalesce(jsonb_object_agg(key,value),'{}') into result from jsonb_each(r.data) where key=any(array['name','language','topic','status','createdAt','updatedAt','lastMessage','firstReplyAt']);
  result:=result||jsonb_build_object('id',r.id,'number',r.number,'email',r.email,'context',case when detail then coalesce(r.data->'context','{}') else '{}' end);
 end if;
 return result||jsonb_build_object('unreadAdmin',case when adm then (select count(*) from buyer_support_messages where room_id=r.id and seq>r.read_admin_seq and data->>'role'='member') else 0 end,
  'unreadBuyer',(select count(*) from buyer_support_messages where room_id=r.id and seq>r.read_buyer_seq and data->>'role'='admin'));
end $$;

create or replace function public.buyer_support_metrics() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('inquiries',count(*) filter(where deleted_at is null),'trashed',count(*) filter(where deleted_at is not null),
 'archived',count(*) filter(where deleted_at is null and archived_at is not null),
 'unassigned',count(*) filter(where deleted_at is null and data->>'status'<>'resolved' and nullif(data->>'assignee','') is null),
 'unread',count(*) filter(where deleted_at is null and data->>'status'<>'resolved' and exists(select 1 from buyer_support_messages m where m.room_id=r.id and m.seq>r.read_admin_seq and m.data->>'role'='member')),
 'overdue',count(*) filter(where deleted_at is null and data->>'status'<>'resolved' and data->>'firstReplyAt' is null and created_at<now()-interval '24 hours'),
 'followupOverdue',count(*) filter(where deleted_at is null and data->>'status' in('unassigned','welmes') and data->>'firstReplyAt' is not null and coalesce((data->>'lastBuyerAt')::timestamptz,updated_at)<now()-interval '24 hours'),
 'quotes',coalesce(sum(jsonb_array_length(coalesce(data->'quotes','[]'))) filter(where deleted_at is null),0),
 'firstReplyMedianMinutes',round((percentile_cont(0.5) within group(order by extract(epoch from((data->>'firstReplyAt')::timestamptz-created_at))/60) filter(where deleted_at is null and created_at>=now()-interval '30 days'))::numeric),
 'firstReplyP90Minutes',round((percentile_cont(0.9) within group(order by extract(epoch from((data->>'firstReplyAt')::timestamptz-created_at))/60) filter(where deleted_at is null and created_at>=now()-interval '30 days'))::numeric),
 'awaitingFirstReply',count(*) filter(where deleted_at is null and data->>'firstReplyAt' is null and created_at>=now()-interval '30 days'),
 'byLanguage',(select coalesce(jsonb_object_agg(language,n),'{}') from(select data->>'language' language,count(*) n from buyer_support_rooms where deleted_at is null group by data->>'language') x)) from buyer_support_rooms r;
$$;

create or replace function public.claim_buyer_support_cleanup(p_limit integer default 25) returns setof public.buyer_support_file_cleanup language sql security definer set search_path=public,pg_temp as $$
 update buyer_support_file_cleanup set attempts=attempts+1,locked_at=now() where id in
 (select id from buyer_support_file_cleanup where done_at is null and available_at<=now() and (locked_at is null or locked_at<now()-interval '5 minutes') order by available_at limit least(greatest(p_limit,1),50) for update skip locked) returning *;
$$;
create or replace function public.finish_buyer_support_cleanup(p_id uuid,p_attempt integer,p_error text default null) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare j uuid;
begin
 update buyer_support_file_cleanup set locked_at=null,last_error=left(p_error,120),
  done_at=case when p_error is null and now()>=verify_after then now() else null end,
  available_at=case when p_error is null then greatest(now(),verify_after) else now()+make_interval(secs=>least(3600,30*power(2,least(attempts,7))::integer)) end
 where id=p_id and attempts=p_attempt and locked_at is not null returning job_id into j;
 update buyer_support_deletions set status='complete',completed_at=now() where id=j and not exists(select 1 from buyer_support_file_cleanup where job_id=j and done_at is null);
end $$;

create or replace function public.claim_buyer_support_mail(p_limit integer default 10) returns setof public.buyer_support_mail language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update buyer_support_mail set status='exhausted' where status in('pending','failed') and attempts>=8;
 update buyer_support_mail set status='uncertain' where status in('pending','failed','processing') and first_attempt_at<now()-interval '23 hours';
 return query update buyer_support_mail m set status='processing',attempts=attempts+1,locked_at=now(),dispatch_started_at=null,first_attempt_at=coalesce(first_attempt_at,now())
 where m.id in(select q.id from buyer_support_mail q join buyer_support_rooms r on r.id=q.room_id where r.deleted_at is null
 and ((q.status in('pending','failed') and q.available_at<=now()) or(q.status='processing' and q.locked_at<now()-interval '5 minutes')) and q.attempts<8
 order by q.created_at limit least(greatest(p_limit,1),20) for update of q skip locked) returning m.*;
end $$;
create or replace function public.begin_buyer_support_dispatch(p_id uuid,p_attempt integer) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare rid uuid;ok boolean;
begin
 select room_id into rid from buyer_support_mail where id=p_id;
 perform 1 from buyer_support_rooms where id=rid and deleted_at is null for update;
 if not found then return false;end if;
 update buyer_support_mail set dispatch_started_at=now() where id=p_id and status='processing' and attempts=p_attempt and locked_at>now()-interval '5 minutes' returning true into ok;
 return coalesce(ok,false);
end $$;

-- API definition is appended below. All helpers are service-only.

CREATE OR REPLACE FUNCTION public.buyer_support_api(p_actor jsonb, p_guest text, p_body jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
 aid uuid := nullif(p_actor->>'id','')::uuid; adm boolean := coalesce((p_actor->>'admin')::boolean,false);
 act text := p_body->>'action'; rid uuid := nullif(p_body->>'roomId','')::uuid; r buyer_support_rooms%rowtype;
 m buyer_support_messages%rowtype; f buyer_support_files%rowtype; fid uuid; fs jsonb:='[]'; rd jsonb; msg jsonb; owner_key text:=coalesce(aid::text,p_guest);
 ids jsonb:=coalesce(p_body->'files','[]'); n integer; rooms jsonb; messages jsonb; extra jsonb:='{}'; boundary timestamptz; bid uuid; online boolean; before_id uuid; count_before integer;
 token text; stamp text:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'); cursor_created timestamptz; cursor_id uuid;
 target uuid; target_name text; v bigint; cursor_seq bigint; seen_seq bigint; after_id uuid;
 view_mode text:=coalesce(p_body->>'view',case when p_body->>'trash'='true' then 'trash' else 'active' end);
 flt text:=coalesce(p_body->>'filter','all'); term text:=lower(trim(coalesce(p_body->>'search','')));
 sort_mode text:=coalesce(p_body->>'sort','recent'); page_size integer:=least(greatest(coalesce((p_body->>'limit')::integer,50),1),100);
 page_cursor uuid:=nullif(p_body->>'cursor','')::uuid; request_id uuid:=nullif(p_body->>'requestKey','')::uuid;
 saved_action buyer_support_actions%rowtype; job uuid; signature text; lifecycle boolean; prior_request jsonb;
begin
 -- Defense in depth: administrator status is rechecked against the database.
 adm := adm and exists(select 1 from members where auth_id=aid and is_admin=true);
 if act in ('manage','presence','note','quote','archive','unarchive','trash','restore','purge','mail_retry') or p_body->>'role'='admin' or (act='snapshot' and p_body->>'admin'='true') then
  if not adm then raise exception 'forbidden'; end if;
 end if;
 adm:=adm and coalesce((act in ('manage','presence','note','quote','archive','unarchive','trash','restore','purge','mail_retry') or p_body->>'role'='admin' or p_body->>'admin'='true'),false);
 if act='resume' then
  select br.* into r from buyer_support_rooms br join buyer_support_continuations c on c.room_id=br.id where br.deleted_at is null and c.hash=p_body->>'tokenHash' and c.expires>now() for update of br,c;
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
 if act in('file','file_pending','discard','upload_complete') then
  select room_id into rid from buyer_support_files where id=(p_body->>'id')::uuid;
 end if;
 lifecycle:=act in('archive','unarchive','trash','restore','purge','manage','note','quote','mail_retry');
 if lifecycle and request_id is not null then
  perform pg_advisory_xact_lock(hashtextextended(aid::text||':'||request_id::text,1));
  signature:=md5((p_body-'requestKey')::text);
  select * into saved_action from buyer_support_actions where actor_id=aid and request_key=request_id;
  if found then
   if saved_action.request_hash<>signature then raise exception 'idempotency_conflict';end if;
   return saved_action.result;
  end if;
 end if;
 if act='send' then perform pg_advisory_xact_lock(hashtextextended(owner_key||':'||(p_body->>'key'),0));end if;
 if rid is not null then
  select * into r from buyer_support_rooms where id=rid for update;
  if not found or not adm and not coalesce((case when r.member_id is not null then r.member_id=aid else r.guest=p_guest end),false) then raise exception 'not_found';end if;
 end if;
 if rid is not null and r.deleted_at is not null and not(adm and act='snapshot' and view_mode='trash' or adm and act='file' and p_body->>'trash'='true' or adm and act in('restore','purge','trash')) then raise exception 'deleted';end if;
 if lifecycle and rid is null then raise exception 'invalid';end if;
 if lifecycle and p_body ? 'expectedRevision' and (p_body->>'expectedRevision')::bigint<>r.revision then raise exception 'state_conflict';end if;
 if act in('archive','unarchive','trash','restore','purge') then
  if request_id is null or not(p_body ? 'expectedRevision') then raise exception 'invalid';end if;
  if act='archive' then
   if r.deleted_at is not null or r.data->>'status'<>'resolved' then raise exception 'state_conflict';end if;
   update buyer_support_rooms set archived_at=coalesce(archived_at,now()),revision=revision+1 where id=rid;
  elsif act='unarchive' then
   update buyer_support_rooms set archived_at=null,revision=revision+1 where id=rid;
  elsif act='trash' then
   if p_body->>'reason' is null or p_body->>'reason' not in('spam','test','duplicate','other') then raise exception 'invalid';end if;
   update buyer_support_rooms set deleted_at=coalesce(deleted_at,now()),deleted_by=aid,deleted_reason=p_body->>'reason',deleted_detail=left(p_body->>'detail',200),revision=revision+1,continuation_hash=null,continuation_expires=null where id=rid;
   delete from buyer_support_continuations where room_id=rid;
   update buyer_support_mail set status='cancelled',locked_at=null,payload=payload-'link',last_error=null where room_id=rid and status<>'sent';
  elsif act='restore' then
   if r.deleted_at is null then raise exception 'state_conflict';end if;
   rd:=r.data;
   if nullif(rd->>'assignee','') is not null and not exists(select 1 from members where auth_id=(rd->>'assignee')::uuid and is_admin) then
    rd:=rd-'assignee'-'assigneeName';if rd->>'status'='welmes' then rd:=rd||'{"status":"unassigned"}';end if;
   end if;
   update buyer_support_rooms set data=rd,deleted_at=null,deleted_by=null,deleted_reason=null,deleted_detail=null,revision=revision+1 where id=rid;
  else
   if not exists(select 1 from buyer_support_permissions where actor_id=aid and can_purge) then raise exception 'forbidden';end if;
   if r.deleted_at is null then raise exception 'trash_required';end if;
   if p_body->>'confirmation' is distinct from r.number then raise exception 'confirmation';end if;
   -- A dispatch already started before trash may still finish; do not purge its bookkeeping until its bounded request settles.
   if exists(select 1 from buyer_support_mail where room_id=rid and dispatch_started_at>now()-interval '1 minute') then raise exception 'dispatch_inflight';end if;
   insert into buyer_support_deletions(room_id,number,actor_id) values(rid,r.number,aid) returning id into job;
   insert into buyer_support_file_cleanup(id,file_id,job_id,verify_after)
    select gen_random_uuid(),id::text,job,greatest(now(),created_at+interval '2 hours 5 minutes') from buyer_support_files where room_id=rid on conflict(file_id) do nothing;
   insert into buyer_support_tombstones select md5(owner),client_key from buyer_support_messages where room_id=rid on conflict do nothing;
   insert into buyer_support_tombstones select md5(s.owner),s.client_key from buyer_support_submissions s join buyer_support_messages m on m.id=s.message_id where m.room_id=rid on conflict do nothing;
   if to_regclass('public.traffic_events') is not null then
    execute 'delete from public.traffic_events where event=''inquiry_submitted'' and conversion_key in(select conversion_key from public.buyer_support_conversions where room_id=$1)' using rid;
   end if;
   delete from buyer_support_conversions where room_id=rid;
   delete from buyer_support_messages where room_id=rid;
   delete from buyer_support_files where room_id=rid;
   delete from buyer_support_continuations where room_id=rid;
   delete from buyer_support_mail where room_id=rid;
   delete from buyer_support_audit where room_id=rid;
   if exists(select 1 from buyer_support_legacy_map where room_id=rid) then
    delete from support_messages where room_id=rid;delete from support_rooms where id=rid;
   end if;
   delete from buyer_support_legacy_map where room_id=rid;
   delete from buyer_support_rooms where id=rid;
   update buyer_support_deletions set status='complete',completed_at=now() where id=job and not exists(select 1 from buyer_support_file_cleanup where job_id=job and done_at is null);
  end if;
  if act<>'purge' then insert into buyer_support_audit(room_id,actor_id,action) values(rid,aid,act);end if;
  extra:=jsonb_build_object('ok',true,'jobId',job);
  insert into buyer_support_actions values(aid,request_id,signature,rid,extra,now());return extra;
 end if;
 if act='read' then
  if rid is null then raise exception 'invalid';end if;
  if adm and r.deleted_at is not null then return '{"ok":true}';end if;
  select seq into seen_seq from buyer_support_messages where id=(p_body->>'messageId')::uuid and room_id=rid;
  if not found then raise exception 'invalid';end if;
  if adm then update buyer_support_rooms set read_admin_seq=greatest(read_admin_seq,seen_seq) where id=rid;
  else update buyer_support_rooms set read_buyer_seq=greatest(read_buyer_seq,seen_seq) where id=rid;end if;
  return '{"ok":true}';
 end if;
 if r.archived_at is not null and(act in('manage','note','quote') or act='send' and adm) then raise exception 'state_conflict';end if;
 if act='mail_retry' then
  if rid is null then raise exception 'invalid';end if;
  update buyer_support_mail set status='pending',attempts=0,available_at=now(),locked_at=null,last_error=null where id=(p_body->>'mailId')::uuid and room_id=rid and status in('failed','exhausted') and first_attempt_at>now()-interval '23 hours';
  if not found then raise exception 'retry_unsafe';end if;
  insert into buyer_support_audit(room_id,actor_id,action) values(rid,aid,act);extra:='{"ok":true}';if request_id is not null then insert into buyer_support_actions values(aid,request_id,signature,rid,extra,now());end if;return extra;
 end if;
 if act='snapshot' then
  adm:=adm and p_body->>'admin'='true';
  if view_mode not in('active','archive','trash') or flt not in('all','mine','unassigned','welmes','buyer','resolved','unread','overdue') or sort_mode not in('recent','oldest') or length(term)>200 then raise exception 'invalid';end if;
  if not adm and view_mode<>'active' then raise exception 'forbidden';end if;
  if rid is not null and adm and ((view_mode='trash')<>(r.deleted_at is not null)) then raise exception 'state_conflict';end if;
  with filtered as(
   select b.*,case when sort_mode='oldest' then coalesce((data->>'lastBuyerAt')::timestamptz,created_at) else updated_at end sort_at from buyer_support_rooms b
   where (case when adm then case view_mode when 'trash' then deleted_at is not null when 'archive' then deleted_at is null and archived_at is not null else deleted_at is null and archived_at is null end
    else deleted_at is null and(case when member_id is not null then member_id=aid else guest=p_guest end) end)
   and(not adm or (flt='all' or flt='mine' and data->>'assignee'=aid::text or flt='unassigned' and data->>'status'<>'resolved' and nullif(data->>'assignee','') is null or flt in('welmes','buyer','resolved') and data->>'status'=flt
    or flt='unread' and exists(select 1 from buyer_support_messages m where m.room_id=b.id and m.seq>b.read_admin_seq and m.data->>'role'='member')
    or flt='overdue' and data->>'status' in('unassigned','welmes') and coalesce((data->>'lastBuyerAt')::timestamptz,created_at)<now()-interval '24 hours'))
   and(not adm or term='' or position(term in lower(coalesce(data->>'name','')||' '||email||' '||number))>0)
  ),cursor_row as(select sort_at,id from filtered where id=page_cursor),page as(
   select * from filtered f where page_cursor is null or (case when sort_mode='oldest' then (f.sort_at,f.id)>(select sort_at,id from cursor_row) else (f.sort_at,f.id)<(select sort_at,id from cursor_row) end)
   order by case when sort_mode='oldest' then sort_at end asc,case when sort_mode<>'oldest' then sort_at end desc,case when sort_mode='oldest' then id end asc,case when sort_mode<>'oldest' then id end desc limit page_size+1
  ),shown as(select * from page limit page_size)
  select coalesce((select jsonb_agg(buyer_support_view(b,adm,false) order by case when sort_mode='oldest' then x.sort_at end asc,case when sort_mode<>'oldest' then x.sort_at end desc,case when sort_mode='oldest' then x.id end asc,case when sort_mode<>'oldest' then x.id end desc) from shown x join buyer_support_rooms b on b.id=x.id),'[]'),
   jsonb_build_object('total',(select count(*) from filtered),'nextCursor',case when(select count(*) from page)>page_size then(select id from shown order by case when sort_mode='oldest' then sort_at end desc,case when sort_mode<>'oldest' then sort_at end asc,case when sort_mode='oldest' then id end desc,case when sort_mode<>'oldest' then id end asc limit 1) else null end) into rooms,extra;
  if rid is not null then
   select * into r from buyer_support_rooms where id=rid;
   select coalesce(jsonb_agg(case when x->>'id'=rid::text then buyer_support_view(r,adm,true) else x end),'[]') into rooms from jsonb_array_elements(rooms)x;
   if not exists(select 1 from jsonb_array_elements(rooms)x where x->>'id'=rid::text) then rooms:=rooms||jsonb_build_array(buyer_support_view(r,adm,true));end if;
  end if;
  before_id:=nullif(p_body->>'before','')::uuid;after_id:=nullif(p_body->>'after','')::uuid;
  if before_id is not null and after_id is not null then raise exception 'invalid';end if;
  cursor_seq:=null;
  if coalesce(before_id,after_id) is not null then
   select seq into cursor_seq from buyer_support_messages where id=coalesce(before_id,after_id) and room_id=rid;
   if not found then raise exception 'invalid';end if;
  end if;
  select coalesce(jsonb_agg(x.data||jsonb_build_object('sequence',x.seq) order by x.seq),'[]') into messages from(
   select data,seq from buyer_support_messages where room_id=rid and(before_id is null or seq<cursor_seq) and(after_id is null or seq>cursor_seq)
   order by case when after_id is not null then seq end asc,case when after_id is null then seq end desc limit 50)x;
  select count(*) into count_before from(select 1 from buyer_support_messages where room_id=rid and(before_id is null or seq<cursor_seq) and(after_id is null or seq>cursor_seq) limit 51)x;
  select exists(select 1 from buyer_support_presence where accepting and heartbeat>now()-interval '75 seconds') into online;
  if adm then
   extra:=extra||jsonb_build_object('metrics',buyer_support_metrics(),'capabilities',jsonb_build_object('operations',true,'canPurge',exists(select 1 from buyer_support_permissions where actor_id=aid and can_purge)),
    'staff',(select coalesce(jsonb_agg(jsonb_build_object('id',auth_id,'name',coalesce(to_jsonb(m)->>'company_name',auth_id::text))),'[]') from members m where is_admin and auth_id is not null),
    'audit',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from(select actor_id,action,created_at from buyer_support_audit where room_id=rid order by created_at desc,id desc limit 50)x),
    'deletions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from(select d.id,d.number,d.status,d.created_at,(select count(*) from buyer_support_file_cleanup where job_id=d.id and done_at is null) pending_files,(select max(attempts) from buyer_support_file_cleanup where job_id=d.id) attempts from buyer_support_deletions d order by created_at desc limit 20)x),
    'outbox',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'roomId',x.room_id,'number',x.payload->>'number','email',x.payload->>'email','kind',x.kind,'status',x.status,'language',x.payload->>'language','link','','attempts',x.attempts,'availableAt',x.available_at,'lastError',x.last_error,'sentAt',x.sent_at,'retryable',x.status in('failed','exhausted') and x.first_attempt_at>now()-interval '23 hours')),'[]') from(select * from buyer_support_mail order by created_at desc limit 30)x));
  end if;
  return jsonb_build_object('rooms',rooms,'messages',messages,'online',online,'hasOlder',after_id is null and count_before>50,'hasNewer',after_id is not null and count_before>50)||extra;
 end if;
 if act in ('file','file_pending','discard','upload_complete') then
  select * into f from buyer_support_files where id=(p_body->>'id')::uuid for update;
  if not found or f.expired then raise exception 'not_found';end if;
  if f.room_id is not null then
   select * into r from buyer_support_rooms where id=f.room_id;
   if not adm and not coalesce((case when r.member_id is not null then r.member_id=aid else r.guest=p_guest end),false) then raise exception 'not_found';end if;
  elsif not coalesce((case when f.member_id is not null then f.member_id=aid else f.guest=p_guest end),false) then raise exception 'not_found';end if;
  if act='discard' then if f.room_id is not null then raise exception 'forbidden';end if; insert into buyer_support_file_cleanup(id,file_id,verify_after) values(gen_random_uuid(),f.id::text,greatest(now(),f.created_at+interval '2 hours 5 minutes')) on conflict(file_id) do nothing;delete from buyer_support_files where id=f.id;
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
  if rid is null or (p_body ? 'status' and (p_body->>'status' is null or p_body->>'status' not in('unassigned','welmes','buyer','resolved'))) then raise exception 'invalid';end if;
  rd:=r.data;
  if p_body ? 'assignee' or p_body->>'assign'='true' then
   target:=case when p_body->>'assign'='true' then aid else nullif(p_body->>'assignee','')::uuid end;
   if target is null then rd:=rd-'assignee'-'assigneeName';
   else
    select coalesce(to_jsonb(m)->>'company_name',target::text) into target_name from members m where auth_id=target and is_admin;
    if not found then raise exception 'invalid';end if;
    rd:=rd||jsonb_build_object('assignee',target,'assigneeName',target_name);
   end if;
  end if;
  if p_body ? 'status' then rd:=rd||jsonb_build_object('status',p_body->>'status');if p_body->>'status'='unassigned' then rd:=rd-'assignee'-'assigneeName';end if;end if;
  if rd->>'status' in('unassigned','welmes') then rd:=rd||jsonb_build_object('status',case when nullif(rd->>'assignee','') is null then 'unassigned' else 'welmes' end);end if;
  if rd->>'status'='resolved' then rd:=rd||jsonb_build_object('resolvedAt',stamp);else rd:=rd-'resolvedAt';end if;
  update buyer_support_rooms set data=rd,revision=revision+1,archived_at=case when rd->>'status'='resolved' then archived_at else null end where id=rid;
  insert into buyer_support_audit(room_id,actor_id,action) values(rid,aid,case when p_body ? 'assignee' or p_body->>'assign'='true' then 'assigned' else rd->>'status' end);
  extra:='{"ok":true}';
  if request_id is not null then insert into buyer_support_actions values(aid,request_id,signature,rid,extra,now());end if;
  return extra;
 end if;
 if act in ('note','quote') then
  if rid is null then raise exception 'invalid';end if;
  if act='note' then rd:=jsonb_set(r.data,'{notes}',coalesce(r.data->'notes','[]')||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'content',p_body->>'content','author',p_actor->>'name','createdAt',stamp)));
  else rd:=jsonb_set(r.data,'{quotes}',coalesce(r.data->'quotes','[]')||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'amount',p_body->'amount','currency',p_body->>'currency','status','draft','author',p_actor->>'name','createdAt',stamp)));end if;
  update buyer_support_rooms set data=rd,revision=revision+1 where id=rid;
  insert into buyer_support_audit(room_id,actor_id,action) values(rid,aid,act);
  extra:='{"ok":true}';if request_id is not null then insert into buyer_support_actions values(aid,request_id,signature,rid,extra,now());end if;return extra;
 end if;
 if act<>'send' then raise exception 'invalid';end if;
 if exists(select 1 from buyer_support_tombstones where buyer_support_tombstones.owner_key=md5(coalesce(aid::text,p_guest)) and client_key=p_body->>'key') then raise exception 'not_found';end if;
 if rid is null then perform pg_advisory_xact_lock(hashtextextended('support-initial:'||owner_key,0));end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_key||':'||(p_body->>'key'),0));
 select bm.* into m from buyer_support_messages bm where (bm.owner=owner_key and bm.client_key=p_body->>'key') or exists(select 1 from buyer_support_submissions s where s.owner=owner_key and s.client_key=p_body->>'key' and s.message_id=bm.id) limit 1;
 if found then
  select * into r from buyer_support_rooms where id=m.room_id for update;
  if not found or not adm and not coalesce(case when r.member_id is not null then r.member_id=aid else r.guest=p_guest end,false) then raise exception 'not_found';end if;
  if r.deleted_at is not null then raise exception 'deleted';end if;
  if rid is not null and rid<>m.room_id or m.data->>'content' is distinct from p_body->>'content' then raise exception 'idempotency_conflict';end if;
  select s.request into prior_request from buyer_support_submissions s where s.message_id=m.id order by s.created_at limit 1;
  if rid is null and prior_request is not null and prior_request is distinct from jsonb_build_object('content',p_body->'content','email',p_body->'email','name',p_body->'name','language',p_body->'language','topic',p_body->'topic','context',p_body->'context','files',coalesce(p_body->'files','[]'::jsonb)) then raise exception 'idempotency_conflict';end if;
  if (select coalesce(jsonb_agg(x order by x),'[]') from jsonb_array_elements_text(coalesce(p_body->'files','[]'))x) is distinct from (select coalesce(jsonb_agg(x->>'id' order by x->>'id'),'[]') from jsonb_array_elements(coalesce(m.data->'files','[]'))x) then raise exception 'idempotency_conflict';end if;
  return jsonb_build_object('roomId',m.room_id,'message',m.data||jsonb_build_object('sequence',m.seq));
 end if;
 if rid is null and p_body->>'role'='member' then
  select bm.* into m from buyer_support_submissions s join buyer_support_messages bm on bm.id=s.message_id join buyer_support_rooms br on br.id=bm.room_id
  where s.owner=owner_key and s.created_at>=now()-interval '10 minutes' and br.deleted_at is null
   and s.request=jsonb_build_object('content',p_body->'content','email',p_body->'email','name',p_body->'name','language',p_body->'language','topic',p_body->'topic','context',p_body->'context','files',coalesce(p_body->'files','[]'::jsonb))
   and(case when br.member_id is not null then br.member_id=aid else br.guest=p_guest end) order by s.created_at limit 1 for update of br;
  if found then
   insert into buyer_support_submissions(owner,client_key,request,message_id,created_at) select owner_key,p_body->>'key',s.request,m.id,s.created_at from buyer_support_submissions s where s.message_id=m.id order by s.created_at limit 1 on conflict do nothing;
   return jsonb_build_object('roomId',m.room_id,'message',m.data||jsonb_build_object('sequence',m.seq));
  end if;
 end if;
 if adm and rid is not null and p_body ? 'expectedRevision' and (p_body->>'expectedRevision')::bigint<>r.revision then raise exception 'state_conflict';end if;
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
 if nullif(p_body->>'roomId','') is null and p_body->>'role'='member' then
  insert into buyer_support_submissions(owner,client_key,request,message_id)
  values(owner_key,p_body->>'key',jsonb_build_object('content',p_body->'content','email',p_body->'email','name',p_body->'name','language',p_body->'language','topic',p_body->'topic','context',p_body->'context','files',coalesce(p_body->'files','[]'::jsonb)),bid);
 end if;

 rd:=r.data||jsonb_build_object('updatedAt',stamp,'lastMessage',p_body->>'content');
 if p_body->>'role'='admin' then
  rd:=rd||jsonb_build_object('unreadBuyer',coalesce((rd->>'unreadBuyer')::integer,0)+1,'status','buyer','firstReplyAt',coalesce(rd->>'firstReplyAt',stamp));
  insert into buyer_support_continuations(hash,room_id) values(p_body->>'tokenHash',rid);
  insert into buyer_support_mail(room_id,kind,payload) values(rid,'reply',jsonb_build_object('email',r.email,'number',r.number,'language',rd->>'language','link','/'||(rd->>'language')||(p_body->>'link')));
 else
  rd:=rd||jsonb_build_object('unreadAdmin',coalesce((rd->>'unreadAdmin')::integer,0)+1,'status',case when rd->>'assignee' is null then 'unassigned' else 'welmes' end);
  if r.data->>'lastMessage' is not null then insert into buyer_support_mail(room_id,kind,payload) values(rid,'staff',jsonb_build_object('email',r.email,'number',r.number,'language',rd->>'language','link','/admin?tab=support'));end if;
 end if;
 rd:=rd-'resolvedAt';if p_body->>'role'<>'admin' then rd:=rd||jsonb_build_object('lastBuyerAt',stamp);end if;
 update buyer_support_rooms set data=rd,updated_at=now(),revision=revision+1,archived_at=null where id=rid;
 select seq into v from buyer_support_messages where id=bid;
 return jsonb_build_object('roomId',rid,'message',msg||jsonb_build_object('sequence',v));
end $function$
;
create or replace function public.buyer_support_legacy_allowed(p_id uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select not exists(select 1 from buyer_support_legacy_map where room_id=p_id) and not exists(select 1 from buyer_support_deletions where room_id=p_id);
$$;
revoke all on function public.buyer_support_legacy_allowed(uuid) from public;
grant execute on function public.buyer_support_legacy_allowed(uuid) to anon,authenticated,service_role;
drop policy if exists buyer_support_legacy_retired on public.support_rooms;
create policy buyer_support_legacy_retired on public.support_rooms as restrictive for all to anon,authenticated using(false) with check(false);
drop policy if exists buyer_support_messages_retired on public.support_messages;
create policy buyer_support_messages_retired on public.support_messages as restrictive for all to anon,authenticated using(false) with check(false);
create or replace function public.guard_buyer_support_legacy_write() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not buyer_support_legacy_allowed((case when tg_table_name='support_rooms' then to_jsonb(new)->>'id' else to_jsonb(new)->>'room_id' end)::uuid) then raise exception 'support_route_retired';end if;
 return new;
end $$;
drop trigger if exists buyer_support_legacy_write on public.support_rooms;
create trigger buyer_support_legacy_write before insert or update on public.support_rooms for each row execute function public.guard_buyer_support_legacy_write();
drop trigger if exists buyer_support_legacy_write on public.support_messages;
create trigger buyer_support_legacy_write before insert or update on public.support_messages for each row execute function public.guard_buyer_support_legacy_write();
create or replace function public.buyer_support_register_conversion(p_room uuid,p_key text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform 1 from buyer_support_rooms where id=p_room and deleted_at is null for update;
 if not found then return false;end if;
 if length(p_key)<>64 then raise exception 'invalid';end if;
 insert into buyer_support_conversions values(p_room,p_key) on conflict do nothing;return true;
end $$;
do $$ declare f record;begin
 for f in select oid::regprocedure signature from pg_proc where pronamespace='public'::regnamespace and proname in('buyer_support_api','buyer_support_view','buyer_support_metrics','claim_buyer_support_cleanup','finish_buyer_support_cleanup','claim_buyer_support_mail','begin_buyer_support_dispatch','buyer_support_register_conversion','guard_buyer_support_legacy_write') loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;
-- Preserve the installed console's unrelated behavior and repair either known support counter.
do $$ declare d text;begin
 if to_regprocedure('public.admin_console_snapshot(integer)') is not null then
  select pg_get_functiondef('public.admin_console_snapshot(integer)'::regprocedure) into d;
  d:=replace(d,'(select count(*) from public.support_rooms where status=''open'' and unread_admin>0)','(public.buyer_support_metrics()->>''unread'')::integer');
  d:=replace(d,'(select count(*) from public.buyer_support_rooms where data->>''status''<>''resolved'' and coalesce((data->>''unreadAdmin'')::integer,0)>0)','(public.buyer_support_metrics()->>''unread'')::integer');
  execute d;
 end if;
end $$;
create or replace function public.buyer_support_conversion_visible(p_key text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select not exists(select 1 from buyer_support_conversions where conversion_key=p_key) or exists(select 1 from buyer_support_conversions c join buyer_support_rooms r on r.id=c.room_id where c.conversion_key=p_key and r.deleted_at is null);
$$;
revoke all on function public.buyer_support_conversion_visible(text) from public,anon,authenticated;
grant execute on function public.buyer_support_conversion_visible(text) to service_role;
do $$ declare d text;f record;begin
 if to_regprocedure('public.record_traffic_event(jsonb,text,text)') is not null then
  select pg_get_functiondef('public.record_traffic_event(jsonb,text,text)'::regprocedure) into d;
  if position('buyer_support_conversions' in d)=0 then
   d:=replace(d,'begin', $patch$begin
 if kind='inquiry_submitted' then
  perform 1 from public.buyer_support_rooms br join public.buyer_support_conversions c on c.room_id=br.id where c.conversion_key=p_conversion and br.deleted_at is null for update of br;
  if not found then return;end if;
 end if;
$patch$);
   execute d;
  end if;
 end if;
 for f in select oid from pg_proc where pronamespace='public'::regnamespace and proname in('admin_traffic_snapshot','admin_commerce_measurement') loop
  select pg_get_functiondef(f.oid) into d;
  if position('buyer_support_conversion_visible' in d)=0 then
   d:=replace(d,'from public.traffic_events where occurred_at', 'from public.traffic_events where (event<>''inquiry_submitted'' or public.buyer_support_conversion_visible(conversion_key)) and occurred_at');
   d:=replace(d,'where e.occurred_at>=start_at','where (e.event<>''inquiry_submitted'' or public.buyer_support_conversion_visible(e.conversion_key)) and e.occurred_at>=start_at');
   execute d;
  end if;
 end loop;
end $$;
-- Cancelled messages are not outstanding operational work.
do $$ declare d text;fragment text;revised text;a integer;b integer;begin
 if to_regprocedure('public.admin_operations_health()') is not null then
  select pg_get_functiondef('public.admin_operations_health()'::regprocedure) into d;
  a:=position('(''supportMail''' in d);b:=position('(''webhooks''' in d);
  if a>0 and b>a then
   fragment:=substring(d from a for b-a);revised:=replace(fragment,'status<>''sent''','status not in(''sent'',''cancelled'')');
   revised:=replace(revised,'''totalCount'',count(*)','''cancelledCount'',count(*) filter(where status=''cancelled''),''exhaustedCount'',count(*) filter(where status=''exhausted''),''uncertainCount'',count(*) filter(where status=''uncertain''),''totalCount'',count(*)');
   if position('''cancelledCount''' in fragment)>0 then revised:=fragment;end if;
   d:=replace(d,fragment,revised);execute d;
  end if;
 end if;
end $$;
commit;
