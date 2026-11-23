begin;
-- A public-content fingerprint allows reuse of the exact packaged translations.
-- Inventory, publication status and other current metadata still come from DB.
create or replace view public.products_public as
select id,name,name_en,name_i18n,brand,category,subcategory,image,images,discount,tags,rating,reviews,description,description_i18n,stock,status,created_at,updated_at,seo_slug,seo_title,seo_description,search_aliases,name_en_status,jan,description_i18n_status,public.product_seo_readiness(p) as seo_languages,2::integer as seo_readiness_version,public.product_seo_source_hash(p) as seo_content_hash from public.products p;
commit;
