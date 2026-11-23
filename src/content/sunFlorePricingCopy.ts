/** Buyer-facing copy only. Wholesale prices and purchase costs are never bundled here. */
interface PricingCopy {
  reference: string;
  terms: string;
  bulk: string;
  recommended: string;
  options: Record<number, string>;
}
const rows: Record<string, string[]> = {
  en: ['Japan reference retail: ¥13,000 excl. tax.', 'Prices exclude tax and shipping. Sets are WELMES order packs. Quantity discounts cannot be combined with other discounts.', '24 or more units: request a separate quote.', 'Recommended', '1 unit - Initial evaluation', '3 units - Small introduction', '6 units - Recommended introduction', '12 units - Repeat orders'],
  ko: ['일본 참고 소매가: 세전 13,000엔.', '표시 가격은 세전이며 배송비는 별도입니다. 세트는 WELMES 주문 묶음입니다. 수량 할인과 다른 할인은 중복 적용하지 않습니다.', '24개 이상 · 별도 견적 문의', '추천', '1개 · 상품 확인', '3개 · 소량 도입', '6개 · 권장 도입', '12개 · 반복 발주'],
  ja: ['日本の参考小売価格：13,000円（税別）。', '価格は税別・送料別です。セットはWELMESの注文単位です。数量割引と他の割引は併用できません。', '24本以上は別途お見積もりいたします。', 'おすすめ', '1本・初回確認', '3本・少量導入', '6本・推奨導入', '12本・継続発注'],
  zh: ['日本参考零售价：13,000日元（未税）。', '价格未含税，运费另计。套组为 WELMES 的订购组合。数量优惠不可与其他折扣叠加。', '24件及以上请另行咨询报价。', '推荐', '1件・产品评估', '3件・小批量引入', '6件・推荐引入', '12件・重复采购'],
  'zh-TW': ['日本參考零售價：13,000日圓（未稅）。', '價格未含稅，運費另計。套組為 WELMES 的訂購組合。數量優惠不可與其他折扣併用。', '24件以上請另行洽詢報價。', '推薦', '1件・產品評估', '3件・小量導入', '6件・建議導入', '12件・重複採購'],
  vi: ['Giá bán lẻ tham khảo tại Nhật: ¥13,000 chưa thuế.', 'Giá chưa gồm thuế và phí vận chuyển. Bộ là đơn vị đặt hàng của WELMES. Không cộng dồn ưu đãi số lượng với giảm giá khác.', 'Từ 24 sản phẩm: yêu cầu báo giá riêng.', 'Đề xuất', '1 sản phẩm - Đánh giá ban đầu', '3 sản phẩm - Nhập thử số lượng nhỏ', '6 sản phẩm - Số lượng đề xuất', '12 sản phẩm - Đặt hàng lại'],
  th: ['ราคาขายปลีกอ้างอิงในญี่ปุ่น: ¥13,000 ไม่รวมภาษี', 'ราคาไม่รวมภาษีและค่าขนส่ง ชุดเป็นหน่วยสั่งซื้อของ WELMES ส่วนลดตามจำนวนไม่สามารถใช้ร่วมกับส่วนลดอื่น', 'ตั้งแต่ 24 ชิ้นขึ้นไป กรุณาขอใบเสนอราคาแยก', 'แนะนำ', '1 ชิ้น - ประเมินสินค้า', '3 ชิ้น - เริ่มสั่งจำนวนน้อย', '6 ชิ้น - จำนวนแนะนำ', '12 ชิ้น - สั่งซื้อซ้ำ'],
  id: ['Harga eceran acuan Jepang: ¥13,000 sebelum pajak.', 'Harga belum termasuk pajak dan ongkir. Set adalah satuan pesanan WELMES. Diskon jumlah tidak dapat digabung dengan diskon lain.', '24 unit atau lebih: minta penawaran terpisah.', 'Disarankan', '1 unit - Evaluasi awal', '3 unit - Pembelian awal kecil', '6 unit - Jumlah disarankan', '12 unit - Pesanan ulang'],
  fil: ['Sanggunian na retail price sa Japan: ¥13,000 bago ang buwis.', 'Hindi kasama ang buwis at pagpapadala. Ang set ay yunit ng order sa WELMES. Hindi maaaring pagsabayin ang diskuwento sa dami at iba pang diskuwento.', '24 o higit pa: humingi ng hiwalay na quotation.', 'Inirerekomenda', '1 piraso - Unang pagsusuri', '3 piraso - Maliit na unang order', '6 piraso - Inirerekomendang dami', '12 piraso - Paulit-ulit na order'],
  es: ['Precio minorista de referencia en Japón: ¥13,000 sin impuestos.', 'Precios sin impuestos ni envío. Los conjuntos son unidades de pedido de WELMES. El descuento por cantidad no se acumula con otros descuentos.', '24 unidades o más: solicitar presupuesto aparte.', 'Recomendado', '1 unidad - Evaluación inicial', '3 unidades - Introducción pequeña', '6 unidades - Introducción recomendada', '12 unidades - Pedidos recurrentes'],
  fr: ['Prix de détail de référence au Japon : ¥13,000 HT.', 'Prix hors taxes et frais de port. Les lots sont des unités de commande WELMES. La remise quantitative ne se cumule pas avec les autres remises.', 'À partir de 24 unités : demander un devis séparé.', 'Recommandé', '1 unité - Évaluation initiale', '3 unités - Petite commande initiale', '6 unités - Commande recommandée', '12 unités - Réassort'],
  de: ['Japanischer Referenz-Einzelhandelspreis: ¥13,000 ohne Steuer.', 'Preise ohne Steuern und Versand. Sets sind WELMES-Bestelleinheiten. Mengenrabatte sind nicht mit anderen Rabatten kombinierbar.', 'Ab 24 Stück: separates Angebot anfragen.', 'Empfohlen', '1 Stück - Erstbewertung', '3 Stück - Kleine Erstbestellung', '6 Stück - Empfohlene Erstbestellung', '12 Stück - Nachbestellung'],
  ru: ['Справочная розничная цена в Японии: ¥13,000 без налога.', 'Цены без налогов и доставки. Наборы — единицы заказа WELMES. Скидка за количество не суммируется с другими скидками.', 'От 24 единиц: отдельный расчёт цены.', 'Рекомендуем', '1 единица - Первичная оценка', '3 единицы - Небольшой первый заказ', '6 единиц - Рекомендуемый заказ', '12 единиц - Повторный заказ'],
};
export function sunFlorePricingCopy(language: string): PricingCopy {
  const [reference, terms, bulk, recommended, single, three, six, twelve] = rows[language] || rows.en;
  return { reference, terms, bulk, recommended, options: { 1: single, 3: three, 6: six, 12: twelve } };
}
