import {useAdminLanguage} from '../../context/AdminLanguageContext';
import { useEffect, useState } from "react";
import { fetchAdminOrderEvents } from "../../lib/db";
import { Link } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import { ORDER_LABELS, PAYMENT_LABELS, jpy } from "../../lib/adminConsole";
import type { Order } from "../../store/useStore";
import { reconcilePayPalOrder } from '../../lib/paypal';
export default function OrderReview({
  order,
  onClose,
}: {
  order: Order;
  onClose: () => void;
}) {
 const {a,locale} = useAdminLanguage();

  const [events, setEvents] = useState<
    Awaited<ReturnType<typeof fetchAdminOrderEvents>>
  >([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [reason,setReason]=useState('');
  const [reconciling,setReconciling]=useState(false);
  const [reconciliationStatus,setReconciliationStatus]=useState('');
  useEffect(() => {
    let active = true;
    fetchAdminOrderEvents(order.id)
      .then((rows) => {
        if (active) setEvents(rows);
      })
      .catch(() => {
        if (active) setHistoryError(true);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [order.id]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-3xl rounded-sm"
      >
        <DialogTitle className="font-serif text-2xl">{a("주문 {0}",order.id)}
        </DialogTitle>
        <DialogDescription>
          {order.memberName} · {order.date} · {a(ORDER_LABELS[order.status])}
        </DialogDescription>
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <Link to={`/admin/fulfilments?order=${encodeURIComponent(order.id)}`} className="mr-4 text-sm underline">부분출하 · 배송 · 반품</Link>
          <Link to={`/admin/trade-documents?order=${encodeURIComponent(order.id)}`} className="text-sm underline">무역서류 검토</Link>
          <span className="text-xs border border-line px-3 py-1.5">
            {a(PAYMENT_LABELS[order.paymentStatus || "unknown"])}
          </span>
          <span className="text-xs text-ink-500">
            {order.paymentMethod === "bank_transfer"
              ? a("은행 송금")
              : order.paymentMethod === "paypal"
                ? "PayPal"
                : a("결제 방법 확인 필요")}
          </span>
          <Link
            to={`/order/${encodeURIComponent(order.id)}/print`}
            target="_blank"
            rel="noopener"
            className="ml-auto text-sm underline"
          >{a("주문서 인쇄")}</Link>
        </div>
        {(order.paymentReviewRequired || ['open','lost'].includes(order.disputeStatus || '')) && <p role="alert" className="mt-4 border border-amber-600 bg-amber-50 p-3 text-sm">결제 확인 또는 분쟁 검토가 필요합니다. 출고를 보류하고 결제 원장과 공급 예약을 확인하세요.</p>}
        {!!order.refundedAmount && <p className="mt-3 text-sm">환불 누계: {order.refundCurrency || order.chargeCurrency} {order.refundedAmount} · 분쟁: {order.disputeStatus || '없음'}</p>}
        {order.paymentMethod==='paypal' && order.paymentReviewRequired && <div className="mt-3 border border-line p-3 text-sm">
          <label>결제 대사 확인 사유<input className="mt-2 w-full border border-line p-2" maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} /></label>
          <button type="button" disabled={reconciling||reason.trim().length<10} className="mt-3 border border-line px-3 py-2 disabled:opacity-50" onClick={async()=>{setReconciling(true);setReconciliationStatus('');try{await reconcilePayPalOrder(order.id,reason.trim());setReconciliationStatus('제공자 결제와 대사했습니다. 주문 목록을 새로 조회해 상태를 확인하세요.');}catch{setReconciliationStatus('대사 또는 보류 해제를 완료하지 못했습니다. 제공자 거래·환불·분쟁 기록을 확인하세요.');}finally{setReconciling(false);}}}>기존 PayPal 결제 대사</button>
          <p role="status" className="mt-2">{reconciliationStatus}</p>
        </div>}
        <div className="overflow-auto border border-line mt-4">
          <table className="w-full text-sm">
            <caption className="sr-only">{a("주문 상품")}</caption>
            <thead className="bg-[#FAFAF8]">
              <tr>
                <th className="p-3 text-left">{a("상품 / 옵션")}</th>
                <th className="p-3 text-right">{a("세트 수")}</th>
                <th className="p-3 text-right">{a("금액 (JPY)")}</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="p-3">
                    <p>{item.product.nameEn || item.product.name}</p>
                    <p className="text-xs text-ink-500 mt-1">
                      {item.setOption?.description || a("단품")}{" "}
                      {item.setOption
                        ? a("· {0}개/세트", item.setOption.unitsPerSet)
                        : ""}
                    </p>
                  </td>
                  <td className="p-3 text-right">{item.quantity}</td>
                  <td className="p-3 text-right">
                    {jpy(
                      (item.setOption?.wholesalePrice ??
                        item.product.wholesalePrice) * item.quantity,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid sm:grid-cols-2 gap-5 mt-4">
          <section className="border border-line p-4">
            <h3 className="font-medium text-sm mb-3">{a("배송 · 구매 요청")}</h3>
            <p className="text-sm whitespace-pre-line leading-6">
              {order.shippingAddress
                ? [
                    order.shippingAddress.company,
                    order.shippingAddress.recipient,
                    order.shippingAddress.phone,
                    order.shippingAddress.addressLine1,
                    order.shippingAddress.addressLine2,
                    `${order.shippingAddress.city} ${order.shippingAddress.state} ${order.shippingAddress.zipCode}`,
                    order.shippingAddress.country,
                  ]
                    .filter(Boolean)
                    .join("\n")
                : a("배송지 정보 미등록")}
            </p>
            <p className="text-xs text-ink-500 mt-3">{a("PO:")}{order.poNumber || a("미등록")}
            </p>
            <p className="text-xs text-ink-500 mt-2 whitespace-pre-line">{a("요청 사항:")}{order.notes || a("없음")}
            </p>
            <p className="text-sm mt-3">
              {order.trackingCarrier} {order.trackingNumber}
            </p>
          </section>
          <section className="border border-line p-4">
            <h3 className="font-medium text-sm mb-3">{a("주문 · 결제 기록")}</h3>
            <div className="text-sm flex justify-between">
              <span>{a("상품 소계")}</span>
              <span>{jpy(order.subtotal)}</span>
            </div>
            <div className="text-sm flex justify-between mt-2">
              <span>{a("세금")}</span>
              <span>{jpy(order.vat)}</span>
            </div>
            <div className="text-sm flex justify-between mt-2">
              <span>{a("배송비")}</span>
              <span>
                {jpy(
                  order.shippingFee ??
                    Math.max(0, order.total - order.subtotal - order.vat),
                )}
              </span>
            </div>
            <div className="text-sm flex justify-between mt-3 pt-3 border-t border-line font-medium">
              <span>{a("총 주문액")}</span>
              <span>{jpy(order.total)}</span>
            </div>
            <p className="text-xs text-ink-500 mt-3">{a("청구:")}{order.chargeCurrency || "JPY"}{" "}
              {order.chargeAmount ?? order.total}
            </p>
            {order.paidAmount != null && (
              <p className="text-xs text-ink-500 mt-2">{a("기록된 입금:")}{" "}
                {order.paidCurrency || order.chargeCurrency || "JPY"}{" "}
                {order.paidAmount}
              </p>
            )}
            <p className="text-xs text-ink-500 mt-2 break-all">{a("결제 참조:")}{order.paymentReference || a("미등록")}
            </p>
            {order.paymentDueAt && (
              <p className="text-xs text-ink-500 mt-2">{a("입금 기한:")}{" "}
                {new Date(order.paymentDueAt).toLocaleDateString(locale, {
                  timeZone: "Asia/Tokyo",
                })}
              </p>
            )}
          </section>
        </div>
        <section className="border border-line p-4 mt-4">
          <h3 className="font-medium text-sm">{a("관리자 작업 기록 · 최근 20건")}</h3>
          {historyLoading ? (
            <p className="text-xs text-ink-500 mt-2">{a("기록 조회 중…")}</p>
          ) : historyError ? (
            <p className="text-xs text-red-700 mt-2">{a("작업 기록 조회에 실패했습니다.")}</p>
          ) : events.length ? (
            events.map((event) => (
              <p key={event.id} className="text-xs text-ink-500 mt-3">
                {new Date(event.created_at).toLocaleString(locale, {
                  timeZone: "Asia/Tokyo",
                })}{" "}{a("JST ·")}{a(ORDER_LABELS[event.previous_status])} →{" "}
                {a(ORDER_LABELS[event.next_status])}{a("· 관리자 #")}{event.actor_id?.slice(0, 8)} {event.tracking_number || ""}
              </p>
            ))
          ) : (
            <p className="text-xs text-ink-500 mt-2">{a("기록된 관리자 작업이 없습니다.")}</p>
          )}
        </section>
        <button
          className="bg-ink-900 text-white px-5 py-2.5 rounded-sm mt-4 text-sm"
          onClick={onClose}
        >{a("닫기")}</button>
      </DialogContent>
    </Dialog>
  );
}
