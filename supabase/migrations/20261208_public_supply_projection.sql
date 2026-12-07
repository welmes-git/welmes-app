-- Apply after the new application is serving buyers and previous clients have refreshed.
begin;
do $$
declare definition text:=pg_get_functiondef('public.catalog_card_json(public.products,boolean)'::regprocedure);
 old_fragment text:=$old$'stock', p.stock,$old$;
 new_fragment text:=$new$'supply_choices', case when p_prices then public._supply_choices(p.id) end, 'supply_status', public.product_supply_status(p.id), 'legacy_order_limit', case when p_prices and not exists(select from public.product_supply_policies where product_id=p.id and option_key='') then p.stock end, 'stock', null,$new$;
begin
 if array_length(string_to_array(definition,old_fragment),1)<>2 then raise exception 'CATALOG_PROJECTION_REVIEW_REQUIRED';end if;
 execute replace(definition,old_fragment,new_fragment);
end$$;
create or replace view public.products_public as
select id,name,name_en,name_i18n,brand,category,subcategory,image,images,discount,tags,rating,reviews,description,description_i18n,null::integer as stock,status,created_at,updated_at,seo_slug,seo_title,seo_description,search_aliases,name_en_status,jan,description_i18n_status,public.product_seo_readiness(p) as seo_languages,2::integer as seo_readiness_version,public.product_seo_source_hash(p) as seo_content_hash,public.product_supply_status(p.id) as supply_status from public.products p;

commit;
