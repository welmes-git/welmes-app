/** Explicit catalogue mode for products whose wholesale terms are confirmed by inquiry. */
export const quoteOnlyCopy: Record<string, { price: string; terms: string; availability: string }> = {
  en: { price: 'Request a wholesale quote', terms: 'Contact WELMES for wholesale pricing, minimum order quantity, case packing and lead time.', availability: 'Confirm availability' },
  ko: { price: '도매 견적 문의', terms: '도매 판매가, 최소 주문 수량, 박스 입수량과 납기는 WELMES에 문의해 주세요.', availability: '공급 가능 여부 문의' },
  ja: { price: '卸売見積もりを依頼', terms: '卸価格、最低発注数量、ケース入数、納期はWELMESへお問い合わせください。', availability: '供給状況はお問い合わせ' },
  zh: { price: '咨询批发报价', terms: '批发价格、最低订购量、每箱数量及交货时间请咨询 WELMES。', availability: '咨询供货情况' },
  'zh-TW': { price: '洽詢批發報價', terms: '批發價格、最低訂購量、每箱數量及交貨時間請洽詢 WELMES。', availability: '洽詢供貨情況' },
  vi: { price: 'Yêu cầu báo giá sỉ', terms: 'Liên hệ WELMES để biết giá sỉ, số lượng đặt tối thiểu, quy cách đóng thùng và thời gian giao hàng.', availability: 'Hỏi về khả năng cung ứng' },
  th: { price: 'ขอใบเสนอราคาขายส่ง', terms: 'สอบถาม WELMES เกี่ยวกับราคาขายส่ง จำนวนสั่งซื้อขั้นต่ำ จำนวนต่อกล่อง และกำหนดส่งสินค้า', availability: 'สอบถามความพร้อมของสินค้า' },
  id: { price: 'Minta penawaran grosir', terms: 'Hubungi WELMES untuk harga grosir, jumlah pesanan minimum, isi karton, dan waktu pengiriman.', availability: 'Tanyakan ketersediaan' },
  fil: { price: 'Humingi ng presyong pakyawan', terms: 'Makipag-ugnayan sa WELMES para sa presyong pakyawan, minimum na order, dami bawat kahon at oras ng paghahatid.', availability: 'Itanong ang availability' },
  es: { price: 'Solicitar precio mayorista', terms: 'Consulta con WELMES el precio mayorista, pedido mínimo, unidades por caja y plazo de entrega.', availability: 'Consultar disponibilidad' },
  fr: { price: 'Demander un devis de gros', terms: 'Contactez WELMES pour le prix de gros, la commande minimale, les unités par carton et les délais.', availability: 'Vérifier la disponibilité' },
  de: { price: 'Großhandelsangebot anfragen', terms: 'Fragen Sie WELMES nach Großhandelspreis, Mindestbestellmenge, Kartoninhalt und Lieferzeit.', availability: 'Verfügbarkeit anfragen' },
  ru: { price: 'Запросить оптовую цену', terms: 'Уточните у WELMES оптовую цену, минимальный заказ, количество в коробке и срок поставки.', availability: 'Уточнить наличие' },
};
