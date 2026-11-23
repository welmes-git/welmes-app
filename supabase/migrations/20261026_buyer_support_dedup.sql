begin;
-- Keep retry aliases separate from messages; deleting a message removes its aliases.
create table if not exists public.buyer_support_submissions (
 owner text not null, client_key text not null, request jsonb not null,
 message_id uuid not null references public.buyer_support_messages(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(owner,client_key)
);
create index if not exists buyer_support_submissions_recent_idx on public.buyer_support_submissions(owner,created_at desc);
alter table public.buyer_support_submissions enable row level security;
revoke all on public.buyer_support_submissions from public,anon,authenticated;
grant all on public.buyer_support_submissions to service_role;
-- Patch the installed function so later access/deletion fixes are preserved.
do $migration$
declare definition text; anchor text := ' -- Serializing just this actor/key prevents duplicate thread creation across server instances.';
begin
 select pg_get_functiondef('public.buyer_support_api(jsonb,text,jsonb)'::regprocedure) into definition;
 if position('buyer_support_submissions' in definition)>0 then return;end if;
 if position(anchor in definition)=0 then raise exception 'Unsupported buyer_support_api: retry anchor missing';end if;
 definition:=replace(definition,anchor,$patch$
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
$patch$||anchor);
 anchor:=' insert into buyer_support_messages(id,room_id,owner,client_key,data) values(bid,rid,owner_key,p_body->>''key'',msg);';
 if position(anchor in definition)=0 then raise exception 'Unsupported buyer_support_api: message anchor missing';end if;
 definition:=replace(definition,anchor,anchor||$patch$
 if nullif(p_body->>'roomId','') is null and p_body->>'role'='member' then
  insert into buyer_support_submissions(owner,client_key,request,message_id)
  values(owner_key,p_body->>'key',jsonb_build_object('content',p_body->'content','email',p_body->'email','name',p_body->'name','language',p_body->'language','topic',p_body->'topic','context',p_body->'context','files',coalesce(p_body->'files','[]'::jsonb)),bid);
 end if;
$patch$);
 execute definition;
end $migration$;
commit;
