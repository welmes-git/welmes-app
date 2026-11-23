import {useAdminLanguage} from '../../context/AdminLanguageContext';
// WELMES — admin reconciliation for incoming bank transfers.
//
// Wire orders sit at `payment_status = 'unpaid'` until a human confirms the money
// arrived; there was previously no way to do that at all. `mark_order_paid` is
// service-role only and demands an exact amount match, which a wire almost never
// satisfies because intermediary banks deduct their fee in transit.
//
// This screen also surfaces the deadline. `place_order` reserves stock, so an
// unpaid order holds sellable inventory until `expire_unpaid_orders` releases it
// seven days out — the overdue rows here are stock about to come back.
//
// Admin-only UI, English-only like the rest of AdminDashboard.
import { useEffect, useState } from "react";
import { AlertTriangle, Check, Clock, RefreshCw, Landmark } from "lucide-react";
import * as db from "../../lib/db";
import type { Order } from "../../store/useStore";
import { getCurrencyInfo } from "../../lib/currency";
import type { CurrencyCode } from "../../lib/currency";

/** The amount as the order was denominated — never reconverted for display. */
function formatCharge(order: Order): string {
  const code = (order.chargeCurrency || "JPY") as CurrencyCode;
  const info = getCurrencyInfo(code);
  const amount = order.chargeAmount ?? order.total;
  return `${code} ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: info.decimals,
    maximumFractionDigits: info.decimals,
  }).format(amount)}`;
}

function daysUntil(iso?: string): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

interface Draft {
  reference: string;
  amount: string;
  receivedAt: string;
}

export default function WirePayments({
  onSettled,
}: {
  onSettled?: () => void;
}) {
 const {a} = useAdminLanguage();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({
    reference: "",
    amount: "",
    receivedAt: "",
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    orderId: string;
    text: string; values?:unknown[];
    ok: boolean;
  } | null>(null);

  /* Fetching lives inside the effect and re-runs when `reloadToken` changes, the
     same shape as useExchangeRate. Hoisting it into a useCallback puts setState on
     a path reachable from the effect body, which risks cascading renders. */
  const [reloadToken, setReloadToken] = useState(0);
  useEffect(() => {
    let mounted = true;
    (async () => {
      let rows: Order[];
      try {
        rows = await db.fetchUnpaidWireOrders(true);
      } catch {
        if (mounted) {
          setLoadError(
            "입금 대기 목록을 불러오지 못했습니다. 새로고침해 주세요.",
          );
          setLoading(false);
          setRefreshing(false);
        }
        return;
      }
      if (!mounted) return;
      setOrders(rows);
      setLoadError("");
      setLoading(false);
      setRefreshing(false);
    })();
    return () => {
      mounted = false;
    };
  }, [reloadToken]);

  const reload = () => setReloadToken((t) => t + 1);

  /** Manual refresh — an event handler, so showing the spinner first is fine. */
  function refresh() {
    setRefreshing(true);
    reload();
  }

  function startRecording(order: Order) {
    setOpenId(order.id);
    setFeedback(null);
    setDraft({
      // Prefilled with what we asked for, because that is the common case; the
      // admin overwrites it with what actually landed.
      reference: order.id,
      amount: String(order.chargeAmount ?? order.total),
      receivedAt: new Date().toISOString().slice(0, 10),
    });
  }

  async function submit(order: Order) {
    const amount = Number(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({
        orderId: order.id,
        text: "Enter the amount that actually arrived.",
        ok: false,
      });
      return;
    }
    setSaving(true);
    const { result, error } = await db.recordWirePayment({
      orderId: order.id,
      reference: draft.reference || order.id,
      amount,
      currency: order.chargeCurrency || "JPY",
      receivedAt: draft.receivedAt
        ? new Date(draft.receivedAt).toISOString()
        : undefined,
    });
    setSaving(false);

    if (error || !result) {
      setFeedback({
        orderId: order.id,
        text: error ?? "Could not record the payment.",
        ok: false,
      });
      return;
    }

    if (result.accepted) {
      setFeedback({ orderId: order.id, text:result.shortfall>0?"입금을 확정했습니다. 부족액 {0}은 허용액 {1} 이내로 은행 수수료로 기록했습니다.":"입금을 확정했습니다.",values:[result.shortfall,result.tolerance], ok: true });
      setOpenId(null);
      reload();
      onSettled?.();
      return;
    }

    // Beyond tolerance: recorded, still unpaid, waiting on a commercial decision.
    setFeedback({
      orderId: order.id,
      text:"입금액이 부족합니다. 청구액 {0}, 입금액 {1}, 부족액 {2}, 허용액 {3}. 주문은 미결제 상태로 유지됩니다. 추가 입금을 요청하거나 후속 처리 방침을 확인해 주세요.",values:[result.expected,result.received,result.shortfall,result.tolerance],
      ok: false,
    });
    reload();
  }

  return (
    <div>
      {loadError && (
        <p role="alert" className="console-panel p-4 mb-4">
          {a(loadError)}
        </p>
      )}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Landmark size={16} className="text-[#666]" />
          <h2 className="text-[15px] font-medium text-[#333]">{a("은행 송금 · 입금 대조")}</h2>
          <span className="text-[12px] text-[#999]">({orders.length})</span>
        </div>
        <button
          onClick={refresh}
          className="flex items-center gap-1.5 text-[12px] text-[#666] hover:text-[#333] transition-colors"
        >
          <RefreshCw
            size={13}
            className={loading || refreshing ? "animate-spin" : ""}
          />{a("새로고침")}</button>
      </div>

      <p className="text-[12px] text-[#666] leading-relaxed mb-4 bg-[#FAFAF8] border border-[#eee] rounded-lg px-4 py-3">{a("은행에 실제 입금된 금액을 입력하세요. 주문에 고정된 환율 기준으로 2% 또는 ¥3,000 중 큰 금액 이내의 차액은 수수료로 기록하고 입금을 확정합니다. 허용 범위를 넘으면 미결제 상태를 유지합니다. 입금 기한을 넘긴 주문의 예약 재고는 자동 반환됩니다.")}</p>

      {loadError ? null : loading && orders.length === 0 ? (
        <p className="text-[13px] text-[#999] py-8 text-center">{a("목록 조회 중…")}</p>
      ) : orders.length === 0 ? (
        <p className="text-[13px] text-[#999] py-8 text-center">{a("입금 확인이 필요한 은행 송금 주문이 없습니다.")}</p>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#FAFAF8] text-[#666]">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">{a("주문번호")}</th>
                  <th className="px-4 py-3 text-left font-medium">{a("바이어")}</th>
                  <th className="px-4 py-3 text-left font-medium">{a("청구 금액")}</th>
                  <th className="px-4 py-3 text-left font-medium">{a("입금 기한")}</th>
                  <th className="px-4 py-3 text-left font-medium">{a("관리")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const remaining = daysUntil(order.paymentDueAt);
                  const overdue = remaining !== null && remaining < 0;
                  const isOpen = openId === order.id;
                  const note = feedback?.orderId === order.id ? feedback : null;

                  return (
                    <>
                      <tr
                        key={order.id}
                        className="border-t border-[#FAFAF8] hover:bg-[#fafafa]"
                      >
                        <td className="px-4 py-3 font-mono font-medium text-[#333]">
                          {order.id}
                        </td>
                        <td className="px-4 py-3 text-[#666]">
                          {order.memberName}
                        </td>
                        <td className="px-4 py-3 font-medium text-[#333] tabular-nums">
                          {formatCharge(order)}
                          {order.paymentShortfall ? (
                            <span className="block text-[11px] font-normal text-[#c0392b]">{a("short")}{order.paymentShortfall}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          {order.paymentDueAt ? (
                            <span
                              className={`inline-flex items-center gap-1 text-[12px] ${
                                overdue
                                  ? "text-[#c0392b] font-medium"
                                  : "text-[#666]"
                              }`}
                            >
                              {overdue ? (
                                <AlertTriangle size={12} />
                              ) : (
                                <Clock size={12} />
                              )}
                              {new Date(
                                order.paymentDueAt,
                              ).toLocaleDateString()}
                              <span className="text-[11px]">
                                {overdue
                                  ? a("기한 {0}일 경과",Math.abs(remaining!))
                                  : a("기한까지 {0}일",remaining)}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[12px] text-[#999]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() =>
                              isOpen ? setOpenId(null) : startRecording(order)
                            }
                            className="text-[12px] px-3 py-1.5 rounded border border-[#ddd] hover:border-[#333] hover:text-[#333] text-[#666] transition-colors"
                          >
                            {isOpen ? a("Cancel") : a("입금 기록")}
                          </button>
                        </td>
                      </tr>

                      {(isOpen || note) && (
                        <tr
                          key={`${order.id}-form`}
                          className="border-t border-[#FAFAF8] bg-[#fcfcfd]"
                        >
                          <td colSpan={5} className="px-4 py-4">
                            {note && (
                              <p
                                className={`flex items-start gap-2 text-[12px] mb-3 leading-relaxed ${
                                  note.ok ? "text-[#1e8449]" : "text-[#c0392b]"
                                }`}
                              >
                                {note.ok ? (
                                  <Check
                                    size={13}
                                    className="mt-0.5 shrink-0"
                                  />
                                ) : (
                                  <AlertTriangle
                                    size={13}
                                    className="mt-0.5 shrink-0"
                                  />
                                )}
                                {a(note.text,...(note.values||[]))}
                              </p>
                            )}

                            {isOpen && (
                              <div className="flex flex-wrap items-end gap-3">
                                <label className="flex flex-col gap-1">
                                  <span className="text-[11px] text-[#666]">{a("Amount received (")}{order.chargeCurrency || "JPY"})
                                  </span>
                                  <input
                                    value={draft.amount}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        amount: e.target.value,
                                      })
                                    }
                                    inputMode="decimal"
                                    className="w-[160px] px-3 py-2 border border-[#ddd] rounded text-[13px] tabular-nums focus:outline-none focus:border-[#333]"
                                  />
                                </label>
                                <label className="flex flex-col gap-1">
                                  <span className="text-[11px] text-[#666]">{a("Bank reference")}</span>
                                  <input
                                    value={draft.reference}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        reference: e.target.value,
                                      })
                                    }
                                    className="w-[220px] px-3 py-2 border border-[#ddd] rounded text-[13px] focus:outline-none focus:border-[#333]"
                                  />
                                </label>
                                <label className="flex flex-col gap-1">
                                  <span className="text-[11px] text-[#666]">{a("Received on")}</span>
                                  <input
                                    type="date"
                                    value={draft.receivedAt}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        receivedAt: e.target.value,
                                      })
                                    }
                                    className="px-3 py-2 border border-[#ddd] rounded text-[13px] focus:outline-none focus:border-[#333]"
                                  />
                                </label>
                                <button
                                  onClick={() => submit(order)}
                                  disabled={saving}
                                  className="px-4 py-2 rounded bg-[#333] text-white text-[13px] hover:bg-black transition-colors disabled:opacity-60"
                                >
                                  {saving ? a("Recording…") : a("Confirm payment")}
                                </button>
                              </div>
                            )}

                            {order.paymentError && !note && (
                              <p className="text-[11px] text-[#c0392b] mt-2">
                                {order.paymentError}
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
