begin;
create or replace function public.admin_member_mail_language(p_member_id uuid)
returns text language plpgsql security definer set search_path=public,auth as $$
declare selected_language text;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 select nullif(u.raw_user_meta_data->>'language','') into selected_language from public.members m join auth.users u on u.id=m.auth_id where m.id=p_member_id;
 return coalesce(selected_language,'en');
end $$;
revoke all on function public.admin_member_mail_language(uuid) from public,anon;
grant execute on function public.admin_member_mail_language(uuid) to authenticated;

create or replace function public.queue_member_information_request(p_member_id uuid,p_reason text,p_language text,p_items text[],p_note text default '')
returns void language plpgsql security definer set search_path=public as $$
declare queued_id uuid;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if p_language is null or p_language not in ('en','ja','zh','zh-TW','ko','es','fr','de','vi','th','id','fil','ru') then raise exception 'INVALID_LANGUAGE'; end if;
 if p_items is null or cardinality(p_items) not between 1 and 5 or array_position(p_items,null) is not null or not p_items <@ array['country','number','company','certificate','industry']::text[] then raise exception 'INVALID_REQUEST_ITEMS'; end if;
 if length(coalesce(p_note,''))>1000 then raise exception 'NOTE_TOO_LONG'; end if;
 perform public.request_member_changes(p_member_id,p_reason);
 select id into queued_id from public.member_mail_outbox where member_id=p_member_id and event='changes_requested' and audience='member' and status='pending' order by created_at desc,id desc limit 1 for update;
 if queued_id is null then raise exception 'REQUEST_MAIL_NOT_QUEUED'; end if;
 update public.member_mail_outbox set payload=payload||jsonb_build_object('language',p_language,'requestItems',to_jsonb(p_items),'note',coalesce(p_note,'')) where id=queued_id;
end $$;
revoke all on function public.queue_member_information_request(uuid,text,text,text[],text) from public,anon;
grant execute on function public.queue_member_information_request(uuid,text,text,text[],text) to authenticated;
commit;
