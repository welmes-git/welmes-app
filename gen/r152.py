#!/usr/bin/env python3
"""GPT-6 Luna manual EN/ZH/KO translation for seg-152; no external AI API."""
import csv, json, re
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
src = BASE / 'scripts/.i18n/desc/seg-152.src.tsv'
out = BASE / 'scripts/.i18n/desc/seg-152.json'
# Values follow source TSV ordering. Repeated terminology follows the established TM.
T = [
('A value 3本 set. High-quality, made in Japan. Flat bristle tips make tooth surfaces easy to brush. Compact head reaches the back of the mouth more easily.','实惠的3本装。日本制造，品质优良。平整刷尖便于清洁牙齿表面。小巧刷头更容易刷到口腔深处。','알뜰한 3本 세트입니다. 고품질 일본산입니다. 평평한 칫솔모 끝으로 치아 표면을 닦기 쉽습니다. 컴팩트 헤드로 입 안쪽까지 더 쉽게 닦을 수 있습니다.'),
('Pocket-sized for carrying, with a clothes brush that removes dust from clothing. Convenient for a quick touch-up when out. Comes with a case for clean carrying.','便于携带的口袋尺寸，附带可去除衣物灰尘的衣刷。外出时简单整理仪容很方便。附带收纳盒，携带更卫生。','휴대할 수 있는 포켓 사이즈이며 옷의 먼지를 제거하는 의류 브러시가 포함되어 있습니다. 외출 중 간단한 옷매무새 정리에 편리합니다. 케이스가 있어 청결하게 휴대할 수 있습니다.'),
('A comb that gently combs wet hair without damaging it. design with 2 types of teeth, coarse and fine; the ring-shaped tooth roots let you comb hair firmly through to the ends. Also recommended as a treatment comb.','可温和梳理湿发、不易损伤头发的梳子。粗齿和细齿2种齿型一体设计，齿根呈环形，可将头发充分梳理至发梢。也推荐用作护发素梳。','젖은 머리도 손상 없이 부드럽게 빗을 수 있는 콤입니다. 굵은 빗살과 가는 빗살 2종류가 하나로 된 구조이며, 빗살 뿌리의 링 형태로 머리끝까지 꼼꼼히 빗을 수 있습니다. 트리트먼트용 콤으로도 추천합니다.'),
('Toothpaste ingredients','牙膏成分','치약 성분'),
('Sodium lauryl sulfate','月桂醇硫酸酯钠','라우릴황산나트륨'),
('A toothbrush set with medicated toothpaste. Individually wrapped, making it convenient for guests, travel, and carrying. A stylish 3-color set in black, pink, and blue.','附带药用牙膏的牙刷套装。独立包装，适合宾客使用、旅行及随身携带。时尚的黑色、粉色、蓝色3色套装。','약용 치약이 포함된 칫솔 세트입니다. 개별 포장으로 손님용, 여행용, 휴대용으로 편리합니다. 세련된 검정·분홍·파랑 3색 세트입니다.'),
('Carefully designed! Dryer and hair-color product OK!! 1 Elastic, strong, supple, and hard to break. 2 Smooth passage through hair. Made of polyacetal, which lets hair glide smoothly, for an excellent feel in use. 3 Heat and chemical resistant. Heat resistant up to 150 degrees. OK for hair-color products and styling products! 4 Antibacterial and mold resistant. Stays clean even in bathrooms and humid places. Use the fine teeth for styling and the coarse teeth for coarse combing.','精心设计！可用于吹风机和染发剂！！1 有弹性、结实、柔韧且不易折断。2 顺滑梳过头发。采用使头发顺滑通过的聚缩醛材质，使用感出色。3 耐热、耐药品。耐热温度为150度。可用于染发剂和造型产品！4 抗菌、防霉。在浴室等潮湿场所也能保持清洁。细齿用于造型，粗齿用于粗梳。','세심하게 만들었습니다! 드라이어·염색약 사용 가능!! 1 탄력 있고 튼튼하며 유연하고 잘 부러지지 않습니다. 2 머리카락이 부드럽게 통과합니다. 머릿결이 잘 미끄러지는 폴리아세탈 소재로 사용감이 뛰어납니다. 3 내열·내약품성. 내열 온도는 150도입니다. 염색약·스타일링 제품 사용 가능! 4 항균·방곰팡이. 욕실이나 습한 곳에서도 청결하게 사용할 수 있습니다. 가는 빗살은 스타일링용, 굵은 빗살은 굵게 빗는 용도로 나누어 사용하세요.'),
('For children. A safe, reliable electric toothbrush made in Japan. Recommended by the Japan Society of School Health, a public interest incorporated foundation. The brush head is 40％ thinner than our previous model, making it easier to reach every area of the mouth.','儿童适用。安全可靠的日本制造电动牙刷。获公益财团法人日本学校保健会推荐。刷头比本公司以往产品薄40％，更容易触及口腔各处。','어린이용입니다. 안전하고 믿을 수 있는 일본산 전동 칫솔입니다. 공익재단법인 일본학교보건회 추천 제품입니다. 브러시 헤드가 자사 기존 제품보다 40％ 얇아져 입 안 구석구석까지 더 쉽게 닿습니다.'),
('A toothbrush designed for easy brushing. The small brush reaches every part of the teeth; the grip is easy to hold and resilient. Bristle arrangement and tuft-hole size are carefully designed, with densely planted bristles for flexibility.','为易于刷牙而设计的牙刷。小巧刷头可充分清洁牙齿各处；握柄易握且有弹性。精心设计植毛排列和植毛孔大小，并采用高密度植毛以带来柔韧性。','양치하기 편하도록 고안한 칫솔입니다. 작은 브러시로 치아 구석구석을 꼼꼼히 닦을 수 있고, 손잡이는 잡기 쉽고 탄력이 있습니다. 모 배열과 식모 구멍 크기를 세심하게 설계했으며, 유연성을 위해 촘촘하게 식모했습니다.'),
('A slim, tapered head designed for easy brushing, densely planted to remove plaque efficiently. The bristle tufts wrap around teeth for comfortable brushing. The compact head makes this wide-type toothbrush easy for women to use.','采用薄型尖细刷头，针对易刷性设计，并密集植毛以有效去除牙菌斑。毛束感如同包裹牙齿，刷牙舒适。小巧刷头使这款宽幅牙刷也便于女性使用。','얇고 끝이 가는 헤드로 닦기 편하며, 치태를 효율적으로 제거할 수 있도록 촘촘하게 식모했습니다. 치아를 감싸는 듯한 모량으로 기분 좋게 양치할 수 있습니다. 컴팩트 헤드라 여성도 사용하기 쉬운 와이드 타입 칫솔입니다.'),
('The easy-to-brush Kiwami toothbrush has been renewed. It is designed for easy brushing. The small brush reaches every part of the teeth; the grip is easy to hold and resilient. Bristle arrangement and tuft-hole size are carefully designed, with densely planted bristles for flexibility.','易刷型Kiwami牙刷焕新升级。为易于刷牙而设计。小巧刷头可充分清洁牙齿各处；握柄易握且有弹性。精心设计植毛排列和植毛孔大小，并采用高密度植毛以带来柔韧性。','닦기 편한 키와미 칫솔이 새롭게 바뀌었습니다. 양치하기 편하도록 고안했습니다. 작은 브러시로 치아 구석구석을 꼼꼼히 닦을 수 있고, 손잡이는 잡기 쉽고 탄력이 있습니다. 모 배열과 식모 구멍 크기를 세심하게 설계했으며, 유연성을 위해 촘촘하게 식모했습니다.'),
('“No nicks!” is the mark. 2枚刃 razor with a safety wire for a reassuring, safe shave. 3本 pack.','以“不会刮伤！”为标志，配有安全丝的2枚刃剃刀，剃须安心安全。3本装。','“베이지 않음!”이 표시된 안전 와이어가 달린 2枚刃 면도기로 안심하고 안전하게 면도할 수 있습니다. 3本 pack.'),
('A fixed 2枚刃 razor with a slim head and a one-push cleaner that clears clogged blades, for a close shave even in small areas.','固定式2枚刃剃刀，配有一键式清洁器，可清除堵塞，让纤薄刀头也能仔细剃净细小部位。','막힘을 한 번에 제거하는 원푸시 클리너가 포함된 고정식 2枚刃 면도기입니다. 슬림 헤드로 세밀한 부위도 꼼꼼히 면도할 수 있습니다.'),
('The Quattro series focuses on blade quality for long-lasting sharpness. Replacement blades for Quattro 5 Titanium, with deep-shaving titanium-coated 5枚刃.','Quattro系列注重刀片品质，保持持久锋利。Quattro 5 Titanium替换刀片，采用深剃钛涂层5枚刃。','절삭력을 오래 유지하도록 날에 신경 쓴 쿼트로 시리즈입니다. 깊은 면도를 위한 티타늄 코팅 5枚刃인 쿼트로5 티타늄의 교체용 날입니다.'),
('The negative-ion effect of the ion toothbrush and its slim head help prevent periodontal disease. Reaches behind the back teeth, making it ideal for people who want detailed brushing and for women and children with small mouths. Replacement brush.','离子牙刷的负离子效果和薄型刷头有助于预防牙周病。可触及后牙内侧，适合希望仔细刷牙的人，以及口腔较小的女性和儿童。替换刷头。','이온 칫솔의 음이온 효과와 얇은 헤드로 치주 질환을 예방합니다. 어금니 안쪽까지 닿아 꼼꼼히 닦고 싶은 분과 입이 작은 여성 및 어린이에게 적합합니다. 교체용 브러시입니다.'),
('Negative ions and a slim head help prevent periodontal disease. The compact brush head reaches behind the back teeth, making it ideal for people who want detailed brushing and for women and children with small mouths. Economical replaceable-brush design.','负离子和薄型刷头有助于预防牙周病。小巧刷头可触及后牙内侧，适合希望仔细刷牙的人，以及口腔较小的女性和儿童。替换刷头式设计，经济实用。','음이온과 얇은 헤드로 치주 질환을 예방합니다. 컴팩트 헤드가 어금니 안쪽까지 닿아 꼼꼼히 닦고 싶은 분과 입이 작은 여성 및 어린이에게 적합합니다. 브러시 교체형으로 경제적입니다.'),
('Uses a 3ML pump. Moisturizing ingredients stay on the skin thanks to moisture-adhesion technology, providing high moisturizing effect. Gives moisture with every wash and leaves skin soft and touchable. Just press to dispense plenty of fine, long-lasting foam. Dense, pack-like foam clings to skin, thoroughly removes dirt, and rinses clean. Floral bouquet fragrance. Also suitable for children’s delicate skin.','采用3ML泵头。通过吸附保湿技术，使保湿成分不易被冲洗掉，带来高保湿效果。每次清洗都为肌肤补水，洗后柔软细嫩，让人忍不住想触摸。轻轻一按即可挤出大量细腻持久的泡沫。浓密如面膜般贴合肌肤的泡沫能充分去除污垢，洗后清爽。花束香氛。也适用于儿童娇嫩肌肤。','3ML 펌프를 사용했습니다. 흡착 보습 기술로 보습 성분이 씻겨 나가지 않아 높은 보습 효과를 냅니다. 씻을 때마다 수분을 더해 자꾸 만지고 싶어지는 부드러운 피부로 가꿉니다. 누르기만 하면 곱고 오래가는 거품이 풍성하게 나옵니다. 피부에 밀착되는 팩 같은 농밀한 거품이 노폐물을 깨끗이 씻어 내고 산뜻하게 마무리합니다. 플로럴 부케 향입니다. 어린이의 민감한 피부에도 사용할 수 있습니다.'),
('Ammonium laureth sulfate','月桂醇聚醚硫酸酯铵','라우레스황산암모늄'),
('Laureth-21','月桂醇聚醚-21','라우레스-21'),
('Isodecyl glyceryl ether','异癸基甘油醚','이소데실 글리세릴 에테르'),
('A foaming head and body shampoo that balances gentleness to skin with ease of use. Dispenses as foam and can be used as is on both hair and body. Its mildly acidic foam, like hair and scalp, cleanses gently. Contains plant-derived moisturizing ingredients to leave skin moisturized. Cleansing ingredients penetrate sebum that has become difficult to remove over time, making it easier to wash away. Gentle on skin while thoroughly removing dirt. The foam rinses away quickly for easy rinsing. Gentle green floral fragrance.','兼顾亲肤与易用性的泡沫型头发及身体清洁液。按压即可出泡，可直接用于头发和身体。与头发和头皮相同的弱酸性泡沫，温和清洁。含植物来源保湿成分，使肌肤滋润。清洁成分渗透随时间变得难以去除的皮脂，使其更易洗净。温和亲肤，同时充分去除污垢。泡沫易冲洗，冲洗简单。清新的绿意花香。','피부에 순하면서 사용하기 편한 거품형 헤어·바디 샴푸입니다. 거품으로 나와 그대로 머리와 몸에 사용할 수 있습니다. 모발과 두피처럼 약산성인 거품으로 부드럽게 세정합니다. 식물 유래 보습 성분이 들어 있어 피부를 촉촉하게 합니다. 세정 성분이 시간이 지나 제거하기 어려워진 피지에 스며들어 씻기 쉽게 합니다. 피부에 순하면서도 노폐물을 깨끗이 제거합니다. 거품이 빠르게 흘러내려 헹구기도 간편합니다. 은은한 그린 플로럴 향입니다.'),
('A convenient hairpin made of non-slip material, so it is less likely to shift or fall out. Keeps arranged hairstyles firmly in place for a long time.','采用防滑材质，不易移位或脱落的便利发夹。可长时间牢固保持造型。','미끄럼 방지 소재로 잘 밀리거나 빠지지 않는 편리한 헤어핀입니다. 스타일을 오랫동안 단단히 유지할 수 있습니다.'),
('Magic Up hair rollers create beautiful accent curls. Nylon bristles on the surface grip the hair to make winding easy. 3P, L.','Magic Up卷发器可打造漂亮的局部卷。表面的尼龙毛能抓住头发，便于卷绕。3P, L.','포인트 컬을 예쁘게 연출하는 매직업 헤어롤입니다. 표면의 나일론 모가 머리카락을 잡아 말기 쉽습니다. 3P, L.'),
('○Cover','○盖','○커버'),
('AS resin ○Spring','AS树脂 ○弹簧','AS 수지 ○스프링'),
('Stainless steel ○Plate','不锈钢 ○板','스테인리스강 ○판'),
('A clip ideal for pinning hair during styling. Designed to reduce hair snagging. 2P, L.','适合造型时固定头发的夹子。采用不易勾住头发的设计。2P, L.','헤어 스타일링 시 고发用的理想夹子。采用不易挂住头发的设计。2P, L.'),
('A convenient hair tie for various hairstyles such as buns and braids.','适合丸子头、编发等各种发型的便利发圈。','당고머리나 땋은 머리 등 다양한 스타일링에 편리한 헤어 고무줄입니다.'),
('Hair-cutting scissors with micro-serration processing to prevent hair from slipping and cut smoothly. Short blade.','采用微细锯齿加工，防止头发滑动并顺畅剪切的理发剪。短刃。','머리카락이 미끄러지지 않고 부드럽게 잘리도록 마이크로 세레이션 가공을 한 헤어 커팅 가위입니다. 짧은 날.'),
('Set of a floss holder, which can be refitted with thread floss and used as a Y-shaped floss, and 50m thread floss.','套装包含可更换牙线并作为Y形牙线使用的牙线架，以及50m线状牙线。','치실을 교체해 Y자형 치실로 사용할 수 있는 치실 홀더와 50m 실 치실 세트입니다.'),
('Steel','钢','강철'),
('A simple, unobtrusive hairpin ideal for styling. Made in Japan.','适合造型的简约、不显眼发夹。日本制造。','헤어 스타일링에 적합한 심플하고 눈에 잘 띄지 않는 헤어핀입니다. 일본산입니다.'),
('PEG-10 sunflower glycerides','PEG-10 向日葵甘油酯','PEG-10 해바라기 글리세라이드'),
('Red 2','红2号','적색 2호'),
('A leave-in liquid treatment that replenishes proteins that make up hair. Leaves hair supple and deeply moisturized.','免冲洗液体护发素，为构成头发的蛋白质提供补充。令秀发柔韧、极致滋润。','모발을 구성하는 단백질을 보충하는 액상 타입의 씻어내지 않는 트리트먼트입니다. 머릿결을 유연하고 매우 촉촉하게 가꿉니다.'),
('Ethanol / humectant','乙醇 / 保湿剂','에탄올 / 습윤제'),
('Sorbitol solution / solubilizer','山梨醇液 / 助溶剂','소르비톨액 / 가용화제'),
('POE hydrogenated castor oil / stabilizer','聚氧乙烯氢化蓖麻油 / 稳定剂','POE 경화 피마자유 / 안정제'),
('/Fragrance','/香料','/착향제'),
('Fragrance (fresh mint type) / flavoring agent','香料（清新薄荷型）/ 调味剂','향료(프레시 민트 타입) / 향미제'),
('l-menthol / medicinal ingredient','l-薄荷醇 / 药用成分','l-멘톨 / 약용 성분'),
('Triclosan','三氯生','트리클로산'),
('Cetylpyridinium chloride / flavor-masking agent','氯化十六烷基吡啶 / 矫味剂','염화세틸피리디늄 / 교미제'),
('Comprehensive care for oral problems with 9 benefits.','以9种功效全面护理口腔问题。','9가지 효과로 구강 문제를 종합적으로 관리합니다.'),
('●A rod with a center diameter of 9mm.　　　　　　　　　　　　　br●Wave size will be 2〜3 times the diameter of the rod used.','●中心直径为9mm的卷发棒。　　　　　　　　　　　　　br●波浪大小为所用卷发棒直径的2〜3倍。','●중심 지름이 9mm인 롯드입니다.　　　　　　　　　　　　　br●웨이브 크기는 사용한 롯드 지름의 2〜3배입니다.'),
('●A rod with a center diameter of 11mm.　　　　　　　　　　　　br●Wave size will be 2〜3 times the diameter of the rod used.','●中心直径为11mm的卷发棒。　　　　　　　　　　　　br●波浪大小为所用卷发棒直径的2〜3倍。','●중심 지름이 11mm인 롯드입니다.　　　　　　　　　　　　br●웨이브 크기는 사용한 롯드 지름의 2〜3배입니다.'),
('＜1剤＞ [Active ingredient]: Toluene-2','＜1剂＞ [有效成分]: 甲苯-2','＜1제＞ [유효 성분]: 톨루엔-2'),
('5-amino-o-cresol [Other ingredients]: Sodium sulfite','5-氨基邻甲酚 [其他成分]: 亚硫酸钠','5-아미노오르토크레졸 [기타 성분]: 아황산나트륨'),
('Hydrolyzed conchiolin solution','水解珍珠蛋白液','가수분해 콘키올린액'),
('(Hydrolyzed silk / PG-propyl methylsilanediol) crosspolymer','（水解丝 / PG-丙基甲基硅烷二醇）交联聚合物','(가수분해 실크 / PG-프로필 메틸실란디올) 크로스폴리머'),
('DL-sodium malate','DL-苹果酸钠','DL-사과산나트륨'),
('L-ascorbic acid','L-抗坏血酸','L-아스코르브산'),
('Yellow 202 (1)','黄色202号（1）','황색 202호 (1)'),
('＜2剤＞','＜2剂＞','＜2제＞'),
('[Active ingredient]: Hydrogen peroxide','[有效成分]: 过氧化氢','[유효 성분]: 과산화수소'),
('[Other ingredients]: Liquefied petroleum gas','[其他成分]: 液化石油气','[기타 성분]: 액화석유가스'),
('Polyoxyethylene lauryl ether (5E.O.)','聚氧乙烯月桂醚（5E.O.）','폴리옥시에틸렌 라우릴 에테르 (5E.O.)'),
('＜1剤＞ [Active ingredient]: Hydrochloric acid 2','＜1剂＞ [有效成分]: 盐酸2','＜1제＞ [유효 성분]: 염산2'),
('Other ingredients ＜2剤＞ [Active ingredient]: Hydrogen peroxide','其他成分 ＜2剂＞ [有效成分]: 过氧化氢','기타 성분 ＜2제＞ [유효 성분]: 과산화수소'),
('o-Cymen-5-ol','o-伞花烃-5-醇','o-시멘-5-올'),
('Limonene','柠檬烯','리모넨'),
('Contains peach-derived moisturizing and protective ingredients plus moisture-retaining ingredients. The sweet, gentle peach-scented Fruity Fleur fragrance helps suppress unwanted odors. Leaves hair and scalp feeling fresh rather than sticky, for a clean finish.','含桃来源的保湿、保护成分及保水成分。甜美温柔的桃香Fruity Fleur香氛可抑制在意的异味。使头发和头皮的黏腻感变得清爽，呈现洁净感。','복숭아 유래 보습·보호 성분과 보수 성분을 함유했습니다. 달콤하고 은은한 복숭아 향의 프루티 플뢰르 향이 신경 쓰이는 냄새를 억제합니다. 머리카락과 두피의 끈적임을 산뜻하게 해 청결한 느낌으로 마무리합니다.'),
('A one-tuft brush in the Easy-to-Brush series, using original Japanese-made spiral bristles. Its conical processing enables pinpoint care.','易刷系列的单束牙刷，采用日本国产原创螺旋刷毛。锥形加工可进行重点护理。','닦기 편한 시리즈의 원터프트로, 일본산 오리지널 스파이럴 모를 사용했습니다. 원뿔 가공으로 필요한 부분을 집중 관리할 수 있습니다.'),
('(Acrylates/diacetone acrylamide) copolymer AMP','（丙烯酸酯/双丙酮丙烯酰胺）共聚物AMP','(아크릴레이트/디아세톤 아크릴아미드) 코폴리머 AMP'),
('A hair-thickening-style spray with dimensional fine powder that easily and naturally conceals thinning hair and gray hair. Contains 3 natural ingredients to keep hair healthy. Camellia seed extract and pearl extract (moisturizing ingredients) moisturize hair, while collagen derivative (protective ingredient) gives body and resilience to thinning hair. Resists coming off in rain and sweat, and washes off easily with shampoo. Protects hair from damage caused by UV rays and dryness. Chestnut brown blends with color-treated hair.','这款增发感喷雾含有立体感微粉，可轻松自然地遮盖稀疏发丝和白发。含3种保持头发健康的天然成分。山茶籽提取物和珍珠提取物（保湿成分）为头发补水，胶原蛋白衍生物（保护成分）为变细的头发增添弹性和韧度。不易被雨水或汗水冲掉，用洗发水即可轻松洗净。保护头发免受紫外线和干燥损伤。栗棕色适合染发后的发色。','입체감 있는 미세 파우더가 들어 있어 숱이 적은 머리와 흰머리를 쉽고 자연스럽게 가려 주는 증모 감각 스프레이입니다. 머릿결을 건강하게 유지하는 천연 성분 3가지를 함유했습니다. 동백씨 추출물과 진주 추출물(보습 성분)이 모발에 수분을 주고, 콜라겐 유도체(보호 성분)가 가늘어진 모발에 탄력과 힘을 줍니다. 비나 땀에 잘 지워지지 않고 샴푸로 쉽게 씻어낼 수 있습니다. 자외선과 건조로 인한 손상으로부터 모발을 보호합니다. 염색한 머리에 잘 어울리는 밤색입니다.'),
('(Active ingredient) L-ascorbic acid 2-glucoside','（有效成分）L-抗坏血酸2-葡糖苷','(유효 성분) L-아스코르브산 2-글루코시드'),
('Tocopherol acetate / (Other ingredients) Sodium hyaluronate-2','生育酚乙酸酯 / （其他成分）透明质酸钠-2','토코페롤 아세테이트 / (기타 성분) 히알루론산Na-2'),
('Oil-soluble licorice extract (2)','油溶性甘草提取物(2)','유용성 감초 추출물(2)'),
('Magnolia bark extract solution','厚朴提取液','후박 추출액'),
]
rows = list(csv.reader(src.open(encoding='utf-8'), delimiter='\t'))
assert len(rows) == 69 and len(T) == len(rows), (len(rows), len(T))
def nums(s): return re.findall(r'\d+(?:[.,]\d+)?', s)
result = {}
for (sid, typ, ja), vals in zip(rows, T):
    assert len(vals) == 3 and all(vals), sid
    for lang, val in zip(('en','zh','ko'), vals):
        assert nums(ja) == nums(val), (sid, lang, nums(ja), nums(val))
        assert not re.search(r'[\u3040-\u309f\u30a0-\u30ff]', val), (sid, lang, 'kana', val)
        if lang == 'ko' and re.search(r'[\u3040-\u30ff]', ja):
            assert re.search(r'[\uac00-\ud7a3]', val), (sid, lang, 'Hangul required', val)
        if typ == 'ing':
            assert not re.search(r'[、,，：]', val), (sid,lang,'ingredient delimiter',val)
    result[sid] = dict(zip(('en','zh','ko'), vals))
out.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
print(f'wrote {len(result)} translations to {out}')
