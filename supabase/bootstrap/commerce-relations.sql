-- Fresh-install foundation for relations used by the existing client.
-- Run after supabase_schema.sql, before dated migrations. No production seed data.
create table if not exists public.cart_items (
  member_id uuid not null references public.members(id) on delete cascade,
  product_id bigint not null references public.products(id),
  set_option_id text not null default '',
  product_snapshot jsonb not null check(jsonb_typeof(product_snapshot)='object'),
  set_option jsonb check(set_option is null or jsonb_typeof(set_option)='object'),
  quantity integer not null check(quantity between 1 and 10000),
  updated_at timestamptz not null default now(),
  primary key(member_id,product_id,set_option_id),
  check(length(set_option_id)<=100),
  check((set_option is null and set_option_id='') or (set_option->>'id'=set_option_id))
);
alter table public.cart_items enable row level security;
revoke all on public.cart_items from public,anon,authenticated;
grant select,insert,update,delete on public.cart_items to authenticated;
drop policy if exists cart_owner on public.cart_items;
create policy cart_owner on public.cart_items for all to authenticated
using(exists(select 1 from public.members m where m.id=member_id and m.auth_id=auth.uid() and (m.status='approved' or m.is_admin)))
with check(exists(select 1 from public.members m where m.id=member_id and m.auth_id=auth.uid() and (m.status='approved' or m.is_admin)));

create table if not exists public.reviews (
 id uuid primary key default gen_random_uuid(),
 product_id bigint not null references public.products(id),
 member_id uuid not null references public.members(id),
 member_name text not null,
 rating integer not null check(rating between 1 and 5),
 content text not null check(length(trim(content)) between 1 and 4000),
 created_at timestamptz not null default now(),
 unique(product_id,member_id)
);
alter table public.reviews enable row level security;
revoke all on public.reviews from public,anon,authenticated;
grant select,insert on public.reviews to authenticated;
drop policy if exists reviews_approved_read on public.reviews;
create policy reviews_approved_read on public.reviews for select to authenticated using(exists(select 1 from public.members m where m.auth_id=auth.uid() and (m.status='approved' or m.is_admin)));
drop policy if exists reviews_owner_insert on public.reviews;
create policy reviews_owner_insert on public.reviews for insert to authenticated with check(exists(select 1 from public.members m where m.id=member_id and m.auth_id=auth.uid() and (m.status='approved' or m.is_admin)));
create or replace function public.stamp_review_author() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 select company_name into new.member_name from public.members where id=new.member_id and auth_id=auth.uid() and (status='approved' or is_admin);
 if new.member_name is null then raise exception 'MEMBER_NOT_APPROVED' using errcode='42501'; end if;
 new.created_at=now(); return new;
end$$;
revoke all on function public.stamp_review_author() from public,anon,authenticated;
drop trigger if exists stamp_review_author on public.reviews;
create trigger stamp_review_author before insert on public.reviews for each row execute function public.stamp_review_author();
-- Neither cart snapshots nor reviews establish an order price or a verified purchase.
