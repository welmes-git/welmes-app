import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { queryDatabase } from './lib/supabase-management.mjs';

const directory = 'output/sun-flore-pricing-2026-10-26';
const price = { originalPrice: 13000, wholesalePrice: 8800, confirmedSupplyMinimum: 1000, costPrice: 6000 };
export const options = [
  { id: 'SUN_FLORE_1', description: '1 unit - Initial evaluation', unitsPerSet: 1, wholesalePrice: 8800, originalPrice: 13000 },
  { id: 'SUN_FLORE_3', description: '3 units - Small introduction', unitsPerSet: 3, wholesalePrice: 25500, originalPrice: 39000 },
  { id: 'SUN_FLORE_6', description: '6 units - Recommended introduction', unitsPerSet: 6, wholesalePrice: 49200, originalPrice: 78000 },
  { id: 'SUN_FLORE_12', description: '12 units - Repeat orders', unitsPerSet: 12, wholesalePrice: 96000, originalPrice: 156000 },
];
const shipping = {
  en: 'Approved business members can view unit and set prices. Contact WELMES for orders of 24 or more units, case packing, dispatch timing and international shipping.',
  ko: '승인된 사업자 회원은 단품과 세트 가격을 확인할 수 있습니다. 24개 이상 주문, 박스 입수량, 출고일과 국제 배송비는 WELMES에 문의해 주세요.',
  ja: '承認済み事業者会員は単品・セット価格を確認できます。24本以上のご注文、ケース入数、出荷日、国際送料はWELMESへお問い合わせください。',
  zh: '已获批准的企业会员可查看单件及套组价格。24件及以上订购、每箱数量、发货时间及国际运费请咨询 WELMES。',
  'zh-TW': '審核通過的企業會員可查看單件及套組價格。24件以上訂購、每箱數量、出貨時間及國際運費請洽詢 WELMES。',
  vi: 'Thành viên doanh nghiệp đã được duyệt có thể xem giá từng sản phẩm và bộ. Liên hệ WELMES về đơn từ 24 sản phẩm, quy cách thùng, ngày xuất hàng và phí vận chuyển quốc tế.',
  th: 'สมาชิกธุรกิจที่ผ่านการอนุมัติสามารถดูราคาต่อชิ้นและราคาชุดได้ สอบถาม WELMES สำหรับคำสั่งซื้อตั้งแต่ 24 ชิ้น จำนวนต่อกล่อง วันจัดส่ง และค่าขนส่งระหว่างประเทศ',
  id: 'Anggota bisnis yang disetujui dapat melihat harga satuan dan set. Hubungi WELMES untuk pesanan mulai 24 unit, isi karton, tanggal pengiriman, dan ongkir internasional.',
  fil: 'Makikita ng aprubadong business member ang presyo ng bawat piraso at set. Makipag-ugnayan sa WELMES para sa 24 o higit pang piraso, dami sa kahon, petsa ng pagpapadala at international shipping.',
  es: 'Los miembros empresariales aprobados pueden ver precios por unidad y conjunto. Consulta con WELMES pedidos de 24 unidades o más, embalaje por caja, fecha de expedición y envío internacional.',
  fr: 'Les membres professionnels approuvés peuvent consulter les prix unitaires et par lot. Contactez WELMES pour 24 unités ou plus, le conditionnement, la date d’expédition et le transport international.',
  de: 'Freigegebene Geschäftskunden können Stück- und Setpreise einsehen. Fragen Sie WELMES nach Bestellungen ab 24 Stück, Kartoninhalt, Versanddatum und internationalem Versand.',
  ru: 'Одобренные бизнес-клиенты могут видеть цены за единицу и набор. Уточните у WELMES условия заказа от 24 единиц, количество в коробке, дату отправки и международную доставку.',
};
const [before] = await queryDatabase("select to_jsonb(p) as product, md5(to_jsonb(p)::text) as fingerprint from public.products p where p.id=5997 and p.jan='4595434919012' and p.brand='SUN FLORE'");
assert.ok(before);
assert.equal(before.product.status, 'active');
assert.equal(before.product.wholesale_price, null, 'Unexpected existing price; inspect before replacing');
assert.equal(before.product.original_price, null);
assert.equal(before.product.set_options, null);
assert.equal(before.product.stock, 0);
assert.ok(before.product.tags.includes('quote-only'));
assert.equal(options.length, 4);
for (const option of options) {
  assert.equal(option.originalPrice, option.unitsPerSet * price.originalPrice);
  assert.ok(option.wholesalePrice / option.unitsPerSet >= 8000);
}
const descriptionI18n = structuredClone(before.product.description_i18n);
for (const [locale, block] of Object.entries(descriptionI18n)) {
  assert.ok(shipping[locale]);
  block.shipping = shipping[locale];
}
assert.equal(Object.keys(descriptionI18n).length, 12);
const oldJapaneseShipping = '卸価格、最低発注数量、ケース入数、供給可能数量、納期はWELMESへお問い合わせください。';
assert.ok(before.product.description.includes(oldJapaneseShipping));
const description = before.product.description.replace(oldJapaneseShipping, shipping.ja);
const tags = before.product.tags.filter(tag => tag !== 'quote-only');
const sqlText = value => "'" + String(value).replaceAll("'", "''") + "'";
const json = value => sqlText(JSON.stringify(value)) + '::jsonb';
await fs.mkdir(directory, { recursive: true });
if (!process.argv.includes('--apply')) {
  console.log(JSON.stringify({ dryRun: true, id: 5997, options, confirmedSupply: 1000, stockSource: 'User confirmed at least 1000 available; conservative lower bound', costStorage: 'Admin-only product_supply', localizedDescriptions: Object.keys(descriptionI18n).length }));
} else {
  await fs.writeFile(directory + '/product-before.json', JSON.stringify(before, null, 2) + '\n', { flag: 'wx' });
  const result = await queryDatabase(`begin;
    set local lock_timeout='5s';
    do $$declare supplier uuid;begin
      perform 1 from public.products p where p.id=5997 and p.jan='4595434919012' and p.brand='SUN FLORE' and md5(to_jsonb(p)::text)=${sqlText(before.fingerprint)} for update;
      if not found then raise exception 'SUN_FLORE_SOURCE_CHANGED';end if;
      if exists(select 1 from public.product_supply where product_id=5997) then raise exception 'SUN_FLORE_SUPPLY_ALREADY_SET';end if;
      select id into supplier from public.suppliers where name='SUN FLORE' and not is_internal;
      if not found then
        insert into public.suppliers(name,is_internal,status,payment_terms,notes)
        values('SUN FLORE',false,'active','未確認','ブランド直接卸。法人名・決済条件・ケース入数は未確認。ユーザー確認：税別仕入単価6,000円、供給可能数量1,000本以上。2026-10-26。') returning id into supplier;
      end if;
      insert into public.product_supply(product_id,supplier_id,cost_price) values(5997,supplier,${price.costPrice});
      update public.products set original_price=${price.originalPrice},wholesale_price=${price.wholesalePrice},discount=0,stock=${price.confirmedSupplyMinimum},set_options=${json(options)},tags=array(select jsonb_array_elements_text(${json(tags)})),description=${sqlText(description)},description_i18n=${json(descriptionI18n)} where id=5997;
      update public.products p set seo_locale_review=jsonb_build_object('version',2,'locales',${json(before.product.seo_locale_review.locales)},'nameState',p.name_i18n_status,'descriptionState',p.description_i18n_status,'sourceHash',public.product_seo_source_hash(p)) where p.id=5997;
    end$$;
    select p.id,p.jan,p.original_price,p.wholesale_price,p.discount,p.stock,p.tags,p.set_options,s.cost_price,public.product_seo_readiness(p) as seo_languages from public.products p join public.product_supply s on s.product_id=p.id where p.id=5997;
    commit;`);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].set_options, options);
  assert.equal(Number(result[0].cost_price), price.costPrice);
  assert.equal(result[0].seo_languages.length, 13);
  await fs.writeFile(directory + '/applied.json', JSON.stringify({ appliedAt: new Date().toISOString(), authorization: 'User approved proposed prices and confirmed at least 1000 units available', products: result }, null, 2) + '\n');
  console.log(JSON.stringify({ applied: true, id: 5997, stock: result[0].stock, options: result[0].set_options, seoLanguages: result[0].seo_languages.length, privateCostSaved: true }));
}
