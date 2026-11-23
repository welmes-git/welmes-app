begin;
create or replace function public.growth_product_blockers(p public.products,p_name text default null) returns text[] language plpgsql stable set search_path=public as $$
declare reasons text[] := '{}'; candidate text := trim(coalesce(p_name,case when p.name_en_status in ('auto_approved','human_approved') then p.name_en else p.name_i18n->>'en' end,p.name_en,''));
begin
 if candidate='' or length(candidate)>120 or public.contains_japanese(candidate) then reasons:=array_append(reasons,'english_name'); end if;
 if coalesce(p.description_i18n_status,'pending') not in ('auto_approved','human_locked') then reasons:=array_append(reasons,'description_review'); end if;
 if length(trim(coalesce(p.description_i18n->'en'->>'overview','')))<20 then reasons:=array_append(reasons,'english_description'); end if;
 if nullif(trim(p.image),'') is null then reasons:=array_append(reasons,'image'); end if;
 if coalesce(p.stock,0)<=0 then reasons:=array_append(reasons,'stock'); end if;
 if coalesce(p.wholesale_price,0)<=0 then reasons:=array_append(reasons,'buyer_price'); end if;
 if jsonb_typeof(p.set_options) is distinct from 'array' then reasons:=array_append(reasons,'set_options');
 elsif not exists(select 1 from jsonb_array_elements(p.set_options) opt where coalesce(opt->>'id','')<>'' and coalesce(opt->>'unitsPerSet','') ~ '^[1-9][0-9]*$' and coalesce(opt->>'wholesalePrice','') ~ '^[1-9][0-9]*(\.[0-9]+)?$') then reasons:=array_append(reasons,'set_options'); end if;
 return reasons;
end $$;

create table if not exists public.product_launch_reviews(
 id uuid primary key default gen_random_uuid(),product_id bigint references public.products(id) on delete set null,reviewer_id uuid references public.members(id) on delete set null,reviewed_at timestamptz not null default now(),previous_state jsonb not null,approved_name text not null,supply_confirmed boolean not null,content_confirmed boolean not null
);
alter table public.product_launch_reviews enable row level security;
revoke all on public.product_launch_reviews from anon,authenticated;
grant select on public.product_launch_reviews to authenticated;
drop policy if exists product_launch_reviews_admin on public.product_launch_reviews;
create policy product_launch_reviews_admin on public.product_launch_reviews for select to authenticated using(public.is_admin());

create or replace function public.admin_growth_queue(p_offset integer default 0,p_limit integer default 25,p_filter text default 'active',p_search text default '') returns jsonb language plpgsql stable security definer set search_path=public as $$
declare output jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 if length(coalesce(p_search,''))>200 then raise exception 'QUERY_TOO_LONG'; end if;
 if p_filter not in ('active','inactive','ready','blocked','published','all') then raise exception 'INVALID_FILTER'; end if;
 with sales as (
  select oi.product_snapshot->>'id' as id,sum(oi.quantity) as units,count(distinct o.id) as orders
  from public.order_items oi join public.orders o on o.id=oi.order_id where o.payment_status='paid' and o.total>0 and coalesce(o.status,'')<>'cancelled' and o.date>=current_date-90 group by oi.product_snapshot->>'id'
 ), assessed as (
  select p,public.growth_product_blockers(p) as blockers,coalesce(s.units,0) as paid_units,coalesce(s.orders,0) as paid_orders,
   (p.status='active' and p.name_en_status in ('auto_approved','human_approved') and nullif(p.seo_slug,'') is not null and nullif(p.name_en,'') is not null and not public.contains_japanese(p.name_en)) as published
  from public.products p left join sales s on s.id=p.id::text
 ), ranked as (
  select *,least(paid_orders,20)*5+case when (p).status='active' then 40 else 0 end+case when cardinality(blockers)=0 then 30 else 0 end as score from assessed
 ), filtered as (
  select * from ranked where (trim(p_search)='' or position(lower(trim(p_search)) in lower(coalesce((p).name,'')||' '||coalesce((p).brand,'')||' '||coalesce((p).name_i18n->>'en','')||' '||(p).id::text))>0)
  and case p_filter when 'active' then (p).status='active' and not coalesce(published,false) when 'inactive' then (p).status='inactive' when 'ready' then cardinality(blockers)=0 and not coalesce(published,false) when 'blocked' then cardinality(blockers)>0 when 'published' then coalesce(published,false) else true end
 ), page as (select * from filtered order by score desc,(p).id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))
 select jsonb_build_object('total',(select count(*) from filtered),'summary',(select jsonb_build_object('total',count(*),'active',count(*) filter(where (p).status='active'),'published',count(*) filter(where published),'ready',count(*) filter(where cardinality(blockers)=0 and not coalesce(published,false)),'blocked',count(*) filter(where cardinality(blockers)>0)) from ranked),'items',coalesce((select jsonb_agg(public.catalog_detail_json(p,true)||jsonb_build_object('candidate_name',coalesce(case when (p).name_en_status in ('auto_approved','human_approved') then (p).name_en end,(p).name_i18n->>'en',(p).name_en),'blockers',blockers,'paid_units_90d',paid_units,'paid_orders_90d',paid_orders,'priority_score',score,'published',coalesce(published,false),'fingerprint',md5(row_to_json(p)::text))) from page),'[]'::jsonb)) into output;
 return output;
end $$;

create or replace function public.admin_launch_product(p_product_id bigint,p_fingerprint text,p_name text,p_slug text,p_title text,p_description text,p_supply_confirmed boolean,p_content_confirmed boolean) returns jsonb language plpgsql security definer set search_path=public as $$
declare product public.products; reviewer uuid; run_id uuid; reasons text[];
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 if p_supply_confirmed is distinct from true or p_content_confirmed is distinct from true then raise exception 'REVIEW_CONFIRMATION_REQUIRED'; end if;
 select * into product from public.products where id=p_product_id for update;
 if product.id is null then raise exception 'PRODUCT_NOT_FOUND'; end if;
 if p_fingerprint is null or md5(row_to_json(product)::text)<>p_fingerprint then raise exception 'PRODUCT_CHANGED_RELOAD' using errcode='40001'; end if;
 reasons:=public.growth_product_blockers(product,p_name);
 if cardinality(reasons)>0 then raise exception 'PRODUCT_NOT_READY: %',array_to_string(reasons,','); end if;
 if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or right(p_slug,length(p_product_id::text)+1)<>'-'||p_product_id::text then raise exception 'INVALID_PRODUCT_SLUG'; end if;
 if nullif(trim(p_title),'') is null or public.contains_japanese(p_title) then raise exception 'INVALID_SEO_TITLE'; end if;
 if length(trim(coalesce(p_description,'')))<20 or public.contains_japanese(p_description) then raise exception 'INVALID_SEO_DESCRIPTION'; end if;
 select id into reviewer from public.members where auth_id=auth.uid() and is_admin;
 if reviewer is null then raise exception 'ADMIN_REQUIRED'; end if;
 select id into run_id from public.product_name_enrichment_runs where product_id=p_product_id order by created_at desc limit 1;
 insert into public.product_launch_reviews(product_id,reviewer_id,previous_state,approved_name,supply_confirmed,content_confirmed) values(p_product_id,reviewer,jsonb_build_object('status',product.status,'name_en',product.name_en,'name_i18n_en',product.name_i18n->>'en','name_en_status',product.name_en_status,'seo_slug',product.seo_slug,'seo_title',product.seo_title,'seo_description',product.seo_description),trim(p_name),true,true);
 perform public.approve_product_name_review(p_product_id,reviewer,trim(p_name),p_slug,p_title,p_description,coalesce(product.search_aliases,'{}'),'manual',run_id,product.name_en_generated_at);
 update public.products set status='active',name_i18n=jsonb_set(coalesce(name_i18n,'{}'::jsonb),'{en}',to_jsonb(trim(p_name))),updated_at=now() where id=p_product_id;
 select * into product from public.products where id=p_product_id;
 return public.catalog_detail_json(product,true);
end $$;
revoke all on function public.admin_growth_queue(integer,integer,text,text),public.admin_launch_product(bigint,text,text,text,text,text,boolean,boolean),public.growth_product_blockers(public.products,text) from public,anon;
grant execute on function public.admin_growth_queue(integer,integer,text,text),public.admin_launch_product(bigint,text,text,text,text,text,boolean,boolean) to authenticated;
commit;
