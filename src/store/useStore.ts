import { REGISTRATION_VERSION, type BusinessCountry, type ApplicationState } from '../lib/memberRegistration';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getCurrencyInfo, type CurrencyCode } from '../lib/currency';
import type { DescriptionI18n } from '../lib/productDescription';
import * as db from '../lib/db';
import i18n from '../i18n';
import { legacyWishlist } from '../lib/memberAccount';
import { clearCatalogCache } from '../lib/catalogCache';
import { canEditCart, createCartSync } from '../lib/cartSync';
import { emailOrderPlaced, emailOrderShipped, emailOrderStatusChanged } from '../lib/email';

let initialLegacyWishlist: number[] = [];
try { if (typeof window !== 'undefined') initialLegacyWishlist = legacyWishlist(localStorage.getItem('welmes-store')); } catch { /* Storage unavailable. */ }
let wishlistQueue: Promise<unknown> = Promise.resolve();
let wishlistRequest = 0;
let authEpoch = 0;
let authRestoreRequest = 0;
let lastRelatedReadAt = 0;
const RELATED_READ_INTERVAL_MS = 30_000;
const cartSync = createCartSync<CartItem[]>();
const signedOutState = { currentUser: null, isAuthenticated: false, isAdmin: false, authLoading: false, notifications: [], cart: [], cartLoading: false, cartError: false, wishlist: [], wishlistOwner: null, wishlistLoading: false, wishlistError: false, wishlistSaving: [], members: [], orders: [] };

function persistCartChange(member: Member | null, save: () => Promise<unknown>) {
  if (!member) return;
  const epoch = authEpoch;
  const current = () => epoch === authEpoch && useStore.getState().currentUser?.id === member.id;
  void cartSync.write(save, current).catch(() => {
    if (current()) {
      useStore.setState({ cartError: true });
      useStore.getState().showToast('' + i18n.t('common.error'), 'error');
    }
  });
}

export interface AppNotification {
  id: string;
  memberId: string;
  type: 'order_status' | 'order_shipped' | 'member_approved' | 'member_rejected'
    | 'product_price_change' | 'product_sold_out' | 'product_restock' | 'product_missing'
    | 'product_registered';
  read: boolean;
  createdAt: string;
  // payload varies by type
  orderId?: string;
  orderStatus?: string;
  carrier?: string;
  trackingNumber?: string;
  /** Product alerts from sd-monitor.mjs — productId, productName, before/after values */
  payload?: Record<string, unknown>;
}

export interface SetOption {
  id: string;
  description: string;
  unitsPerSet: number;
  wholesalePrice: number;
  originalPrice: number;
}

export type ProductNameStatus = 'pending' | 'auto_approved' | 'review_required' | 'human_approved' | 'failed';
export type ProductNameSource = 'official' | 'grounded' | 'generated' | 'manual';

export interface Product {
  /** Present only while using a saved public catalogue during an outage. */
  snapshotGeneratedAt?: string;
  /** Public projections cannot provide a member's actionable wholesale price. */
  publicOnly?: boolean;
  id: number;
  /** Original name as entered by the manufacturer/supplier (e.g. Japanese) */
  name: string;
  /** Canonical English/romanized name — shown as the primary heading site-wide */
  nameEn: string;
  /** Per-language product names (products.name_i18n); Japanese stays in `name`. */
  nameI18n?: Record<string, string>;
  /** English-name workflow is independent from the storefront active/inactive status. */
  nameEnStatus?: ProductNameStatus;
  /** Version 2 languages are source-bound publication reviews, independent of official-name enrichment. */
  seoReadinessVersion?: number;
  nameEnConfidence?: number;
  nameEnSource?: ProductNameSource;
  nameEnGeneratedAt?: string;
  nameEnApprovedAt?: string;
  nameEnApprovedBy?: string;
  /** Stable SEO metadata; slug must not silently change when a title is edited. */
  seoSlug?: string;
  seoTitle?: string;
  seoDescription?: string;
  searchAliases?: string[];
  /** Verified JAN/GTIN candidate; emitted in JSON-LD only when format-valid. */
  jan?: string;
  updatedAt?: string;
  /** Insertion time; the catalogue's base ordering (newest first). */
  createdAt?: string;
  brand: string;
  /** Top-level category — one of the 19 mega-menu groups (e.g. "Skincare") */
  category: string;
  /** Sub-category within that group (e.g. "Toner") — optional for legacy rows */
  subcategory?: string;
  image: string;
  images?: string[];
  originalPrice: number;
  wholesalePrice: number;
  discount: number;
  tags: string[];
  rating: number;
  reviews: number;
  description: string;
  /** AI-translated description sections keyed by language, e.g. { en: { overview, ... } } */
  descriptionI18n?: Record<string, DescriptionI18n>;
  descriptionI18nStatus?: string;
  seoLanguages?: string[];
  stock: number | null;
  legacyOrderLimit?: number;
  supplyStatus?: import('../lib/supplyPolicy').SupplyStatus;
  supplyChoices?: import('../lib/supplyPolicy').SupplyChoices;
  status: 'active' | 'inactive';
  setOptions?: SetOption[];
  /** Superdelivery dealer (出展企業) page id (/p/do/dpsl/{id}/) — admin-only metadata */
  sdDealerId?: string;
  /** Superdelivery dealer company name — admin-only, never rendered on the storefront */
  sdDealerName?: string;
}

export interface Member {
  id: string;           // UUID from Supabase
  authId?: string;      // auth.users UUID
  email: string;
  passwordHash: string; // kept for type compat, not used with Supabase
  companyName: string;
  businessNumber: string;
  representative: string;
  phone: string;
  address: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  accessRevision?: number;
  suspendedPreviousStatus?: 'pending'|'approved'|'rejected';
  suspendedAt?: string;
  suspensionReason?: string;
  registeredDate: string;
  isAdmin: boolean;
  /** Storage path of the uploaded business-registration certificate */
  certificatePath?: string;
  businessCountry?: BusinessCountry;
  applicationState?: ApplicationState;
  reviewReason?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  setOption?: SetOption;
}

export interface ShippingAddress {
  company: string;
  recipient: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zipCode: string;
  /** Display name, shown on labels and invoices. */
  country: string;
  /**
   * ISO 3166-1 alpha-2. What tax rules and shipping zones match on — a free-text
   * country name cannot be looked up, and the old 'Other' option produced
   * addresses with no resolvable destination at all. Optional because orders
   * placed before this existed only carry the name.
   */
  countryCode?: string;
}

export interface Order {
  id: string;
  memberId: string;     // UUID
  memberName: string;
  items: (CartItem & {supplyConfirmation?: {state:'pending'|'partial'|'confirmed'|'failed'|'released';confirmed:number;requested:number;item?:number;revision?:number;rfq?:string|null;choice?:'wait'|'quote'|'cancel'|null}})[];
  subtotal: number;
  shippingFee?: number;
  vat: number;
  total: number;
  status: 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled';
  date: string;
  poNumber?: string;
  notes?: string;
  shippingAddress?: ShippingAddress;
  trackingCarrier?: string;
  trackingNumber?: string;
  trackingShippedAt?: string;
  /* ── Payment ledger (orders.payment_*) ──
     Written only by place_order / mark_order_paid; `total` is in JPY while
     `chargeAmount`/`chargeCurrency` are what the buyer is actually asked for,
     frozen at order time so a capture or wire can be reconciled against it. */
  paymentMethod?: 'bank_transfer' | 'paypal';
  paymentStatus?: 'unpaid' | 'paid' | 'failed' | 'refunded';
  /** PayPal capture id, or the wire reference an admin recorded. */
  paymentReference?: string;
  chargeCurrency?: string;
  chargeAmount?: number;
  paidAmount?: number;
  paidCurrency?: string;
  paidAt?: string;
  paymentError?: string;
  /** Wire transfers only: when an unpaid order's stock reservation is released. */
  sourcingPaymentState?: 'held' | 'released';
  paymentDueAt?: string;
  /** charge_amount − paid_amount when a wire arrived short (bank fees). */
  paymentShortfall?: number;
  paymentReviewRequired?: boolean;
  refundedAmount?: number;
  refundCurrency?: string;
  disputeStatus?: string;
}

interface AppState {
  // Auth
  currentUser: Member | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: (scope?: 'local' | 'global') => Promise<boolean>;
  initAuth: (reason?: 'navigation') => Promise<void>;
  clearAuth: () => void;

  // Products — screens query pages/ids themselves (src/hooks/useCatalog.ts).
  /** Bumped whenever cached catalogue reads may be stale (admin edits, orders
   *  changing stock). Sign-in/out needs no bump: cache keys include the viewer. */
  catalogVersion: number;
  invalidateCatalog: () => void;
  addProduct: (product: Omit<Product, 'id'>) => Promise<Product | null>;
  updateProduct: (id: number, updates: Partial<Product>) => Promise<{ error: { message: string } } | void>;
  deleteProduct: (id: number) => Promise<void>;
  bulkUpdateProductStatus: (ids: number[], status: Product['status']) => Promise<{ error?: { message: string } } | void>;

  // Members
  members: Member[];
  loadMembers: () => Promise<void>;
  registerMember: (data: {
    email: string;
    password: string;
    companyName: string;
    businessNumber: string;
    representative: string;
    phone: string;
    address: string;
    certificateFile?: File | null;
    businessCountry: BusinessCountry;
    agreeTerms: boolean;
    agreePrivacy: boolean;
    agreeMarketing: boolean;
  }) => Promise<{ error?: string }>;
  updateMember: (id: string, updates: Partial<Member>) => Promise<{ error?: string }>;
  approveMember: (id: string) => Promise<{ error?: string }>;
  rejectMember: (id: string) => Promise<{ error?: string }>;

  // Wishlist (stays local)
  wishlist: number[];
  toggleWishlist: (productId: number) => Promise<boolean>;
  wishlistOwner: string | null;
  wishlistLoading: boolean;
  wishlistError: boolean;
  wishlistSaving: number[];
  syncWishlist: () => Promise<void>;
  clearWishlist: () => Promise<boolean>;
  isWishlisted: (productId: number) => boolean;

  // Cart (synced with server when logged in)
  cart: CartItem[];
  cartLoading: boolean;
  cartError: boolean;
  addCartBatch: (items: CartItem[]) => Promise<boolean>;
  addToCart: (product: Product, quantity?: number, setOption?: SetOption) => boolean;
  removeFromCart: (productId: number, setOptionId?: string) => void;
  updateCartQuantity: (productId: number, quantity: number, setOptionId?: string) => void;
  clearCart: () => void;
  syncCart: () => Promise<void>;

  // Orders
  orders: Order[];
  loadOrders: () => Promise<void>;
  /** Load orders visible to the current user (own orders, or all for admins) */
  loadMyOrders: () => Promise<void>;
  /**
   * Create an order via the `place_order` RPC. Prices, VAT, the total, the FX
   * rate and the stock reservation are all decided by the database — callers
   * pass ids, quantities and a currency choice only.
   */
  placeOrder: (input: {
    items: CartItem[];
    shipping: ShippingAddress;
    paymentMethod: 'bank_transfer' | 'paypal' | 'supply_request';
    poNumber?: string;
    notes?: string;
    chargeCurrency?: string;
    idempotencyKey?: string;
  }) => Promise<{ order?: db.PlacedOrder; error?: string }>;
  /** Pull a freshly paid order back from the server after /api/paypal ran. */
  syncOrderAfterPayment: (orderId: string) => Promise<Order | null>;
  updateOrderStatus: (id: string, status: Order['status']) => Promise<void>;
  updateOrderShipping: (id: string, carrier: string, trackingNumber: string) => Promise<void>;

  // Notifications (server-backed; local state is a cache for the current user)
  notifications: AppNotification[];
  loadNotifications: () => Promise<void>;
  addNotification: (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: (memberId: string) => void;

  // Currency
  selectedCurrency: CurrencyCode;
  setSelectedCurrency: (code: CurrencyCode) => void;

  // UI
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type: 'success' | 'error' | 'info') => void;
  clearToast: () => void;
}

// Saved member carts are restored from the member-scoped server record.
function browserPreferences(value: unknown) {
  const saved = value as { selectedCurrency?: CurrencyCode } | null;
  return { selectedCurrency: getCurrencyInfo(saved?.selectedCurrency ?? 'JPY').code };
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // ── Auth ──────────────────────────────────────────────────
      currentUser: null,
      isAuthenticated: false,
      isAdmin: false,
      authLoading: true,

      clearAuth: () => {
        ++authEpoch;
        ++authRestoreRequest;
        clearCatalogCache();
        set(state => ({ ...signedOutState, catalogVersion: state.catalogVersion + 1 }));
      },
      initAuth: async (reason) => {
        const previous = get().currentUser;
        const knownGuest = reason === 'navigation' && !previous && !get().authLoading;
        const epoch = authEpoch;
        const request = ++authRestoreRequest;
        const current = () => epoch === authEpoch && request === authRestoreRequest;
        if (!knownGuest) set({ authLoading: true });
        try {
          const { data: { session }, error } = await db.getSession();
          if (!current()) return;
          if (knownGuest && !error && !session?.user) return;
          if (error || !session?.user) { clearCatalogCache(); set(state => ({ ...signedOutState, catalogVersion: state.catalogVersion + 1 })); return; }
          const member = await db.fetchMemberByAuthId(session.user.id);
          if (!current()) return;
          if (!member) { clearCatalogCache(); set(state => ({ ...signedOutState, catalogVersion: state.catalogVersion + 1 })); return; }
          if (get().currentUser && get().currentUser?.id !== member.id) set(signedOutState);
          set({ currentUser: member, isAuthenticated: true, isAdmin: member.isAdmin, authLoading: false });
          // Recheck membership on every route. Coalesce recent cart, wishlist and inbox reads
          // only when this buyer still has exactly the same trading privileges.
          if (reason === 'navigation' && previous?.id === member.id && previous.status === member.status
              && previous.isAdmin === member.isAdmin && !get().cartError && !get().wishlistError
              && Date.now() - lastRelatedReadAt < RELATED_READ_INTERVAL_MS) return;
          lastRelatedReadAt = Date.now();
          void get().syncCart().catch(() => {});
          void get().loadNotifications().catch(() => {});
          void get().syncWishlist();
        } catch {
          if (current()) { clearCatalogCache(); set(state => ({ ...signedOutState, catalogVersion: state.catalogVersion + 1 })); }
        }
      },

      login: async (email, password) => {
        const epoch = authEpoch;
        const { data, error } = await db.signIn(email.trim(), password);
        if (error) throw error;
        if (epoch !== authEpoch) { await db.signOut('local'); return false; }
        if (!data.user) return false;
        const member = await db.fetchMemberByAuthId(data.user.id);
        if (epoch !== authEpoch) return false;
        if (!member) {
          await db.signOut('local');
          set(signedOutState);
          throw new Error('profile_unavailable');
        }
        if (get().currentUser && get().currentUser?.id !== member.id) set(signedOutState);
        set({ currentUser: member, isAuthenticated: true, isAdmin: member.isAdmin, authLoading: false });
        void get().syncCart().catch(() => {});
        void get().loadNotifications().catch(() => {});
          void get().syncWishlist();
        return true;
      },

      logout: async (scope = 'local') => {
        ++authEpoch;
        ++authRestoreRequest;
        try {
          const { error } = await db.signOut(scope);
          if (error) { get().showToast(''+i18n.t('authFlow.logoutFailed'), 'error'); return false; }
          try { if (typeof window !== 'undefined') sessionStorage.removeItem('welmes-registration-draft'); } catch { /* Storage may be unavailable. */ }
          clearCatalogCache();
          set(state => ({ ...signedOutState, catalogVersion: state.catalogVersion + 1 }));
          return true;
        } catch {
          get().showToast(''+i18n.t('authFlow.logoutFailed'), 'error');
          return false;
        }
      },

      // ── Products ──────────────────────────────────────────────
      catalogVersion: 0,

      invalidateCatalog: () => {
        db.invalidateCatalogCache();
        clearCatalogCache();
        set((state) => ({ catalogVersion: state.catalogVersion + 1 }));
      },

      addProduct: async (product) => {
        const created = await db.insertProduct(product);
        if (created) get().invalidateCatalog();
        return created;
      },

      updateProduct: async (id, updates) => {
        const result = await db.updateProductById(id, updates);
        if (result?.error) return { error: result.error };
        get().invalidateCatalog();
      },

      bulkUpdateProductStatus: async (ids, status) => {
        const { error } = await db.bulkUpdateProductStatusByIds(ids, status);
        if (error) return { error: { message: error.message } };
        get().invalidateCatalog();
      },

      deleteProduct: async (id) => {
        const {error}=await db.deleteProductById(id);
        if(error)throw error;
        get().invalidateCatalog();
      },

      // ── Members ───────────────────────────────────────────────
      members: [],

      loadMembers: async () => {
        const epoch = authEpoch;
        const members = await db.fetchAllMembers();
        if (epoch === authEpoch && get().isAdmin) set({ members });
      },

      registerMember: async ({ companyName, businessNumber, representative, phone, address, certificateFile, businessCountry, agreeTerms, agreePrivacy, agreeMarketing }) => {
        const { data: { user }, error: authError } = await db.supabase.auth.getUser();
        if (authError || !user) return { error: 'SIGN_IN_REQUIRED' };
        const fields = { companyName, businessNumber, representative, phone, address, businessCountry };
        // Preserve the application before uploading, so a failed upload can be retried.
        const draft = await db.saveBusinessApplication(fields);
        if (draft.error) return { error: draft.error.message };
        if (draft.member) set({ currentUser: draft.member });
        let certificatePath = draft.member?.certificatePath;
        if (certificateFile) {
          certificatePath = (await db.uploadCertificate(user.id, certificateFile)) ?? undefined;
          if (!certificatePath) return { error: 'CERTIFICATE_UPLOAD_FAILED' };
        }
        if (!certificatePath) return { error: 'CERTIFICATE_REQUIRED' };
        const certificateDraft = await db.saveBusinessApplication({ ...fields, certificatePath });
        if (certificateDraft.error) return { error: certificateDraft.error.message };
        if (certificateDraft.member) set({ currentUser: certificateDraft.member });
        const result = await db.saveBusinessApplication({ ...fields, certificatePath }, true,
          { terms: agreeTerms, privacy: agreePrivacy, marketing: agreeMarketing, version: REGISTRATION_VERSION });
        if (result.error) return { error: result.error.message };
        if (result.member) set({ currentUser: result.member, isAuthenticated: true, isAdmin: result.member.isAdmin });
        return {};
      },

      updateMember: async (id, updates) => {
        const { data, error } = await db.updateMemberById(id, updates);
        if (error) {
          console.error('[updateMember]', error.message);
          return { error: error.message };
        }
        if (!data) return { error: 'MEMBER_NOT_SAVED' };
        const saved = db.rowToMember(data as Record<string, unknown>);
        set((state) => {
          const updatedMembers = state.members.map((m) =>
            m.id === id ? saved : m
          );
          const updatedCurrent =
            state.currentUser?.id === id
              ? saved
              : state.currentUser;
          return { members: updatedMembers, currentUser: updatedCurrent };
        });
        return {};
      },

      approveMember: async (id) => {
        // Only announce the decision once the database actually accepted it —
        // otherwise a failed update still emailed the member "approved".
        const { error } = await db.updateMemberById(id, { status: 'approved' });
        if (error) {
          console.error('[approveMember]', error.message);
          return { error: error.message };
        }
        set((state) => ({
          members: state.members.map((m) =>
            m.id === id ? { ...m, status: 'approved' as const } : m
          ),
        }));
        const member = get().members.find((m) => m.id === id);
        if (member) {
          get().addNotification({ memberId: id, type: 'member_approved' });
        }
        return {};
      },

      rejectMember: async (id) => {
        const { error } = await db.updateMemberById(id, { status: 'rejected' });
        if (error) {
          console.error('[rejectMember]', error.message);
          return { error: error.message };
        }
        set((state) => ({
          members: state.members.map((m) =>
            m.id === id ? { ...m, status: 'rejected' as const } : m
          ),
        }));
        const member = get().members.find((m) => m.id === id);
        if (member) {
          get().addNotification({ memberId: id, type: 'member_rejected' });
        }
        return {};
      },

      // ── Account wishlist (server-backed; local values are only a migration seed) ──
      wishlist: [], wishlistOwner: null, wishlistLoading: false, wishlistError: false, wishlistSaving: [],
      syncWishlist: async () => {
        const user = get().currentUser;
        if (!user) return;
        const epoch = authEpoch, request = ++wishlistRequest;
        set({ wishlistLoading: true, wishlistError: false });
        try {
          const ids = await db.loadMyWishlist(initialLegacyWishlist);
          initialLegacyWishlist = [];
          if (epoch === authEpoch && user.id === get().currentUser?.id && request === wishlistRequest) set({ wishlist: ids, wishlistOwner: user.id, wishlistLoading: false });
        } catch {
          if (epoch === authEpoch && request === wishlistRequest) set({ wishlistLoading: false, wishlistError: true });
        }
      },
      toggleWishlist: async (productId) => {
        const user = get().currentUser;
        if (!user || get().wishlistLoading || get().wishlistError || get().wishlistSaving.includes(productId)) return false;
        const epoch = authEpoch;
        set(state => ({ wishlistSaving: [...state.wishlistSaving, productId] }));
        const job = wishlistQueue.then(async () => {
          if (epoch !== authEpoch || get().currentUser?.id !== user.id) return false;
          ++wishlistRequest;
          const saved = !get().wishlist.includes(productId);
          try {
            await db.saveWishlistItem(productId, saved);
            const ids = await db.loadMyWishlist();
            if (epoch !== authEpoch || get().currentUser?.id !== user.id) return false;
            set({ wishlist: ids, wishlistOwner: user.id, wishlistLoading: false, wishlistError: false });
            return true;
          } catch {
            if (epoch === authEpoch) get().showToast(''+i18n.t('common.error'), 'error');
            return false;
          } finally {
            if (epoch === authEpoch) set(state => ({ wishlistLoading: false, wishlistSaving: state.wishlistSaving.filter(id => id !== productId) }));
          }
        });
        wishlistQueue = job.catch(() => false);
        return job;
      },
      clearWishlist: async () => {
        const user = get().currentUser;
        if (!user || get().wishlistLoading || get().wishlistSaving.length) return false;
        const epoch = authEpoch;
        ++wishlistRequest; set({ wishlistLoading: true });
        try {
          await db.clearMyWishlist();
          const ids = await db.loadMyWishlist();
          if (epoch !== authEpoch || get().currentUser?.id !== user.id) return false;
          set({ wishlist: ids, wishlistOwner: user.id });return true;
        } catch { get().showToast(''+i18n.t('common.error'), 'error');return false; }
        finally { if(epoch === authEpoch)set({wishlistLoading:false}); }
      },
      isWishlisted: (productId) => get().wishlist.includes(productId),

      // ── Cart (synced with server when logged in) ─────────────
      cart: [],
      cartLoading: false,
      cartError: false,

      syncCart: async () => {
        const { currentUser } = get();
        if (!currentUser) return;
        const epoch = authEpoch;
        const current = () => epoch === authEpoch && get().currentUser?.id === currentUser.id;
        set({ cartLoading: true, cartError: false });
        await cartSync.restore(
          () => db.fetchServerCart(currentUser.id),
          cart => set({ cart, cartLoading: false, cartError: false }),
          current,
          () => set({ cartLoading: false, cartError: true }),
        );
      },

      addCartBatch: async items => {
        const member = get().currentUser;
        if (!member || member.status !== 'approved' || !canEditCart(get()) || !items.length) return false;
        const epoch = authEpoch;
        const current = () => epoch === authEpoch && get().currentUser?.id === member.id;
        cartSync.invalidate();
        set({ cartLoading: true });
        try {
          await cartSync.write(async () => {
            const cart = await db.addServerCartBatch(member.id, items);
            if (current()) set({ cart, cartLoading: false, cartError: false });
          }, current);
          return current();
        } catch {
          if (current()) {
            set({cartLoading:false, cartError:true});
            get().showToast(i18n.t('common.error'), 'error');
            await get().syncCart();
          }
          return false;
        }
      },

      addToCart: (product, quantity = 1, setOption) => {
        if (!canEditCart(get()) || !Number.isInteger(quantity) || quantity<=0) return false;
        if (get().currentUser) {
          void get().addCartBatch([{product,quantity,setOption}]);
          return true;
        }
        cartSync.invalidate();
        const cart=get().cart;
        const old=cart.find(item=>item.product.id===product.id && item.setOption?.id===setOption?.id);
        set({cart:old?cart.map(item=>item===old?{product,setOption,quantity:old.quantity+quantity}:item):[...cart,{product,setOption,quantity}]});
        return true;
      },

      removeFromCart: (productId, setOptionId) => get().updateCartQuantity(productId,0,setOptionId),

      updateCartQuantity: (productId, quantity, setOptionId) => {
        const state=get();
        if (!canEditCart(state) || !Number.isInteger(quantity) || quantity<0 || quantity>10000) return;
        const previous=state.cart.find(item=>item.product.id===productId && item.setOption?.id===setOptionId);
        if (!previous || previous.quantity===quantity) return;
        if (state.currentUser && quantity>previous.quantity) {
          void state.addCartBatch([{...previous,quantity:quantity-previous.quantity}]);
          return;
        }
        cartSync.invalidate();
        set({cart:quantity===0?state.cart.filter(item=>item!==previous):state.cart.map(item=>item===previous?{...item,quantity}:item)});
        const member=state.currentUser;
        if(member)persistCartChange(member,()=>db.reduceCartQuantity(member.id,productId,setOptionId,previous.quantity,quantity));
      },

      clearCart: () => {
        cartSync.invalidate();
        set({ cart: [], cartLoading: false, cartError: false });
        const { currentUser } = get();
        if (currentUser) persistCartChange(currentUser, () => db.clearServerCart(currentUser.id));
      },

      // ── Orders ────────────────────────────────────────────────
      orders: [],

      loadOrders: async () => {
        const epoch = authEpoch;
        const orders = await db.fetchOrders();
        if (epoch === authEpoch && get().isAdmin) set({ orders });
      },

      loadMyOrders: async () => {
        const user = get().currentUser;
        if (!user) return;
        const epoch = authEpoch;
        const orders = user.isAdmin
          ? await db.fetchOrders()
          : await db.fetchOrdersByMemberId(user.id);
        if (epoch === authEpoch && get().currentUser?.id === user.id) set({ orders });
      },

      placeOrder: async (input) => {
        // No stock call here any more: `place_order` re-prices the cart, takes
        // stock and writes the order in a single transaction, so there is no
        // window in which stock is taken but the order failed to save.
        const { order, error } = await db.placeOrder(input);
        if (error || !order) return { error: error ?? 'ORDER_FAILED' };

        // Refresh from the server rather than optimistically inserting: the
        // totals, id and payment state all come from the database now.
        get().loadMyOrders();
        get().invalidateCatalog(); // stock counts changed; visible pages refetch
        const created = await db.fetchOrderById(order.orderId);
        const user = get().currentUser;
        if (created && user?.email && order.sourcingPaymentState !== 'held') {
          emailOrderPlaced(created, user.email);
        }
        return { order };
      },

      /** Called after /api/paypal finished creating + capturing server-side. */
      syncOrderAfterPayment: async (orderId) => {
        const order = await db.fetchOrderById(orderId);
        get().loadMyOrders();
        get().invalidateCatalog();
        const user = get().currentUser;
        if (order && user?.email) {
          emailOrderPlaced(order, user.email);
        }
        return order;
      },

      updateOrderStatus: async (id, status) => {
        const {error}=await db.updateOrderStatusById(id, status, get().orders.find(o=>o.id===id)?.status??'');
        if(error)throw error;
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id ? { ...o, status } : o
          ),
        }));
        const order = get().orders.find((o) => o.id === id);
        if (order) {
          get().addNotification({
            memberId: order.memberId,
            type: 'order_status',
            orderId: id,
            orderStatus: status,
          });
          // An in-app notification alone is invisible until the buyer next
          // opens the site, which is no good for a cancellation.
          const member = get().members.find((m) => m.id === order.memberId) ?? await db.fetchAdminMember(order.memberId);
          if (member?.email) {
            emailOrderStatusChanged(order, member.email);
          }
        }
      },

      updateOrderShipping: async (id, carrier, trackingNumber) => {
        const shippedAt = new Date().toISOString().split('T')[0];
        const {error}=await db.updateOrderShippingById(id, carrier, trackingNumber, get().orders.find(o=>o.id===id)?.status??'');
        if(error)throw error;
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id
              ? { ...o, status: 'shipped' as const, trackingCarrier: carrier, trackingNumber, trackingShippedAt: shippedAt }
              : o
          ),
        }));
        const order = get().orders.find((o) => o.id === id);
        const member = get().members.find((m) => m.id === order?.memberId) ?? (order ? await db.fetchAdminMember(order.memberId) : null);
        if (member?.email && order) {
          emailOrderShipped(member.email, id, order.memberName, carrier, trackingNumber, shippedAt);
        }
        if (order) {
          get().addNotification({
            memberId: order.memberId,
            type: 'order_shipped',
            orderId: id,
            carrier,
            trackingNumber,
          });
        }
      },

      // ── Notifications (stored in Supabase so they reach the target member) ──
      notifications: [],

      loadNotifications: async () => {
        const user = get().currentUser;
        if (!user) {
          set({ notifications: [] });
          return;
        }
        const epoch = authEpoch;
        const notifications = await db.fetchNotificationsByMemberId(user.id);
        if (epoch === authEpoch && get().currentUser?.id === user.id) set({ notifications });
      },

      addNotification: async (n) => {
        const created = await db.insertNotification(n);
        // Only mirror into local state when it's for the current user
        // (admins create notifications for other members)
        const user = get().currentUser;
        if (created && user && created.memberId === user.id) {
          set((state) => ({
            notifications: [created, ...state.notifications].slice(0, 100),
          }));
        }
      },

      markNotificationRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
        }));
        db.markNotificationReadById(id);
      },

      markAllNotificationsRead: () => {
        const user = get().currentUser;
        if (!user) return;
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.memberId === user.id ? { ...n, read: true } : n
          ),
        }));
        db.markAllNotificationsReadByMemberId(user.id);
      },

      clearNotifications: (memberId) => {
        set((state) => ({
          notifications: state.notifications.filter((n) => n.memberId !== memberId),
        }));
        db.deleteNotificationsByMemberId(memberId);
      },

      // ── Currency ──────────────────────────────────────────────
      selectedCurrency: 'JPY' as CurrencyCode,
      setSelectedCurrency: (code) => set({ selectedCurrency: code }),

      // ── UI ────────────────────────────────────────────────────
      toast: null,
      showToast: (message, type) => set({ toast: { message, type } }),
      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'welmes-store',
      skipHydration: true,
      version: 1,
      migrate: browserPreferences,
      merge: (persisted, current) => ({ ...current, ...browserPreferences(persisted) }),
      partialize: state => ({ selectedCurrency: state.selectedCurrency }),
    }
  )
);
