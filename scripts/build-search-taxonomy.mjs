import fs from 'node:fs';
import {categoryMenuColumns} from '../src/config/categoryMenu.ts';
const languages=['ko','en','ja','zh','vi','th','id','es','fr','de','ru'];
const locales=languages.map(lang=>JSON.parse(fs.readFileSync(`src/locales/${lang}/translation.json`)).categoryMenu);
const categories={skincare:'Skincare',makeup:'Makeup',hairCare:'Hair Care',bodyCare:'Body Care',healthFood:'Health Food',beautyTools:'Beauty Tools',fragrance:'Fragrance',maskPack:'Mask Pack',cleansing:'Cleansing',sunCare:'Sun Care',nail:'Nail',food:'Food',healthGoods:'Health · Wellness Goods',oralCare:'Oral Care',fashion:'Fashion',homeLiving:'Home Living · Appliances',hobby:'Hobby · Fancy'};
const extra={toner:['toner','化粧水','토너'],serum:['serum','essence','美容液','세럼','에센스'],cream:['cream','クリーム','크림'],lotion:['lotion','乳液','로션'],shampoo:['shampoo','シャンプー','샴푸'],treatment:['treatment','conditioner','トリートメント','コンディショナー','컨디셔너','린스'],toothbrush:['toothbrush','歯ブラシ','칫솔'],toothpaste:['toothpaste','歯磨き','ハミガキ','치약'],afterOralCare:['mouthwash','マウスウォッシュ','洗口','가글'],supplement:['supplement','サプリ','サプリメント','보충제','영양제'],sunCream:['sunscreen','sun cream','日焼け止め','선크림','자외선차단제'],sheetMask:['sheet mask','フェイシャルマスク','シートマスク','시트마스크','마스크팩'],bodyLotion:['body lotion','ボディローション','바디로션'],deodorant:['deodorant','デオドラント','데오드란트'],perfume:['perfume','香水','향수'],hairColor:['hair color','ヘアカラー','염색약']};
const entries=[];
for(const group of categoryMenuColumns.flat()){
 if(categories[group.key])entries.push({key:group.key,category:categories[group.key],terms:[],aliases:[categories[group.key],...locales.map(l=>l?.[group.key]).filter(Boolean)]});
 for(const sub of group.subs){const term=new URL(sub.link,'https://welmes.business').searchParams.get('search');if(!term)continue;
 const terms=extra[sub.key]||[term];
 // Vague menu headings cannot establish a product subtype from a name.
 if(!extra[sub.key]&&['Set','Device','Sheet','Pad','Pack','Tool','Face','Brush','Daily','Base','Eye','Mini','Hand','Foot','Baby','Paper','Test','Kids','Home','Health'].includes(term))continue;
 entries.push({key:sub.key,category:null,terms,aliases:[term,...terms,...locales.map(l=>l?.[sub.key]).filter(Boolean)]});
 }
}
fs.writeFileSync('src/config/searchTaxonomy.json',JSON.stringify(entries,null,2)+'\n');
console.log(`Generated ${entries.length} taxonomy rules across ${languages.length} languages`);
