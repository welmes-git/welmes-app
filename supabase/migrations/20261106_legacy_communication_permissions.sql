-- Local implementation dated 2026-10-19; not applied to any connected database.
begin;
create or replace function public.increment_room_unread(room uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode='42501';end if;
 if not exists(select 1 from public.support_rooms r where r.id=room and
   (public.is_admin() or r.member_id=auth.uid() or r.member_id in(select id from public.members where auth_id=auth.uid()))) then
   raise exception 'ROOM_ACCESS_DENIED' using errcode='42501';
 end if;
 update public.support_rooms set unread_admin=coalesce(unread_admin,0)+1 where id=room;
end $$;
revoke all on function public.increment_room_unread(uuid) from public,anon,authenticated;
grant execute on function public.increment_room_unread(uuid) to authenticated;

-- The legacy room RLS still controls visibility. This trigger additionally
-- validates message identity even when a room owner can write that room.
create or replace function public.guard_support_message_identity()
returns trigger language plpgsql set search_path=public as $$
begin
 if auth.uid() is not null then
  if new.sender_id<>auth.uid() and not exists(select 1 from public.members m where m.id=new.sender_id and m.auth_id=auth.uid()) then
   raise exception 'INVALID_MESSAGE_SENDER' using errcode='42501';
  end if;
  if (new.role='admin') is distinct from public.is_admin() then
   raise exception 'INVALID_MESSAGE_ROLE' using errcode='42501';
  end if;
  if tg_op='UPDATE' and (new.sender_id is distinct from old.sender_id or new.role is distinct from old.role or new.room_id is distinct from old.room_id) then
   raise exception 'MESSAGE_IDENTITY_IMMUTABLE' using errcode='42501';
  end if;
 end if;
 return new;
end $$;
drop trigger if exists guard_support_message_identity on public.support_messages;
create trigger guard_support_message_identity before insert or update on public.support_messages for each row execute function public.guard_support_message_identity();
revoke all on function public.guard_support_message_identity() from public,anon,authenticated;

drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications for insert to authenticated with check(public.is_admin());
-- A recipient can mark a notice read, but cannot rewrite its sender's content.
revoke update on public.notifications from public,anon,authenticated;
grant update(read) on public.notifications to authenticated;
commit;
