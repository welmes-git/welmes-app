import SmilyPricingControls from '../components/admin/SmilyPricingControls';
import {smilyRule} from '../lib/smilyPricing';
import BuyerSupportInbox from '../components/admin/BuyerSupportInbox';
import { buyerSupportEnabled, supportRequest } from '../lib/buyerSupport';
import {useAdminLanguage} from '../context/AdminLanguageContext';
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../store/useStore";
import type { Order, SetOption, Member, Product } from "../store/useStore";
import { useCurrency } from "../context/CurrencyContext";
import { brands } from "../data/products";
import { supabase } from "../lib/supabase";
import { categoryMenuColumns } from "../config/categoryMenu";
import enLabels from "../locales/en/translation.json";
import {
  Search,
  Eye,
  Check,
  X,
  Pencil,
  Trash2,
  Plus,
  X as XIcon,
  Upload,
  ImageIcon,
  MessageCircle,
  Send,
  Loader2,
  Download,
  ArrowLeft,
} from "lucide-react";
import * as db from "../lib/db";
import MemberMailFailures from "../components/admin/MemberMailFailures";
import WirePayments from "../components/admin/WirePayments";
import type { SupportRoom, SupportMessage } from "../lib/db";
import AdminShell from "../components/admin/AdminShell";
import ExecutiveOverview from "../components/admin/ExecutiveOverview";
import { useConsoleSnapshot, useConsolePage } from "../hooks/useAdminConsole";
import {
  adminSection,
  ORDER_LABELS,
  PAYMENT_LABELS,
  MEMBER_LABELS,
  jpy,
  downloadConsoleCsv,
} from "../lib/adminConsole";
import type { AdminSection } from "../lib/adminConsole";
import MemberInformationRequest from '../components/admin/MemberInformationRequest';
import BusinessCertificatePreview from "../components/admin/BusinessCertificatePreview";
import AdminModal from "../components/admin/AdminModal";
import OrderReview from "../components/admin/OrderReview";
import MemberAccessControl from '../components/admin/MemberAccessControl';
import CatalogGrowth from "../components/admin/CatalogGrowth";
import TrafficAnalytics from "../components/admin/TrafficAnalytics";
import NameReviewPanel from "../components/NameReviewPanel";
import AdminPager from "../components/AdminPager";
import {
  useAdminProductPage,
  useCatalogFacets,
  useDebounced,
} from "../hooks/useCatalog";
import { ADMIN_PAGE_SIZE } from "../lib/catalogQuery";
import type { AdminProductQuery } from "../lib/catalogQuery";
import type { ProductNameStatus } from "../store/useStore";
import AffiliateCenter from "../components/admin/AffiliateCenter";

type AdminTab = AdminSection;
type MemberStatus =
  | "all"
  | "pending"
  | "approved"
  | "rejected"
  | "suspended"
  | "submitted"
  | "draft"
  | "changes_requested";

/** Supplier (Superdelivery) change badges — populated by scripts/sd-monitor.mjs */
const CHANGE_META: Record<
  db.SdProductChange["changeType"],
  { label: string; className: string }
> = {
  price_up: { label: "Price ↑", className: "bg-orange-100 text-orange-700" },
  price_down: { label: "Price ↓", className: "bg-blue-100 text-blue-700" },
  sold_out: { label: "Sold out", className: "bg-red-100 text-red-700" },
  restock: { label: "Restock", className: "bg-green-100 text-green-700" },
  not_trading: { label: "Not trading", className: "bg-gray-200 text-gray-600" },
  missing: { label: "Missing", className: "bg-gray-200 text-gray-600" },
};

/** English-name review status badges (Task 7). */
const NAME_STATUS_META: Record<
  ProductNameStatus,
  { label: string; className: string }
> = {
  pending: { label: "Name: pending", className: "bg-gray-100 text-gray-600" },
  auto_approved: {
    label: "Name: auto",
    className: "bg-green-100 text-green-700",
  },
  review_required: {
    label: "Name: review",
    className: "bg-yellow-100 text-yellow-700",
  },
  human_approved: {
    label: "Name: approved",
    className: "bg-green-100 text-green-700",
  },
  failed: { label: "Name: failed", className: "bg-red-100 text-red-700" },
};

// Same 19-group taxonomy as the storefront's category mega menu (src/config/categoryMenu.ts),
// so a product registered here can actually be found under the nav the customer sees.
// This admin screen is English-only, so labels come straight from the en locale file
// rather than the live i18n instance.
const enCategoryLabels = enLabels.categoryMenu as Record<string, string>;
const PRODUCT_CATEGORIES = categoryMenuColumns.flat().map((group) => ({
  key: group.key,
  label: enCategoryLabels[group.key] ?? group.key,
  subs: group.subs.map((sub) => ({
    key: sub.key,
    label: enCategoryLabels[sub.key] ?? sub.key,
  })),
}));

export default function AdminDashboard() {
 const {a,locale} = useAdminLanguage();

  const navigate = useNavigate();
  const {
    authLoading,
    isAuthenticated,
    isAdmin,
    currentUser,
    approveMember: approveMemberAction,
    rejectMember: rejectMemberAction,
    addProduct,
    updateProduct,
    deleteProduct,
    bulkUpdateProductStatus,
    updateOrderStatus,
    updateOrderShipping,
    loadMembers,
    invalidateCatalog,
    showToast,
  } = useStore();

  const { formatPrice } = useCurrency();
  const [params, setParams] = useSearchParams();
  const activeTab = adminSection(params.get("tab"));
  const setActiveTab = (tab: AdminTab) => setParams({ tab });
  const [revision, setRevision] = useState(0);
  const [days, setDays] = useState(30);
  const [memberPage, setMemberPage] = useState(1);
  const [orderPage, setOrderPage] = useState(1);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFrom,setOrderFrom]=useState("");
  const [orderTo,setOrderTo]=useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [viewOrder, setViewOrder] = useState<Order | null>(null);
  const [orderActionBusy, setOrderActionBusy] = useState<string | null>(null);
  const [productSaving, setProductSaving] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [memberFilter, setMemberFilter] = useState<MemberStatus>("all");
  const [memberSearch, setMemberSearch] = useState("");
  const [viewMember, setViewMember] = useState<Member | null>(null);
  const [memberActionBusy, setMemberActionBusy] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [productChanges, setProductChanges] = useState<db.SdProductChange[]>(
    [],
  );
  const [changeFilter, setChangeFilter] = useState<"all" | "changed">("all");
  const [nameReviewFilter, setNameReviewFilter] = useState<
    "all" | ProductNameStatus
  >("all");
  const [selectedProducts, setSelectedProducts] = useState<number[]>([]);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<number | null>(null);
  // Full detail loaded before opening an editor; list rows omit long descriptions.
  const [editingRow, setEditingRow] = useState<Product | null>(null);
  const editRequest = useRef(0);
  const [productOpening, setProductOpening] = useState<number | null>(null);
  useEffect(() => () => { editRequest.current++; }, []);
  const [productPage, setProductPage] = useState(1);
  const [selectingAllProducts, setSelectingAllProducts] = useState(false);

  const enabled = !authLoading && isAuthenticated && isAdmin;
  const consoleState = useConsoleSnapshot(enabled, days, revision);
  const [supportUnreadCount,setSupportUnreadCount]=useState<number|null>(null);
  useEffect(()=>{
    if(!enabled || !buyerSupportEnabled)return;
    let active=true;
    const refresh=async()=>{try{const snapshot=await supportRequest('?admin=1');if(active)setSupportUnreadCount(snapshot.metrics?.unread || 0);}catch{/* Keep the last confirmed count until the next successful request. */}};
    void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},15000);
    return()=>{active=false;clearInterval(timer);};
  },[enabled,revision]);
  const memberPageData = useConsolePage(
    enabled && activeTab === "members",
    "members",
    memberPage,
    memberFilter,
    useDebounced(memberSearch.trim(), 300),
    revision,
  );
  const orderPageData = useConsolePage(
    enabled && activeTab === "orders",
    "orders",
    orderPage,
    orderFilter,
    useDebounced(orderSearch.trim(), 300),
    revision, orderFrom, orderTo,
  );
  useEffect(() => {
    if (
      enabled &&
      activeTab === "orders" &&
      !orderPageData.loading &&
      !orderPageData.error
    )
      useStore.setState({ orders: orderPageData.orders });
  }, [enabled, activeTab, orderPageData]);
  const members = memberPageData.members;
  const orders = orderPageData.orders;
  const refreshOperations = () => {
    setRevision((v) => v + 1);
    invalidateCatalog();
  };
  const approveMember = async (id: string) => {
    setMemberActionBusy(true);
    try {
      const result = await approveMemberAction(id);
      if (!result.error) refreshOperations();
      return result;
    } finally {
      setMemberActionBusy(false);
    }
  };
  const rejectMember = async (id: string) => {
    setMemberActionBusy(true);
    try {
      const result = await rejectMemberAction(id);
      if (!result.error) refreshOperations();
      return result;
    } finally {
      setMemberActionBusy(false);
    }
  };
  useEffect(() => {
    const filter = params.get("filter") || "all";
    const search = params.get("search") || "";
    queueMicrotask(() => {
      if (activeTab === "members") {
        setMemberFilter(
          Object.keys(MEMBER_LABELS).includes(filter)
            ? (filter as MemberStatus)
            : "all",
        );
        setMemberSearch(search);
        setMemberPage(1);
      }
      if (activeTab === "orders") {
        setOrderFilter(
          [
            "all",
            "pending",
            "processing",
            "shipped",
            "completed",
            "cancelled",
            "paid",
            "unpaid",
            "failed",
            "refunded",
            "shipping",
            "wire",
            "overdue_wire",
          ].includes(filter)
            ? filter
            : "all",
        );
        setOrderSearch(search);
        setOrderPage(1);
      }
      if (activeTab === "products" && filter === "changed")
        setChangeFilter("changed");
    });
  }, [params, activeTab]);
  const navigateTask = (tab: AdminTab, filter = "all") => {
    const next: Record<string, string> = { tab };
    if (filter.startsWith("search:")) next.search = filter.slice(7);
    else if (filter !== "all") next.filter = filter;
    setParams(next);
  };
  const changeOrderStatus = async (order: Order, status: Order["status"]) => {
    if (status === order.status || orderActionBusy) return;
    if (
      ["processing", "shipped", "completed"].includes(status) &&
      (order.paymentStatus !== "paid" || order.paymentReviewRequired || ["open","lost"].includes(order.disputeStatus || ""))
    ) {
      showToast(a("결제 완료 주문만 배송 처리할 수 있습니다."), "error");
      return;
    }
    if (
      !confirm(
        a("{0} 주문을 “{1}” 상태로 변경할까요?", order.id, a(ORDER_LABELS[status])),
      )
    )
      return;
    setOrderActionBusy(order.id);
    try {
      await updateOrderStatus(order.id, status);
      refreshOperations();
      showToast(a("주문 상태를 저장했습니다."), "success");
    } catch (error) {
      const message = String((error as { message?: string }).message || error);
      showToast(
        message.includes("PAID_ORDER_REQUIRES_REFUND")
          ? a("결제된 주문은 환불 검토 후 취소해야 합니다.")
          : message.includes("ORDER_CHANGED")
            ? a("주문이 변경됐습니다. 새로고침 후 다시 확인해 주세요.")
            : a("저장에 실패했습니다. 주문 상태를 다시 확인해 주세요."),
        "error",
      );
    } finally {
      setOrderActionBusy(null);
    }
  };
  // Per-set unit wholesale prices (UI-only; wholesalePrice in SetOption stores the set total)
  const [setUnitPrices, setSetUnitPrices] = useState<number[]>([]);

  // Product form
  const [productForm, setProductForm] = useState({
    nameEn: "",
    name: "",
    brand: brands[0],
    category: PRODUCT_CATEGORIES[0].label,
    subcategory: PRODUCT_CATEGORIES[0].subs[0]?.label ?? "",
    originalPrice: 0,
    wholesalePrice: 0,
    stock: null as number | null,
    description: "",
    tags: "",
    status: "inactive" as "active" | "inactive",
    setOptions: [] as SetOption[],
    image: "",
    images: [] as string[],
    sdDealerId: "",
    sdDealerName: "",
  });

  // Supplier change log (sd-monitor.mjs) for the products tab badges
  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    db.fetchUnacknowledgedChanges().then((rows) => {
      if (mounted) setProductChanges(rows);
    });
    return () => {
      mounted = false;
    };
  }, [enabled, revision]);

  // Unacknowledged supplier changes grouped by product id
  const changesByProduct = useMemo(() => {
    const map = new Map<number, db.SdProductChange[]>();
    for (const c of productChanges) {
      const list = map.get(c.productId) ?? [];
      list.push(c);
      map.set(c.productId, list);
    }
    return map;
  }, [productChanges]);

  // Products tab: searched, filtered and paged in the database
  // (admin_product_page). The stat cards use head-only counts.
  const debouncedProductSearch = useDebounced(productSearch.trim(), 300);
  const productFilters = useMemo<AdminProductQuery>(
    () => ({
      search: debouncedProductSearch || undefined,
      nameStatus: nameReviewFilter === "all" ? null : nameReviewFilter,
      ids: changeFilter === "changed" ? [...changesByProduct.keys()] : null,
    }),
    [debouncedProductSearch, nameReviewFilter, changeFilter, changesByProduct],
  );
  useEffect(() => {
    queueMicrotask(() => setProductPage(1));
  }, [productFilters]);
  const productQuery = useMemo(
    () =>
      enabled && activeTab === "products"
        ? {
            ...productFilters,
            limit: ADMIN_PAGE_SIZE,
            offset: (productPage - 1) * ADMIN_PAGE_SIZE,
          }
        : null,
    [enabled, activeTab, productFilters, productPage],
  );
  const {
    data: productPageData,
    loading: productsLoading,
    error: productsError,
  } = useAdminProductPage(productQuery, { keepPrevious: true });
  const { data: catalogFacets } = useCatalogFacets();

  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploadingImages, setUploadingImages] = useState(false);

  // Support Chat state
  const [supportRooms, setSupportRooms] = useState<SupportRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<SupportRoom | null>(null);
  const [chatMessages, setChatMessages] = useState<SupportMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [supportError, setSupportError] = useState("");
  const [supportLoading, setSupportLoading] = useState(false);
  const [roomSearch, setRoomSearch] = useState("");
  const [roomFilter, setRoomFilter] = useState("all");
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || activeTab !== "support" || buyerSupportEnabled) return;
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) {
        setSupportLoading(true);
        setSupportError("");
      }
    });
    db.fetchAllRooms(true)
      .then((rooms) => {
        if (!mounted) return;
        setSupportRooms(rooms);
        setSupportLoading(false);
      })
      .catch(() => {
        if (mounted) {
          setSupportError("문의 목록 조회에 실패했습니다. 다시 조회해 주세요.");
          setSupportLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeTab, enabled, revision]);

  useEffect(() => {
    if (!activeRoom) return;
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) {
        setChatMessages([]);
        setSupportError("");
      }
    });
    db.fetchMessages(activeRoom.id, true)
      .then((rows) => {
        if (mounted)
          setChatMessages((prev) => [
            ...rows,
            ...prev.filter(
              (m) =>
                m.roomId === activeRoom.id && !rows.some((r) => r.id === m.id),
            ),
          ]);
      })
      .catch(() => {
        if (mounted)
          setSupportError(
            "대화 조회에 실패했습니다. 다른 문의를 선택하거나 새로고침해 주세요.",
          );
      });
    db.markRoomRead(activeRoom.id).then(({ error }) => {
      if (!error && mounted)
        setSupportRooms((prev) =>
          prev.map((r) =>
            r.id === activeRoom.id ? { ...r, unreadAdmin: 0 } : r,
          ),
        );
    });

    const channel = supabase
      .channel(`admin:room:${activeRoom.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `room_id=eq.${activeRoom.id}`,
        },
        (payload) => {
          const r = payload.new as Record<string, unknown>;
          const msg: SupportMessage = {
            id: r.id as string,
            roomId: r.room_id as string,
            senderId: r.sender_id as string,
            senderName: (r.sender_name as string) || "",
            role: r.role as "member" | "admin",
            content: r.content as string,
            createdAt: r.created_at as string,
          };
          setChatMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
          );
        },
      )
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [activeRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleAdminSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeRoom || !currentUser || chatSending) return;
    setChatSending(true);
    const content = chatInput.trim();
    try {
      const saved = await db.sendMessage(
        activeRoom.id,
        currentUser.authId ?? currentUser.id,
        a("WELMES Support"),
        "admin",
        content,
      );
      if (!saved) throw new Error("SEND_FAILED");
      setChatMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev, saved],
      );
      setChatInput("");
      refreshOperations();
      setSupportRooms((prev) =>
        prev.map((r) =>
          r.id === activeRoom.id
            ? { ...r, lastMessage: content, lastMessageAt: saved.createdAt }
            : r,
        ),
      );
    } catch {
      showToast(
        a("답변을 저장하지 못했습니다. 입력 내용을 유지했습니다."),
        "error",
      );
    } finally {
      setChatSending(false);
    }
  };

  // Shipping modal state
  const [shippingModal, setShippingModal] = useState<{
    orderId: string;
  } | null>(null);
  const [shippingForm, setShippingForm] = useState({
    carrier: "EMS",
    trackingNumber: "",
  });
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadFiles = useCallback(async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (fileArr.length === 0) return;
    setUploadingImages(true);
    const uploaded: string[] = [];
    for (const file of fileArr) {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage
        .from("product-images")
        .upload(path, file);
      if (error) {
        console.error("Upload error:", error.message);
        continue;
      }
      const { data } = supabase.storage
        .from("product-images")
        .getPublicUrl(path);
      uploaded.push(data.publicUrl);
    }
    setProductForm((f) => ({ ...f, images: [...f.images, ...uploaded] }));
    setUploadingImages(false);
  }, []);

  const autoGenerateSets = () => {
    const u = productForm.wholesalePrice;
    const o = productForm.originalPrice;
    if (!u || !o) {
      showToast(a("Enter unit prices first"), "error");
      return;
    }
    const u2 = Math.round(u * 0.97);
    const u3 = Math.round(u * 0.94);
    setSetUnitPrices([u, u2, u3]);
    setProductForm((f) => ({
      ...f,
      setOptions: [
        {
          id: "S1",
          description: "Single Unit",
          unitsPerSet: 1,
          wholesalePrice: u,
          originalPrice: o,
        },
        {
          id: "S2",
          description: "Box of 12 Units",
          unitsPerSet: 12,
          wholesalePrice: u2 * 12,
          originalPrice: o * 12,
        },
        {
          id: "S3",
          description: "Case of 24 Units",
          unitsPerSet: 24,
          wholesalePrice: u3 * 24,
          originalPrice: o * 24,
        },
      ],
    }));
  };

  const updateSetField = (
    idx: number,
    field: "id" | "description",
    value: string,
  ) => {
    setProductForm((f) => ({
      ...f,
      setOptions: f.setOptions.map((s, i) =>
        i === idx ? { ...s, [field]: value } : s,
      ),
    }));
  };

  // When unit price changes → recalc set total
  const updateSetUnitPrice = (idx: number, unitPrice: number) => {
    setSetUnitPrices((prev) => prev.map((p, i) => (i === idx ? unitPrice : p)));
    const units = productForm.setOptions[idx]?.unitsPerSet ?? 1;
    setProductForm((f) => ({
      ...f,
      setOptions: f.setOptions.map((s, i) =>
        i === idx ? { ...s, wholesalePrice: unitPrice * units } : s,
      ),
    }));
  };

  // When units change → keep unit price, recalc set total
  const updateSetUnits = (idx: number, units: number) => {
    const unitPrice = setUnitPrices[idx] ?? productForm.wholesalePrice;
    const o = productForm.originalPrice;
    setProductForm((f) => ({
      ...f,
      setOptions: f.setOptions.map((s, i) =>
        i === idx
          ? {
              ...s,
              unitsPerSet: units,
              wholesalePrice: unitPrice * units,
              originalPrice: o * units,
            }
          : s,
      ),
    }));
  };

  const updateSetRefPrice = (idx: number, value: number) => {
    setProductForm((f) => ({
      ...f,
      setOptions: f.setOptions.map((s, i) =>
        i === idx ? { ...s, originalPrice: value } : s,
      ),
    }));
  };

  const addSetOption = () => {
    const nextId = `S${productForm.setOptions.length + 1}`;
    const u = productForm.wholesalePrice;
    const o = productForm.originalPrice;
    setSetUnitPrices((r) => [...r, u]);
    setProductForm((f) => ({
      ...f,
      setOptions: [
        ...f.setOptions,
        {
          id: nextId,
          description: "",
          unitsPerSet: 1,
          wholesalePrice: u,
          originalPrice: o,
        },
      ],
    }));
  };

  const removeSetOption = (idx: number) => {
    setSetUnitPrices((r) => r.filter((_, i) => i !== idx));
    setProductForm((f) => ({
      ...f,
      setOptions: f.setOptions.filter((_, i) => i !== idx),
    }));
  };

  useEffect(() => {
    if (authLoading) return;
    if (authLoading || !isAuthenticated || !isAdmin) {
      navigate("/login");
    }
  }, [authLoading, isAuthenticated, isAdmin, navigate]);

  if (authLoading || !isAuthenticated || !isAdmin) {
    return null;
  }

  // Brand suggestions = hardcoded demo brands + every brand already stored in
  // products (Supabase `brand` is free text, so imported products can carry
  // brands that aren't in the demo list). The brand field itself is a free
  // text input with this datalist — a select would silently reset imported
  // brands to brands[0] ('SK-II') when the value isn't in the option list.
  const brandSuggestionSet = new Set<string>(brands);
  for (const [b] of catalogFacets?.brands ?? []) brandSuggestionSet.add(b);
  const brandSuggestions = [...brandSuggestionSet].sort();

  const filteredMembers = members;

  // Current page of products (the filters above are applied server-side,
  // with the storefront search normaliser, so "Bioré" ↔ "biore" still match).
  const filteredProducts = productPageData?.items ?? [];
  const filteredTotal = productPageData?.total ?? 0;

  const handleAckChanges = async (productId: number) => {
    const { error } = await db.acknowledgeProductChanges(productId);
    if (error) {
      showToast(a("Update failed: {0}", error.message), "error");
      return;
    }
    setProductChanges((prev) => prev.filter((c) => c.productId !== productId));
    showToast(a("Supplier changes marked as reviewed"), "success");
  };

  // ── Multi-select bulk status change ─────────────────────────────
  const toggleSelectProduct = (id: number) =>
    setSelectedProducts((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );

  const allFilteredSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((p) => selectedProducts.includes(p.id));

  // Header checkbox: this page only. "Select all N matching" covers every page.
  const toggleSelectAllProducts = () => {
    const pageIds = filteredProducts.map((p) => p.id);
    setSelectedProducts((prev) =>
      allFilteredSelected
        ? prev.filter((id) => !pageIds.includes(id))
        : [...new Set([...prev, ...pageIds])],
    );
  };

  const selectAllMatchingProducts = async () => {
    setSelectingAllProducts(true);
    try {
      setSelectedProducts(await db.fetchAdminProductIds(productFilters));
    } catch (e) {
      showToast(
        a("Could not select products: {0}", e instanceof Error ? e.message : String(e)),
        "error",
      );
    } finally {
      setSelectingAllProducts(false);
    }
  };

  const handleBulkStatus = async (status: "active" | "inactive") => {
    if (bulkBusy || !selectedProducts.length) return;
    if (
      !confirm(
        a("{0}개 상품의 상태를 {1}으로 변경할까요?", selectedProducts.length, status === "active" ? "활성" : "비활성"),
      )
    )
      return;
    setBulkBusy(true);
    try {
      const result = await bulkUpdateProductStatus(selectedProducts, status);
      if (result && "error" in result && result.error) {
        showToast(a("Update failed: {0}", result.error.message), "error");
        return;
      }
      showToast(
        a("{0}개 상품을 {1} 상태로 변경했습니다.", selectedProducts.length, a(status==='active'?'활성':'비활성')),
        "success",
      );
      setSelectedProducts([]);
      refreshOperations();
    } catch {
      showToast(a("일괄 변경에 실패했습니다."), "error");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleAddProduct = () => {
    editRequest.current++;
    setProductOpening(null);
    setEditingProduct(null);
    setEditingRow(null);
    setSetUnitPrices([]);
    setProductForm({
      nameEn: "",
      name: "",
      brand: brands[0],
      category: PRODUCT_CATEGORIES[0].label,
      subcategory: PRODUCT_CATEGORIES[0].subs[0]?.label ?? "",
      originalPrice: 0,
      wholesalePrice: 0,
      stock: null,
      description: "",
      tags: "",
      status: "inactive",
      setOptions: [],
      image: "",
      images: [],
      sdDealerId: "",
      sdDealerName: "",
    });
    setImageUrlInput("");
    setShowProductModal(true);
  };

  const handleEditProduct = async (summary: Product) => {
    const request = ++editRequest.current;
    setProductOpening(summary.id);
    let product: Product;
    try {
      product = await db.fetchAdminProductDetail(summary.id);
    } catch {
      if (request === editRequest.current) {
        setProductOpening(null);
        showToast(a("Failed to load data"), "error");
      }
      return;
    }
    if (request !== editRequest.current) return;
    setProductOpening(null);
    setEditingProduct(product.id);
    setEditingRow(product);
    const opts = product.setOptions ? [...product.setOptions] : [];
    const u = product.wholesalePrice;
    setSetUnitPrices(
      opts.map((s) =>
        s.unitsPerSet > 0 ? Math.round(s.wholesalePrice / s.unitsPerSet) : u,
      ),
    );
    setProductForm({
      nameEn: product.nameEn,
      name: product.name,
      brand: product.brand,
      // Fall back to the first group/sub if this product's stored value
      // doesn't match any current label (e.g. an old free-text category
      // from before this taxonomy existed).
      category: PRODUCT_CATEGORIES.some((c) => c.label === product.category)
        ? product.category
        : PRODUCT_CATEGORIES[0].label,
      subcategory: product.subcategory ?? "",
      originalPrice: product.originalPrice,
      wholesalePrice: product.wholesalePrice,
      stock: product.stock,
      description: product.description,
      tags: product.tags.join(", "),
      status: product.status,
      setOptions: opts,
      image: product.image || "",
      images:
        product.images && product.images.length > 0
          ? product.images
          : product.image
            ? [product.image]
            : [],
      sdDealerId: product.sdDealerId ?? "",
      sdDealerName: product.sdDealerName ?? "",
    });
    setImageUrlInput("");
    setShowProductModal(true);
  };

  const handleSaveProduct = async () => {
    if (productSaving) return;
    if (!productForm.nameEn) {
      showToast(a("English product name is required"), "error");
      return;
    }

    if (
      (productForm.stock !== null && (!Number.isInteger(productForm.stock) || productForm.stock < 0)) ||
      productForm.wholesalePrice < 0 ||
      productForm.originalPrice < 0
    ) {
      showToast(a("재고와 가격을 확인해 주세요."), "error");
      return;
    }
    if (
      productForm.setOptions.some(
        (o) =>
          !o.id ||
          !Number.isInteger(o.unitsPerSet) ||
          o.unitsPerSet < 1 ||
          !Number.isFinite(o.wholesalePrice) ||
          o.wholesalePrice <= 0,
      )
    ) {
      showToast(a("세트 ID·수량·가격을 확인해 주세요."), "error");
      return;
    }
    if (
      new Set(productForm.setOptions.map((o) => o.id)).size !==
      productForm.setOptions.length
    ) {
      showToast(a("세트 ID가 중복되어 있습니다."), "error");
      return;
    }
    setProductSaving(true);
    try {
      const discount =
        productForm.originalPrice > 0
          ? Math.round(
              ((productForm.originalPrice - productForm.wholesalePrice) /
                productForm.originalPrice) *
                100,
            )
          : 0;

      const productData = {
        nameEn: productForm.nameEn,
        name: productForm.name.trim() || productForm.nameEn,
        brand: productForm.brand,
        category: productForm.category,
        subcategory: productForm.subcategory || undefined,
        image: productForm.images[0] || productForm.image || "",
        images: productForm.images,
        originalPrice: productForm.originalPrice,
        wholesalePrice: productForm.wholesalePrice,
        discount,
        tags: productForm.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        description: productForm.description,
        stock: productForm.stock,
        status: productForm.status,
        setOptions:
          productForm.setOptions.length > 0
            ? productForm.setOptions
            : undefined,
        sdDealerId: productForm.sdDealerId.trim(),
        sdDealerName: productForm.sdDealerName.trim(),
      };

      if (editingProduct) {
        const updates:Partial<Product>={...productData};
        if (editingRow?.id===editingProduct) {
          if (productForm.stock===editingRow.stock) delete updates.stock;
          if (JSON.stringify(productForm.setOptions)===JSON.stringify(editingRow.setOptions??[])) delete updates.setOptions;
          if (productForm.wholesalePrice===editingRow.wholesalePrice && productForm.originalPrice===editingRow.originalPrice) {
            delete updates.wholesalePrice;delete updates.originalPrice;delete updates.discount;
          }
        }
        const result = await updateProduct(editingProduct, updates);
        if (result && "error" in result && result.error) {
          showToast(a("Update failed: {0}", result.error.message), "error");
          return;
        }
        showToast(a("Product updated"), "success");
      } else {
        const created = await addProduct({...productData,rating:0,reviews:0});
        if (!created) {
          showToast(
            a("Failed to add product. Check console for details."),
            "error",
          );
          return;
        }
        showToast(a("Product added"), "success");
      }
      setShowProductModal(false);
      refreshOperations();
    } catch {
      showToast(a("상품 저장에 실패했습니다. 입력 내용을 유지했습니다."), "error");
    } finally {
      setProductSaving(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (confirm(a("Are you sure you want to delete this product?"))) {
      try {
        await deleteProduct(id);
        refreshOperations();
        showToast(a("상품을 삭제했습니다."), "success");
      } catch {
        showToast(a("상품 삭제에 실패했습니다."), "error");
      }
    }
  };

  const statusColors = {
    pending: "bg-yellow-100 text-yellow-700",
    approved: "bg-green-100 text-green-700",
    rejected: "bg-red-100 text-red-700",
    suspended: "bg-amber-100 text-amber-800",
  };

  const orderStatusColors = {
    pending: "bg-yellow-100 text-yellow-700",
    processing: "bg-blue-100 text-blue-700",
    shipped: "bg-purple-100 text-purple-700",
    completed: "bg-green-100 text-green-700",
    cancelled: "bg-red-100 text-red-700",
  };

  return (
    <AdminShell
      active={activeTab}
      onNavigate={setActiveTab}
      onRefresh={refreshOperations}
      refreshing={consoleState.loading}
      updatedAt={consoleState.data?.generated_at}
      notice={consoleState.data?.queues.reviews}
      supportNotice={supportUnreadCount ?? consoleState.data?.queues.support}
    >
      {activeTab === "dashboard" && (
        <ExecutiveOverview
          data={consoleState.data}
          loading={consoleState.loading}
          error={consoleState.error}
          days={days}
          onDays={setDays}
          onNavigate={navigateTask}
          onRetry={refreshOperations}
        />
      )}
      {activeTab === "affiliates" && <AffiliateCenter />}
      {/* Members */}
      {activeTab === "members" && (
        <div>
          {/* Filters */}
          <div className="bg-white rounded-sm border border-line p-4 mb-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#77776F]"
              />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => {
                  setMemberSearch(e.target.value);
                  setMemberPage(1);
                }}
                placeholder={a("회사명, 이메일, 사업자번호, 국가 검색")}
                aria-label={a("바이어 검색")}
                className="w-full h-10 pl-9 pr-4 border border-[#e5e5e5] rounded-lg text-[13px] focus:outline-none focus:border-[#333]"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  "all",
                  "submitted",
                  "draft",
                  "changes_requested",
                  "approved",
                  "rejected",
                  "suspended",
                ] as const
              ).map((status) => (
                <button
                  key={status}
                  onClick={() => {
                    setMemberFilter(status);
                    setMemberPage(1);
                  }}
                  className={`px-3 py-2 rounded-lg text-[12px] font-medium capitalize ${
                    memberFilter === status
                      ? "bg-[#333] text-white"
                      : "bg-[#FAFAF8] text-[#666] hover:bg-[#eee]"
                  }`}
                >
                  {a(MEMBER_LABELS[status])}
                </button>
              ))}
            </div>
          </div>

          <MemberMailFailures />
          <div className="mb-4 flex justify-between items-center text-xs text-ink-500">
            <span>{a("조건에 맞는 바이어")}{" "}
              {memberPageData.loading || memberPageData.error
                ? "—"
                : memberPageData.total.toLocaleString()}{a("개사")}</span>
            <button
              className="flex items-center gap-2 underline"
              disabled={memberPageData.loading || !!memberPageData.error}
              onClick={() =>
                downloadConsoleCsv(
                  "welmes-buyers-page.csv",
                  [a("회사"), a("이메일"), a("사업자번호"), a("대표자"), a("국가"), a("상태")],
                  members.map((m) => [
                    m.companyName,
                    m.email,
                    m.businessNumber,
                    m.representative,
                    m.businessCountry,
                    m.status,
                  ]),
                )
              }
            >
              <Download size={13} />{a("현재 페이지 CSV")}</button>
          </div>
          {memberPageData.error && (
            <div role="alert" className="console-panel p-4 mb-4">
              {a(memberPageData.error)}
              <button onClick={refreshOperations} className="underline ml-3">{a("다시 조회")}</button>
            </div>
          )}
          {memberPageData.loading && (
            <p role="status" className="p-4">{a("바이어 목록을 조회하고 있습니다…")}</p>
          )}
          {/* Members Table */}
          <div className="bg-white rounded-sm border border-line overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#FAFAF8] text-[#666]">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">ID</th>
                    <th className="px-4 py-3 text-left font-medium">{a("회사")}</th>
                    <th className="px-4 py-3 text-left font-medium hidden md:table-cell">{a("사업자번호")}</th>
                    <th className="px-4 py-3 text-left font-medium hidden lg:table-cell">{a("대표자")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("상태")}</th>
                    <th className="px-4 py-3 text-left font-medium hidden md:table-cell">{a("일자")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("관리")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((member) => (
                    <tr
                      key={member.id}
                      className="border-t border-[#FAFAF8] hover:bg-[#FAFAF8]"
                    >
                      <td className="px-4 py-3 text-[#77776F]">
                        #{member.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#333]">
                          {member.companyName}
                        </p>
                        <p className="text-[11px] text-[#77776F]">
                          {member.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#666] hidden md:table-cell">
                        {member.businessNumber}
                      </td>
                      <td className="px-4 py-3 text-[#666] hidden lg:table-cell">
                        {member.representative}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded ${
                            statusColors[member.status]
                          }`}
                        >
                          {a(MEMBER_LABELS[
                            member.status === "pending"
                              ? member.applicationState || "draft"
                              : member.status
                          ] || member.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#77776F] hidden md:table-cell">
                        {member.registeredDate}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button
                            className="w-7 h-7 flex items-center justify-center bg-[#FAFAF8] text-[#666] rounded hover:bg-[#eee]"
                            title={a("View")}
                            onClick={() => setViewMember(member)}
                            aria-label={a("{0} 상세 보기", member.companyName)}
                          >
                            <Eye size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!memberPageData.loading &&
              !memberPageData.error &&
              filteredMembers.length === 0 && (
                <div className="text-center py-8 text-[#77776F] text-[13px]">{a("조건에 맞는 바이어가 없습니다.")}</div>
              )}
            <AdminPager
              page={memberPage}
              pageSize={25}
              total={memberPageData.total}
              onPage={setMemberPage}
              busy={memberPageData.loading}
            />
          </div>
        </div>
      )}

      {activeTab === "growth" && <CatalogGrowth />}
      {activeTab === "traffic" && <TrafficAnalytics revision={revision} />}
      {/* Products */}
      {activeTab === "products" && (
        <div>
          {/* Header */}
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#77776F]"
              />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={a("상품명, 브랜드 검색")}
                aria-label={a("상품 검색")}
                className="w-full h-10 pl-9 pr-4 border border-[#e5e5e5] rounded-lg text-[13px] focus:outline-none focus:border-[#333]"
              />
            </div>
            <select
              value={changeFilter}
              onChange={(e) =>
                setChangeFilter(e.target.value as "all" | "changed")
              }
              className="h-10 px-3 border border-[#e5e5e5] rounded-lg text-[13px] text-[#666] focus:outline-none focus:border-[#333]"
            >
              <option value="all">{a("전체 상품")}</option>
              <option value="changed">{a("Supplier changes (")}{productChanges.length})
              </option>
            </select>
            <select
              value={nameReviewFilter}
              onChange={(e) =>
                setNameReviewFilter(e.target.value as "all" | ProductNameStatus)
              }
              className="h-10 px-3 border border-[#e5e5e5] rounded-lg text-[13px] text-[#666] focus:outline-none focus:border-[#333]"
              aria-label={a("Filter by English-name review status")}
            >
              <option value="all">{a("All name statuses")}</option>
              <option value="review_required">{a("Review required")}</option>
              <option value="auto_approved">{a("Auto-approved")}</option>
              <option value="human_approved">{a("Human-approved")}</option>
              <option value="pending">{a("처리 대기")}</option>
              <option value="failed">{a("Failed")}</option>
            </select>
            <button
              onClick={handleAddProduct}
              className="h-10 px-4 bg-[#30302C] text-white rounded-lg text-[13px] font-medium flex items-center gap-2 hover:bg-[#181816]"
            >
              <Plus size={16} />{a("상품 추가")}</button>
          </div>

          {productsError && (
            <p role="alert" className="console-panel p-4 mb-4">{a("상품 조회에 실패했습니다.")}<button className="underline ml-3" onClick={refreshOperations}>{a("다시 조회")}</button>
            </p>
          )}
          {/* Products Table */}
          <div className="bg-white rounded-sm border border-line overflow-hidden">
            {selectedProducts.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 bg-[#FAFAF8] border-b border-[#30302C]/30 px-4 py-2.5">
                <span className="text-[13px] font-medium text-[#333]">
                  {selectedProducts.length.toLocaleString()}{a("selected")}</span>
                {filteredTotal > selectedProducts.length && (
                  <button
                    onClick={selectAllMatchingProducts}
                    disabled={selectingAllProducts}
                    className="h-8 px-3 border border-[#30302C] text-[12px] text-[#30302C] rounded hover:bg-white disabled:opacity-50"
                  >
                    {selectingAllProducts
                      ? a("Selecting…")
                      : a("Select all {0} matching", filteredTotal.toLocaleString())}
                  </button>
                )}
                <button
                  onClick={() => handleBulkStatus("active")}
                  disabled={bulkBusy}
                  className="h-8 px-3 bg-green-600 text-white text-[12px] rounded hover:bg-green-700"
                >{a("Set Active")}</button>
                <button
                  onClick={() => handleBulkStatus("inactive")}
                  disabled={bulkBusy}
                  className="h-8 px-3 bg-[#666] text-white text-[12px] rounded hover:bg-[#555]"
                >{a("Set Inactive")}</button>
                <button
                  onClick={() => setSelectedProducts([])}
                  className="h-8 px-3 border border-[#ddd] text-[12px] text-[#666] rounded hover:bg-[#FAFAF8]"
                >{a("Clear")}</button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#FAFAF8] text-[#666]">
                  <tr>
                    <th className="px-4 py-3 w-10">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllProducts}
                        aria-label={a("Select all products on this page")}
                        className="w-4 h-4 accent-[#30302C]"
                      />
                    </th>
                    <th className="px-4 py-3 text-left font-medium">{a("이미지")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("상품명")}</th>
                    <th className="px-4 py-3 text-left font-medium hidden md:table-cell">{a("브랜드")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("가격")}</th>
                    <th className="px-4 py-3 text-left font-medium hidden md:table-cell">{a("재고")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("상태")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("관리")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="border-t border-[#FAFAF8] hover:bg-[#FAFAF8]"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedProducts.includes(product.id)}
                          onChange={() => toggleSelectProduct(product.id)}
                          aria-label={a("Select {0}", product.nameEn)}
                          className="w-4 h-4 accent-[#30302C]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <img
                          src={product.image}
                          alt={product.nameEn}
                          className="w-10 h-10 object-cover rounded"
                        />
                      </td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <p className="font-medium text-[#333] truncate">
                          {product.nameEn}
                        </p>
                        {product.name !== product.nameEn && (
                          <p className="text-[11px] text-[#77776F] truncate">
                            {product.name}
                          </p>
                        )}
                        {(changesByProduct.get(product.id) ?? []).length >
                          0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(changesByProduct.get(product.id) ?? []).map(
                              (c) => (
                                <span
                                  key={c.id}
                                  className={`text-[10px] px-1.5 py-0.5 rounded ${CHANGE_META[c.changeType].className}`}
                                >
                                  {a(CHANGE_META[c.changeType].label)}
                                </span>
                              ),
                            )}
                          </div>
                        )}
                        {product.nameEnStatus &&
                          product.nameEnStatus !== "human_approved" && (
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded ${NAME_STATUS_META[product.nameEnStatus].className}`}
                              >
                                {a(NAME_STATUS_META[product.nameEnStatus].label)}
                              </span>
                              {product.nameEnConfidence != null && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f0f0f0] text-[#666]">
                                  {(product.nameEnConfidence * 100).toFixed(0)}%
                                </span>
                              )}
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-3 text-[#666] hidden md:table-cell">
                        {product.brand}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#333]">
                          {formatPrice(product.wholesalePrice)}{" "}
                        </p>
                        {product.discount > 0 && (
                          <p className="text-[11px] text-[#77776F]">
                            <span className="line-through">
                              {formatPrice(product.originalPrice)}{" "}
                            </span>{" "}
                            <span className="text-[#ff4d6d]">
                              -{product.discount}%
                            </span>
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#666] hidden md:table-cell">
                        {product.stock}
                      <a className="ml-2 text-xs underline" href={`/admin/supply-evidence?product=${product.id}`}>{a("공급 정책")}</a></td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded ${
                            product.status === "active"
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {a(product.status==='active'?'활성':'비활성')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {(changesByProduct.get(product.id) ?? []).length >
                            0 && (
                            <button
                              onClick={() => handleAckChanges(product.id)}
                              className="w-7 h-7 flex items-center justify-center bg-green-50 text-green-600 rounded hover:bg-green-100"
                              title={a("Mark supplier changes as reviewed")}
                            >
                              <Check size={14} />
                            </button>
                          )}
                          <button
                            onClick={() => handleEditProduct(product)}
                            disabled={productOpening !== null}
                            className="w-7 h-7 flex items-center justify-center bg-blue-50 text-blue-600 rounded hover:bg-blue-100"
                            title={a("Edit")}
                          >
                            {productOpening === product.id ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={14} />}
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="w-7 h-7 flex items-center justify-center bg-red-50 text-red-600 rounded hover:bg-red-100"
                            title={a("Delete")}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!productsLoading &&
                    !productsError &&
                    filteredProducts.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-10 text-center text-[13px] text-[#77776F]"
                        >{a("조건에 맞는 상품이 없습니다.")}</td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
            <AdminPager
              page={productPage}
              pageSize={ADMIN_PAGE_SIZE}
              total={filteredTotal}
              onPage={setProductPage}
              busy={productsLoading}
            />
          </div>

          {/* Product Modal */}
          {showProductModal && (
            <AdminModal
              title={a("상품 편집")}
              busy={productSaving}
              onClose={() => setShowProductModal(false)}
            >
              <div className="bg-white rounded-lg w-full max-w-[720px] max-h-[90vh] overflow-y-auto">
                {editingRow&&smilyRule(editingRow)&&<SmilyPricingControls key={editingRow.id} product={editingRow} onSaved={()=>{setShowProductModal(false);refreshOperations();}}/>}
                <div className="flex items-center justify-between p-5 border-b border-[#e5e5e5]">
                  <h3 className="text-[16px] font-bold">
                    {editingProduct ? a("Edit Product") : a("Add Product")}
                  </h3>
                  <button
                    onClick={() => setShowProductModal(false)}
                    className="w-8 h-8 flex items-center justify-center hover:bg-[#FAFAF8] rounded"
                  >
                    <XIcon size={18} />
                  </button>
                </div>
                <div className="p-5 space-y-4">
                  {(() => {
                    const editing =
                      editingProduct != null &&
                      editingRow?.id === editingProduct
                        ? editingRow
                        : null;
                    if (!editing || !editing.nameEnStatus) return null;
                    return (
                      <NameReviewPanel
                        product={editing}
                        reviewerId={currentUser?.id ?? ""}
                        showToast={showToast}
                        onApplied={() => {
                          invalidateCatalog();
                          setShowProductModal(false);
                        }}
                      />
                    );
                  })()}
                  <div>
                    <label className="block text-[12px] text-[#666] mb-1">{a("Product Name (English) *")}<span className="ml-1 text-[#77776F] font-normal">{a("— shown as the main title to all buyers")}</span>
                    </label>
                    <input
                      type="text"
                      value={productForm.nameEn}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          nameEn: e.target.value,
                        })
                      }
                      placeholder={a("e.g. Advanced Snail 96 Mucin Power Essence 100ml")}
                      className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#666] mb-1">{a("원어 상품명 (선택)")}<span className="ml-1 text-[#77776F] font-normal">{a("— 제조사 표기 그대로, 영문명 아래 작게 표시됩니다")}</span>
                    </label>
                    <input
                      type="text"
                      value={productForm.name}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          name: e.target.value,
                        })
                      }
                      placeholder="例：アドバンスドスネイル 96 ムシンパワーエッセンス 100ml"
                      className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                    />
                  </div>

                  {/* Product Images (multi) */}
                  <div>
                    <label className="block text-[12px] text-[#666] mb-1">{a("Product Images")}<span className="ml-1 text-[#77776F] font-normal">{a("— first image is the main thumbnail")}</span>
                    </label>

                    {/* Existing images grid */}
                    {productForm.images.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 mb-2">
                        {productForm.images.map((url, idx) => (
                          <div
                            key={idx}
                            className="relative group aspect-square bg-[#FAFAF8] rounded border border-[#e5e5e5] overflow-hidden"
                          >
                            <img
                              src={url}
                              alt={a("상품 이미지 {0}", idx+1)}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "";
                              }}
                            />
                            {idx === 0 && (
                              <span className="absolute top-0.5 left-0.5 bg-[#ff4d6d] text-white text-[9px] font-bold px-1 rounded">{a("Main")}</span>
                            )}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const imgs = [...productForm.images];
                                    [imgs[idx - 1], imgs[idx]] = [
                                      imgs[idx],
                                      imgs[idx - 1],
                                    ];
                                    setProductForm({
                                      ...productForm,
                                      images: imgs,
                                    });
                                  }}
                                  className="w-6 h-6 bg-white rounded text-[#333] text-[11px] flex items-center justify-center hover:bg-[#f0f0f0]"
                                  title={a("Move left")}
                                >
                                  ←
                                </button>
                              )}
                              {idx < productForm.images.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const imgs = [...productForm.images];
                                    [imgs[idx], imgs[idx + 1]] = [
                                      imgs[idx + 1],
                                      imgs[idx],
                                    ];
                                    setProductForm({
                                      ...productForm,
                                      images: imgs,
                                    });
                                  }}
                                  className="w-6 h-6 bg-white rounded text-[#333] text-[11px] flex items-center justify-center hover:bg-[#f0f0f0]"
                                  title={a("Move right")}
                                >
                                  →
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const imgs = productForm.images.filter(
                                    (_, i) => i !== idx,
                                  );
                                  setProductForm({
                                    ...productForm,
                                    images: imgs,
                                  });
                                }}
                                className="w-6 h-6 bg-[#ff4d6d] rounded text-white text-[11px] flex items-center justify-center hover:bg-[#e03060]"
                                title={a("Remove")}
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Drag & Drop Upload Zone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingOver(true);
                      }}
                      onDragLeave={() => setIsDraggingOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingOver(false);
                        uploadFiles(e.dataTransfer.files);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors mb-2 ${
                        isDraggingOver
                          ? "border-[#30302C] bg-[#FAFAF8]"
                          : "border-[#e5e5e5] hover:border-[#77776F] bg-[#FAFAF8]"
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) uploadFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                      {uploadingImages ? (
                        <div className="flex items-center justify-center gap-2 text-[13px] text-[#30302C]">
                          <div className="w-4 h-4 border-2 border-[#30302C] border-t-transparent rounded-full animate-spin" />{a("Uploading…")}</div>
                      ) : (
                        <div className="flex flex-col items-center gap-1 pointer-events-none">
                          <Upload size={20} className="text-[#77776F]" />
                          <p className="text-[13px] text-[#666]">
                            <span className="font-semibold text-[#30302C]">{a("Click to browse")}</span>{" "}{a("or drag & drop images here")}</p>
                          <p className="text-[11px] text-[#77776F]">{a("PNG, JPG, WEBP — multiple files supported")}</p>
                        </div>
                      )}
                    </div>

                    {/* URL input */}
                    <div className="flex gap-2 items-center">
                      <ImageIcon
                        size={14}
                        className="text-[#77776F] shrink-0"
                      />
                      <input
                        type="text"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === a("Enter")) {
                            e.preventDefault();
                            const url = imageUrlInput.trim();
                            if (url && !productForm.images.includes(url)) {
                              setProductForm({
                                ...productForm,
                                images: [...productForm.images, url],
                              });
                              setImageUrlInput("");
                            }
                          }
                        }}
                        placeholder={a("Or paste an image URL and press Enter")}
                        className="flex-1 h-9 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const url = imageUrlInput.trim();
                          if (url && !productForm.images.includes(url)) {
                            setProductForm({
                              ...productForm,
                              images: [...productForm.images, url],
                            });
                            setImageUrlInput("");
                          }
                        }}
                        className="h-9 px-3 bg-[#333] text-white text-[13px] rounded hover:bg-[#555] whitespace-nowrap"
                      >{a("Add")}</button>
                    </div>
                    <p className="text-[11px] text-[#77776F] mt-1">{a("First image = main thumbnail. Hover thumbnails to reorder or remove.")}</p>
                  </div>

                  <div>
                    <label className="block text-[12px] text-[#666] mb-1">{a("Brand *")}</label>
                    <input
                      list="brand-suggestions"
                      value={productForm.brand}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          brand: e.target.value,
                        })
                      }
                      placeholder={a("Type or pick a brand")}
                      className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                    />
                    <datalist id="brand-suggestions">
                      {brandSuggestions.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] text-[#666] mb-1">{a("Top Category *")}</label>
                      <select
                        value={productForm.category}
                        onChange={(e) => {
                          const nextGroup = PRODUCT_CATEGORIES.find(
                            (c) => c.label === e.target.value,
                          );
                          setProductForm({
                            ...productForm,
                            category: e.target.value,
                            // Changing the top category invalidates the old
                            // sub-category (it belongs to the previous group's
                            // sub-list) — default to the new group's first sub.
                            subcategory: nextGroup?.subs[0]?.label ?? "",
                          });
                        }}
                        className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      >
                        {PRODUCT_CATEGORIES.map((c) => (
                          <option key={c.key} value={a(c.label)}>
                            {a(c.label)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#666] mb-1">{a("Sub Category")}</label>
                      <select
                        value={productForm.subcategory}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            subcategory: e.target.value,
                          })
                        }
                        className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      >
                        {(
                          PRODUCT_CATEGORIES.find(
                            (c) => c.label === productForm.category,
                          )?.subs ?? []
                        ).map((s) => (
                          <option key={s.key} value={s.label}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] text-[#666] mb-1">{a("Original Price")}</label>
                      <input
                        type="number"
                        value={productForm.originalPrice}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            originalPrice: Number(e.target.value),
                          })
                        }
                        className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#666] mb-1">{a("Wholesale Price *")}</label>
                      <input
                        type="number"
                        value={productForm.wholesalePrice}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            wholesalePrice: Number(e.target.value),
                          })
                        }
                        className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] text-[#666] mb-1">{a("재고")}</label>
                      <input
                        type="number"
                        value={productForm.stock ?? ''}
                        placeholder={a('미확정')}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            stock: e.target.value==='' ? null : Number(e.target.value),
                          })
                        }
                        className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#666] mb-1">{a("상태")}</label>
                      <select
                        value={productForm.status}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            status: e.target.value as "active" | "inactive",
                          })
                        }
                        className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                      >
                        <option value="active">{a("Active")}</option>
                        <option value="inactive">{a("Inactive")}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#666] mb-1">{a("Tags (comma separated)")}</label>
                    <input
                      type="text"
                      value={productForm.tags}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          tags: e.target.value,
                        })
                      }
                      placeholder={a("Sale, Best, New")}
                      className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#666] mb-1">{a("Description")}</label>
                    <textarea
                      value={productForm.description}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          description: e.target.value,
                        })
                      }
                      rows={3}
                      className="w-full px-3 py-2 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333] resize-none"
                    />
                  </div>

                  {/* ── Set Options ── */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[12px] font-semibold text-[#666]">{a("Set Options")}</label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={autoGenerateSets}
                          className="text-[11px] px-2.5 py-1 bg-[#FAFAF8] text-[#30302C] border border-[#30302C]/30 rounded hover:bg-[#30302C]/10 transition-colors"
                        >{a("⚡ Auto-generate S1/S2/S3")}</button>
                        <button
                          type="button"
                          onClick={addSetOption}
                          className="text-[11px] px-2.5 py-1 bg-[#FAFAF8] text-[#555] border border-[#ddd] rounded hover:bg-[#eee] transition-colors flex items-center gap-1"
                        >
                          <Plus size={11} />{a("Add Set")}</button>
                      </div>
                    </div>

                    {productForm.setOptions.length === 0 ? (
                      <div className="text-center py-6 bg-[#FAFAF8] rounded-lg border border-dashed border-[#ddd] text-[12px] text-[#77776F]">{a("No sets configured. Use Auto-generate or Add Set to get started.")}</div>
                    ) : (
                      <div className="border border-[#e5e5e5] rounded-lg overflow-hidden">
                        {/* Table header */}
                        <div className="grid grid-cols-[36px_1fr_52px_80px_80px_100px_28px] gap-1 bg-[#FAFAF8] px-2 py-2 text-[10px] font-semibold text-[#77776F] uppercase tracking-wide border-b border-[#e5e5e5]">
                          <span>ID</span>
                          <span>{a("Description")}</span>
                          <span className="text-center">{a("Units")}</span>
                          <span className="text-right">{a("Ref/unit")}</span>
                          <span className="text-right">{a("W/S /unit")}</span>
                          <span className="text-right">{a("Set Total")}</span>
                          <span />
                        </div>
                        {/* Rows */}
                        {productForm.setOptions.map((opt, idx) => {
                          const unitPrice = setUnitPrices[idx] ?? 0;
                          const setTotal = unitPrice * opt.unitsPerSet;
                          const unitRef =
                            opt.unitsPerSet > 0
                              ? Math.round(opt.originalPrice / opt.unitsPerSet)
                              : opt.originalPrice;
                          return (
                            <div
                              key={idx}
                              className="border-b border-[#f0f0f0] last:border-0"
                            >
                              <div className="grid grid-cols-[36px_1fr_52px_80px_80px_100px_28px] gap-1 items-center px-2 py-2 hover:bg-[#FAFAF8]">
                                <input
                                  value={opt.id}
                                  onChange={(e) =>
                                    updateSetField(idx, "id", e.target.value)
                                  }
                                  className="w-full h-7 px-1 border border-[#e5e5e5] rounded text-[12px] font-bold text-center focus:outline-none focus:border-[#30302C]"
                                  maxLength={3}
                                />
                                <input
                                  value={opt.description}
                                  onChange={(e) =>
                                    updateSetField(
                                      idx,
                                      "description",
                                      e.target.value,
                                    )
                                  }
                                  placeholder={a("e.g. Box of 12")}
                                  className="w-full h-7 px-2 border border-[#e5e5e5] rounded text-[12px] focus:outline-none focus:border-[#30302C]"
                                />
                                {/* Units/Set */}
                                <input
                                  type="number"
                                  value={opt.unitsPerSet}
                                  onChange={(e) =>
                                    updateSetUnits(idx, Number(e.target.value))
                                  }
                                  min={1}
                                  className="w-full h-7 px-1 border border-[#e5e5e5] rounded text-[12px] text-center focus:outline-none focus:border-[#30302C]"
                                />
                                {/* Ref price per unit */}
                                <input
                                  type="number"
                                  value={unitRef}
                                  onChange={(e) =>
                                    updateSetRefPrice(
                                      idx,
                                      Number(e.target.value) * opt.unitsPerSet,
                                    )
                                  }
                                  className="w-full h-7 px-1 border border-[#e5e5e5] rounded text-[12px] text-right focus:outline-none focus:border-[#30302C]"
                                />
                                {/* W/S price per unit → drives set total */}
                                <input
                                  type="number"
                                  value={unitPrice}
                                  onChange={(e) =>
                                    updateSetUnitPrice(
                                      idx,
                                      Number(e.target.value),
                                    )
                                  }
                                  className="w-full h-7 px-1 border border-[#30302C]/40 rounded text-[12px] text-right font-medium focus:outline-none focus:border-[#30302C]"
                                />
                                {/* Set total (read-only) */}
                                <div className="text-right pr-1">
                                  <p className="text-[12px] font-bold text-[#30302C]">
                                    ¥{setTotal.toLocaleString()}
                                  </p>
                                  <p className="text-[10px] text-[#77776F]">
                                    ×{opt.unitsPerSet}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeSetOption(idx)}
                                  className="w-6 h-6 flex items-center justify-center text-[#ccc] hover:text-[#ff4d6d] hover:bg-red-50 rounded transition-colors"
                                >
                                  <XIcon size={12} />
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {/* Summary row */}
                        <div className="px-3 py-2 bg-[#FAFAF8] border-t border-[#e5e5e5] text-[11px] text-[#77776F]">
                          {a("세트 {0}개 설정됨",productForm.setOptions.length)}{productForm.wholesalePrice > 0 &&
                            a(" · 단가: ¥{0}",productForm.wholesalePrice.toLocaleString())}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Internal source metadata — Superdelivery dealer info.
                          Admin-only: never rendered on the storefront. */}
                  <div className="border-t border-[#e5e5e5] pt-4">
                    <p className="text-[11px] font-semibold text-[#77776F] uppercase tracking-wide mb-2">{a("Source (internal — not shown on the storefront)")}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] text-[#666] mb-1">{a("Dealer ID")}</label>
                        <input
                          type="text"
                          value={productForm.sdDealerId}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              sdDealerId: e.target.value,
                            })
                          }
                          placeholder={a("e.g. 99999")}
                          className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-[#666] mb-1">{a("Dealer Name")}</label>
                        <input
                          type="text"
                          value={productForm.sdDealerName}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              sdDealerName: e.target.value,
                            })
                          }
                          placeholder={a("e.g. 株式会社◯◯")}
                          className="w-full h-10 px-3 border border-[#e5e5e5] rounded text-[13px] focus:outline-none focus:border-[#333]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 p-5 border-t border-[#e5e5e5]">
                  <button
                    onClick={() => setShowProductModal(false)}
                    className="flex-1 h-10 border border-[#ddd] rounded-lg text-[13px] text-[#666] hover:bg-[#FAFAF8]"
                  >{a("Cancel")}</button>
                  <button
                    onClick={handleSaveProduct}
                    disabled={productSaving || uploadingImages}
                    className="flex-1 h-10 bg-[#30302C] text-white rounded-lg text-[13px] font-medium hover:bg-[#181816]"
                  >
                    {a(editingProduct?"상품 업데이트":"상품 추가")}</button>
                </div>
              </div>
            </AdminModal>
          )}
        </div>
      )}

      {/* Orders */}
      {activeTab === "payments" && (
        <WirePayments onSettled={refreshOperations} />
      )}

      {activeTab === "orders" && (
        <div>
          <div className="console-panel p-4 mb-4 flex flex-wrap gap-3">
            <input
              aria-label={a("주문 검색")}
              value={orderSearch}
              onChange={(e) => {
                setOrderSearch(e.target.value);
                setOrderPage(1);
              }}
              placeholder={a("주문번호, 회사명, PO, 운송장 검색")}
              className="border border-line rounded-sm p-2 text-sm flex-1 min-w-48"
            />
            <label className="text-xs">{a("시작일")} <input type="date" value={orderFrom} max={orderTo||undefined} onChange={e=>{setOrderFrom(e.target.value);setOrderPage(1);}} /></label>
            <label className="text-xs">{a("종료일")} <input type="date" value={orderTo} min={orderFrom||undefined} onChange={e=>{setOrderTo(e.target.value);setOrderPage(1);}} /></label>
            <select
              aria-label={a("주문 필터")}
              value={orderFilter}
              onChange={(e) => {
                setOrderFilter(e.target.value);
                setOrderPage(1);
              }}
              className="border border-line rounded-sm p-2 text-sm"
            >
              {[
                ["all", a("전체 주문")],
                ["shipping", a("결제 완료 · 배송 준비")],
                ["wire", a("은행 송금 대기")],
                ["overdue_wire", a("입금 기한 경과")],
                ...Object.entries(ORDER_LABELS),
                ...Object.entries(PAYMENT_LABELS).filter(
                  ([k]) => k !== "unknown",
                ),
              ].map(([id, label]) => (
                <option key={id} value={id}>
                  {a(label)}
                </option>
              ))}
            </select>
            <button
              className="console-button-secondary text-xs flex items-center gap-2"
              disabled={orderPageData.loading || !!orderPageData.error}
              onClick={() =>
                downloadConsoleCsv(
                  "welmes-orders-page.csv",
                  [
                    a("주문번호"),
                    a("바이어"),
                    a("일자"),
                    a("주문액 (JPY)"),
                    a("결제상태"),
                    a("배송상태"),
                    a("운송장"),
                  ],
                  orders.map((o) => [
                    o.id,
                    o.memberName,
                    o.date,
                    o.total,
                    o.paymentStatus,
                    o.status,
                    o.trackingNumber,
                  ]),
                )
              }
            >
              <Download size={13} />{a("현재 페이지 CSV")}</button>
          </div>
          <p className="text-xs text-ink-500 mb-4">{a("조건에 맞는 주문")}{" "}
            {orderPageData.loading || orderPageData.error
              ? "—"
              : orderPageData.total.toLocaleString()}{a("건 · 금액은 기록된 JPY 기준입니다.")}</p>
          {orderPageData.error && (
            <div role="alert" className="console-panel p-4 mb-4">
              {a(orderPageData.error)}
              <button className="underline ml-3" onClick={refreshOperations}>{a("다시 조회")}</button>
            </div>
          )}
          {orderPageData.loading && (
            <p role="status" className="p-4">{a("주문 목록을 조회하고 있습니다…")}</p>
          )}

          <div className="bg-white rounded-sm border border-line overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#FAFAF8] text-[#666]">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">{a("주문번호")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("바이어")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("주문액")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("상태")}</th>
                    <th className="px-4 py-3 text-left font-medium hidden md:table-cell">{a("일자")}</th>
                    <th className="px-4 py-3 text-left font-medium">{a("관리")}</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className="border-t border-[#FAFAF8] hover:bg-[#FAFAF8]"
                    >
                      <td className="px-4 py-3 font-medium text-[#333]">
                        <button
                          className="underline underline-offset-4"
                          onClick={() => setViewOrder(order)}
                          aria-label={a("{0} 주문 상세", order.id)}
                        >
                          {order.id}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-[#666]">
                        {order.memberName}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#333]">
                        {jpy(order.total)}
                        <p className="text-xs text-ink-500 mt-1">
                          {a(PAYMENT_LABELS[order.paymentStatus || "unknown"])}
                          {order.paymentReviewRequired && <span className="ml-2 text-amber-800">확인 필요 · 출고 보류</span>}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded ${
                            orderStatusColors[order.status]
                          }`}
                        >
                          {a(ORDER_LABELS[order.status])}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#77776F] hidden md:table-cell">
                        {order.date}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1.5">
                          <select
                            value={order.status}
                            aria-label={a("{0} 배송 상태", order.id)}
                            disabled={orderActionBusy === order.id}
                            onChange={(e) => {
                              const newStatus = e.target
                                .value as Order["status"];
                              if (newStatus === "shipped") {
                                if (order.paymentStatus !== "paid" || order.paymentReviewRequired || ["open","lost"].includes(order.disputeStatus || "")) {
                                  showToast(
                                    a("결제 완료 주문만 발송할 수 있습니다."),
                                    "error",
                                  );
                                  return;
                                }
                                setShippingForm({
                                  carrier: "EMS",
                                  trackingNumber: order.trackingNumber || "",
                                });
                                setShippingModal({ orderId: order.id });
                              } else {
                                void changeOrderStatus(order, newStatus);
                              }
                            }}
                            className="text-[12px] border border-[#ddd] rounded px-2 py-1 focus:outline-none"
                          >
                            <option value={order.status}>
                              {a(ORDER_LABELS[order.status])}
                            </option>
                            {order.status === "pending" && (
                              <option value="processing">
                                {a(ORDER_LABELS.processing)}
                              </option>
                            )}
                            {["pending", "processing"].includes(
                              order.status,
                            ) && (
                              <option value="shipped">
                                {a(ORDER_LABELS.shipped)}
                              </option>
                            )}
                            {order.status === "shipped" && (
                              <option value="completed">
                                {a(ORDER_LABELS.completed)}
                              </option>
                            )}
                            {["pending", "processing"].includes(order.status) &&
                              order.paymentStatus !== "paid" && (
                                <option value="cancelled">
                                  {a(ORDER_LABELS.cancelled)}
                                </option>
                              )}
                          </select>
                          {order.trackingNumber && (
                            <div className="text-[10px] text-[#30302C] leading-tight">
                              <span className="font-semibold">
                                {order.trackingCarrier}
                              </span>
                              <span className="text-[#77776F] mx-1">·</span>
                              <span className="font-mono">
                                {order.trackingNumber}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!orderPageData.loading &&
              !orderPageData.error &&
              orders.length === 0 && (
                <p className="p-8 text-center text-sm text-ink-500">{a("조건에 맞는 주문이 없습니다.")}</p>
              )}
            <AdminPager
              page={orderPage}
              pageSize={25}
              total={orderPageData.total}
              onPage={setOrderPage}
              busy={orderPageData.loading}
            />
          </div>
        </div>
      )}

      {viewOrder && (
        <OrderReview order={viewOrder} onClose={() => setViewOrder(null)} />
      )}
      {/* Shipping Info Modal */}
      {shippingModal && (
        <AdminModal
          title={a("배송 정보 입력")}
          busy={!!orderActionBusy}
          onClose={() => setShippingModal(null)}
        >
          <div className="bg-white rounded-sm border border-line w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-[16px] font-bold text-[#222]">{a("배송 정보 입력")}</h3>
              <button
                onClick={() => setShippingModal(null)}
                className="text-[#77776F] hover:text-[#555]"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[12px] text-[#666] mb-1.5 font-medium">{a("배송사")}</label>
                <select
                  value={shippingForm.carrier}
                  onChange={(e) =>
                    setShippingForm({
                      ...shippingForm,
                      carrier: e.target.value,
                    })
                  }
                  className="w-full h-10 px-3 border border-[#e5e5e5] rounded-lg text-[13px] focus:outline-none focus:border-[#333]"
                >
                  <option value="EMS">{a("EMS (Japan Post)")}</option>
                  <option value="DHL">DHL</option>
                  <option value="FedEx">FedEx</option>
                  <option value="UPS">UPS</option>
                  <option value="Yamato">{a("Yamato (ヤマト運輸)")}</option>
                  <option value="Sagawa">{a("Sagawa (佐川急便)")}</option>
                  <option value="SF Express">{a("SF Express")}</option>
                  <option value="Other">{a("Other")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] text-[#666] mb-1.5 font-medium">{a("운송장 번호")}</label>
                <input
                  type="text"
                  value={shippingForm.trackingNumber}
                  onChange={(e) =>
                    setShippingForm({
                      ...shippingForm,
                      trackingNumber: e.target.value,
                    })
                  }
                  placeholder={a("e.g. EJ123456789JP")}
                  className="w-full h-10 px-3 border border-[#e5e5e5] rounded-lg text-[13px] font-mono focus:outline-none focus:border-[#333]"
                  autoFocus
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={() => setShippingModal(null)}
                className="flex-1 h-10 border border-[#e5e5e5] rounded-lg text-[13px] text-[#666] hover:bg-[#FAFAF8]"
              >{a("Cancel")}</button>
              <button
                disabled={!!orderActionBusy}
                onClick={async () => {
                  if (!shippingForm.trackingNumber.trim()) {
                    showToast(a("Please enter a tracking number"), "error");
                    return;
                  }
                  setOrderActionBusy(shippingModal.orderId);
                  try {
                    await updateOrderShipping(
                      shippingModal.orderId,
                      shippingForm.carrier,
                      shippingForm.trackingNumber.trim(),
                    );
                    refreshOperations();
                    showToast(a("배송 정보를 저장했습니다."), "success");
                    setShippingModal(null);
                  } catch {
                    showToast(
                      a("배송 저장에 실패했습니다. 입력 내용을 유지했습니다."),
                      "error",
                    );
                  } finally {
                    setOrderActionBusy(null);
                  }
                }}
                className="flex-1 h-10 bg-[#333] text-white rounded-lg text-[13px] font-semibold hover:bg-[#555]"
              >{a("배송 정보 저장")}</button>
            </div>
          </div>
        </AdminModal>
      )}

      {/* Member Detail Modal */}
      {viewMember && (
        <AdminModal
          title={a("바이어 상세")}
          busy={memberActionBusy}
          wide
          onClose={() => setViewMember(null)}
        >
          <div className="bg-white rounded-sm border border-line w-full">
            <div className="flex items-center justify-between p-5 border-b border-[#e5e5e5]">
              <h3 className="text-[16px] font-bold text-[#222]">{a("바이어 상세")}</h3>
              <button
                onClick={() => setViewMember(null)}
                disabled={memberActionBusy}
                aria-label={a("Close")}
                className="w-8 h-8 flex items-center justify-center hover:bg-[#FAFAF8] rounded"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="grid lg:grid-cols-[380px_minmax(0,1fr)]">
            <div className="p-5">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 bg-[#30302C] rounded-full flex items-center justify-center text-white text-[16px] font-bold shrink-0">
                  {viewMember.companyName?.[0] || "?"}
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-[#222] truncate">
                    {viewMember.companyName}
                  </p>
                  <span
                    className={`inline-block text-[11px] px-2 py-0.5 rounded capitalize ${statusColors[viewMember.status]}`}
                  >
                    {a(MEMBER_LABELS[viewMember.status === "pending" ? viewMember.applicationState || "draft" : viewMember.status] || viewMember.status)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-[13px]">
                {[
                  { label: a("Email"), value: viewMember.email },
                  {
                    label: a("Business Reg. No."),
                    value: viewMember.businessNumber,
                  },
                  { label: a("Representative"), value: viewMember.representative },
                  { label: a("Phone"), value: viewMember.phone },
                  { label: a("Address"), value: viewMember.address },
                  {
                    label: a("Business Country"),
                    value: viewMember.businessCountry,
                  },
                  { label: a("Registered"), value: viewMember.registeredDate },
                  {
                    label: a("Requested Changes"),
                    value: viewMember.reviewReason,
                  },
                ].map((row) => (
                  <div
                    key={a(row.label)}
                    className="flex gap-3 py-1.5 border-b border-[#FAFAF8] last:border-0"
                  >
                    <span className="w-[130px] shrink-0 text-[#77776F]">
                      {a(row.label)}
                    </span>
                    <span className="text-[#333] font-medium break-all">
                      {row.value || "—"}
                    </span>
                  </div>
                ))}
              </div>
              {viewMember.status === "pending" && !viewMember.isAdmin && <MemberInformationRequest
                key={viewMember.id}
                member={viewMember}
                busy={memberActionBusy}
                onBusy={setMemberActionBusy}
                onQueued={async () => {
                  await loadMembers();
                  refreshOperations();
                  setViewMember(null);
                  showToast(a("사업자 정보 보완 요청 메일을 발송 예약했습니다."), "success");
                }}
              />}
              <MemberAccessControl memberId={viewMember.id} status={viewMember.status} accessRevision={viewMember.accessRevision??0} isAdminTarget={viewMember.isAdmin} onChanged={()=>{void loadMembers();refreshOperations();setViewMember(null);}} />
            </div>

            <BusinessCertificatePreview key={viewMember.id} path={viewMember.certificatePath} />
            </div>
            {viewMember.status === "pending" && viewMember.applicationState !== "submitted" && (
              <p className="px-5 pt-3 text-sm text-amber-700">
                {a("이 신청은 제출되지 않았습니다. 서류와 신청자의 약관 동의 여부를 확인한 후 처리하세요.")}
              </p>
            )}
            <div className="flex gap-2 p-5 border-t border-[#e5e5e5]">
              {viewMember.status === "pending" && !viewMember.isAdmin ? (
                <>
                  <button
                    disabled={memberActionBusy}
                    onClick={async () => {
                      const { error } = await approveMember(viewMember.id);
                      if (error) {
                        showToast(a("Approve failed: {0}", error), "error");
                        return;
                      }
                      showToast(
                        `${viewMember.companyName} approved`,
                        "success",
                      );
                      setViewMember(null);
                    }}
                    className="flex-1 h-10 bg-green-600 text-white rounded-sm text-[13px] font-semibold hover:bg-green-700 flex items-center justify-center gap-1.5"
                  >
                    <Check size={14} />{a("심사 승인")}</button>
                  <button
                    disabled={memberActionBusy}
                    onClick={async () => {
                      const { error } = await rejectMember(viewMember.id);
                      if (error) {
                        showToast(a("Reject failed: {0}", error), "error");
                        return;
                      }
                      showToast(`${viewMember.companyName} rejected`, "info");
                      setViewMember(null);
                    }}
                    className="flex-1 h-10 bg-red-50 text-red-600 border border-red-200 rounded-sm text-[13px] font-semibold hover:bg-red-100 flex items-center justify-center gap-1.5"
                  >
                    <X size={14} />{a("반려")}</button>
                </>
              ) : (
                <button
                  onClick={() => setViewMember(null)}
                  className="flex-1 h-10 border border-[#ddd] rounded-sm text-[13px] text-[#666] hover:bg-[#FAFAF8]"
                >{a("Close")}</button>
              )}
            </div>
          </div>
        </AdminModal>
      )}

      {/* ── Support Chat Tab ── */}
      {activeTab === "support" && buyerSupportEnabled && <BuyerSupportInbox onUnreadChange={setSupportUnreadCount} />}
      {activeTab === "support" && !buyerSupportEnabled && (
        <div className="console-panel flex h-[min(720px,calc(100dvh-190px))] min-h-96 overflow-hidden">
          {supportError && (
            <div
              role="alert"
              className="p-4 text-sm text-red-700 absolute bg-white border border-line z-10"
            >
              {a(supportError)}
              <button onClick={refreshOperations} className="underline ml-3">{a("다시 조회")}</button>
            </div>
          )}
          {/* Room list */}
          <div
            className={`w-full md:w-[300px] bg-white border-r border-line flex-col shrink-0 overflow-y-auto ${activeRoom ? "hidden md:flex" : "flex"}`}
          >
            <div className="p-4 border-b border-[#e5e5e5]">
              <h2 className="text-[15px] font-bold text-[#333]">{a("문의함")}</h2>
              <p className="text-[12px] text-[#77776F] mt-0.5">
                {a("문의 대화 {0}건",supportRooms.length)}
              </p>
            </div>
            <div className="p-3 flex flex-col gap-2 border-b border-line">
              <input
                aria-label={a("문의 바이어 검색")}
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                className="border border-line p-2 text-xs rounded-sm"
                placeholder={a("바이어 이름, 이메일 검색")}
              />
              <select
                aria-label={a("문의 상태 필터")}
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                className="border border-line p-2 text-xs rounded-sm"
              >
                <option value="all">{a("전체 대화")}</option>
                <option value="unread">{a("미확인")}</option>
                <option value="open">{a("진행 중")}</option>
                <option value="closed">{a("완료")}</option>
              </select>
            </div>
            {supportLoading ? (
              <p role="status" className="p-4 text-sm">{a("문의 목록 조회 중…")}</p>
            ) : supportRooms.length === 0 && !supportError ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-8">
                <MessageCircle size={36} className="text-[#ddd] mb-3" />
                <p className="text-[13px] text-[#77776F]">{a("아직 문의가 없습니다.")}</p>
              </div>
            ) : (
              supportRooms
                .filter(
                  (room) =>
                    (roomFilter === "all" ||
                      (roomFilter === "unread"
                        ? room.unreadAdmin > 0
                        : room.status === roomFilter)) &&
                    (!roomSearch ||
                      `${room.memberName} ${room.memberEmail}`
                        .toLowerCase()
                        .includes(roomSearch.toLowerCase())),
                )
                .map((room) => (
                  <button
                    key={room.id}
                    onClick={() => setActiveRoom(room)}
                    className={`w-full text-left px-4 py-3.5 border-b border-[#FAFAF8] transition-colors ${activeRoom?.id === room.id ? "bg-[#FAFAF8]" : "hover:bg-[#FAFAF8]"}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[13px] font-semibold text-[#333] truncate flex-1">
                        {room.memberName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        {room.unreadAdmin > 0 && (
                          <span className="w-5 h-5 bg-[#ff4d6d] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                            {room.unreadAdmin}
                          </span>
                        )}
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${room.status === "open" ? "bg-green-100 text-green-700" : "bg-[#f0f0f0] text-[#77776F]"}`}
                        >
                          {a(room.status==='open'?'진행 중':'완료')}
                        </span>
                      </div>
                    </div>
                    <p className="text-[12px] text-[#77776F] truncate">
                      {room.lastMessage || a("No messages yet")}
                    </p>
                    <p className="text-[11px] text-[#77776F] mt-0.5">
                      {new Date(room.lastMessageAt).toLocaleDateString(locale)}{" "}
                      {new Date(room.lastMessageAt).toLocaleTimeString(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </button>
                ))
            )}
          </div>

          {/* Chat window */}
          <div
            className={`flex-1 min-w-0 flex-col bg-[#FAFAF8] ${activeRoom ? "flex" : "hidden md:flex"}`}
          >
            {!activeRoom ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center">
                <MessageCircle size={48} className="text-[#ddd] mb-4" />
                <p className="text-[15px] font-semibold text-[#77776F]">{a("Select a conversation")}</p>
                <p className="text-[13px] text-[#77776F] mt-1">{a("목록에서 문의를 선택하면 대화를 확인하고 답변할 수 있습니다.")}</p>
              </div>
            ) : (
              <>
                {/* Chat header */}
                <div className="bg-white border-b border-line px-5 py-3 flex items-center justify-between gap-3">
                  <button
                    className="md:hidden"
                    aria-label={a("문의 목록으로 돌아가기")}
                    onClick={() => setActiveRoom(null)}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div>
                    <p className="text-[14px] font-bold text-[#333]">
                      {activeRoom.memberName}
                    </p>
                    <p className="text-[12px] text-[#77776F]">
                      {activeRoom.memberEmail}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeRoom.status === "open" && (
                      <button
                        onClick={async () => {
                          const { error } = await db.closeRoom(activeRoom.id);
                          if (error) {
                            showToast(a("대화를 닫지 못했습니다."), "error");
                            return;
                          }
                          refreshOperations();
                          setActiveRoom({ ...activeRoom, status: "closed" });
                          setSupportRooms((prev) =>
                            prev.map((r) =>
                              r.id === activeRoom.id
                                ? { ...r, status: "closed" }
                                : r,
                            ),
                          );
                          showToast(a("Conversation closed"), "success");
                        }}
                        className="px-3 py-1.5 border border-[#e5e5e5] rounded-lg text-[12px] text-[#666] hover:bg-[#FAFAF8] transition-colors"
                      >{a("Close Chat")}</button>
                    )}
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
                  {chatMessages.map((msg) => {
                    const isAdmin = msg.role === "admin";
                    return (
                      <div
                        key={msg.id}
                        className={`flex gap-3 ${isAdmin ? "flex-row-reverse" : "flex-row"}`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-auto text-white text-[11px] font-bold ${isAdmin ? "bg-[#30302C]" : "bg-[#30302C]"}`}
                        >
                          {isAdmin
                            ? "W"
                            : msg.senderName.charAt(0).toUpperCase()}
                        </div>
                        <div
                          className={`max-w-[70%] flex flex-col gap-1 ${isAdmin ? "items-end" : "items-start"}`}
                        >
                          <span className="text-[11px] text-[#77776F] px-1">
                            {isAdmin ? a("Support Team") : msg.senderName}
                          </span>
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed ${isAdmin ? "bg-[#30302C] text-white rounded-br-sm" : "bg-white text-[#333] rounded-bl-sm shadow-sm"}`}
                          >
                            {msg.content}
                          </div>
                          <span className="text-[11px] text-[#77776F] px-1">
                            {new Date(msg.createdAt).toLocaleTimeString(locale, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Input */}
                <div className="bg-white border-t border-[#e5e5e5] px-4 py-3">
                  {activeRoom.status === "closed" ? (
                    <p className="text-center text-[13px] text-[#77776F] py-2">{a("This conversation has been closed.")}</p>
                  ) : (
                    <form onSubmit={handleAdminSend} className="flex gap-2">
                      <input
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={a("Type a reply…")}
                        className="flex-1 h-[42px] px-4 bg-[#f4f4f4] rounded-full text-[14px] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!chatInput.trim() || chatSending}
                        className="w-[42px] h-[42px] bg-[#30302C] rounded-full flex items-center justify-center text-white hover:bg-[#181816] transition-colors disabled:opacity-40"
                      >
                        {chatSending ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Send size={16} />
                        )}
                      </button>
                    </form>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
