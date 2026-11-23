begin;
-- Search-only normalization preserves Thai marks and composes Japanese/Hangul.
create or replace function public.catalog_buyer_normalize(value text) returns text language sql immutable parallel safe as $$
 select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
 lower(normalize(regexp_replace(normalize(coalesce(value,''),NFKD),'[\u0300-\u036f]','','g'),NFC)),
 '([0-9])([a-z])','\1 \2','g'),'([a-z])([0-9])','\1 \2','g'),
 '[^0-9a-z\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff\u0e00-\u0e7f\u1e00-\u1eff\u3005-\u3007\u3041-\u309f\u30a1-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]+',' ','g'),'\s+',' ','g'))
$$;
create or replace function public.catalog_buyer_names(original text,english text,translations jsonb) returns text language sql immutable parallel safe as $$
 select public.catalog_buyer_normalize(concat_ws(' ',original,english,(select string_agg(value,' ' order by key) from jsonb_each_text(coalesce(translations,'{}'::jsonb)))))
$$;
create or replace function public.catalog_buyer_brand(brand text) returns text language sql immutable parallel safe as $$
 select public.catalog_buyer_normalize(concat_ws(' ',brand,'{"EBISU（エビス）":"EBISU","Haleonジャパン株式会社":"Haleon Japan","NSファーファ・ジャパン":"NS FaFa Japan","P＆G":"P&G","UFCサプライ":"UFC Supply","アース製薬":"Earth Corporation","アイオニック":"IONIC","アイオニック (旧： フクバデンタル )":"IONIC (formerly Fukuba Dental)","アヌシ":"ANNECY","アモロス":"AMOROUS","アロインス化粧品":"ALOINS","イミュ":"imju","ウエラジャパン":"Wella Japan","ウエルコ":"WELCO","ウテナ":"utena","エスケー石鹸":"SK Soap","エステー":"ST Corporation","エビス":"EBISU","エリザベス":"Elizabeth","オーデコスメ株式会社":"Ode Cosme","オアシスプランニング":"Oasis Planning","オリヂナル":"Original","カネヨ石鹸":"Kaneyo Soap","カミ商事":"Kamishoji","キレイキレイ":"Kirei Kirei","グラクソスミスクライン":"GlaxoSmithKline","クラシエ":"Kracie","クラシエホームプロダクツ販売":"Kracie Home Products","グリーンベル":"GREEN BELL","クリニカ":"Clinica","クロバー":"Clover","コーセーコスメポート":"KOSE COSMEPORT","コーヨー化成":"Koyo Kasei","コスメステーション":"Cosme Station","コスメテックスローランド":"Cosmetex Roland","コットンラボ":"Cotton Labo","サイキョウ・ファーマ":"Saikyo Pharma","サラヤ":"SARAYA","サンギ":"SANGI","サンスター":"SUNSTAR","シービック":"CBIC","ジェクス":"JEX","シエロEXミルキー":"CIELO EX Milky","シック(Schick)":"Schick","シャボン玉石けん":"Shabondama Soap","シャボン玉販売":"Shabondama Hanbai","ジュジュ化粧品":"JUJU Cosmetics","ジュン・コスメティック":"Jun Cosmetic","ショールズウェルネスカンパニー":"Scholl''s Wellness Company","ジョンソン＆ジョンソン":"Johnson & Johnson","ジレット":"Gillette","スケーター":"Skater","ダリヤ":"DARIYA","ちのしお社":"Chinoshio","デンターシステマ":"Dentor Systema","デンタルプロ":"DENTALPRO","トイレタリージャパン":"Toiletry Japan","ドルコ":"DORCO","バスクリン":"BATHCLIN","パナソニック":"Panasonic","ハヤシ商事":"Hayashi Shoji","バリアリペア":"Barrier Repair","ハリマ共和物産":"Harima Kyowa","バンダイ":"BANDAI","ビオレ":"Biore","ビオレ(Biore)":"Biore","ビタットジャパン":"Bitatto Japan","ファイントゥデイ":"FineToday","フェザー安全剃刀":"FEATHER","フェザー安全剃刃":"FEATHER","フマキラー":"FUMAKILLA","プレミアムプレサ":"Premium Puresa","ペリカン石鹸":"Pelican Soap","ヘルス":"Health","ヘンケルジャパン":"Henkel Japan","ホーユー":"hoyu","マックス":"MAX","マルマン":"Maruman","マンダム":"mandom","ミツエイ":"Mitsuei","ミニマム":"MINIMUM","ミヨシ石鹸":"MIYOSHI Soap","ヤマトエスロン":"Yamato Eslon","ユニ・チャーム":"Unicharm","ユニ・チャーム（ユニチャーム）":"Unicharm","ユニリーバ":"Unilever","ライオン":"LION","ライオンケミカル":"Lion Chemical","ライオンこども":"LION Kids","ライオンハイジーン":"Lion Hygiene","ライテック":"Lightec","ライフレンジ":"Life Range","リアル":"Real","リソー販売":"Riso Hanbai","リベロ":"Libero","レキットベンキーザー":"Reckitt Benckiser","ロート製薬":"Rohto","ロケット石鹸":"Rocket Soap","三和通商":"Sanwa Tsusho","三宝商事":"Sanpo Shoji","九州フラワーサービス":"Kyushu Flower Service","加美乃素本舗":"Kaminomoto","友和":"Yuwa","和光堂":"WAKODO","嘉山":"Kazan","地の塩社":"Chinoshio","大島椿":"Oshima Tsubaki","大王製紙":"Daio Paper","太陽刷子":"TAIYO BRUSH","太陽油脂":"Taiyo Yushi","富士":"FUJI","小久保工業所":"KOKUBO","小林製薬":"Kobayashi","岩谷産業":"Iwatani","常盤薬品":"Tokiwa Pharmaceutical","平和メディク":"Heiwa Medic","広栄社":"Koeisha","日本合成":"Nihon Gosei","日本漢方研究所":"Nihon Kanpo Kenkyujo","日本盛":"Nihonsakari","明石通商":"Akashi Tsusho","明色化粧品":"MEISHOKU","昭和紙工":"Showa Shiko","東京企画販売":"Tokyo Kikaku Hanbai","東海":"TOKAI","松本金型":"Matsumoto Kanagata","柳屋本店":"YANAGIYA","河野製紙":"Kawano Paper","海のうるおい藻":"Umi no Uruoiso","熊野油脂":"Kumano Yushi","牛乳石鹸共進社":"Cow Brand","王子ネピア":"nepia","白元アース":"Hakugen Earth","第一石鹸":"Daiichi Sekken","興和":"Kowa","興和新薬":"Kowa Shinyaku","花王":"Kao","花王プロフェッショナル":"Kao Professional","貝印":"KAI","近江兄弟社":"Omi Brotherhood","銀座ステファニー":"Ginza Stefany","錦尚金":"NISHIKIN","黒ばら本舗":"Kurobara Honpo","黒龍堂":"Kokuryudo","THE TOKYO FAIRY フェイシャルマスク":"THE TOKYO FAIRY Facial Masks","NMNサプリメント":"NMN Supplements","その他サプリメント シリーズ":"Other Supplements"}'::jsonb ->> brand))
$$;
alter table public.products add column if not exists buyer_name_text text generated always as (public.catalog_buyer_names(name,name_en,name_i18n)) stored;
alter table public.products add column if not exists buyer_brand_text text generated always as (public.catalog_buyer_brand(brand)) stored;
create or replace function public.catalog_buyer_document(product_id bigint,barcode text,original text,english text,translations jsonb,brand text,category text,subcategory text,tags text[],aliases text[],description text)
returns text language sql immutable parallel safe as $$
 select public.catalog_buyer_normalize(concat_ws(' ',product_id::text,barcode,public.catalog_buyer_names(original,english,translations),public.catalog_buyer_brand(brand),category,subcategory,array_to_string(tags,' '),array_to_string(aliases,' '),left(description,200)))
$$;
alter table public.products add column if not exists buyer_search_text text generated always as (
 public.catalog_buyer_document(id,jan,name,name_en,name_i18n,brand,category,subcategory,tags,search_aliases,description)
) stored;
create or replace function public.catalog_buyer_exact_names(original text,english text,translations jsonb) returns text[] language sql immutable parallel safe as $$
 select array_agg(public.catalog_buyer_normalize(value)) from (select original as value union all select english union all select value from jsonb_each_text(coalesce(translations,'{}'::jsonb))) names
$$;
alter table public.products add column if not exists buyer_exact_names text[] generated always as (public.catalog_buyer_exact_names(name,name_en,name_i18n)) stored;
alter table public.products add column if not exists buyer_original_brand_text text generated always as (public.catalog_buyer_normalize(brand)) stored;
create or replace function public.catalog_list(
  p_search text default null, p_category text default null, p_brands text[] default null,
  p_price_min integer default null, p_price_max integer default null,
  p_sort text default 'popular', p_limit integer default 60, p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_prices boolean := public.catalog_can_see_prices();
  v_query text := public.catalog_buyer_normalize(left(p_search,200));
  v_tokens text[] := case when v_query='' then null else (string_to_array(v_query,' '))[1:10] end;
  v_limit integer := least(greatest(coalesce(p_limit,60),1),100);
  v_offset integer := greatest(coalesce(p_offset,0),0);
  v_sort text := coalesce(p_sort,'popular');
  v_total bigint; v_items jsonb; v_order text;
  v_where text := '($1 is null or case when $9 ~ ''^[0-9]{8,}$'' then p.jan=$9 or p.id::text=$9
      else p.buyer_search_text like (''%'' || $1[1] || ''%'') and not exists(select 1 from unnest($1::text[]) t where strpos(p.buyer_search_text,t)=0) end)
    and ($2 is null or p.category=$2)
    and ($3 is null or cardinality($3::text[])=0 or p.brand=any($3::text[]))
    and ($4 is null or p.wholesale_price >= $4)
    and ($5 is null or p.wholesale_price <= $5)';
begin
  if not v_prices then
    p_price_min := null; p_price_max := null;
    if v_sort in ('price-low','price-high') then v_sort := 'recent'; end if;
  end if;
  if v_tokens is null and v_sort='relevance' then v_sort := 'recent'; end if;
  -- All SQL fragments are fixed strings; user input is supplied as bound parameters.
  v_order := case v_sort
    when 'price-low' then 'p.wholesale_price asc nulls last, p.created_at desc, p.id desc'
    when 'price-high' then 'p.wholesale_price desc nulls last, p.created_at desc, p.id desc'
    when 'discount' then 'p.discount desc nulls last, p.created_at desc, p.id desc'
    when 'popular' then 'coalesce(p.reviews,0) desc nulls last, p.created_at desc, p.id desc'
    when 'relevance' then '(case when p.id::text=$9 or p.jan=$9 then 2000
      when $9=any(p.buyer_exact_names) then 1000
      when p.buyer_original_brand_text=$9 then 800
      else 0 end + case when strpos(p.buyer_name_text,$9)>0 then 400 else 0 end
      + (select coalesce(sum(case when strpos(p.buyer_name_text,t)>0 then 30 else 0 end + case when strpos(p.buyer_brand_text,t)>0 then 10 else 0 end),0) from unnest($1::text[]) t)) desc, p.created_at desc, p.id desc'
    when 'newest' then 'p.id desc'
    else 'p.created_at desc, p.id desc' end;
  execute 'select count(*) from public.products p where ' || v_where
    into v_total using v_tokens,p_category,p_brands,p_price_min,p_price_max,v_limit,v_offset,v_prices,v_query;
  execute format('with page as materialized (
    select p.id from public.products p where %s order by %s limit $6 offset $7
  ) select coalesce(jsonb_agg(public.catalog_card_json(p,$8) order by %s),''[]''::jsonb)
    from page join public.products p on p.id=page.id', v_where,v_order,v_order)
    into v_items using v_tokens,p_category,p_brands,p_price_min,p_price_max,v_limit,v_offset,v_prices,v_query;
  return jsonb_build_object('total',v_total,'items',v_items);
end $$;

revoke all on function public.catalog_buyer_exact_names(text,text,jsonb),public.catalog_buyer_document(bigint,text,text,text,jsonb,text,text,text,text[],text[],text),public.catalog_buyer_normalize(text),public.catalog_buyer_names(text,text,jsonb),public.catalog_buyer_brand(text) from public,anon,authenticated;
commit;
