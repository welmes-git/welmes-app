CREATE OR REPLACE FUNCTION public.catalog_card_json(p products, p_prices boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
      'id', p.id, 'jan', p.jan, 'name', p.name, 'name_en', p.name_en, 'name_i18n', p.name_i18n,
      'brand', p.brand, 'category', p.category, 'subcategory', p.subcategory,
      'image', p.image, 'discount', p.discount, 'tags', p.tags,
      'rating', p.rating, 'reviews', p.reviews, 'stock', p.stock, 'status', p.status,
      'created_at', p.created_at, 'updated_at', p.updated_at,
      'seo_slug', p.seo_slug, 'name_en_status', p.name_en_status)
    || case when p_prices then jsonb_build_object(
      'original_price', p.original_price,
      'wholesale_price', p.wholesale_price,
      'set_options', public.catalog_strip_source_price(p.set_options))
    else '{}'::jsonb end
$function$;
