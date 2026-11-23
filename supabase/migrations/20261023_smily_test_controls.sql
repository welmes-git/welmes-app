create or replace function public.smily_set_test_enabled(p_product_id bigint,p_enabled boolean) returns void language plpgsql security definer set search_path=public as $$
declare r public.smily_price_rules%rowtype; v_stock integer;
begin
 if not public.is_admin() then raise exception 'ADMIN_ONLY';end if;
 select * into r from public.smily_price_rules where product_id=p_product_id for update;
 if r.product_id is null then raise exception 'SMILY_PRODUCT_NOT_FOUND';end if;
 select stock into v_stock from public.products where id=p_product_id;
 if p_enabled and (not r.test_eligible or v_stock<6) then raise exception 'SMILY_TEST_REQUIRES_CONFIRMED_STOCK';end if;
 update public.smily_price_rules set test_enabled=coalesce(p_enabled,false) where product_id=p_product_id;
end $$;
revoke all on function public.smily_set_test_enabled(bigint,boolean) from public,anon;
grant execute on function public.smily_set_test_enabled(bigint,boolean) to authenticated;
