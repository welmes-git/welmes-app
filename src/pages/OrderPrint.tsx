import { brandDisplayName } from '../lib/brandDisplay';
import { useTranslation } from "react-i18next";
import { localizedName } from "../lib/productName";
import { useEffect, useState } from "react";
import Logo from "../components/Logo";
import { useParams, useNavigate } from "react-router-dom";
import { useStore } from "../store/useStore";
import type { Order } from "../store/useStore";
import { fetchOrderById } from "../lib/db";
import { formatRecordedAmount } from "../lib/accountOrders";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";

/**
 * Orders are stored in JPY. An official document must show the currency the
 * order was actually recorded in, not whatever the viewer happens to have
 * selected in the header, so this page never converts.
 */
const formatPrice = (amount: number) =>
  `¥${Math.round(amount).toLocaleString("en-US")}`;

export default function OrderPrint() {
  const { i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { members, currentUser, isAuthenticated } = useStore();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);

  const [order, setOrder] = useState<Order | null>(null);
  const today = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Orders are in Supabase — fetch them so a refreshed/deep-linked print page
  // can still find its order (the store only holds them in-session otherwise)
  useEffect(() => {
    let active = true;
    if (isAuthenticated && id) {
      queueMicrotask(() => {
        if (active) {
          setLoaded(false);
          setOrder(null);
          setLoadError(false);
        }
      });
      fetchOrderById(id, true)
        .then((row) => {
          if (active) setOrder(row);
        })
        .catch(() => {
          if (active) setLoadError(true);
        })
        .finally(() => {
          if (active) setLoaded(true);
        });
    } else
      queueMicrotask(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, id, revision]);

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (!order) return;
    document.title = `Purchase Order — ${order.id}`;
    return () => {
      document.title = "WELMES Business";
    };
  }, [order]);

  if (!isAuthenticated) return null;

  if (!order) {
    if (loadError)
      return (
        <div role="alert" className="p-8 text-center">
          <p>주문서 조회에 실패했습니다.</p>
          <button
            className="underline mt-4"
            onClick={() => setRevision((v) => v + 1)}
          >
            다시 조회
          </button>
        </div>
      );
    // Still fetching — show a spinner rather than flashing "not found"
    if (!loaded) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-ink-500" />
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-4">
        <div>
          <p className="text-[18px] text-ink-500 mb-4">Order not found.</p>
          <button
            onClick={() => navigate("/account")}
            className="font-bold text-ink-900 underline underline-offset-2"
          >
            ← Back to My Account
          </button>
        </div>
      </div>
    );
  }

  const sh = order.shippingAddress;
  // Bill the member who placed the order — not whoever happens to be viewing
  // (an admin printing a buyer's invoice used to see their own details here).
  const billTo =
    members.find((m) => m.id === order.memberId) ??
    (currentUser?.id === order.memberId ? currentUser : null);

  return (
    <>
      {/* ── Action toolbar (hidden when printing) ── */}
      <div className="print:hidden bg-ink-900 text-white px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => navigate("/account")}
          className="flex items-center gap-2 text-[13px] text-white/80 hover:text-white transition-colors"
        >
          <ArrowLeft size={15} />
          Back to My Account
        </button>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 bg-white hover:bg-sunken text-ink-900 text-[13px] font-bold px-4 py-2 rounded-lg transition-colors"
        >
          <Printer size={15} />
          Save as PDF / Print
        </button>
      </div>

      {/* Keep the A4 document scrollable within the page on narrow screens. */}
      <div className="overflow-x-auto print:overflow-visible">
      {/* ── Print document ── */}
      <div
        id="print-area"
        className="bg-white mx-auto print:mx-0 print:shadow-none"
        style={{
          width: "210mm",
          minHeight: "297mm",
          padding: "16mm 18mm",
          fontFamily: "'Arial', sans-serif",
        }}
      >
        {/* Header */}
        <div className="flex justify-between items-start mb-8 pb-6 border-b-2 border-ink-900">
          <div>
            <div className="mb-2">
              <Logo size="print" />
            </div>
            <p className="text-[11px] text-ink-500 leading-relaxed">
              Welmes株式会社
              <br />
              Tel: +81 70-2301-0090 &nbsp;|&nbsp; welmes0001@gmail.com
            </p>
          </div>
          <div className="text-right">
            <p className="text-[22px] font-bold text-ink-900 uppercase tracking-widest mb-1">
              Purchase Order
            </p>
            <table className="text-[11px] text-right ml-auto">
              <tbody>
                <tr>
                  <td className="text-ink-500 pr-3 py-0.5">Order No.</td>
                  <td className="font-bold text-ink-900 font-mono">
                    {order.id}
                  </td>
                </tr>
                <tr>
                  <td className="text-ink-500 pr-3 py-0.5">Order Date</td>
                  <td className="font-semibold text-ink-900">{order.date}</td>
                </tr>
                <tr>
                  <td className="text-ink-500 pr-3 py-0.5">Print Date</td>
                  <td className="font-semibold text-ink-900">{today}</td>
                </tr>
                {order.poNumber && (
                  <tr>
                    <td className="text-ink-500 pr-3 py-0.5">PO Number</td>
                    <td className="font-semibold text-ink-900">
                      {order.poNumber}
                    </td>
                  </tr>
                )}
                <tr>
                  <td className="text-ink-500 pr-3 py-0.5">Status</td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 font-bold uppercase text-[10px] text-ink-900">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          order.status === "completed"
                            ? "bg-signal-ok"
                            : order.status === "cancelled"
                              ? "bg-signal-error"
                              : order.status === "shipped"
                                ? "bg-ink-900"
                                : "bg-ink-500"
                        }`}
                      />
                      {order.status}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Bill To / Ship To */}
        <div className="grid grid-cols-2 gap-6 mb-8">
          {/* Bill To */}
          <div className="bg-sunken rounded-lg p-4 border border-line">
            <p className="text-[10px] font-bold text-ink-500 uppercase tracking-widest mb-2">
              Bill To
            </p>
            <p className="text-[13px] font-bold text-ink-900">
              {order.memberName}
            </p>
            {billTo && (
              <>
                <p className="text-[11px] text-ink-500 mt-0.5">
                  {billTo.email}
                </p>
                <p className="text-[11px] text-ink-500">
                  Reg. No.: {billTo.businessNumber}
                </p>
                <p className="text-[11px] text-ink-500">
                  Rep.: {billTo.representative}
                </p>
                <p className="text-[11px] text-ink-500">{billTo.phone}</p>
              </>
            )}
          </div>

          {/* Ship To */}
          <div className="bg-sunken rounded-lg p-4 border border-line">
            <p className="text-[10px] font-bold text-ink-500 uppercase tracking-widest mb-2">
              Ship To
            </p>
            {sh ? (
              <>
                <p className="text-[13px] font-bold text-ink-900">
                  {sh.company}
                </p>
                <p className="text-[11px] text-ink-500 mt-0.5">
                  Attn: {sh.recipient}
                </p>
                <p className="text-[11px] text-ink-500">{sh.phone}</p>
                <p className="text-[11px] text-ink-500">
                  {sh.addressLine1}
                  {sh.addressLine2 ? `, ${sh.addressLine2}` : ""}
                </p>
                <p className="text-[11px] text-ink-500">
                  {[sh.city, sh.state, sh.zipCode].filter(Boolean).join(", ")},{" "}
                  {sh.country}
                </p>
              </>
            ) : (
              <p className="text-[11px] text-ink-500">{order.memberName}</p>
            )}
          </div>
        </div>

        {/* Order Notes */}
        {order.notes && (
          <div className="mb-6 p-3 bg-sunken border border-line-strong rounded-lg">
            <p className="text-[10px] font-bold text-ink-900 uppercase tracking-wide mb-1">
              Delivery Notes
            </p>
            <p className="text-[12px] text-ink-500">{order.notes}</p>
          </div>
        )}

        {/* Items table */}
        <table className="w-full mb-6" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr
              style={{ backgroundColor: "var(--wm-ink-900)", color: "white" }}
            >
              {[
                "#",
                "Product",
                "Brand",
                "Set",
                "Qty (sets)",
                "Unit Price",
                "Amount",
              ].map((h) => (
                <th
                  key={h}
                  className="text-left py-2.5 px-3 text-[10px] font-bold uppercase tracking-wide"
                  style={{ borderBottom: "2px solid var(--wm-ink-900)" }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.items.length > 0 ? (
              order.items.map((item, idx) => {
                // Bill at the set price when a set option is chosen
                const unitPrice =
                  item.setOption?.wholesalePrice ?? item.product.wholesalePrice;
                const lineTotal = unitPrice * item.quantity;
                return (
                  <tr
                    key={idx}
                    style={{
                      backgroundColor:
                        idx % 2 === 0 ? "var(--wm-canvas)" : "var(--wm-sunken)",
                    }}
                  >
                    <td className="py-2.5 px-3 text-[11px] text-ink-500">
                      {idx + 1}
                    </td>
                    <td
                      className="py-2.5 px-3 text-[11px] text-ink-900 font-medium"
                      style={{ maxWidth: "180px" }}
                    >
                      {localizedName(item.product, i18n.language)}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-ink-500">
                      {brandDisplayName(item.product.brand, i18n.language)}
                    </td>
                    <td className="py-2.5 px-3 text-[11px]">
                      {item.setOption ? (
                        <span>
                          <span className="font-bold text-ink-900">
                            {item.setOption.id}
                          </span>
                          <span className="text-ink-500">
                            {" "}
                            · {item.setOption.description}
                          </span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-ink-700 text-center font-semibold">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-ink-700 text-right tabular-nums">
                      {formatPrice(unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] font-bold text-ink-900 text-right tabular-nums">
                      {formatPrice(lineTotal)}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={7}
                  className="py-8 text-center text-[12px] text-ink-300"
                >
                  Item details not available for legacy orders.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Totals */}
        <div className="flex justify-end mb-8">
          <div style={{ width: "240px" }}>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[12px]">
                <span className="text-ink-500">Subtotal (recorded)</span>
                <span className="font-medium">
                  {formatPrice(order.subtotal ?? order.total)}
                </span>
              </div>
              {order.vat !== undefined && (
                <div className="flex justify-between text-[12px]">
                  <span className="text-ink-500">Tax (recorded)</span>
                  <span className="font-medium">{formatPrice(order.vat)}</span>
                </div>
              )}
              {order.shippingFee !== undefined && (
                <div className="flex justify-between text-[12px]">
                  <span className="text-ink-500">Shipping (recorded)</span>
                  <span className="font-medium">{formatPrice(order.shippingFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-[14px] font-bold text-ink-900 pt-2 border-t-2 border-ink-900 mt-2">
                <span>Grand Total</span>
                <span>{formatPrice(order.total)}</span>
              </div>
              {order.chargeCurrency && order.chargeAmount !== undefined && (
                <p className="text-[10px] text-ink-500 text-right">
                  Recorded payment amount: {formatRecordedAmount(order.chargeAmount, 'en-US', order.chargeCurrency)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Signature / Terms */}
        <div className="grid grid-cols-2 gap-8 mb-8">
          {/* Terms */}
          <div>
            <p className="text-[10px] font-bold text-ink-500 uppercase tracking-wide mb-2">
              Order information
            </p>
            <ul className="text-[10px] text-ink-500 space-y-1 list-disc list-inside">
              {order.paymentDueAt && Number.isFinite(Date.parse(order.paymentDueAt)) && (
                <li>Recorded payment due: {order.paymentDueAt}</li>
              )}
              <li>Order line amounts and totals are recorded in Japanese Yen (JPY).</li>
              <li>Confirm shipping charges, import responsibilities, returns and other order-specific terms with WELMES.</li>
              <li>
                This document is an order record, not a commercial invoice or packing list.
              </li>
            </ul>
          </div>

          {/* Signatures */}
          <div className="space-y-6">
            <div>
              <p className="text-[10px] font-bold text-ink-500 uppercase tracking-wide mb-3">
                Authorized by (Buyer)
              </p>
              <div
                className="border-b border-line-strong mb-1"
                style={{ height: "36px" }}
              />
              <p className="text-[10px] text-ink-300">
                Signature &nbsp; / &nbsp; Date
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-ink-500 uppercase tracking-wide mb-3">
                Confirmed by (WELMES)
              </p>
              <div
                className="border-b border-line-strong mb-1"
                style={{ height: "36px" }}
              />
              <p className="text-[10px] text-ink-300">
                Signature &nbsp; / &nbsp; Date
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-line pt-4 text-center">
          <p className="text-[10px] text-ink-300">
            Welmes株式会社
            &nbsp;|&nbsp; +81 70-2301-0090 &nbsp;|&nbsp; welmes0001@gmail.com
            &nbsp;|&nbsp; www.welmes.business
          </p>
        </div>
      </div>
      </div>

      {/* Print-only page settings */}
      <style>{`
        @media print {
          body:has(#print-area) header,
          body:has(#print-area) footer {
            display: none !important;
          }
          @page {
            size: A4;
            margin: 0;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          #print-area {
            width: 210mm !important;
            min-height: 297mm !important;
          }
        }
      `}</style>
    </>
  );
}
