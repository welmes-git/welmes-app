-- Additive RPCs: existing full-row clients retain their contract.
create or replace function public.admin_product_summary_page(
  p_search         text    default null,
  p_name_status    text    default null,
  p_ids            bigint[] default null,
  p_brand          text    default null,
  p_own_stock_only boolean default false,
  p_limit          integer default 50,
  p_offset         integer default 0,
  p_ids_only       boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tokens text[]  := public.catalog_search_tokens(p_search);
  v_id     bigint  := case when btrim(coalesce(p_search, '')) ~ '^\d{1,18}$' then btrim(p_search)::bigint end;
  v_limit  integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_total  bigint;
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  with hits as (
    select p.id, p.created_at
      from public.products p
     where (v_tokens is null
            or (v_id is not null and p.id = v_id)
            or not exists (select 1 from unnest(v_tokens) t where strpos(p.search_text, t) = 0))
       and (p_name_status is null or coalesce(p.name_en_status, 'pending') = p_name_status)
       and (p_ids is null or p.id = any (p_ids))
       and (p_brand is null or p.brand = p_brand)
       and (not coalesce(p_own_stock_only, false) or not exists (
            select 1 from public.product_supply s
              left join public.suppliers su on su.id = s.supplier_id
             where s.product_id = p.id and coalesce(su.is_internal, false) = false))
  ), page as (
    select h.id, row_number() over (order by h.created_at desc, h.id desc) as rn
      from hits h
     order by rn
     limit case when p_ids_only then null else v_limit end
    offset case when p_ids_only then 0 else v_offset end
  )
  select (select count(*) from hits),
         case when p_ids_only
              then (select coalesce(jsonb_agg(pg.id order by pg.rn), '[]'::jsonb) from page pg)
              else (select coalesce(jsonb_agg(to_jsonb(p) - array['description','description_i18n','images','search_text','buyer_name_text','buyer_brand_text','buyer_search_text','buyer_exact_names','buyer_original_brand_text'] order by pg.rn), '[]'::jsonb)
                      from page pg join public.products p on p.id = pg.id)
         end
    into v_total, v_result;

  if p_ids_only then
    return jsonb_build_object('total', v_total, 'ids', v_result);
  end if;
  return jsonb_build_object('total', v_total, 'items', v_result);
end
$$;


revoke all on function public.admin_product_summary_page(text,text,bigint[],text,boolean,integer,integer,boolean) from public, anon;
grant execute on function public.admin_product_summary_page(text,text,bigint[],text,boolean,integer,integer,boolean) to authenticated;

-- Read-only translation coverage. Only small counts and bounded samples leave DB.
create or replace function public.admin_translation_stats(p_languages text[] default array['fil','en','zh','ko','vi','th','id'])
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_result jsonb;
begin
 if not public.is_admin() then raise exception 'admin only' using errcode='42501'; end if;
 if p_languages is null or cardinality(p_languages)>20 or exists(select 1 from unnest(p_languages) l where l is null or l !~ '^[a-zA-Z][a-zA-Z0-9-]{0,15}$') then
  raise exception 'invalid languages' using errcode='22023';
 end if;
 select jsonb_build_object(
  'total',count(*),'active',count(*) filter(where status='active'),
  'emptyDescription',count(*) filter(where coalesce(description,'') !~ U&'[^\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]'),
  'lockedName',count(*) filter(where name_i18n_manual_locked or name_i18n_status='human_locked'),
  'lockedDescription',count(*) filter(where description_i18n_manual_locked or description_i18n_status='human_locked')
 ) into v_result from public.products;
 return v_result || jsonb_build_object(
  'names',(select coalesce(jsonb_object_agg(lang,coalesce(n,0)),'{}'::jsonb) from
   unnest(p_languages) lang left join (
    select e.key lang,count(*) n from public.products p
    cross join lateral jsonb_each_text(case when jsonb_typeof(p.name_i18n)='object' then p.name_i18n else '{}'::jsonb end) e
    where e.key=any(p_languages) and e.value ~ U&'[^\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]' group by e.key
   ) coverage using(lang)),
  'descriptions',(select coalesce(jsonb_object_agg(lang,coalesce(n,0)),'{}'::jsonb) from
   unnest(p_languages) lang left join (
    select l.key lang,count(*) n from public.products p
    cross join lateral jsonb_each(case when jsonb_typeof(p.description_i18n)='object' then p.description_i18n else '{}'::jsonb end) l
    where l.key=any(p_languages) and exists (
     select 1 from jsonb_each(case when jsonb_typeof(l.value)='object' then l.value else '{}'::jsonb end) e
     where case jsonb_typeof(e.value) when 'string' then e.value #>> '{}' ~ U&'[^\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]'
       when 'array' then jsonb_array_length(e.value)>0 else false end
    ) group by l.key
   ) coverage using(lang)),
  'samples',(select coalesce(jsonb_agg(to_jsonb(s) order by s.id),'[]'::jsonb) from (
    select id,name,name_i18n->>'en' as "nameEn",brand,status,left(description,700) description,
      (select coalesce(jsonb_agg(k),'[]'::jsonb) from jsonb_object_keys(case when jsonb_typeof(description_i18n)='object' then description_i18n else '{}'::jsonb end) k) as "descLocales"
    from public.products where coalesce(name_i18n->>p_languages[1],'')=''
      or description_i18n->p_languages[1] is null or description_i18n->p_languages[1]='null'::jsonb
    order by id limit 10
  ) s)
 );
end $$;
revoke all on function public.admin_translation_stats(text[]) from public,anon;
grant execute on function public.admin_translation_stats(text[]) to authenticated;

create or replace function public.admin_translation_overview(p_language text default 'fil',p_limit integer default 25)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_result jsonb;
begin
 if not public.is_admin() then raise exception 'admin only' using errcode='42501'; end if;
 if p_language is null or p_language !~ '^[a-zA-Z][a-zA-Z0-9-]{0,15}$' then raise exception 'invalid language' using errcode='22023'; end if;
 with candidates as (
  select id,name,description,description_i18n->p_language->>'overview' overview
  from public.products where status='active' and description ~ U&'[^\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]'
 ), missing as (select * from candidates where coalesce(overview,'') !~ U&'[^\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]')
 select jsonb_build_object('totalActiveWithDescription',(select count(*) from candidates),
  'missingOverview',(select count(*) from missing),
  'samples',(select coalesce(jsonb_agg(to_jsonb(s) order by s.id),'[]'::jsonb) from
   (select id,name,description from missing order by id limit least(greatest(coalesce(p_limit,25),0),50)) s)
 ) into v_result;
 return v_result;
end $$;
revoke all on function public.admin_translation_overview(text,integer) from public,anon;
grant execute on function public.admin_translation_overview(text,integer) to authenticated;
