import {useAdminLanguage} from '../context/AdminLanguageContext';
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminShell from "../components/admin/AdminShell";
import { useStore } from "../store/useStore";
import AdminPager from "../components/AdminPager";
import {
  useAdminProductPage,
  useCatalogFacets,
  useDebounced,
} from "../hooks/useCatalog";
import { ADMIN_PAGE_SIZE } from "../lib/catalogQuery";
import * as db from "../lib/db";
import * as supply from "../lib/supply";
import type {
  PurchaseOrder,
  PurchaseOrderStatus,
  Supplier,
} from "../lib/supply";
import { buildSettlement, toCsv } from "../lib/settlement";

/**
 * Brand supply pilot (受注後仕入): suppliers, purchase prices, purchase orders, monthly settlement.
 * Admin-only, English like the rest of the admin. Products without a supplier count as WELMES stock.
 */
type Tab = "suppliers" | "prices" | "orders" | "settlement";
const TABS: { id: Tab; label: string }[] = [
  { id: "suppliers", label: "공급사" },
  { id: "prices", label: "매입 가격" },
  { id: "orders", label: "발주 관리" },
  { id: "settlement", label: "월별 정산" },
];

const input =
  "h-9 rounded-sm border border-[#dadada] bg-white px-3 text-[13px] focus:border-[#333] focus:outline-none";
const btn =
  "h-9 rounded-sm bg-[#333] px-4 text-[13px] text-white hover:bg-black disabled:opacity-40";
const btnGhost =
  "h-9 rounded-sm border border-[#dadada] bg-white px-4 text-[13px] text-[#333] hover:border-[#333] disabled:opacity-40";
const th = "px-3 py-2 text-left text-[12px] font-medium text-[#777]";
const td = "px-3 py-2 text-[13px] text-[#333] align-top";
const yen = (n: number) => `¥${Math.round(n).toLocaleString("ja-JP")}`;

const PO_STATUS_STYLE: Record<PurchaseOrderStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  sent: "bg-blue-100 text-blue-700",
  accepted: "bg-purple-100 text-purple-700",
  partially_received: "bg-amber-100 text-amber-800",
  received: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

function without<T>(obj: Record<string | number, T>, key: string | number) {
  const next = { ...obj };
  delete next[key];
  return next;
}

function download(filename: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: filename,
  });
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminSupply() {
 const {a} = useAdminLanguage();

  const navigate = useNavigate();
  const {
    authLoading,
    isAuthenticated,
    isAdmin,
    orders,
    loadOrders,
    showToast,
  } = useStore();
  const [tab, setTab] = useState<Tab>("suppliers");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplyMap, setSupplyMap] = useState(
    new Map<number, supply.ProductSupply>(),
  );
  const [pos, setPos] = useState<PurchaseOrder[]>([]);

  const reload = () =>
    Promise.all([
      supply.fetchSuppliers(),
      supply.fetchProductSupply(),
      supply.fetchPurchaseOrders(),
    ]).then(([s, ps, p]) => {
      setSuppliers(s);
      setSupplyMap(new Map(ps.map((r) => [r.productId, r])));
      setPos(p);
    });

  useEffect(() => {
    if (authLoading) return;
    if (authLoading || !isAuthenticated || !isAdmin) {
      navigate("/login");
      return;
    }
    reload();
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated, isAdmin]);

  if (authLoading || !isAuthenticated || !isAdmin) return null;

  const report = (
    error: { message: string } | null | undefined,
    ok: string,
  ) => {
    if (error) {
      showToast(error.message, "error");
      return false;
    }
    showToast(ok, "success");
    reload();
    return true;
  };

  return (
    <AdminShell active="supply" onRefresh={() => void reload()}>
      <nav className="flex flex-wrap gap-2 mb-6" aria-label={a("공급 운영 메뉴")}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`px-4 py-2 text-sm border border-line rounded-sm ${tab === t.id ? "bg-ink-900 text-white" : "bg-white text-ink-500"}`}
          >
            {a(t.label)}
          </button>
        ))}
      </nav>
      {tab === "suppliers" && (
        <SuppliersTab suppliers={suppliers} report={report} />
      )}
      {tab === "prices" && (
        <PricesTab
          suppliers={suppliers}
          supplyMap={supplyMap}
          report={report}
        />
      )}
      {tab === "orders" && (
        <OrdersTab
          orders={orders}
          pos={pos}
          suppliers={suppliers}
          report={report}
          showToast={showToast}
        />
      )}
      {tab === "settlement" && (
        <SettlementTab pos={pos} suppliers={suppliers} />
      )}
    </AdminShell>
  );
}

type Report = (
  error: { message: string } | null | undefined,
  ok: string,
) => boolean;

// ── Suppliers ───────────────────────────────────────────────────────────────

const EMPTY_SUPPLIER: Omit<Supplier, "id" | "isInternal"> = {
  name: "",
  status: "pilot",
  contactName: "",
  email: "",
  phone: "",
  invoiceNo: "",
  bankName: "",
  bankBranch: "",
  accountType: "普通",
  accountNumber: "",
  accountHolder: "",
  paymentTerms: "月末締め翌月末払い",
  notes: "",
};

function SuppliersTab({
  suppliers,
  report,
}: {
  suppliers: Supplier[];
  report: Report;
}) {
 const {a} = useAdminLanguage();

  const [form, setForm] = useState<
    (Omit<Supplier, "id" | "isInternal"> & { id?: string }) | null
  >(null);

  const save = async () => {
    if (!form?.name.trim()) return;
    if (form.invoiceNo && !/^T\d{13}$/.test(form.invoiceNo.trim())) {
      report({ message: a("Invoice number must be T followed by 13 digits") }, "");
      return;
    }
    const { error } = await supply.saveSupplier(form);
    if (report(error, a("Supplier saved"))) setForm(null);
  };

  const field = (
    key: keyof typeof EMPTY_SUPPLIER,
    label: string,
    placeholder = "",
  ) => (
    <label className="flex flex-col gap-1 text-[12px] text-[#777]">
      {a(label)}
      <input
        className={input}
        placeholder={placeholder}
        value={form![key] as string}
        onChange={(e) => setForm({ ...form!, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className={btn} onClick={() => setForm({ ...EMPTY_SUPPLIER })}>{a("Add supplier")}</button>
      </div>

      {form && (
        <div className="rounded-sm border border-[#e5e5e5] bg-white p-5">
          <h2 className="mb-4 text-[15px] font-semibold">
            {form.id ? a("Edit supplier") : a("New supplier")}
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {field("name", a("Brand / company name *"))}
            <label className="flex flex-col gap-1 text-[12px] text-[#777]">{a("Status")}<select
                className={input}
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as Supplier["status"],
                  })
                }
              >
                <option value="pilot">{a("pilot")}</option>
                <option value="active">{a("active")}</option>
                <option value="paused">{a("paused")}</option>
              </select>
            </label>
            {field("invoiceNo", "適格請求書 登録番号", "T1234567890123")}
            {field("contactName", a("Contact name"))}
            {field("email", a("Order email"))}
            {field("phone", a("Phone"))}
            {field("bankName", "銀行名")}
            {field("bankBranch", "支店名")}
            <label className="flex flex-col gap-1 text-[12px] text-[#777]">
              口座種別
              <select
                className={input}
                value={form.accountType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    accountType: e.target.value as Supplier["accountType"],
                  })
                }
              >
                <option value="普通">普通</option>
                <option value="当座">当座</option>
              </select>
            </label>
            {field("accountNumber", "口座番号")}
            {field("accountHolder", "口座名義 (カナ)")}
            {field("paymentTerms", a("Payment terms"))}
          </div>
          <label className="mt-3 flex flex-col gap-1 text-[12px] text-[#777]">{a("Notes")}<textarea
              className={`${input} h-20 py-2`}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
          <div className="mt-4 flex gap-2">
            <button className={btn} onClick={save} disabled={!form.name.trim()}>{a("Save")}</button>
            <button className={btnGhost} onClick={() => setForm(null)}>{a("Cancel")}</button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-sm border border-[#e5e5e5] bg-white">
        <table className="w-full">
          <thead className="border-b border-[#e5e5e5]">
            <tr>
              <th className={th}>{a("Name")}</th>
              <th className={th}>{a("Status")}</th>
              <th className={th}>{a("Contact")}</th>
              <th className={th}>{a("Invoice no.")}</th>
              <th className={th}>{a("Bank")}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr
                key={s.id}
                className="border-b border-[#f0f0f0] last:border-0"
              >
                <td className={td}>
                  {s.name}
                  {s.isInternal && (
                    <span className="ml-2 rounded-sm bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">{a("own stock · no POs")}</span>
                  )}
                </td>
                <td className={td}>{a(s.status)}</td>
                <td className={td}>
                  {s.contactName}
                  <div className="text-[#888]">{s.email}</div>
                </td>
                <td className={td}>
                  {s.invoiceNo || (
                    <span className="text-[#c00]">
                      {s.isInternal ? "" : "missing"}
                    </span>
                  )}
                </td>
                <td className={td}>
                  {s.bankName &&
                    `${s.bankName} ${s.bankBranch} ${s.accountType} ${s.accountNumber}`}
                </td>
                <td className={`${td} text-right`}>
                  {!s.isInternal && (
                    <button
                      className="text-[13px] underline"
                      onClick={() => setForm({ ...s })}
                    >{a("Edit")}</button>
                  )}
                </td>
              </tr>
            ))}
            {suppliers.length === 0 && (
              <tr>
                <td className={`${td} text-[#888]`} colSpan={6}>{a("No suppliers — run supabase/migrations/20260916_supply_pilot.sql first.")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Purchase prices ─────────────────────────────────────────────────────────

function PricesTab({
  suppliers,
  supplyMap,
  report,
}: {
  suppliers: Supplier[];
  supplyMap: Map<number, supply.ProductSupply>;
  report: Report;
}) {
 const {a} = useAdminLanguage();

  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [selected, setSelected] = useState(new Set<number>());
  const [bulkSupplier, setBulkSupplier] = useState("");
  const [bulkCost, setBulkCost] = useState("");
  const [costDrafts, setCostDrafts] = useState<Record<number, string>>({});

  const [page, setPage] = useState(1);
  const [selectingAll, setSelectingAll] = useState(false);

  const internalId = suppliers.find((s) => s.isInternal)?.id;
  const { data: facets } = useCatalogFacets();
  const brands = useMemo(
    () => (facets?.brands ?? []).map(([b]) => b).sort(),
    [facets],
  );
  // Filtered and paged in the database (admin_product_page). The search uses
  // the storefront normaliser, or matches a numeric product id exactly.
  const debouncedSearch = useDebounced(search.trim(), 300);
  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      brand: brand || null,
      ownStockOnly: onlyUnassigned,
    }),
    [debouncedSearch, brand, onlyUnassigned],
  );
  useEffect(() => {
    queueMicrotask(() => setPage(1));
  }, [filters]);
  const query = useMemo(
    () => ({
      ...filters,
      limit: ADMIN_PAGE_SIZE,
      offset: (page - 1) * ADMIN_PAGE_SIZE,
    }),
    [filters, page],
  );
  const { data: pageData, loading } = useAdminProductPage(query, {
    keepPrevious: true,
  });
  const rows = pageData?.items ?? [];
  const total = pageData?.total ?? 0;

  const selectAllMatching = async () => {
    setSelectingAll(true);
    try {
      setSelected(new Set(await db.fetchAdminProductIds(filters)));
    } catch (e) {
      report({ message: e instanceof Error ? e.message : String(e) }, "");
    } finally {
      setSelectingAll(false);
    }
  };

  const toggle = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const applyBulk = async () => {
    const ids = [...selected];
    const cost = bulkCost.trim() === "" ? undefined : Number(bulkCost);
    if (cost !== undefined && !(cost >= 0)) {
      report({ message: a("Cost must be a number ≥ 0") }, "");
      return;
    }
    // cost_price is required, so a product without one can't just switch supplier
    if (cost === undefined && ids.some((id) => !supplyMap.has(id))) {
      report(
        {
          message:
            a("Some selected products have no cost yet — enter a cost to assign them"),
        },
        "",
      );
      return;
    }
    const { error } = await supply.saveProductSupply(ids, bulkSupplier, cost);
    if (report(error, a("Updated {0} products", ids.length))) {
      setSelected(new Set());
      setBulkCost("");
    }
  };

  const saveCost = async (productId: number) => {
    const cost = Number(costDrafts[productId]);
    if (!(cost >= 0) || costDrafts[productId].trim() === "") {
      report({ message: a("Cost must be a number ≥ 0") }, "");
      return;
    }
    const supplierId = supplyMap.get(productId)?.supplierId ?? internalId;
    if (!supplierId) return;
    const { error } = await supply.saveProductSupply(
      [productId],
      supplierId,
      cost,
    );
    if (report(error, a("Cost saved")))
      setCostDrafts((d) => without(d, productId));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={`${input} w-64`}
          placeholder={a("Search name or ID")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className={input}
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
        >
          <option value="">{a("All brands")}</option>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            checked={onlyUnassigned}
            onChange={(e) => setOnlyUnassigned(e.target.checked)}
          />{a("Unassigned supplier only")}</label>
        {total > rows.length && (
          <button
            className={btnGhost}
            onClick={selectAllMatching}
            disabled={selectingAll}
          >
            {selectingAll
              ? a("Selecting…")
              : a("Select all {0} matching", total.toLocaleString())}
          </button>
        )}
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-sm border border-[#333] bg-white p-3 text-[13px]">
          <span>{selected.size}{a("selected →")}</span>
          <select
            className={input}
            value={bulkSupplier}
            onChange={(e) => setBulkSupplier(e.target.value)}
          >
            <option value="">{a("Choose supplier")}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            className={`${input} w-40`}
            inputMode="decimal"
            placeholder={a("Cost ¥/piece (optional)")}
            value={bulkCost}
            onChange={(e) => setBulkCost(e.target.value)}
          />
          <button className={btn} disabled={!bulkSupplier} onClick={applyBulk}>{a("Apply")}</button>
          <button className={btnGhost} onClick={() => setSelected(new Set())}>{a("Clear")}</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-sm border border-[#e5e5e5] bg-white">
        <table className="w-full">
          <thead className="border-b border-[#e5e5e5]">
            <tr>
              <th className={th}>
                <input
                  type="checkbox"
                  aria-label={a("Select all products on this page")}
                  checked={
                    rows.length > 0 && rows.every((p) => selected.has(p.id))
                  }
                  onChange={(e) => {
                    const next = new Set(selected);
                    for (const p of rows) {
                      if (e.target.checked) next.add(p.id);
                      else next.delete(p.id);
                    }
                    setSelected(next);
                  }}
                />
              </th>
              <th className={th}>{a("Product")}</th>
              <th className={th}>{a("Brand")}</th>
              <th className={th}>{a("Supplier")}</th>
              <th className={th}>{a("Wholesale")}</th>
              <th className={th}>{a("Cost / piece")}</th>
              <th className={th}>{a("Margin")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const mapped = supplyMap.get(p.id);
              const draft = costDrafts[p.id];
              const cost =
                draft !== undefined ? Number(draft) : mapped?.costPrice;
              const margin =
                cost !== undefined && p.wholesalePrice > 0
                  ? (1 - cost / p.wholesalePrice) * 100
                  : null;
              return (
                <tr
                  key={p.id}
                  className="border-b border-[#f0f0f0] last:border-0"
                >
                  <td className={td}>
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggle(p.id)}
                    />
                  </td>
                  <td className={td}>
                    <div className="max-w-[360px] truncate">{p.nameEn}</div>
                    <div className="text-[11px] text-[#999]">#{p.id}</div>
                  </td>
                  <td className={td}>{p.brand}</td>
                  <td className={td}>
                    {mapped ? (
                      supplierName(suppliers, mapped.supplierId)
                    ) : (
                      <span className="text-[#999]">{a("WELMES stock")}</span>
                    )}
                  </td>
                  <td className={td}>{yen(p.wholesalePrice)}</td>
                  <td className={td}>
                    <div className="flex gap-1">
                      <input
                        className={`${input} w-24`}
                        inputMode="decimal"
                        value={draft ?? mapped?.costPrice ?? ""}
                        onChange={(e) =>
                          setCostDrafts({
                            ...costDrafts,
                            [p.id]: e.target.value,
                          })
                        }
                      />
                      {draft !== undefined && (
                        <button
                          className={btnGhost}
                          onClick={() => saveCost(p.id)}
                        >{a("Save")}</button>
                      )}
                    </div>
                  </td>
                  <td
                    className={`${td} ${margin !== null && margin < 15 ? "text-[#c00]" : ""}`}
                  >
                    {margin === null || Number.isNaN(margin)
                      ? "—"
                      : `${margin.toFixed(1)}%`}
                  </td>
                </tr>
              );
            })}
            {!loading && rows.length === 0 && (
              <tr>
                <td className={`${td} text-[#888]`} colSpan={7}>{a("No products match.")}</td>
              </tr>
            )}
          </tbody>
        </table>
        <AdminPager
          page={page}
          pageSize={ADMIN_PAGE_SIZE}
          total={total}
          onPage={setPage}
          busy={loading}
        />
      </div>
    </div>
  );
}

const supplierName = (suppliers: Supplier[], id: string) =>
  suppliers.find((s) => s.id === id)?.name ?? "—";

// ── Purchase orders ─────────────────────────────────────────────────────────

function poEmail(po: PurchaseOrder, supplier: Supplier | undefined) {
  const lines = po.items.map(
    (i) =>
      `・${i.productName}${i.setLabel ? ` (${i.setLabel})` : ""} × ${i.qty}個 @${yen(i.unitCost)}`,
  );
  const subtotal = po.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
  return {
    subject: `【WELMES】発注書 ${po.orderId}`,
    body: [
      `${supplier?.name ?? ""} ${supplier?.contactName ?? ""} 様`,
      "",
      "いつもお世話になっております。WELMESです。",
      "下記の通り発注いたします。WELMES倉庫までご納品をお願いいたします。",
      "",
      `発注番号: ${po.orderId}`,
      ...lines,
      "",
      `小計(税抜): ${yen(subtotal)}`,
      `お支払い: ${supplier?.paymentTerms ?? "月末締め翌月末払い"}`,
      "",
      "出荷後、送り状番号をご返信ください。",
    ].join("\n"),
  };
}

function OrdersTab({
  orders,
  pos,
  suppliers,
  report,
  showToast,
}: {
  orders: ReturnType<typeof useStore.getState>["orders"];
  pos: PurchaseOrder[];
  suppliers: Supplier[];
  report: Report;
  showToast: (msg: string, type: "success" | "error") => void;
}) {
 const {a} = useAdminLanguage();

  const [statusFilter, setStatusFilter] = useState<"open" | "all">("open");
  const [receiving, setReceiving] = useState<
    Record<string, Record<string, string>>
  >({});
  const receiptKeys = useRef(new Map<string, { payload: string; key: string }>());
  const [tracking, setTracking] = useState<Record<string, string>>({});

  const openOrders = orders.filter(
    (o) => o.status !== "cancelled" && o.status !== "completed",
  );
  const visiblePos = pos.filter(
    (p) =>
      statusFilter === "all" ||
      (p.status !== "received" && p.status !== "cancelled"),
  );

  const generate = async (orderId: string) => {
    const { created, error } = await supply.generatePurchaseOrders(orderId);
    if (error) {
      showToast(error, "error");
      return;
    }
    report(
      null,
      created
        ? a("Created {0} purchase order(s)", created)
        : a("Nothing to order — lines are WELMES stock or already ordered"),
    );
  };

  const setStatus = async (po: PurchaseOrder, status: PurchaseOrderStatus) => {
    const { error } = await supply.updatePurchaseOrder(po.id, { status });
    report(error, a("Marked {0}", status));
  };

  const receive = async (po: PurchaseOrder) => {
    const draft = receiving[po.id];
    const received = po.items.map((i) => ({
      itemId: i.id,
      qty: Number(draft[i.id]),
    }));
    if (received.some((r, index) => !Number.isInteger(r.qty) || r.qty < (po.items[index].qtyReceived ?? 0) || r.qty > po.items[index].qty)) {
      report({ message: a("Cumulative received quantities must be whole numbers between the prior receipt and ordered quantity") }, "");
      return;
    }
    const payload = JSON.stringify(received);
    let receipt = receiptKeys.current.get(po.id);
    if (!receipt || receipt.payload !== payload) {
      receipt = { payload, key: crypto.randomUUID() };
      receiptKeys.current.set(po.id, receipt);
    }
    const { error } = await supply.receivePurchaseOrder(po.id, received, receipt.key);
    if (report(error, a("Goods received"))) { receiptKeys.current.delete(po.id); setReceiving((r) => without(r, po.id)); }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[320px_1fr]">
      <section>
        <h2 className="mb-2 text-[14px] font-semibold">{a("Open sales orders")}</h2>
        <div className="divide-y divide-[#f0f0f0] rounded-sm border border-[#e5e5e5] bg-white">
          {openOrders.map((o) => {
            const count = pos.filter((p) => p.orderId === o.id).length;
            return (
              <div
                key={o.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[13px]"
              >
                <div>
                  <div className="font-medium">{o.id}</div>
                  <div className="text-[12px] text-[#888]">
                    {o.memberName} · {o.status} · {count} PO
                  </div>
                </div>
                <button className={btnGhost} onClick={() => generate(o.id)}>{a("Generate POs")}</button>
              </div>
            );
          })}
          {openOrders.length === 0 && (
            <p className="px-3 py-4 text-[13px] text-[#888]">{a("No open orders.")}</p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold">{a("Purchase orders")}</h2>
          <select
            className={input}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "open" | "all")}
          >
            <option value="open">{a("Open")}</option>
            <option value="all">{a("All")}</option>
          </select>
        </div>

        {visiblePos.map((po) => {
          const supplier = suppliers.find((s) => s.id === po.supplierId);
          const mail = poEmail(po, supplier);
          const draft = receiving[po.id];
          const closed = po.status === "received" || po.status === "cancelled";
          return (
            <article
              key={po.id}
              className="rounded-sm border border-[#e5e5e5] bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-semibold">
                  {supplierName(suppliers, po.supplierId)}
                </span>
                <span className="text-[12px] text-[#888]">{a("for")}{po.orderId}
                </span>
                <span
                  className={`rounded-sm px-2 py-0.5 text-[11px] ${PO_STATUS_STYLE[po.status]}`}
                >
                  {a(po.status)}
                </span>
                {po.receivedAt && (
                  <span className="text-[12px] text-[#888]">{a("received")}{" "}
                    {new Date(po.receivedAt).toLocaleDateString("ja-JP")}
                  </span>
                )}
              </div>

              <p className="mt-3 text-xs text-[#777]">{a("Receipt quantities are cumulative. Partial deliveries stay open; receipts do not add saleable stock automatically.")}</p>
              <table className="mt-3 w-full">
                <thead>
                  <tr>
                    <th className={th}>{a("Item")}</th>
                    <th className={th}>{a("Qty")}</th>
                    <th className={th}>{a("Unit cost")}</th>
                    <th className={th}>{a("Received")}</th>
                  </tr>
                </thead>
                <tbody>
                  {po.items.map((i) => (
                    <tr key={i.id} className="border-t border-[#f0f0f0]">
                      <td className={td}>
                        {i.productName}
                        {i.setLabel && (
                          <span className="text-[#888]"> ({i.setLabel})</span>
                        )}
                      </td>
                      <td className={td}>{i.qty}</td>
                      <td className={td}>{yen(i.unitCost)}</td>
                      <td className={td}>
                        {draft ? (
                          <input
                            className={`${input} w-20`}
                            type="number"
                            min={i.qtyReceived ?? 0}
                            max={i.qty}
                            step={1}
                            aria-label={`${i.productName} cumulative received quantity`}
                            inputMode="numeric"
                            value={draft[i.id]}
                            onChange={(e) =>
                              setReceiving({
                                ...receiving,
                                [po.id]: { ...draft, [i.id]: e.target.value },
                              })
                            }
                          />
                        ) : (
                          (i.qtyReceived ?? "—")
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!closed && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {supplier?.email ? (
                    <a
                      className={`${btnGhost} inline-flex items-center`}
                      href={`mailto:${supplier.email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`}
                    >{a("Open email")}</a>
                  ) : (
                    <span className="text-[12px] text-[#c00]">{a("No supplier email")}</span>
                  )}
                  <button
                    className={btnGhost}
                    onClick={() =>
                      navigator.clipboard
                        .writeText(`${mail.subject}\n\n${mail.body}`)
                        .then(() => showToast(a("Copied"), "success"))
                    }
                  >{a("Copy text")}</button>
                  {po.status === "draft" && (
                    <button
                      className={btn}
                      onClick={() => setStatus(po, "sent")}
                    >{a("Mark sent")}</button>
                  )}
                  {po.status === "sent" && (
                    <button
                      className={btnGhost}
                      onClick={() => setStatus(po, "accepted")}
                    >{a("Mark accepted")}</button>
                  )}
                  <input
                    className={`${input} w-40`}
                    placeholder={a("Tracking no.")}
                    value={tracking[po.id] ?? po.trackingNo}
                    onChange={(e) =>
                      setTracking({ ...tracking, [po.id]: e.target.value })
                    }
                    onBlur={async () => {
                      if (
                        tracking[po.id] === undefined ||
                        tracking[po.id] === po.trackingNo
                      )
                        return;
                      const { error } = await supply.updatePurchaseOrder(
                        po.id,
                        { trackingNo: tracking[po.id] },
                      );
                      report(error, a("Tracking saved"));
                    }}
                  />
                  {draft ? (
                    <>
                      <button className={btn} onClick={() => receive(po)}>{a("Confirm receipt")}</button>
                      <button
                        className={btnGhost}
                        onClick={() => setReceiving((r) => without(r, po.id))}
                      >{a("Cancel")}</button>
                    </>
                  ) : (
                    <button
                      disabled={po.status === "draft"}
                      className={btnGhost}
                      onClick={() =>
                        setReceiving({
                          ...receiving,
                          [po.id]: Object.fromEntries(
                            po.items.map((i) => [i.id, String(i.qty)]),
                          ),
                        })
                      }
                    >{a("Receive goods")}</button>
                  )}
                  <button
                    className="ml-auto text-[12px] text-[#c00] underline"
                    onClick={() =>
                      confirm(a("Cancel this purchase order?")) &&
                      setStatus(po, "cancelled")
                    }
                  >{a("Cancel PO")}</button>
                </div>
              )}
            </article>
          );
        })}
        {visiblePos.length === 0 && (
          <p className="text-[13px] text-[#888]">{a("No purchase orders.")}</p>
        )}
      </section>
    </div>
  );
}

// ── Monthly settlement ──────────────────────────────────────────────────────

function SettlementTab({
  pos,
  suppliers,
}: {
  pos: PurchaseOrder[];
  suppliers: Supplier[];
}) {
 const {a} = useAdminLanguage();

  // Default to last month — the one being closed
  const [month, setMonth] = useState(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return d
      .toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" })
      .slice(0, 7);
  });
  const rows = buildSettlement(month, pos, suppliers);
  const grand = rows.reduce((s, r) => s + r.total, 0);

  const summaryCsv = () =>
    download(
      `welmes-settlement-${month}.csv`,
      toCsv([
        [
          a("Supplier"),
          a("Invoice no."),
          a("POs"),
          a("Subtotal (excl. tax)"),
          a("Consumption tax 10%"),
          a("Total"),
        ],
        ...rows.map((r) => [
          r.supplier.name,
          r.supplier.invoiceNo,
          r.poCount,
          r.subtotal,
          r.tax,
          r.total,
        ]),
      ]),
    );

  const transferCsv = () =>
    download(
      `welmes-transfers-${month}.csv`,
      toCsv([
        [
          "銀行名",
          "支店名",
          "口座種別",
          "口座番号",
          "口座名義",
          "振込金額",
          "仕入先",
        ],
        ...rows.map((r) => [
          r.supplier.bankName,
          r.supplier.bankBranch,
          r.supplier.accountType,
          r.supplier.accountNumber,
          r.supplier.accountHolder,
          r.total,
          r.supplier.name,
        ]),
      ]),
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="month"
          className={input}
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
        <span className="text-[13px] text-[#777]">{a("Goods received this month (JST) · paid end of next month")}</span>
        <div className="ml-auto flex gap-2">
          <button
            className={btnGhost}
            disabled={!rows.length}
            onClick={summaryCsv}
          >{a("Summary CSV")}</button>
          <button className={btn} disabled={!rows.length} onClick={transferCsv}>{a("Bank transfer CSV")}</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-sm border border-[#e5e5e5] bg-white">
        <table className="w-full tabular-nums">
          <thead className="border-b border-[#e5e5e5]">
            <tr>
              <th className={th}>{a("Supplier")}</th>
              <th className={th}>{a("POs")}</th>
              <th className={th}>{a("Subtotal")}</th>
              <th className={th}>{a("Tax 10%")}</th>
              <th className={th}>{a("Total")}</th>
              <th className={th}>{a("Pay to")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.supplier.id} className="border-b border-[#f0f0f0]">
                <td className={td}>
                  {r.supplier.name}
                  {!r.supplier.invoiceNo && (
                    <div className="text-[11px] text-[#c00]">{a("No invoice number — tax credit at risk")}</div>
                  )}
                </td>
                <td className={td}>{r.poCount}</td>
                <td className={td}>{yen(r.subtotal)}</td>
                <td className={td}>{yen(r.tax)}</td>
                <td className={`${td} font-semibold`}>{yen(r.total)}</td>
                <td className={td}>
                  {r.supplier.accountNumber ? (
                    `${r.supplier.bankName} ${r.supplier.bankBranch} ${r.supplier.accountType} ${r.supplier.accountNumber} ${r.supplier.accountHolder}`
                  ) : (
                    <span className="text-[#c00]">{a("No bank details")}</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className={`${td} text-[#888]`} colSpan={6}>{a("No goods received from suppliers in")}{month}.
                </td>
              </tr>
            ) : (
              <tr>
                <td className={`${td} font-semibold`} colSpan={4}>{a("Total transfers")}</td>
                <td className={`${td} font-semibold`} colSpan={2}>
                  {yen(grand)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
