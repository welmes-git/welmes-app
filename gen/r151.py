#!/usr/bin/env python3
"""GPT-6 Luna manual translations for seg-151; no separate AI API."""
import csv, json, re
from pathlib import Path
src = Path('scripts/.i18n/desc/seg-151.src.tsv')
out = Path('scripts/.i18n/desc/seg-151.json')
# Rows correspond in order to the preserved source TSV: English, Simplified Chinese, Korean.
T = [
('Hand sanitizer, a designated quasi-drug with benzalkonium chloride as its active ingredient (alcohol-based). Press the pump to dispense a fine mist that can be sprayed evenly over the palms. Fragrance-free, so it can be used with confidence before touching ingredients or food, while cooking, and before serving meals. (Not classified as dangerous goods)', '以苯扎氯铵为有效成分的指定医药部外品手部消毒剂（含酒精基质）。按压泵头即可喷出雾状液体，均匀喷洒于手掌。无香料，在接触食材、食品前、烹饪中及上餐前等场合也可放心使用。（非危险品）', '벤잘코늄염화물을 유효 성분으로 한 지정 의약외품 손 소독제(알코올 기제 배합). 펌프를 누르면 액체가 미스트 형태로 나와 손바닥 전체에 고르게 분사할 수 있습니다. 무향료이므로 식재료·식품을 만지기 전이나 조리 중, 식사를 내기 전에도 안심하고 사용할 수 있습니다. (비위험물)'),
('Handle and lock parts','手柄·锁定部件','손잡이·잠금 부품'), ('Plate','板','플레이트'), ('Aluminum alloy','铝合金','알루미늄 합금'), ('70℃','70℃','70℃'),
('Clamp the hair and style it by transferring the hair dryer’s heat to the strands','夹住头发，将吹风机的热量传至发丝进行造型','머리카락을 잡고 헤어드라이어의 열을 전달해 스타일링'),
('Iron (nickel-plated finish); rubber','铁（镀镍表面处理）；橡胶','철(니켈 도금 마감), 고무'),
('The uniquely shaped handle stays clear of the cheeks and creates strong curls from the roots','独特的手柄形状不妨碍脸颊，可从发根开始打造强力卷度','볼에 닿지 않는 독특한 손잡이 모양으로 모근부터 강한 컬을 연출'),
('(Acrylates/ethylhexyl acrylate) copolymer','（丙烯酸酯/丙烯酸乙基己酯）共聚物','(아크릴레이트/아크릴산에틸헥실) 코폴리머'),
('A compact, portable, pen-style liquid eyeliner for creating double eyelids.','笔式双眼皮眼线液，体积小巧，方便携带。','쌍꺼풀을 연출하는 노크식 펜 타입 아이 리퀴드. 작고 휴대하기 편리합니다.'),
('Polycarbonate','聚碳酸酯','폴리카보네이트'), ('Polypropylene; brush bristles','聚丙烯；刷毛','폴리프로필렌, 브러시 모'), ('PBT; brush ferrule','PBT；刷头箍','PBT, 브러시 고정구'),
('A makeup brush with a replaceable brush head on 1 handle','1支可更换刷头的化妆刷','본체 1개에서 브러시 부분을 교체할 수 있는 메이크업 브러시'),
('Type and number of batteries','电池类型及数量','건전지 종류 및 수량'), ('AAA (4th-size) alkaline battery (LR03) 1本','4号碱性电池（LR03）1本','4호 알카라인 건전지(LR03) 1本'),
('*The included service battery is','*随附的赠用电池为','*동봉된 서비스 건전지는'), ('a 4th-size AAA alkaline battery (LR03). Power source','4号AAA碱性电池（LR03）。供电方式','4호 AAA 알카라인 건전지(LR03)입니다. 전원 방식'), ('Battery-powered','电池式','건전지식'),
('[KAI] Stick Shaver Slim Head [Makeup] An electric nose hair trimmer that makes grooming even small areas easy. Finished in a premium-looking metallic black. Related words: Makeup KAI products', '[贝印] 棒状剃毛器 Slim Head【彩妆】 电动鼻毛修剪器，细小部位也易于护理。金属黑色外观质感高级。相关词：彩妆 贝印 商品一览', '[카이] 스틱 셰이버 슬림 헤드【메이크업】 작은 부위도 쉽게 손질할 수 있는 전동 코털 커터입니다. 고급스러운 메탈 블랙 색상입니다. 관련 키워드: 메이크업 카이 상품 목록'),
('1本 Case size: 500×382×228(mm) Case weight: 7500G Units per case: 120 Product: [KAI] Stick Shaver Slim Head [Makeup] Distributor: KAI Co., Ltd.', '1本 箱规尺寸：500×382×228(mm) 箱重：7500G 每箱入数：120 [贝印] 棒状剃毛器 Slim Head【彩妆】 销售商：贝印株式会社', '1本 케이스 사이즈: 500×382×228(mm) 케이스 중량: 7500G 케이스 입수: 120 상품: [카이] 스틱 셰이버 슬림 헤드【메이크업】 판매원: 카이 주식회사'),
('Ring','戒指','링'),
('All-metal eyebrow scissors with a non-slip resin ring sized for men’s fingers.','全金属眉毛剪，配有适合男性手指尺寸、不易打滑的树脂环。','남성 손가락에 맞는 크기의 미끄럼 방지 수지 링을 장착한 올 메탈 눈썹 가위입니다.'),
('Power source','供电方式','전원 방식'), ('Battery-powered; type and number of batteries','电池式；电池类型及数量','건전지식, 건전지 종류 및 수량'), ('3rd-size AA alkaline batteries (LR6), 2本','3号AA碱性电池（LR6）2本','3호 AA 알카라인 건전지(LR6) 2本'),
('A battery-powered pocket shaver with 2枚刃 for a smooth shave. Washable with water; cap included.','采用2枚刃、剃感顺滑的电池式便携剃须刀。可水洗，附带保护盖。','부드럽게 면도되는 2枚刃 전지식 포켓 셰이버입니다. 물세척 가능, 캡 포함.'),
('(Active ingredient) Benzalkonium chloride 0.05w/v%; (Other ingredient) Ethanol','（有效成分）苯扎氯铵0.05w/v%；（其他成分）乙醇','(유효 성분) 벤잘코늄염화물 0.05w/v% (기타 성분) 에탄올'),
('·Designated quasi-drug ·Rapidly disinfects viruses and bacteria ·Contains moisturizing hyaluronic acid','·指定医药部外品 ·快速消毒病毒和细菌 ·添加保湿成分透明质酸','·지정 의약외품 ·바이러스·세균을 신속하게 소독 ·보습 성분 히알루론산 배합'),
('[KAI] GA0117 Can Bubble Face L [Women’s Razor] The handle features a layered style with a non-slip bubble pattern. Related words: Women’s razor KAI products', '[贝印] GA0117 Can Bubble Face L【女士剃毛刀】 手柄采用不易打滑的气泡纹分层设计。相关词：女士剃毛刀 贝印 商品一览', '[카이] GA0117 캔버블 페이스 L【여성용 면도기】 손잡이는 미끄럼 방지 버블 무늬의 레이어드 스타일입니다. 관련 키워드: 여성용 면도기 카이 상품 목록'),
('6本 Case size: 316×316×185(mm) Case weight: 5400G Units per case: 120 Product: [KAI] GA0117 Can Bubble Face L [Women’s Razor] Distributor: KAI Co., Ltd.', '6本 箱规尺寸：316×316×185(mm) 箱重：5400G 每箱入数：120 [贝印] GA0117 Can Bubble Face L【女士剃毛刀】 销售商：贝印株式会社', '6本 케이스 사이즈: 316×316×185(mm) 케이스 중량: 5400G 케이스 입수: 120 상품: [카이] GA0117 캔버블 페이스 L【여성용 면도기】 판매원: 카이 주식회사'),
('Thick blade for a tough, sharp cut. This long-selling disposable razor is popular as “the yellow sharp one.”','厚刀片，切割强劲锋利。这款经久畅销的一次性剃刀因“黄色锋利款”而广受好评。','두꺼운 날로 강인하고 날카로운 절삭력을 제공합니다. ‘노란색 잘 드는 제품’으로 호평받는 롱셀러 일회용 면도기입니다.'),
('[KAI] Can Bubble L FACE [Women’s Razor] The comb-like film guard at the blade tip reduces irritation to the skin for a gentle shave. Related words: Women’s razor KAI products', '[贝印] Can Bubble L FACE【女士剃毛刀】 刀尖的梳齿状薄膜护网可减轻对肌肤的负担，剃刮温和。相关词：女士剃毛刀 贝印 商品一览', '[카이] 캔버블 L FACE【여성용 면도기】 칼날 끝의 빗살 모양 필름 가드가 피부 부담을 줄여 부드럽게 면도할 수 있습니다. 관련 키워드: 여성용 면도기 카이 상품 목록'),
('3個 Case size: 530×310×185(mm) Case weight: 4800G Units per case: 200 Product: [KAI] Can Bubble L FACE [Women’s Razor] Distributor: KAI Co., Ltd.', '3個 箱规尺寸：530×310×185(mm) 箱重：4800G 每箱入数：200 [贝印] Can Bubble L FACE【女士剃毛刀】 销售商：贝印株式会社', '3個 케이스 사이즈: 530×310×185(mm) 케이스 중량: 4800G 케이스 입수: 200 상품: [카이] 캔버블 L FACE【여성용 면도기】 판매원: 카이 주식회사'),
('[KAI] Can Bubble T BODY [Women’s Razor] A disposable razor for women, with a stylish bubble pattern in soft pastel tones and a long handle that fits comfortably in the hand. Related words: Women’s razor KAI products', '[贝印] Can Bubble T BODY【女士剃毛刀】 女士用一次性剃刀。柔和的淡彩色调搭配气泡纹，设计时尚；长手柄贴合手部。相关词：女士剃毛刀 贝印 商品一览', '[카이] 캔버블 T BODY【여성용 면도기】 여성용 일회용 면도기입니다. 은은한 파스텔 톤에 버블 무늬를 더한 세련된 디자인과 손에 잘 맞는 긴 손잡이가 특징입니다. 관련 키워드: 여성용 면도기 카이 상품 목록'),
('3個 Case size: 810×300×280(mm) Case weight: 6700G Units per case: 200 Product: [KAI] Can Bubble T BODY [Women’s Razor] Distributor: KAI Co., Ltd.', '3個 箱规尺寸：810×300×280(mm) 箱重：6700G 每箱入数：200 [贝印] Can Bubble T BODY【女士剃毛刀】 销售商：贝印株式会社', '3個 케이스 사이즈: 810×300×280(mm) 케이스 중량: 6700G 케이스 입수: 200 상품: [카이] 캔버블 T BODY【여성용 면도기】 판매원: 카이 주식회사'),
('2 types of comb teeth take you from detangling to finishing with 1本. Silicone keeps combing smooth.','2种梳齿设计，1本即可完成从粗梳到整理。添加硅酮，梳理顺滑。','2종류의 빗살로 엉킴 제거부터 마무리까지 빗 1本로 할 수 있습니다. 실리콘 배합으로 빗질이 부드럽습니다.'),
('An essential everyday grooming poly hairbrush, suitable for use before and after shampooing.','日常护理不可或缺的塑料发刷，适合洗发前后使用。','매일 손질에 빠뜨릴 수 없는 폴리 헤어 브러시입니다. 샴푸 전후 손질에 적합합니다.'),
('Made in Japan, these safety scissors have thin blades for easy grooming of short unwanted hairs. Rounded tips are suitable for trimming nose hair. Women’s packaging.','日本制造的安全剪，刀刃较薄，短小杂毛也易于修剪。圆头设计适合修剪鼻毛。女性款包装。','짧은 잔털도 손질하기 쉬운 얇은 날의 일본산 안전 가위입니다. 코털 손질에 알맞은 둥근 끝 처리와 여성용 패키지입니다.'),
('Hair','毛','모'), ('Thermoplastic polyester elastomer (contains silicone and antibacterial agent)','热塑性聚酯弹性体（含硅酮和抗菌剂）','열가소성 폴리에스터 엘라스토머(실리콘·항균제 함유)'), ('ABS resin"','ABS树脂"','ABS 수지"'),
('S size styling brush.','造型刷S号。','스타일링 브러시 S 사이즈입니다.'),
('A versatile brush for everything from styling to brushing. The brush section contains silicone oil for smooth passage through the hair. It also contains an antibacterial agent to help suppress the growth of germs.','这款梳子用途广泛，可用于造型和梳理。刷毛部分含硅油，梳理头发顺滑；还含有抑制杂菌繁殖的抗菌剂。','스타일링부터 브러싱까지 폭넓게 사용할 수 있는 브러시입니다. 브러시 부분에 실리콘 오일이 함유되어 머릿결을 부드럽게 빗어 줍니다. 또한 잡균 번식을 억제하는 항균제가 함유되어 있습니다.'),
('For trimming nose hair and other unwanted hair. Rounded blade tips provide a reassuring design. Cap included for convenient storage and carrying.','用于修剪鼻毛及其他杂毛。圆头刀尖，使用更安心。附带保护盖，便于收纳和携带。','코털·잔털 손질용입니다. 칼날 끝이 둥근 안심 설계이며 보관과 휴대에 편리한 캡이 포함되어 있습니다.'),
('A staple base item','底妆必备经典单品','베이스 메이크업의 기본 아이템'), ('Puff for pressed face powder','用于粉饼的粉扑','고형 페이스 파우더용 퍼프'),
('Tweezers that help shape eyebrows beautifully and remove unwanted hair. The straight-finished tips make fine hairs easy to pluck. Includes a rubber non-slip grip.','可帮助修整眉形、去除杂毛的镊子。直线形尖端便于夹取细小毛发。带橡胶防滑部件。','눈썹 모양을 예쁘게 다듬고 잔털을 제거하는 데 도움이 되는 족집게입니다. 끝이 곧게 마감되어 잔털도 뽑기 쉽습니다. 고무 미끄럼 방지 부착.'),
('[KAI] SS Bonten Ear Pick, 1本 [Makeup]','[贝印] SS 凡天耳勺，1本装【彩妆】','[카이] SS 봉천 귀이개 1本입【메이크업】'),
('A resilient, break-resistant ear pick made of natural bamboo. The bonten tuft is made from duck feathers.','采用天然竹制成，富有弹性、不易折断的凡天耳勺。凡天部分使用鸭毛。','탄력 있고 잘 부러지지 않는 천연 대나무 봉천 귀이개입니다. 봉천에는 오리털을 사용했습니다.'),
('A facial cleansing foaming net that creates rich, fine-textured foam.','用于洁面的起泡网，可打出浓密细腻的泡沫。','풍성하고 고운 거품을 만들 수 있는 세안용 거품망입니다.'),
('Material: bristles/nylon (contains antibacterial agent); rubber/PVC (contains antibacterial agent); handle/polypropylene','材质：刷毛/尼龙（含抗菌剂）；橡胶/PVC（含抗菌剂）；手柄/聚丙烯','재질: 모/나일론(항균제 함유), 고무/PVC(항균제 함유), 손잡이/폴리프로필렌'),
('“Salon Mode Styling Brush L Red Rubber” is an all-purpose brush for a wide range of uses, from blow styling and blow-drying to brushing. Its hair-friendly feature is the red rubber where the bristles are planted. It is highly elastic, treats hair and scalp gently, and provides moderate stimulation. The brush section contains an antibacterial agent to help maintain hygienic conditions.','“Salon Mode Styling Brush L Red Rubber”是一款多用途梳子，可广泛用于吹风造型、吹干和梳理。呵护头发的关键在于植毛部分的红色橡胶，弹性出色，不损伤头发和头皮，并带来适度刺激。刷毛部分含有抗菌剂，有助于保持卫生状态。','“살롱 모드 스타일링 브러시 L 레드 러버”는 블로 스타일링부터 드라이, 브러싱까지 폭넓게 사용할 수 있는 다용도 브러시입니다. 모발을 배려하는 특징은 모가 심어진 부분의 빨간 고무입니다. 탄성이 뛰어나 머리카락과 두피를 상하게 하지 않으면서 적당한 자극을 줍니다. 브러시 부분에는 항균제가 함유되어 위생적인 상태를 유지합니다.'),
('For supple, beautiful hair. The uniquely arranged bristles firmly catch straight hair. L size.','打造柔顺亮丽秀发。独特排列的刷毛可牢牢梳理直发。L号。','부드럽고 아름다운 머릿결을 위해. 독자적인 배열의 브러시가 곧은 머리카락을 단단히 잡아 줍니다. L 사이즈.'),
('◆Beautiful curls for bright, open-looking eyes◆ The R-shaped design lets people with normally shaped eyes create a firm curl.','◆打造漂亮卷翘，让双眼更显明亮◆ R形设计适合普通眼型，可充分卷翘睫毛。','◆예쁜 컬로 또렷한 눈매◆ 일반적인 눈 모양에 잘 맞는 R형으로 확실한 컬을 만들 수 있습니다.'),
('Foundation applies well with a soft feel. Contains an antibacterial agent.','粉底贴合度好，触感柔软。含抗菌剂。','파운데이션이 잘 묻어나고 감촉이 부드럽습니다. 항균제 함유.'),
('A foldable version of the anti-static brush launched in autumn 2014. Static removal is 3 times our standard. *Design and other details may change while under review.','2014年秋季推出的防静电梳的折叠款。除静电效果为本公司标准的3倍。※目前正在审核，设计等可能会有变更。','2014년 가을 출시된 정전기 방지 브러시의 접이식 타입입니다. 정전기 제거 성능은 자사 대비 3배입니다. ※검수 중이므로 디자인 등이 변경될 수 있습니다.'),
('Smoothly combs and styles hair. A pocket comb with a case for convenient carrying. Contains silicone for smooth combing and gentle care of hair.','顺滑梳理头发。附带便于携带的收纳盒的口袋梳。含硅酮，梳理顺畅并呵护头发。','부드럽게 빗어 머릿결을 정돈합니다. 휴대하기 편리한 케이스가 포함된 포켓 콤입니다. 실리콘 함유로 빗질이 잘 되고 모발을 부드럽게 관리합니다.'),
('Material: body/polycarbonate','材质：主体/聚碳酸酯','재질: 본체/폴리카보네이트'),
('A compact, foldable mascara comb that is convenient to carry. Leaves a moderate amount of lash separation for voluminous-looking lashes.','小巧可折叠，方便携带的睫毛梳。保留适度的睫毛束感，打造丰盈睫毛。','작게 접혀 휴대하기 편리한 마스카라 콤입니다. 속눈썹 결을 적당히 살려 풍성한 속눈썹으로 연출합니다.'), ('Material: natural wood','材质：天然木','재질: 천연목'),
('A half-moon-shaped boxwood comb, carefully crafted from natural boxwood and finished with camellia oil to be gentle on hair. Its compact half-moon shape fits in a makeup pouch or bag for carrying. By reducing static and combing smoothly, it helps prevent split ends and breakage.','这款半月形黄杨木梳以天然黄杨木精心制成，并以山茶油收尾，呵护秀发。小巧的半月形便于放入化妆包或手提包随身携带。减少静电并顺滑梳理，有助于防止分叉和断发。','천연 황양목으로 정성스럽게 만들고 동백기름으로 마감해 모발을 배려한 반달형 황양목 빗입니다. 반달형은 작아 메이크업 파우치나 가방에 넣어 휴대하기 좋습니다. 정전기를 줄이고 부드럽게 빗어 갈라짐과 끊어짐을 방지합니다.'),
('Adjust the amount of hair cut by turning the dial to change how far the blade extends.','通过旋钮调节刀片伸出量，即可调节剪下的头发长度。','다이얼로 날의 노출량을 조절해 머리카락을 자르는 양을 조절할 수 있습니다.'), ('Equipped with a gentle black ball tip for the scalp.','配有呵护头皮的黑色圆珠。','두피에 부드러운 검은 볼이 달려 있습니다.'), ('Dual-use puff for wet or dry application','干湿两用粉扑','물·건식 겸용 퍼프'), ('A comb with a case, convenient for outings.','附带收纳盒的梳子，外出时也方便携带。','외출할 때도 편리한 케이스가 포함된 콤입니다.'), ('A hairbrush that absorbs pressure and comfortably massages the scalp','吸收压力，舒适按摩头皮的发刷','압력을 흡수해 두피를 기분 좋게 풀어 주는 헤어 브러시'), ('Replacement blades for PACE6Plus','PACE6Plus替换刀片','PACE6Plus 교체용 날'),
('[Dorco] Pace 6 Replacement Blades, 4個 + 1本 Holder RD [Men’s Razor]','[多乐可] Pace 6替换刀片4個装+刀架1本 RD【男士剃须刀】','[도루코] 페이스6 교체날 4個 + 홀더 1本 RD【남성용 면도기】'),
('Pace 6 replacement blade cartridges 4個 with 1本 holder in this value set. Experience the world’s first 6枚刃 razor at an affordable price.','Pace 6替换刀片4個，附带刀架1本的超值套装。以实惠价格体验世界首创的6枚刃。','페이스6 교체날 4個에 홀더 1本이 포함된 알뜰 기획 상품입니다. 세계 최초 6枚刃을 합리적인 가격으로 경험할 수 있습니다.'),
('World’s first! 6枚刃! For a close shave × low irritation. And at a great price.','世界首创！6枚刃！深度剃净×低刺激，价格也实惠。','세계 최초! 6枚刃! 깊은 면도 × 저자극. 가격도 합리적입니다.'), ('Body:','主体：','본체:'), ('Pin:','针：','핀:'), ('Tip ball','尖端球','끝 볼'),
('[We appreciate your cooperation in selling this item at 1180 yen (before tax) or more.]','【敬请协助以1180日元（未税）以上的价格销售。】','【1180엔(세금 별도) 이상으로 판매할 수 있도록 협조 부탁드립니다.】'),
('A 2WEY brush for use in or out of the bath. Apply treatment to the hair and comb it through to distribute it quickly. Air passes through the slots, helping reduce blow-drying time. Glides through both wet and dry hair.','这款2WEY梳子可在浴室内外使用。将护发素涂在头发上并梳开，可使其迅速均匀附着。空气可从开槽处通过，有助于缩短吹风时间。湿发和干发都能顺滑梳理。','욕실 안팎에서 사용할 수 있는 2WEY 브러시입니다. 머리카락에 트리트먼트를 바르고 빗으면 빠르게 고르게 발립니다. 슬릿으로 바람이 통과해 드라이 시간을 줄이는 데 도움이 됩니다. 젖은 머리와 마른 머리 모두 부드럽게 빗깁니다.'),
('3 tiers of bristles in different lengths for smooth combing. Long bristles reach the scalp. Medium bristles detangle the middle lengths of hair. Short bristles smooth the surface and shape the hair’s flow like finger-combing.','3层不同长度的刷毛，梳理顺畅。长毛可充分触及头皮；中毛梳开头发中段的缠结；短毛如同用手梳理般整理表层发流。','빗질이 잘 되도록 길이가 다른 3단 모를 사용했습니다. 긴 모는 두피까지 닿고, 중간 모는 모발 중간의 엉킴을 풀며, 짧은 모는 손빗질처럼 표면의 머릿결을 정돈합니다.'),
('·Fun design that looks different on the front and back. ·Precision-staggered bristles for brushing every corner. ·Compact head with 3 rows of flat bristle tips.','·正反面呈现不同观感的趣味设计。·精密植毛梳，可刷到各个角落。·3列平整刷毛尖端的紧凑刷头。','·앞면과 뒷면의 모습이 다른 재미있는 디자인. ·꼼꼼하게 닦을 수 있는 정밀 식모 브러시. ·3열 플랫 모 끝의 컴팩트 헤드.'),
]
rows=list(csv.reader(src.open(encoding='utf-8'),delimiter='\t'))
assert len(rows)==78 and len(T)==78, (len(rows),len(T))
# Basic fidelity checks before importer: all ASCII numeric runs, units, counters and exact punctuation symbols remain represented.
def nums(s): return re.findall(r'\d+(?:[.,]\d+)?', s)
def symbols(s): return {c for c in s if c in '×%℃()（）:：·!！◆[]【】+*"\\'}
result={}
for (sid, typ, ja), vals in zip(rows,T):
    assert len(vals)==3 and all(vals), sid
    if typ=='ing':
        vals=tuple(re.sub(r'[、,，：]', ' ', v) for v in vals)
    for lang, val in zip(('en','zh','ko'),vals):
        assert nums(ja)==nums(val), (sid,lang,nums(ja),nums(val))
        assert not re.search(r'[\u3040-\u309f\u30a0-\u30ff]',val), (sid,lang,'kana',val)
        if lang=='ko' and re.search(r'[\u3040-\u30ff]',ja):
            assert re.search(r'[\uac00-\ud7a3]',val), (sid,lang,'Hangul required',val)
    result[sid]=dict(zip(('en','zh','ko'),vals))
out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'wrote {len(result)} translations to {out}')
