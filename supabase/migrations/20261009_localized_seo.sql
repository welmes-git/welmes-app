begin;
create or replace function public.product_seo_languages(p_name text,p_names jsonb,p_description text,p_descriptions jsonb,p_status text) returns text[] language plpgsql immutable set search_path=public as $$
declare result text[] := array['en']; required text[] := '{}'; extras integer := 0; block text; label text; section text; lang text; translated jsonb; first_block boolean := true;
labels constant jsonb := '{"商品説明": "overview", "【商品説明】": "overview", "商品詳細": "overview", "商品情報": "overview", "使用方法": "usage", "ご使用方法": "usage", "お手入れ方法": "usage", "使い方": "usage", "ご使用上の注意": "usage", "用法・用量": "usage", "サイズ・容量": "size", "サイズ": "size", "容量": "size", "サイズ/容量": "size", "内容量": "size", "内容量・サイズ": "size", "規格": "spec", "成分": "spec", "素材・成分": "spec", "仕様": "spec", "全成分": "spec", "原材料": "spec", "品質表示": "spec", "出荷": "shipping", "納期": "shipping", "発送": "shipping", "出荷目安": "shipping"}'::jsonb;
begin
 if nullif(trim(p_name),'') is not null and nullif(trim(p_description),'') is not null then result:=array_append(result,'ja'); end if;
 if p_status is null or p_status not in ('auto_approved','human_locked') or nullif(trim(p_description),'') is null then return result; end if;
 for block in select regexp_split_to_table(replace(p_description,E'\r', ''), E'\n[[:space:]]*\n') loop
  if trim(block)='' then continue; end if;
  label:=trim(split_part(block,E'\n',1));section:=labels->>label;
  if section is null and first_block then section:='overview'; end if;
  if section is not null then required:=array_append(required,section); else extras:=extras+1; end if;
  first_block:=false;
 end loop;
 foreach lang in array array['zh','ko','es','fr','de','vi','th','id','ru'] loop
  translated:=p_descriptions->lang;
  if nullif(trim(p_names->>lang),'') is null or jsonb_typeof(translated) is distinct from 'object' then continue; end if;
  if exists(select 1 from unnest(required) k where nullif(trim(translated->>k),'') is null) then continue; end if;
  if jsonb_typeof(translated->'extras')='array' then
   if (select count(*) from jsonb_array_elements(translated->'extras') e where nullif(trim(e->>'value'),'') is not null)<extras then continue; end if;
  elsif extras>0 then continue;
  end if;
  if cardinality(required)+extras>0 then result:=array_append(result,lang); end if;
 end loop;
 return result;
end $$;
-- Append translation approval metadata to the public projection; no commercial fields are exposed.
create or replace view public.products_public as
select id,name,name_en,name_i18n,brand,category,subcategory,image,images,discount,tags,rating,reviews,description,description_i18n,stock,status,created_at,updated_at,seo_slug,seo_title,seo_description,search_aliases,name_en_status,jan,description_i18n_status,public.product_seo_languages(name,name_i18n,description,description_i18n,description_i18n_status) as seo_languages from public.products;

create or replace function public.catalog_detail_json(p public.products,p_prices boolean) returns jsonb language sql stable as $$
 select public.catalog_card_json(p,p_prices)||jsonb_build_object('images',p.images,'description',p.description,'description_i18n',p.description_i18n,'description_i18n_status',p.description_i18n_status,'seo_languages',public.product_seo_languages(p.name,p.name_i18n,p.description,p.description_i18n,p.description_i18n_status),'seo_title',p.seo_title,'seo_description',p.seo_description,'search_aliases',p.search_aliases,'jan',p.jan)
$$;

commit;
