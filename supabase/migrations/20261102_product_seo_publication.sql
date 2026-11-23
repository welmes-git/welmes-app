begin;
alter table public.products add column if not exists seo_locale_review jsonb not null default '{}'::jsonb;

create or replace function public.product_seo_source_hash(p public.products) returns text language sql immutable set search_path=public as $$
 select md5(jsonb_build_array(p.name,p.name_i18n,p.description,p.description_i18n,p.brand,p.category,p.jan)::text)
$$;

create or replace function public.product_seo_readiness(p public.products) returns text[] language plpgsql immutable set search_path=public as $$
declare result text[]:='{}'; lang text;
begin
 if p.status is distinct from 'active' or nullif(trim(p.seo_slug),'') is null then return result; end if;
 -- Existing specifically approved English names retain their established contract.
 if p.name_en_status in ('auto_approved','human_approved') and nullif(trim(p.name_en),'') is not null and p.name_en !~ '[ぁ-ヿ㐀-鿿]' then
  result:=array_append(result,'en');
  if nullif(trim(p.name),'') is not null and nullif(trim(p.description),'') is not null then result:=array_append(result,'ja');end if;
 end if;
 if p.seo_locale_review->>'version'='2' and jsonb_typeof(p.seo_locale_review->'locales')='array'
  and coalesce(p.seo_locale_review->>'nameState','')=coalesce(p.name_i18n_status,'')
  and coalesce(p.seo_locale_review->>'descriptionState','')=coalesce(p.description_i18n_status,'') then
  for lang in select jsonb_array_elements_text(p.seo_locale_review->'locales') loop
   if lang=any(array['en','ja','zh','zh-TW','ko','vi','th','id','fil','es','fr','de','ru']) and not lang=any(result) then result:=array_append(result,lang);end if;
  end loop;
 end if;
 return result;
end $$;

create or replace function public.guard_product_seo_review() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_op='INSERT' then new.seo_locale_review:='{}'::jsonb;return new;end if;
 if row(new.name,new.name_i18n,new.description,new.description_i18n,new.brand,new.category,new.jan,new.name_i18n_status,new.description_i18n_status)
   is distinct from row(old.name,old.name_i18n,old.description,old.description_i18n,old.brand,old.category,old.jan,old.name_i18n_status,old.description_i18n_status) then
  new.seo_locale_review:='{}'::jsonb;
 elsif new.seo_locale_review is distinct from old.seo_locale_review and new.seo_locale_review<>'{}'::jsonb then
  if new.seo_locale_review->>'version' is distinct from '2'
    or new.seo_locale_review->>'sourceHash' is distinct from public.product_seo_source_hash(new)
    or coalesce(new.seo_locale_review->>'nameState','')<>coalesce(new.name_i18n_status,'')
    or coalesce(new.seo_locale_review->>'descriptionState','')<>coalesce(new.description_i18n_status,'')
    or jsonb_typeof(new.seo_locale_review->'locales') is distinct from 'array' then raise exception 'SEO_SOURCE_CHANGED';end if;
  if exists(select 1 from jsonb_array_elements_text(new.seo_locale_review->'locales') lang where not lang=any(array['en','ja','zh','zh-TW','ko','vi','th','id','fil','es','fr','de','ru'])) then raise exception 'INVALID_SEO_LANGUAGE';end if;
 end if;
 return new;
end $$;
drop trigger if exists guard_product_seo_review on public.products;
create trigger guard_product_seo_review before insert or update on public.products for each row execute function public.guard_product_seo_review();

-- Compact public change index. Deleted products remain as metadata tombstones.
create table if not exists public.catalog_seo_changes(
 id bigint primary key,status text not null,seo_slug text,seo_languages text[] not null default '{}',changed_at timestamptz not null default clock_timestamp()
);
alter table public.catalog_seo_changes enable row level security;
revoke all on public.catalog_seo_changes from public,anon,authenticated;
create index if not exists catalog_seo_changes_changed_idx on public.catalog_seo_changes(changed_at,id);
create or replace function public.record_product_seo_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='DELETE' then
  insert into public.catalog_seo_changes(id,status,seo_slug,seo_languages) values(old.id,'deleted',null,'{}') on conflict(id) do update set status='deleted',seo_slug=null,seo_languages='{}',changed_at=clock_timestamp();
  return old;
 end if;
 if tg_op='UPDATE' and row(new.name,new.name_en,new.name_en_status,new.name_i18n,new.description,new.description_i18n,new.name_i18n_status,new.description_i18n_status,new.brand,new.category,new.jan,new.status,new.seo_slug,new.seo_locale_review)
  is not distinct from row(old.name,old.name_en,old.name_en_status,old.name_i18n,old.description,old.description_i18n,old.name_i18n_status,old.description_i18n_status,old.brand,old.category,old.jan,old.status,old.seo_slug,old.seo_locale_review) then return new;end if;
 insert into public.catalog_seo_changes(id,status,seo_slug,seo_languages) values(new.id,new.status,new.seo_slug,public.product_seo_readiness(new)) on conflict(id) do update set status=excluded.status,seo_slug=excluded.seo_slug,seo_languages=excluded.seo_languages,changed_at=clock_timestamp();
 return new;
end $$;
drop trigger if exists record_product_seo_change on public.products;
create trigger record_product_seo_change after insert or update or delete on public.products for each row execute function public.record_product_seo_change();

create or replace view public.products_public as
select id,name,name_en,name_i18n,brand,category,subcategory,image,images,discount,tags,rating,reviews,description,description_i18n,stock,status,created_at,updated_at,seo_slug,seo_title,seo_description,search_aliases,name_en_status,jan,description_i18n_status,public.product_seo_readiness(p) as seo_languages,2::integer as seo_readiness_version from public.products p;
create or replace view public.catalog_seo_public as select id,status,seo_slug,seo_languages,changed_at,2::integer as seo_readiness_version from public.catalog_seo_changes;
revoke all on public.catalog_seo_public from public;
grant select on public.catalog_seo_public to anon,authenticated;

-- Keep installed detail pricing/privacy logic; only replace the old locale helper.
do $patch$
declare definition text;
begin
 select pg_get_functiondef('public.catalog_detail_json(public.products,boolean)'::regprocedure) into definition;
 if position('public.product_seo_languages(p.name,p.name_i18n,p.description,p.description_i18n,p.description_i18n_status)' in definition)>0 then
  definition:=replace(definition,'public.product_seo_languages(p.name,p.name_i18n,p.description,p.description_i18n,p.description_i18n_status)','public.product_seo_readiness(p)');
  definition:=replace(definition,'''seo_languages'',public.product_seo_readiness(p)','''seo_languages'',public.product_seo_readiness(p),''seo_readiness_version'',2');
  execute definition;
 elsif position('public.product_seo_readiness(p)' in definition)=0 then raise exception 'CATALOG_DETAIL_DEFINITION_CHANGED';end if;
end $patch$;
insert into public.catalog_seo_changes(id,status,seo_slug,seo_languages)
 select id,status,seo_slug,public.product_seo_readiness(p) from public.products p
 on conflict(id) do update set status=excluded.status,seo_slug=excluded.seo_slug,seo_languages=excluded.seo_languages,changed_at=clock_timestamp();
commit;
