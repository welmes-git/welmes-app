begin;
create table if not exists public.smily_price_rules(product_id bigint primary key references public.products(id),jan text not null unique,reference_price integer not null check(reference_price>0),case_units integer not null check(case_units>0),test_eligible boolean not null default false,test_enabled boolean not null default false,version text not null default 'smily-20261004-v1');
create table if not exists public.smily_supplier_quote_lines(product_id bigint primary key references public.products(id),quote_reference text not null,quote_date date not null,quoted_unit_cost numeric not null,case_cost numeric not null,case_units integer not null);
alter table public.smily_price_rules enable row level security;
alter table public.smily_supplier_quote_lines enable row level security;
create policy smily_rules_admin on public.smily_price_rules for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy smily_quote_admin on public.smily_supplier_quote_lines for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,update on public.smily_price_rules to authenticated;
grant select on public.smily_supplier_quote_lines to authenticated;
revoke all on public.smily_price_rules,public.smily_supplier_quote_lines from anon;
do $$ declare v_id bigint;v_supplier uuid;begin
 if exists(select 1 from public.products where jan in ('4580554980905','4580554980912','4580554981254','4580554981346','4580554981926','4580554982404','4580554982411','4580554982657','4580554981988','4580554981599','4580554982558','4580554982510','4580554982626','4580554981711','4580554981940','4580554981957','4580554982398','4580554982480','4580554982473','4580554982114','4580554982121','4580554982503') group by jan having count(*)>1) then raise exception 'SMILY_DUPLICATE_JAN';end if;
 select id into v_supplier from suppliers where name='SMILY METHOD' limit 1;
 if v_supplier is null then insert into suppliers(name,is_internal,status,payment_terms,notes) values('SMILY METHOD',false,'active','前払い・銀行振込','26100101 / 国内一括納品・ケース単位') returning id into v_supplier;end if;
 
 select id into v_id from public.products where jan='4580554980905';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFフェイシャルマスク オリジナル 5枚','Original Facial Mask — 5 sheets','{"ko":"오리지널 페이셜 마스크 5매","en":"Original Facial Mask — 5 sheets","zh":"原版面膜5片","ja":"TTFフェイシャルマスク オリジナル 5枚"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Mask Pack','/brands/smily-method/products/photo-32.png',ARRAY['/brands/smily-method/products/photo-32.png','/brands/smily-method/products/photo-34.png']::text[],3600,1980,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFフェイシャルマスク オリジナル 5枚

JAN: 4580554980905

25mL/袋×5

ケース入数: 48

サイズ：
W122×D30×H164
重量：
178g

ー

入数：48
サイズ
W555×D285×H205
重量：
10kg

水、グリセリン、スクワラン、ナイアシンアミド、アスコルビン酸Na、リン酸アスコルビル
Mg、テトラヘキシルデカン酸アスコルビル、セラミド２、セラミド３、トコフェロール、グ
リチルリチン酸２K、PEG-60水添ヒマシ油、キハダ樹皮エキス、ラベンダー油、レモン果皮
油、ティーツリー葉油、ローズマリー葉油、カルボマー、キサンタンガム、トリ（カプリル酸
/カプリン酸）グリセリル、レチノール、ニコチンアミドモノヌクレオチド、PEG-40水添ヒマ
シ、水添レシチン、コレステロール、オレイン酸、BG、乳酸、クエン酸、水酸化Na、
EDTA、フェノキシエタノール','4580554980905',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554980905',3600,48,true) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=3600,wholesale_price=1980,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (48 pcs)','unitsPerSet',48,'wholesalePrice',95040,'originalPrice',172800)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',1260,60480,48) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,1260.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554980912';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFフェイシャルマスク オリジナル 20枚セット','Original Facial Mask — 20 sheets','{"ko":"오리지널 페이셜 마스크 20매","en":"Original Facial Mask — 20 sheets","zh":"原版面膜20片","ja":"TTFフェイシャルマスク オリジナル 20枚セット"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Mask Pack','/brands/smily-method/products/photo-33.png',ARRAY['/brands/smily-method/products/photo-33.png','/brands/smily-method/products/photo-32.png','/brands/smily-method/products/photo-34.png']::text[],13600,7480,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFフェイシャルマスク オリジナル 20枚セット

JAN: 4580554980912

25mL/袋×20

ケース入数: 24

サイズ：
W120×D60×H165
重量：
650g

ー

入数：24
サイズ
W555×D285×H205
重量：
18kg

水、グリセリン、スクワラン、ナイアシンアミド、アスコルビン酸Na、リン酸アスコルビル
Mg、テトラヘキシルデカン酸アスコルビル、セラミド２、セラミド３、トコフェロール、グ
リチルリチン酸２K、PEG-60水添ヒマシ油、キハダ樹皮エキス、ラベンダー油、レモン果皮
油、ティーツリー葉油、ローズマリー葉油、カルボマー、キサンタンガム、トリ（カプリル酸
/カプリン酸）グリセリル、レチノール、ニコチンアミドモノヌクレオチド、PEG-40水添ヒマ
シ、水添レシチン、コレステロール、オレイン酸、BG、乳酸、クエン酸、水酸化Na、
EDTA、フェノキシエタノール','4580554980912',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554980912',13600,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=13600,wholesale_price=7480,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',179520,'originalPrice',326400)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',4760,114240,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,4760.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981254';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFフェイシャルマスク オリジナル 30枚セット','Original Facial Mask — 30 sheets','{"ko":"오리지널 페이셜 마스크 30매","en":"Original Facial Mask — 30 sheets","zh":"原版面膜30片","ja":"TTFフェイシャルマスク オリジナル 30枚セット"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Mask Pack','/brands/smily-method/products/photo-33.png',ARRAY['/brands/smily-method/products/photo-33.png','/brands/smily-method/products/photo-32.png','/brands/smily-method/products/photo-34.png']::text[],16250,8938,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFフェイシャルマスク オリジナル 30枚セット

JAN: 4580554981254

25mL/袋×30

ケース入数: 14

サイズ：
W240×D50×H165
重量：
985g

ー

入数：14
サイズ
W555×D285×H205
重量：
16kg

水、グリセリン、スクワラン、ナイアシンアミド、アスコルビン酸Na、リン酸アスコルビル
Mg、テトラヘキシルデカン酸アスコルビル、セラミド２、セラミド３、トコフェロール、グ
リチルリチン酸２K、PEG-60水添ヒマシ油、キハダ樹皮エキス、ラベンダー油、レモン果皮
油、ティーツリー葉油、ローズマリー葉油、カルボマー、キサンタンガム、トリ（カプリル酸
/カプリン酸）グリセリル、レチノール、ニコチンアミドモノヌクレオチド、PEG-40水添ヒマ
シ、水添レシチン、コレステロール、オレイン酸、BG、乳酸、クエン酸、水酸化Na、
EDTA、フェノキシエタノール','4580554981254',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981254',16250,14,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=16250,wholesale_price=8938,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (14 pcs)','unitsPerSet',14,'wholesalePrice',125132,'originalPrice',227500)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',5688,79625,14) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,5687.50) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981346';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFフェイシャルマスク 春','Spring Facial Mask — 5 sheets','{"ko":"봄 페이셜 마스크 5매","en":"Spring Facial Mask — 5 sheets","zh":"春季面膜5片","ja":"TTFフェイシャルマスク 春"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Mask Pack','/brands/smily-method/products/photo-35.png',ARRAY['/brands/smily-method/products/photo-35.png','/brands/smily-method/products/photo-36.png','/brands/smily-method/products/photo-37.png']::text[],3600,1980,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFフェイシャルマスク 春

JAN: 4580554981346

25mL/袋×5

ケース入数: 48

サイズ：
W122×D30×H164
重量：
178g

ー

入数：48
サイズ
W555×D285×H205
重量：
10kg

水、プロパンジオール、グリセリン、ヒト脂肪細胞順化培養液エキス、ナイアシンアミド、サ
トザクラ花エキス、ソメイヨシノ葉エキス、シアノコバラミン、アスコルビン酸Na、リン酸
アスコルビルMg、テトラヘキシルデカン酸アスコルビル、セラミド2、セラミド3、トコフェ
ロール、グリチルリチン酸2K、PEG-60水添ヒマシ油、キハダ樹皮エキス、エンピツビャクシ
ン油、ラベンダー油、レモン果皮油、ティーツリー葉油、ローズマリー葉油、カルボマー、キ
サンタンガム、トリ(カプリル酸/カプリン酸)グリセリル、レチノール、クエン酸/乳酸/リノー
ル酸/オレイン酸)グリセリル、オリーブ果実油、ポリソルベート60、1,2-ヘキサンジオール、
カプリリルグリコール、トロポロン、PEG-40水添ヒマシ油、水添レシチン、コレステロー
ル、オレイン酸、ニコチンアミドモノヌクレオチド、BG、乳酸、クエン酸、水酸化Na、
EDTA、フェノキシエタノール','4580554981346',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981346',3600,48,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=3600,wholesale_price=1980,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (48 pcs)','unitsPerSet',48,'wholesalePrice',95040,'originalPrice',172800)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',1260,60480,48) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,1260.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981926';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('ReHABCICAフェイシャルマスク5枚','CICA Facial Mask — 5 sheets','{"ko":"CICA 페이셜 마스크 5매","en":"CICA Facial Mask — 5 sheets","zh":"CICA面膜5片","ja":"ReHABCICAフェイシャルマスク5枚"}'::jsonb,'human_approved',true,'human_locked',true,'ReHAB','Mask Pack','/brands/smily-method/products/photo-18.png',ARRAY['/brands/smily-method/products/photo-18.png','/brands/smily-method/products/photo-19.png']::text[],1800,990,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'ReHABCICAフェイシャルマスク5枚

JAN: 4580554981926

25mL/袋×5

ケース入数: 48

サイズ：
W122×D30×H164
重量：
184g

ー

入数：48
サイズ
W555×D285×H205
重量：

水､グリセリン､加水分解コラーゲンエキス､DPG､セルロースガム､ツボクサ葉/茎エキス､トウ
キ根エキス､ハトムギ種子エキス､ドクダミエキス､アラントイン､グリチルリチン酸
2K､アルギニン､フィチン酸､酸化銀､ベタイン､BG､クエン酸､クエン酸Na､(クロロフィリン/
銅)複合体､1,2-ヘキサンジオール､カプリリルグリコール､メチルパラベン','4580554981926',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981926',1800,48,true) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=1800,wholesale_price=990,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (48 pcs)','unitsPerSet',48,'wholesalePrice',47520,'originalPrice',86400)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',630,30240,48) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,630.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982404';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('ReHABCICAフェイシャルマスク 15枚','CICA Facial Mask — 15 sheets','{"ko":"CICA 페이셜 마스크 15매","en":"CICA Facial Mask — 15 sheets","zh":"CICA面膜15片","ja":"ReHABCICAフェイシャルマスク 15枚"}'::jsonb,'human_approved',true,'human_locked',true,'ReHAB','Mask Pack','/brands/smily-method/products/photo-18.png',ARRAY['/brands/smily-method/products/photo-18.png','/brands/smily-method/products/photo-19.png']::text[],5200,2860,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'ReHABCICAフェイシャルマスク 15枚

JAN: 4580554982404

25mL/袋×15

ケース入数: 24

サイズ：
W120×D60×H165
重量：
524g

ー

入数：24
サイズ
W555×D285×H205
重量：

水､グリセリン､加水分解コラーゲンエキス､DPG､セルロースガム､ツボクサ葉/茎エキス､トウ
キ根エキス､ハトムギ種子エキス､ドクダミエキス､アラントイン､グリチルリチン酸
2K､アルギニン､フィチン酸､酸化銀､ベタイン､BG､クエン酸､クエン酸Na､(クロロフィリン/
銅)複合体､1,2-ヘキサンジオール､カプリリルグリコール､メチルパラベン','4580554982404',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982404',5200,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=5200,wholesale_price=2860,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',68640,'originalPrice',124800)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',1820,43680,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,1820.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982411';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('ReHABCICAフェイシャルマスク 24枚','CICA Facial Mask — 24 sheets','{"ko":"CICA 페이셜 마스크 24매","en":"CICA Facial Mask — 24 sheets","zh":"CICA面膜24片","ja":"ReHABCICAフェイシャルマスク 24枚"}'::jsonb,'human_approved',true,'human_locked',true,'ReHAB','Mask Pack','/brands/smily-method/products/photo-18.png',ARRAY['/brands/smily-method/products/photo-18.png','/brands/smily-method/products/photo-19.png']::text[],7999,4400,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'ReHABCICAフェイシャルマスク 24枚

JAN: 4580554982411

25mL/袋×24

ケース入数: 14

サイズ：
W240×D50×H165
重量：
860g

ー

入数：14
サイズ
W555×D285×H205
重量：

水､グリセリン､加水分解コラーゲンエキス､DPG､セルロースガム､ツボクサ葉/茎エキス､トウ
キ根エキス､ハトムギ種子エキス､ドクダミエキス､アラントイン､グリチルリチン酸
2K､アルギニン､フィチン酸､酸化銀､ベタイン､BG､クエン酸､クエン酸Na､(クロロフィリン/
銅)複合体､1,2-ヘキサンジオール､カプリリルグリコール､メチルパラベン','4580554982411',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982411',7999,14,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=7999,wholesale_price=4400,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (14 pcs)','unitsPerSet',14,'wholesalePrice',61600,'originalPrice',111986)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',2800,39195,14) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,2799.64) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982657';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('ReHAB リポソーム VC フェイシャルマスク','Liposomal VC Facial Mask — 5 sheets','{"ko":"리포솜 VC 페이셜 마스크 5매","en":"Liposomal VC Facial Mask — 5 sheets","zh":"脂质体VC面膜5片","ja":"ReHAB リポソーム VC フェイシャルマスク"}'::jsonb,'human_approved',true,'human_locked',true,'ReHAB','Mask Pack','/brands/smily-method/products/photo-20.png',ARRAY['/brands/smily-method/products/photo-20.png','/brands/smily-method/products/photo-21.png']::text[],1980,1089,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'ReHAB リポソーム VC フェイシャルマスク

JAN: 4580554982657

25mL/袋×5

ケース入数: 48

サイズ：
W122×D30×H164
重量：
184g

ー

入数：48
サイズ
W555×D285×H205
重量：

水、グリセリン、DPG、3-0—エチルアスコルピン酸、加水分解コラーゲンエキス、サンザシ
エキス、ナツメ果実エキス、グレープフルーツ果実エキス、リンゴ果実エキス、オレンジ果
汁、レモン果汁、ライム果汁、ドクダミエキス、ハトムギ種子工キス、ツボクサ葉／茎エキ
ス、コプチスチネンシス根茎エキス、テトラヘキシルデカン酸アスコルビル、アラントイン、
グリチルリチン酸2K、グルタチオン、ナイアシンアミド、セレブロシド、ペンチレングリ
コール、ベタイン、BG、クエン酸Na、クエン酸、セルロースガム、メチルパラベン','4580554982657',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982657',1980,48,true) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=1980,wholesale_price=1089,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (48 pcs)','unitsPerSet',48,'wholesalePrice',52272,'originalPrice',95040)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',693,33264,48) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,693.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981988';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFアイクリーム','TTF Eye Cream','{"ko":"TTF 아이크림","en":"TTF Eye Cream","zh":"TTF眼霜","ja":"TTFアイクリーム"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY RESTART','Skincare','/brands/smily-method/products/photo-23.png',ARRAY['/brands/smily-method/products/photo-23.png','/brands/smily-method/products/photo-22.png']::text[],8000,4400,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFアイクリーム

JAN: 4580554981988

15mL

ケース入数: 48

サイズ：
W40×D26.5×H159
重量：
48g

入数：24
サイズ
W263×D118×H206
重量：
120g

入数：48
サイズ
W275×D256×H224
重量：
2.9kg

( ジメチコン / ビニルジメチコン ) クロスポリマー、ジメチコン、水、シクロペンタシロキサ
ン、グリセリン、アセチルグルコ サミン、ニコチンアミドモノヌクレオチド、ヒト脂肪細胞
順化培養液エキス、( クエン酸 / 乳酸 / リノール酸 / オレイン酸 ) グリセリ ル、オリーブ果実
油、ポリソルベート 60、1,2- ヘキサンジオール、カプリリルグリコール、トロポロン、加水
分解ヒアルロン酸、α- グ ルカン、グルコシルセラミド、加水分解コラーゲン、PEG/ PPG-
19/19 ジメチコン、セスキオレイン酸ソルビタン、リン酸トリオレイ ル、トコフェロール、
脂肪酸 (C10-30)( コレステリル / ラノステリル )、メトキシケイヒ酸エチルヘキシル、BG、ア
ロエベラ葉エキス 、ペンテト酸 5Na、クオタニウム -18 ヘクトライト、エタノール、ステア
リン酸グリセリル (SE)、カルボマー、水酸化 K、酸化チタン、 PEG-150、ステアレス -13、
オレイン酸 Na、フェノキシエタノール、メチルパラベン、プロピルパラベン、ローズ油','4580554981988',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981988',8000,48,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=8000,wholesale_price=4400,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (48 pcs)','unitsPerSet',48,'wholesalePrice',211200,'originalPrice',384000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',2800,134400,48) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,2800.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981599';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTF保湿クリーム','TTF Moisturizing Cream','{"ko":"TTF 보습크림","en":"TTF Moisturizing Cream","zh":"TTF保湿霜","ja":"TTF保湿クリーム"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY RESTART','Skincare','/brands/smily-method/products/photo-31.png',ARRAY['/brands/smily-method/products/photo-31.png','/brands/smily-method/products/photo-30.png']::text[],6000,3300,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTF保湿クリーム

JAN: 4580554981599

50g

ケース入数: 48

サイズ：
W71.5×D71.5×H52
重量：
166g

入数：24
サイズ
W448×D303×H96
重量：
289g

入数：48
サイズ
W463×D318×H215
重量：
9.6kg

水、オリーブ果実油、ステアリン酸グリセリル (SE)、DPG、グリセリン、ミリスチン酸オク
チルドデシル、ステアリン酸 PEG-40、ステアリン酸、セタノール、ビワ葉エキス、水酸化
K、ニコチンアミドモノヌクレオチド、セラミドNP、セラミドAP、セラ ミドEOP、フィトス
フィンゴシン、ヒアルロン酸 Na、テトラヘキシルデカン酸アスコルビル、トコフェロール、
ローマカミツレ花 エキス、トウキンセンカ花エキス、ヤグルマギク花エキス、カミツレ花エ
キス、セイヨウオトギリソウ花 / 葉 / 茎エキス、フユボダ イジュ花エキス、コレステロール、
ラウロイルラクチレート Na、キサンタンガム、BG、エチルヘキシルグリセリン、カプリル酸
グリ セリル、PEG-32、ステアレス -20、ポリソルベート 60、ニガヨモギエキス、ローズ油','4580554981599',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981599',6000,48,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=6000,wholesale_price=3300,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (48 pcs)','unitsPerSet',48,'wholesalePrice',158400,'originalPrice',288000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',2100,100800,48) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,2100.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982558';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFアイシート60枚入り','TTF Eye Sheets — 60 sheets','{"ko":"TTF 아이시트 60매","en":"TTF Eye Sheets — 60 sheets","zh":"TTF眼膜60片","ja":"TTFアイシート60枚入り"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY RESTART','Mask Pack','/brands/smily-method/products/photo-27.png',ARRAY['/brands/smily-method/products/photo-27.png','/brands/smily-method/products/photo-26.png','/brands/smily-method/products/photo-25.png','/brands/smily-method/products/photo-28.png','/brands/smily-method/products/photo-29.png']::text[],7800,4290,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFアイシート60枚入り

JAN: 4580554982558

110mL60枚入

ケース入数: 24

サイズ：
W90.2×D90.2×H60.5
重量：

ー

入数：24
サイズ
W402×D285×H190
重量：
7.6kg

加水分解コラーゲンエキス, アロエベラ葉水, グリセリン, DPG, テトラヘキシルデカン酸アス
コルビル, パルミチン酸アスコルビルリン酸3Na, グルタチオン, ニコチンアミドモノヌクレオ
チド, トリ(カプリル酸/カプリン酸)グリセリル, ナイアシンアミド, ヒト脂肪細胞順化培養液エ
キス, セラミドNG, セラミドAP, セラミドAG, セラミドNP, セラミドEOP, レチノール, ユビキ
ノン, 加水分解ヒアルロン酸, ヒアルロン酸Na, 加水分解ローヤルゼリータンパク, 水添レシチ
ン, フィトステロールズ, グルコン酸クロルヘキシジン, ビオチン, オレイン酸ポリグリセリル-
10, ポリソルベート60, カプリリルグリコール, トロポロン, N-ヒドロキシコハク酸イミド, パ
ルミトイルトリペプチド-1, パルミトイルテトラペプチド-7, BHT, クリシン, ソルビン酸K, ス
テアレス-20, クエン酸Na, クエン酸, グリチルリチン酸2K, アラントイン, 水, (クエン酸/乳酸/
リノール酸/オレイン酸)グリセリル, リゾレシチン, ステアリン酸ポリグリセリル-10, オリーブ
果実油,PEG-60水添ヒマシ油, BG, セルロースガム, 1,2-ヘキサンジオール, フェノキシエタ
ノール','4580554982558',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982558',7800,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=7800,wholesale_price=4290,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',102960,'originalPrice',187200)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',2730,65520,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,2730.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982510';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTFアイシート2枚入り','TTF Eye Sheets — 2 sheets','{"ko":"TTF 아이시트 2매","en":"TTF Eye Sheets — 2 sheets","zh":"TTF眼膜2片","ja":"TTFアイシート2枚入り"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY RESTART','Mask Pack','/brands/smily-method/products/photo-27.png',ARRAY['/brands/smily-method/products/photo-27.png','/brands/smily-method/products/photo-26.png']::text[],350,193,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTFアイシート2枚入り

JAN: 4580554982510

1回分2枚入

ケース入数: 192

入数：48
サイズ
W133×D123×H126
重量：

入数：192
サイズ
W520×D145×H144
重量：
3.4kg

加水分解コラーゲンエキス, アロエベラ葉水, グリセリン, DPG, テトラヘキシルデカン酸アス
コルビル, パルミチン酸アスコルビルリン酸3Na, グルタチオン, ニコチンアミドモノヌクレオ
チド, トリ(カプリル酸/カプリン酸)グリセリル, ナイアシンアミド, ヒト脂肪細胞順化培養液エ
キス, セラミドNG, セラミドAP, セラミドAG, セラミドNP, セラミドEOP, レチノール, ユビキ
ノン, 加水分解ヒアルロン酸, ヒアルロン酸Na, 加水分解ローヤルゼリータンパク, 水添レシチ
ン, フィトステロールズ, グルコン酸クロルヘキシジン, ビオチン, オレイン酸ポリグリセリル-
10, ポリソルベート60, カプリリルグリコール, トロポロン, N-ヒドロキシコハク酸イミド, パ
ルミトイルトリペプチド-1, パルミトイルテトラペプチド-7, BHT, クリシン, ソルビン酸K, ス
テアレス-20, クエン酸Na, クエン酸, グリチルリチン酸2K, アラントイン, 水, (クエン酸/乳酸/
リノール酸/オレイン酸)グリセリル, リゾレシチン, ステアリン酸ポリグリセリル-10, オリーブ
果実油,PEG-60水添ヒマシ油, BG, セルロースガム, 1,2-ヘキサンジオール, フェノキシエタ
ノール','4580554982510',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982510',350,192,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=350,wholesale_price=193,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (192 pcs)','unitsPerSet',192,'wholesalePrice',37056,'originalPrice',67200)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',123,23520,192) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,122.50) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982626';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTF目元シート2枚入り×6袋','TTF Eye-area Sheets — 2 sheets × 6 sachets','{"ko":"TTF 눈가 시트 2매 × 6봉","en":"TTF Eye-area Sheets — 2 sheets × 6 sachets","zh":"TTF眼部膜2片×6袋","ja":"TTF目元シート2枚入り×6袋"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY RESTART','Mask Pack','/brands/smily-method/products/photo-27.png',ARRAY['/brands/smily-method/products/photo-27.png','/brands/smily-method/products/photo-26.png']::text[],1750,963,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTF目元シート2枚入り×6袋

JAN: 4580554982626

6回分
2枚入×6袋

ケース入数: 80

入数：20
サイズ
W263×D173×H131
重量：

入数：80
サイズ
W540×D360×H149
重量：
8.5kg

加水分解コラーゲンエキス, アロエベラ葉水, グリセリン, DPG, テトラヘキシルデカン酸アス
コルビル, パルミチン酸アスコルビルリン酸3Na, グルタチオン, ニコチンアミドモノヌクレオ
チド, トリ(カプリル酸/カプリン酸)グリセリル, ナイアシンアミド, ヒト脂肪細胞順化培養液エ
キス, セラミドNG, セラミドAP, セラミドAG, セラミドNP, セラミドEOP, レチノール, ユビキ
ノン, 加水分解ヒアルロン酸, ヒアルロン酸Na, 加水分解ローヤルゼリータンパク, 水添レシチ
ン, フィトステロールズ, グルコン酸クロルヘキシジン, ビオチン, オレイン酸ポリグリセリル-
10, ポリソルベート60, カプリリルグリコール, トロポロン, N-ヒドロキシコハク酸イミド, パ
ルミトイルトリペプチド-1, パルミトイルテトラペプチド-7, BHT, クリシン, ソルビン酸K, ス
テアレス-20, クエン酸Na, クエン酸, グリチルリチン酸2K, アラントイン, 水, (クエン酸/乳酸/
リノール酸/オレイン酸)グリセリル, リゾレシチン, ステアリン酸ポリグリセリル-10, オリーブ
果実油,PEG-60水添ヒマシ油, BG, セルロースガム, 1,2-ヘキサンジオール, フェノキシエタ
ノール','4580554982626',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982626',1750,80,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=1750,wholesale_price=963,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (80 pcs)','unitsPerSet',80,'wholesalePrice',77040,'originalPrice',140000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',613,49000,80) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,612.50) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981711';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTF NMN36000','TTF NMN36000','{"ko":"TTF NMN36000","en":"TTF NMN36000","zh":"TTF NMN36000","ja":"TTF NMN36000"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Health Food','/brands/smily-method/products/photo-6.png',ARRAY['/brands/smily-method/products/photo-6.png','/brands/smily-method/products/photo-12.png']::text[],50000,27500,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTF NMN36000

JAN: 4580554981711

56.34g
313mg×180粒

ケース入数: 24

サイズ：
W113×D62×H167
重量：
315g

ー

入数：24
サイズ
W354×D320×H322
重量：
8kg

β―ニコチンアミドモノヌクレオチド（ＮＭＮ／国内製造）／ＨＰＭＣ、セルロース、ステ
アリン酸カルシウム ※ニコチンアミドモノヌクレオチド（２００㎎/粒）日本産
純度99.9 ％以上／ハードカプセル（HPMC 植物由来）','4580554981711',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981711',50000,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=50000,wholesale_price=27500,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',660000,'originalPrice',1200000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',17500,420000,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,17500.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981940';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTF NMN60000','TTF NMN60000','{"ko":"TTF NMN60000","en":"TTF NMN60000","zh":"TTF NMN60000","ja":"TTF NMN60000"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Health Food','/brands/smily-method/products/photo-13.png',ARRAY['/brands/smily-method/products/photo-13.png','/brands/smily-method/products/photo-14.png','/brands/smily-method/products/photo-15.png']::text[],62000,34100,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTF NMN60000

JAN: 4580554981940

106.8g
445mg×240粒

ケース入数: 24

サイズ：
W100×D72×H168
重量：
503g

ー

入数：24
サイズ
W354×D320×H322
重量：
kg

β-ニコチンアミドモノヌクレオチド（NMN）（国内製造）/結晶セルロース、HPMC、ステア
リン酸カルシウム、ゲル化剤(ジェランガム)、二酸化ケイ素','4580554981940',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981940',62000,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=62000,wholesale_price=34100,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',818400,'originalPrice',1488000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',21700,520800,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,21700.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554981957';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('TTF NMN12000','TTF NMN12000','{"ko":"TTF NMN12000","en":"TTF NMN12000","zh":"TTF NMN12000","ja":"TTF NMN12000"}'::jsonb,'human_approved',true,'human_locked',true,'THE TOKYO FAIRY','Health Food','/brands/smily-method/products/photo-3.png',ARRAY['/brands/smily-method/products/photo-3.png','/brands/smily-method/products/photo-4.png','/brands/smily-method/products/photo-5.png']::text[],20000,11000,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'TTF NMN12000

JAN: 4580554981957

43.8g
365mg×120粒

ケース入数: 24

サイズ：
W90×D62×H132
重量：
273g

ー

入数：24
サイズ
W560×D292×H152
重量：
7.3kg

β-ニコチンアミドモノヌクレオチド（NMN）（国内製造）、 酵母エキス末/結晶セルロース、
L-シスチン、HPMC、ビタミンC、ステアリン酸カルシウム、ゲル化剤(ジェランガム)、二酸化
ケイ素','4580554981957',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554981957',20000,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=20000,wholesale_price=11000,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',264000,'originalPrice',480000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',7000,168000,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,7000.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982398';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('Diamond Lycheeダイヤモンドライチ','Diamond Lychee','{"ko":"Diamond Lychee 다이아몬드 라이치","en":"Diamond Lychee","zh":"Diamond Lychee荔枝","ja":"Diamond Lycheeダイヤモンドライチ"}'::jsonb,'human_approved',true,'human_locked',true,'Diamond series','Health Food','/brands/smily-method/products/photo-1.png',ARRAY['/brands/smily-method/products/photo-1.png','/brands/smily-method/products/photo-2.png']::text[],3800,2090,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'Diamond Lycheeダイヤモンドライチ

JAN: 4580554982398

400g
20g×20包

ケース入数: 24

サイズ：
W75×D75×H147
重量：

ー

エリスリトール(中国)、フィッシュコラーゲンペプチド(ゼラチン含む)、デキストリン、植物性
油脂/ゲル化剤(増粘多糖類)、ビタミンC、香料、クエン酸、ヒアルロン酸、カラメル色素、植
物レシチン、安定剤（加工デンプン）、植物性ステロール、ビタミンP、微粒二酸化ケイ素','4580554982398',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982398',3800,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=3800,wholesale_price=2090,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',50160,'originalPrice',91200)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',1330,31920,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,1330.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982480';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('ProButy3600','ProButy3600','{"ko":"ProButy3600","en":"ProButy3600","zh":"ProButy3600","ja":"ProButy3600"}'::jsonb,'human_approved',true,'human_locked',true,'ProButy3600','Health Food','/brands/smily-method/products/photo-16.png',ARRAY['/brands/smily-method/products/photo-16.png','/brands/smily-method/products/photo-17.png']::text[],9200,5060,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'ProButy3600

JAN: 4580554982480

48g
1600mg×30粒

ケース入数: 24

サイズ：
W88×D44×H132
重量：

ー

複合乳酸菌群酵母発酵生産物質（BB3600 株生菌末）（乳製品を含む、国内製造）、マルチ
トール、水溶性食物繊維（イヌリン）、ヨーグルト粉末、インマルトオリゴ糖、ナタネ硬化
油、酪酸菌ABP 末／甘味料（ソルビトール）、ビタミンC、ヨーグルト香料、微粒二酸化ケイ
素、HPC','4580554982480',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982480',9200,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=9200,wholesale_price=5060,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',121440,'originalPrice',220800)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',3220,77280,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,3220.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982473';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('野草酵素','Wild Herb Enzyme','{"ko":"야초 효소","en":"Wild Herb Enzyme","zh":"野草酵素","ja":"野草酵素"}'::jsonb,'human_approved',true,'human_locked',true,'野草酵素','Health Food','/brands/smily-method/products/photo-47.png',ARRAY['/brands/smily-method/products/photo-47.png','/brands/smily-method/products/photo-46.png','/brands/smily-method/products/photo-48.png','/brands/smily-method/products/photo-49.png']::text[],9800,5390,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'野草酵素

JAN: 4580554982473

120g
4g×30包

ケース入数: 45

サイズ：
W90×D40×H112
重量：

ー

入数：45
サイズ
W352×D289×H138
重量：
kg

糖類（糖蜜（国内製造）、黒砂糖、オリゴ糖）、野草類（ヨモギ、ウコン、ドクダミーハスの葉、高麗
人参、センシンレン、オトギリソウ、クマザサ、タンポポの根、霊芝、アマチャヅル、トチュウ葉、オ
オバコ、カンゾウ、マツ葉、ナンテンの葉、アマドコロ、ツユ草、ツルナ、マカ、トンカットアリ、ハ
ブソウ、ハト麦、スギナ、ビワ葉、ラカンカ、クコの実、レンセンソウ、モモの葉、イチョウ葉、ニン
ドウ、イチジクの葉、ベニバナ、エゾウコギ、エンメイソウ、モロヘイヤ、セッコツボク、アカメガシ
ワ、クコ葉、カキの葉、カミツル、カリン、シソ葉、桑葉、メグスリの木、田七人参、キキョウ根、ナ
ツメ、サラシア、マタタビ、エビス草の種子、紅参、アガリクス、ルイボス、アムラの実、タマネギ外
皮、キャッツクロー）、果物類（ウメ、キンカン、イチジク、ミカン、パインアップル、リンゴ、グ
レープ、メロン、レモン、グレープフルーツ、アンズ）、野菜類（トウガラシ、ショウガ、シイタケ、
ニンジン、タマネギ、パセリ、キャベツ、ゴボウ、モヤシ、ニンニク）、海藻類（コンブ、フノリ）、
（一部にリンゴを含む）','4580554982473',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982473',9800,45,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=9800,wholesale_price=5390,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (45 pcs)','unitsPerSet',45,'wholesalePrice',242550,'originalPrice',441000)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',3430,154350,45) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,3430.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982114';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('グルコサミン２３００','Glucosamine 2300','{"ko":"글루코사민 2300","en":"Glucosamine 2300","zh":"氨基葡萄糖2300","ja":"グルコサミン２３００"}'::jsonb,'human_approved',true,'human_locked',true,'グルコサミン２３００','Health Food','/brands/smily-method/products/photo-38.png',ARRAY['/brands/smily-method/products/photo-38.png','/brands/smily-method/products/photo-39.png','/brands/smily-method/products/photo-40.png']::text[],8600,4730,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'グルコサミン２３００

JAN: 4580554982114

163.2g
340mg×480粒

ケース入数: 24

サイズ：
W70×D70×H133
重量：
g

ー

入数：24
サイズ
W442×D300×H157
重量：
kg

大豆エキス末（インド製造）､さめ軟骨エキス末、エラスチン、ボスウェリアセラータ樹脂抽
出物、筋骨草エキス末、プロテオグリカン含有サケ鼻軟骨抽出物､メチルサルフォニルメタン､
ブラックジンジャー抽出物、ぶどう糖､マンガン含有酵母、亜鉛含有酵母、銅含有酵母、モリ
ブデン含有酵母、ヨウ素含有酵母、セレン含有酵母、クロム含有酵母/グルコサミン、セル
ロース、HPC、ステアリン酸カルシウム、CMC、微粒酸化ケイ素、ビタミンC、ナイアシン、
ビタミンE、パントテン酸カルシウム、ビタミンB1、ビタミンB6、ビタミンA、ビタミン
B2、葉酸、ビタミンD、ビタミンB12､（一部にえび・かに・さけ・大豆を含む）','4580554982114',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982114',8600,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=8600,wholesale_price=4730,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',113520,'originalPrice',206400)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',3010,72240,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,3010.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982121';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('納豆キナーゼEX','Nattokinase EX','{"ko":"낫토키나아제 EX","en":"Nattokinase EX","zh":"纳豆激酶EX","ja":"納豆キナーゼEX"}'::jsonb,'human_approved',true,'human_locked',true,'納豆キナーゼEX','Health Food','/brands/smily-method/products/photo-43.png',ARRAY['/brands/smily-method/products/photo-43.png','/brands/smily-method/products/photo-44.png','/brands/smily-method/products/photo-45.png']::text[],7800,4290,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'納豆キナーゼEX

JAN: 4580554982121

19.74g
329mg×60粒

ケース入数: 24

サイズ：
W55×D55×H103
重量：

ー

でん粉（国内製造）、ナットウキナーゼ含有納豆菌培養エキス末（納豆菌培養エキス、マルト
デキストリン）、ビタミンK2 含有食用油脂粉末（デキストリン、ビタミンK2 含有食用油
脂）、黒コショウ抽出物／HPMC、ステアリン酸カルシウム、ゲル化剤（ジェランガム）、微
粒酸化ケイ素、乳化剤、着色料（カラメル）、（一部に乳成分・大豆を含む）','4580554982121',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982121',7800,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=7800,wholesale_price=4290,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',102960,'originalPrice',187200)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',2730,65520,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,2730.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

 select id into v_id from public.products where jan='4580554982503';
 if v_id is null then
 insert into public.products(name,name_en,name_i18n,name_en_status,name_en_manual_locked,name_i18n_status,name_i18n_manual_locked,brand,category,image,images,original_price,wholesale_price,discount,tags,search_aliases,description,jan,stock,status,set_options)
 values('コラーゲン＆和漢生薬 コラーゲンパウダー','Collagen & Japanese/Chinese Herbal Collagen Powder','{"ko":"콜라겐 & 화한 생약 콜라겐 파우더","en":"Collagen & Japanese/Chinese Herbal Collagen Powder","zh":"胶原蛋白与和汉草本胶原蛋白粉","ja":"コラーゲン＆和漢生薬 コラーゲンパウダー"}'::jsonb,'human_approved',true,'human_locked',true,'コラーゲン＆和漢ハーブ コラーゲンパウダー','Health Food','/brands/smily-method/products/photo-42.png',ARRAY['/brands/smily-method/products/photo-42.png','/brands/smily-method/products/photo-41.png']::text[],7200,3960,45,ARRAY['SMILY METHOD'],ARRAY['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],'コラーゲン＆和漢生薬 コラーゲンパウダー

JAN: 4580554982503

200g

ケース入数: 24

サイズ：
W160×D70×H230
重量：
218g

ー

入数：24
サイズ
W441×D311×H150
重量：
kg

コラーゲンペプチド（中国製造）、イヌリン、サジー果汁粉末、植物抽出エキス（植物抽出エ
キス（ミツカトウ、ベニバナ、クチナシ果実、アサ種子、ナツメ果実、ダイダイ果実、ショウ
ガ、カンゾウ、ハッカ）、デキストリン）、植物プラセンタ（メロン胎座）、デキストリン/
ヒアルロン酸、（一部にゼラチンを含む）','4580554982503',0,'active','[]'::jsonb) returning id into v_id;
 end if;
 insert into public.smily_price_rules(product_id,jan,reference_price,case_units,test_eligible) values(v_id,'4580554982503',7200,24,false) on conflict(product_id) do update set reference_price=excluded.reference_price,case_units=excluded.case_units,test_eligible=excluded.test_eligible;
 update public.products set original_price=7200,wholesale_price=3960,discount=45,set_options=jsonb_build_array(jsonb_build_object('id','SMILY_CASE','description','Case (24 pcs)','unitsPerSet',24,'wholesalePrice',95040,'originalPrice',172800)) where id=v_id;
 insert into public.smily_supplier_quote_lines(product_id,quote_reference,quote_date,quoted_unit_cost,case_cost,case_units) values(v_id,'26100101','2026-10-01',2520,60480,24) on conflict(product_id) do update set quoted_unit_cost=excluded.quoted_unit_cost,case_cost=excluded.case_cost,case_units=excluded.case_units;
 insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,2520.00) on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=excluded.cost_price;

end $$;
commit;
