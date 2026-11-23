begin;
-- The browser normalizes both operands. The stored search document compared
-- normalized product categories with mixed-case rule categories, losing every
-- category-only alias (e.g. Sun Care -> 선케어 / Sonnenschutz).
do $patch$
declare definition text;
begin
 select pg_get_functiondef('public.catalog_buyer_taxonomy(text,text,jsonb,text,text)'::regprocedure) into definition;
 if position('rule->>''category''=document.category' in definition)>0 then
  definition:=replace(definition,'rule->>''category''=document.category','public.catalog_buyer_normalize(rule->>''category'')=document.category');
 elsif position('public.catalog_buyer_normalize(rule->>''category'')=document.category' in definition)=0 then
  raise exception 'UNEXPECTED_TAXONOMY_CATEGORY_DEFINITION';
 end if;
 if position('jsonb_array_elements_text(rule->''terms'') term where' in definition)>0 then
  definition:=replace(definition,'jsonb_array_elements_text(rule->''terms'') term where','jsonb_array_elements_text(rule->''terms'') raw_term cross join lateral (select public.catalog_buyer_normalize(raw_term) as term) normalized where');
 elsif position('public.catalog_buyer_normalize(raw_term) as term' in definition)=0 then
  raise exception 'UNEXPECTED_TAXONOMY_TERM_DEFINITION';
 end if;
 execute definition;
end $patch$;
-- Rebuild generated buyer_search_text in bounded batches with
-- scripts/repair-search-taxonomy.mjs. No source aliases are added or replaced.
commit;
