CREATE OR REPLACE FUNCTION public.buyer_support_api(p_actor jsonb, p_guest text, p_body jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

 -- Serialize initial submissions across tabs/instances, including different retry keys.
 if rid is null then
  perform pg_advisory_xact_lock(hashtextextended('support-initial:'||owner_key,0));
 end if;
 select bm.* into m from buyer_support_submissions s
 join buyer_support_messages bm on bm.id=s.message_id
 join buyer_support_rooms br on br.id=bm.room_id
 where s.owner=owner_key and s.client_key=p_body->>'key'
 and (case when br.member_id is not null then br.member_id=aid else br.guest=p_guest end);
 if found then return jsonb_build_object('roomId',m.room_id,'message',m.data);end if;
 if rid is null and p_body->>'role'='member' then
  select bm.* into m from buyer_support_submissions s
  join buyer_support_messages bm on bm.id=s.message_id
  join buyer_support_rooms br on br.id=bm.room_id
  where s.owner=owner_key and s.created_at>=now()-interval '10 minutes'
  and s.request=jsonb_build_object('content',p_body->'content','email',p_body->'email','name',p_body->'name','language',p_body->'language','topic',p_body->'topic','context',p_body->'context','files',coalesce(p_body->'files','[]'::jsonb))
  and (case when br.member_id is not null then br.member_id=aid else br.guest=p_guest end)
  order by s.created_at limit 1;
  if found then
   insert into buyer_support_submissions(owner,client_key,request,message_id,created_at)
   select owner_key,p_body->>'key',s.request,m.id,s.created_at from buyer_support_submissions s where s.message_id=m.id order by s.created_at limit 1
   on conflict do nothing;
   return jsonb_build_object('roomId',m.room_id,'message',m.data);
  end if;
 end if;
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
 update buyer_support_rooms set data=rd,updated_at=now() where id=rid;
 return jsonb_build_object('roomId',rid,'message',msg);
end $function$
