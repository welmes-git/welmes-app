import { useTranslation } from 'react-i18next';
const copy: Record<string, string> = {
  en: 'Catalogue information saved on {date}. Confirm current stock and ordering terms with WELMES before ordering.',
  ja: '{date}時点の商品情報です。ご注文前に現在の在庫と取引条件をWELMESにご確認ください。',
  ko: '{date} 기준 상품 정보입니다. 주문 전 WELMES에 현재 재고와 주문 조건을 확인해 주세요.',
  zh: '商品信息截至{date}。下单前请向 WELMES 确认当前库存及订购条件。',
  'zh-TW': '商品資訊截至{date}。訂購前請向 WELMES 確認目前庫存與訂購條件。',
  es: 'Información del catálogo guardada el {date}. Confirme las existencias y las condiciones actuales con WELMES antes de realizar un pedido.',
  fr: 'Informations du catalogue enregistrées le {date}. Confirmez les stocks et les conditions actuelles auprès de WELMES avant de commander.',
  de: 'Kataloginformationen vom {date}. Bestätigen Sie vor einer Bestellung den aktuellen Bestand und die Bestellbedingungen bei WELMES.',
  vi: 'Thông tin danh mục được lưu ngày {date}. Vui lòng xác nhận tồn kho và điều kiện đặt hàng hiện tại với WELMES trước khi đặt hàng.',
  th: 'ข้อมูลแคตตาล็อก ณ วันที่ {date} โปรดยืนยันสต็อกและเงื่อนไขการสั่งซื้อปัจจุบันกับ WELMES ก่อนสั่งซื้อ',
  id: 'Informasi katalog disimpan pada {date}. Konfirmasikan stok dan ketentuan pemesanan terbaru dengan WELMES sebelum memesan.',
  fil: 'Impormasyon ng katalogo noong {date}. Kumpirmahin sa WELMES ang kasalukuyang stock at mga tuntunin bago mag-order.',
  ru: 'Информация каталога сохранена {date}. Перед заказом уточните у WELMES текущие остатки и условия заказа.',
};
export default function CatalogSnapshotNotice({ generatedAt }: { generatedAt?: string }) {
  const { i18n } = useTranslation();
  if (!generatedAt || !Number.isFinite(Date.parse(generatedAt))) return null;
  const date = new Intl.DateTimeFormat(i18n.language, { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(generatedAt));
  return <p role="status" className="my-4 rounded-sm border border-line bg-sand p-4 text-sm leading-6 text-ink-700">{(copy[i18n.language] || copy.en).replace('{date}', date)}</p>;
}
