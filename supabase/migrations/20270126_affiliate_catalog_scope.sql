begin;
-- Null preserves every pre-existing rule and the original manual editor.
alter table public.affiliate_product_rules add column lifetime_eligible boolean;
do $$declare s text;begin
 s:=pg_get_functiondef('public.place_order_with_affiliate(jsonb,jsonb,text,text,text,text,numeric,text,text)'::regprocedure);
 if position('if not found or not rule.eligible then continue;' in s)=0 then raise exception 'LIFETIME_RULE_DRIFT';end if;
 execute replace(s,'if not found or not rule.eligible then continue;','if not found or not coalesce(rule.lifetime_eligible,rule.eligible) then continue;');
end $$;

-- Avoid raw cost disclosure. Compute the worst set margin after 1% commission.
-- A candidate is not an advertising clearance. Unknown or sensitive products
-- remain subject to explicit item review, never automatic enrollment.
create function public._affiliate_catalog()
returns table(product_id bigint,title text,category text,stock bigint,margin numeric,reason text,
 product_link boolean,lifetime boolean,rule_id bigint)
language sql stable security definer set search_path=public,pg_temp as $$
 with base as (
 select p.id,p.name,p.category,p.stock,p.status,p.tags,p.wholesale_price,p.sd_wholesale_price,
  case when jsonb_typeof(p.set_options::jsonb)='array' then p.set_options::jsonb else '[]'::jsonb end opts
 from public.products p
 ), priced as (
 select b.*,case when b.sd_wholesale_price>0 and b.wholesale_price>0 and spec.valid then
  floor(100*least(99-100*b.sd_wholesale_price::numeric/b.wholesale_price, spec.worst))/100 end net
 from base b left join lateral (
  select bool_and(coalesce(units>0 and price>0,false)) valid,min(99-100*b.sd_wholesale_price::numeric*units/nullif(price,0)) worst
  from (select case when o->>'unitsPerSet' ~ '^[0-9]{1,12}$' then (o->>'unitsPerSet')::numeric end units,
   case when o->>'wholesalePrice' ~ '^[0-9]{1,15}$' then (o->>'wholesalePrice')::numeric end price
   from jsonb_array_elements(b.opts) o) sets
 ) spec on b.sd_wholesale_price>0
 ), current_rules as (
 select distinct on(r.product_id) r.* from public.affiliate_product_rules r where r.valid_from<=now() and (r.valid_until is null or r.valid_until>now())
 order by r.product_id,r.valid_from desc,r.id desc
 )
 select p.id::bigint,p.name::text,p.category::text,p.stock::bigint,p.net,
 case when p.status is distinct from 'active' then 'inactive'
      when coalesce(p.stock,0)<=0 then 'stock'
      when coalesce('quote-only'=any(p.tags),false) or public.product_supply_status(p.id) is distinct from 'order' then 'supply'
      when p.net is null then 'unknown_cost'
      when p.net<=0 then 'margin'
      when coalesce(p.category,'') not in ('Oral Care','Beauty Tools','Hair Care','Body Care','Home Living · Appliances','Fashion','Hobby · Fancy')
        or p.name ~* '医薬|薬用|医療|治療|抗菌|殺菌|除菌|消毒|育毛|美白|ホワイトニング|サプリ|食品|歯磨|歯みがき|歯ミガキ|電動|ベビー|乳児|子供|こども|キッズ|kid|歳用|替えブラシ|交換カラー|ちいかわ|スケーター|ポータブル|フッ素|オイル|スプレー|クリーム|ローション|医師|効果|No[.]?1'
        or coalesce(array_to_string(p.tags,' '),'') ~* 'restrict|prohibit|regulated|hazard|no-ad|no-affiliate|禁止|制限'
        or coalesce(p.name,'') !~ '歯ブラシ|ハブラシ|フロス|歯間ブラシ|コットン|タオル|ヘアブラシ|シャンプーブラシ|コーム|綿棒|ポーチ|ヘアゴム|ミラー'
        then 'review'
      else 'candidate' end,
 coalesce(r.eligible,false),coalesce(r.lifetime_eligible,r.eligible,false),r.id
 from priced p left join current_rules r on r.product_id=p.id
$$;
revoke all on function public._affiliate_catalog() from public,anon,authenticated,service_role;

create function public.admin_affiliate_catalog(p_category text,p_margin numeric,p_stock integer,p_filter text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_margin not between 0 and 99 or p_stock<1 or p_offset<0 then raise exception 'INVALID_CATALOG_FILTER';end if;
 with all_rows as materialized(select * from public._affiliate_catalog()), filtered as (
 select *,reason='candidate' and margin>=p_margin and stock>=p_stock as qualified from all_rows where coalesce(p_category,'')='' or category=p_category
 ), matches as (
 select * from filtered where case p_filter when 'new' then qualified and rule_id is null when 'enabled' then product_link or lifetime
  when 'all' then true when 'qualified' then qualified else reason=p_filter end
 )
 select jsonb_build_object('total',(select count(*) from all_rows),'counts',(select jsonb_object_agg(reason,n) from (select reason,count(*) n from all_rows group by reason) a),
  'categories',(select jsonb_agg(distinct category order by category) from all_rows where category is not null),
  'matched',(select count(*) from matches),'rows',coalesce((select jsonb_agg(to_jsonb(x) order by product_id) from
   (select * from matches order by product_id limit 100 offset p_offset)x),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.admin_apply_affiliate_catalog(p_selection jsonb,p_margin numeric,p_stock integer,p_scope text,p_reason text)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare item record; rid bigint; n integer:=0;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if jsonb_typeof(p_selection) is distinct from 'array' or jsonb_array_length(p_selection) not between 1 and 100
  or p_scope is null or p_scope not in ('both','lifetime','product','off') or p_margin is null or p_margin not between 0 and 99 or p_stock is null or p_stock<1
  or length(trim(coalesce(p_reason,''))) not between 3 and 900 then raise exception 'INVALID_CATALOG_UPDATE';end if;
 perform 1 from public.products where id in (select (v->>'product_id')::bigint from jsonb_array_elements(p_selection) v) order by id for share;
 lock table public.affiliate_product_rules in share row exclusive mode;
 for item in select c.* from public._affiliate_catalog() c where exists(
  select 1 from jsonb_array_elements(p_selection) v where (v->>'product_id')::bigint=c.product_id and v ? 'rule_id'
  and (v->>'rule_id')::bigint is not distinct from c.rule_id) order by c.product_id loop
  if p_scope<>'off' and (item.reason<>'candidate' or item.stock<p_stock or item.margin<p_margin)
   then raise exception 'CATALOG_NOT_QUALIFIED';end if;
  rid:=public.admin_set_affiliate_product_rule(item.product_id,p_scope in ('both','product'),100,'['||p_scope||'] '||trim(p_reason));
  update public.affiliate_product_rules set lifetime_eligible=p_scope in ('both','lifetime') where id=rid;
  n:=n+1;
 end loop;
 if n<>jsonb_array_length(p_selection) then raise exception 'STALE_CATALOG_SELECTION';end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(auth.uid(),'catalog_scope_applied','program_settings','true',trim(p_reason),
 jsonb_build_object('scope',p_scope,'count',n,'minimum_net_pct',p_margin,'stock',p_stock,'selection',p_selection));
 return n;
end $$;
revoke all on function public.admin_affiliate_catalog(text,numeric,integer,text,integer),public.admin_apply_affiliate_catalog(jsonb,numeric,integer,text,text) from public,anon;
grant execute on function public.admin_affiliate_catalog(text,numeric,integer,text,integer),public.admin_apply_affiliate_catalog(jsonb,numeric,integer,text,text) to authenticated;
commit;
