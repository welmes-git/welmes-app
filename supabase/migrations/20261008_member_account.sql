begin;
-- Shipping fields consumed by both buyer and admin screens were absent from the live schema.
alter table public.orders add column if not exists tracking_carrier text, add column if not exists tracking_number text, add column if not exists tracking_shipped_at date;
create table if not exists public.member_wishlist (
 member_id uuid not null references public.members(id) on delete cascade,
 product_id bigint not null references public.products(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(member_id,product_id)
);
alter table public.member_wishlist enable row level security;
revoke all on public.member_wishlist from anon,authenticated;
grant select on public.member_wishlist to authenticated;
drop policy if exists member_wishlist_own on public.member_wishlist;
create policy member_wishlist_own on public.member_wishlist for select to authenticated using(exists(select 1 from public.members m where m.id=member_id and m.auth_id=auth.uid()));
create table if not exists public.member_wishlist_imports (member_id uuid primary key references public.members(id) on delete cascade, created_at timestamptz not null default now());
alter table public.member_wishlist_imports enable row level security;
revoke all on public.member_wishlist_imports from anon,authenticated;

create or replace function public.merge_my_wishlist(p_product_ids bigint[] default '{}') returns bigint[] language plpgsql security definer set search_path=public as $$
declare mid uuid; result bigint[];
begin
 select id into mid from public.members where auth_id=auth.uid();
 if mid is null then raise exception 'AUTH_REQUIRED'; end if;
 if cardinality(p_product_ids)>1000 then raise exception 'WISHLIST_TOO_LARGE'; end if;
 insert into public.member_wishlist_imports(member_id) values(mid) on conflict do nothing;
 if found then
  insert into public.member_wishlist(member_id,product_id) select mid,p.id from public.products_public p where p.id=any(p_product_ids) on conflict do nothing;
 end if;
 select coalesce(array_agg(product_id order by created_at desc,product_id),'{}') into result from public.member_wishlist where member_id=mid;
 return result;
end $$;
create or replace function public.set_my_wishlist(p_product_id bigint,p_saved boolean) returns void language plpgsql security definer set search_path=public as $$
declare mid uuid;
begin
 select id into mid from public.members where auth_id=auth.uid();
 if mid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_saved then
  if not exists(select 1 from public.products_public where id=p_product_id) then raise exception 'PRODUCT_NOT_AVAILABLE'; end if;
  insert into public.member_wishlist(member_id,product_id) values(mid,p_product_id) on conflict do nothing;
 else delete from public.member_wishlist where member_id=mid and product_id=p_product_id;
 end if;
end $$;
create or replace function public.clear_my_wishlist() returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 delete from public.member_wishlist where member_id in(select id from public.members where auth_id=auth.uid());
end $$;

create or replace function public.update_my_contact(p_phone text,p_address text) returns public.members language plpgsql security definer set search_path=public as $$
declare m public.members;
begin
 select * into m from public.members where auth_id=auth.uid() for update;
 if m.id is null then raise exception 'AUTH_REQUIRED'; end if;
 if m.status is distinct from 'approved' and not coalesce(m.is_admin,false) then raise exception 'MEMBER_CONTACT_LOCKED'; end if;
 if p_phone is null or p_phone !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'INVALID_PHONE'; end if;
 if length(coalesce(p_address,''))>2000 then raise exception 'INVALID_ADDRESS'; end if;
 update public.members set phone=p_phone,address=trim(coalesce(p_address,'')) where id=m.id returning * into m;
 return m;
end $$;
create or replace function public.guard_approved_member_identity() returns trigger language plpgsql set search_path=public as $$
begin
 if current_user in ('postgres','supabase_admin') or coalesce(auth.role(),'')='service_role' or public.is_admin() then return new; end if;
 if old.status='approved' and row(new.company_name,new.business_number,new.representative,new.certificate_url,new.business_country) is distinct from row(old.company_name,old.business_number,old.representative,old.certificate_url,old.business_country) then raise exception 'APPROVED_IDENTITY_LOCKED'; end if;
 return new;
end $$;
drop trigger if exists guard_approved_member_identity on public.members;
create trigger guard_approved_member_identity before update on public.members for each row execute function public.guard_approved_member_identity();
revoke all on function public.merge_my_wishlist(bigint[]),public.set_my_wishlist(bigint,boolean),public.clear_my_wishlist(),public.update_my_contact(text,text) from public,anon;
grant execute on function public.merge_my_wishlist(bigint[]),public.set_my_wishlist(bigint,boolean),public.clear_my_wishlist(),public.update_my_contact(text,text) to authenticated;
commit;
