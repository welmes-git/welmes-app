import PublicBuyerInvite from '../components/PublicBuyerInvite';
import { buyerSupportEnabled, useBuyerSupport } from '../lib/buyerSupport';
import { supportCopy } from '../content/supportCopy';
import { brandDisplayName } from '../lib/brandDisplay';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { useTranslation } from 'react-i18next';
import { localizedName } from '../lib/productName';
import { MIN_PASSWORD_LENGTH, authErrorKey } from '../lib/authFlow';
import { supabase } from '../lib/supabase';
import * as db from '../lib/db';
import type { Order } from '../store/useStore';
import { accountAccess } from '../lib/memberAccount';
import { formatRecordedAmount } from '../lib/accountOrders';
import { prepareReorder, mergeReorderCart } from '../lib/reorder';
import { cartQuoteMatches } from '../lib/cartQuote';
import { canEditCart } from '../lib/cartSync';
import { recoveryCopy } from '../content/recoveryCopy';
import { PHONE_COUNTRIES, getCountryCallingCode, phoneCountry, splitPhone, internationalPhone, type CountryCode } from '../lib/registrationPhone';
import {
  Package,
  User,
  Lock,
  ChevronRight,
  Truck,
  AlertCircle,
  Eye,
  EyeOff,
  Building2,
  MapPin,
  CreditCard,
  Printer,
  Heart, LayoutDashboard, RefreshCw, Search, ArrowUpRight, CheckCircle2, LogOut,
} from 'lucide-react';

type Tab = 'overview' | 'orders' | 'account' | 'security';

import WiseTransferInstructions from '../components/WiseTransferInstructions';
import { BANK_ACCOUNT } from '../config/bankAccounts';

export default function MyAccount() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const formatPrice = (amount: number) => formatRecordedAmount(amount, i18n.language);
  const [params, setParams] = useSearchParams();
  const {
    isAuthenticated,
    currentUser,
    members,
    logout,
    showToast,
  } = useStore();

  const tab = (['overview', 'orders', 'account', 'security'].includes(params.get('tab') || '') ? params.get('tab') : 'overview') as Tab;
  const setTab = (next: Tab) => { setParams({ tab: next }); };
  const [copiedField,setCopiedField] = useState<string | null>(null);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderLoadingState, setOrderLoading] = useState(true);
  const [settledOrderQuery, setSettledOrderQuery] = useState('');
  const [orderError, setOrderError] = useState(false);
  const [search, setSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [reordering, setReordering] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState<{ orderId: string; productIds: number[] } | null>(null);
  const reorderBusy = useRef(false);
  const recovery = recoveryCopy[i18n.language] || recoveryCopy.en;
  const requestId = useRef(0);
  const memberId = currentUser?.id;
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
  const [counts,setCounts]=useState({all:0,active:0,unpaid:0});
  const [next,setNext]=useState<db.OrderCursor|null>(null);
  const [pages,setPages]=useState<{query:string;history:db.OrderCursor[]}>({query:'',history:[]});
  const query=JSON.stringify([memberId,tab,search,orderStatus,from,to]);
  const cursor=tab==='orders' && pages.query===query ? pages.history.at(-1) || null : null;
  const orderReadKey=JSON.stringify([query,cursor]);
  const orderLoading=orderLoadingState || settledOrderQuery!==orderReadKey;
  const refreshOrders = useCallback(async () => {
    if (!memberId) return;
    const request = ++requestId.current;
    setOrderLoading(true); setOrderError(false);
    try {
      const history=tab==='orders';
      const data=await db.memberOrderPage(history?search:'',history?orderStatus:'all',history?from:'',history?to:'',cursor);
      if (request === requestId.current) {
        setOrders(data.items.filter(order=>order.memberId===memberId)); setCounts(data.counts); setNext(data.next);
      }
    } catch { if (request === requestId.current) setOrderError(true); }
    finally { if (request === requestId.current) { setSettledOrderQuery(orderReadKey); setOrderLoading(false); } }
  }, [memberId,tab,search,orderStatus,from,to,cursor,orderReadKey,setOrderLoading,setOrderError,setOrders,setCounts,setNext]);
  useEffect(() => {
    const requests=requestId;
    if (tab!=='overview' && tab!=='orders')return;
    const timer=setTimeout(()=>{setOrders([]);setNext(null);void refreshOrders();},tab==='orders' && search.trim()?180:0);
    return ()=>{clearTimeout(timer);++requests.current;};
  }, [refreshOrders,tab,search]);

  const [decisionBusy,setDecisionBusy] = useState(false);
  async function respondToSupply(item:number, revision:number, decision:'quote'|'wait'|'cancel') {
    setDecisionBusy(true);
    try {
      const result=await supabase.rpc('member_procurement_decision',{item,expected:revision,decision});
      if(result.error)throw result.error;
      await refreshOrders();
      showToast(t('supply.response.saved'),'success');
    } catch { showToast(t('common.error'),'error'); } finally { setDecisionBusy(false); }
  }

  /* ── Account Info form ── */
  const [accountForm, setAccountForm] = useState({
    companyName:     currentUser?.companyName ?? '',
    representative:  currentUser?.representative ?? '',
    phone:           currentUser?.phone ?? '',
    address:         currentUser?.address ?? '',
  });
  const [accountSaving, setAccountSaving] = useState(false);
  const [phoneRegion, setPhoneRegion] = useState<CountryCode>(splitPhone(currentUser?.phone || '', phoneCountry(currentUser?.businessCountry || 'JP')).country);
  const accountBusy = useRef(false);
  const resetAccount = () => {
    if (!currentUser) return;
    setAccountForm({companyName: currentUser.companyName, representative: currentUser.representative, phone: currentUser.phone, address: currentUser.address});
    setPhoneRegion(splitPhone(currentUser.phone, phoneCountry(currentUser.businessCountry || 'JP')).country);
  };

  /* ── Password form ── */
  const [pwForm, setPwForm] = useState({
    current: '',
    next: '',
    confirm: '',
  });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });
  const [pwSaving, setPwSaving] = useState(false);
  const profileId = useRef(currentUser?.id);
  useEffect(() => {
    if (profileId.current === currentUser?.id) return;
    profileId.current = currentUser?.id;
    setAccountForm({companyName:currentUser?.companyName || '',representative:currentUser?.representative || '',phone:currentUser?.phone || '',address:currentUser?.address || ''});
    setPhoneRegion(splitPhone(currentUser?.phone || '',phoneCountry(currentUser?.businessCountry || 'JP')).country);
    setPwForm({current:'',next:'',confirm:''});
  }, [currentUser]);

  /* ── Guards ── */
  if (!isAuthenticated || !currentUser) {
    return (
      <div className="max-w-[640px] mx-auto px-4 py-20 text-center">
        <User size={48} className="mx-auto text-line-strong mb-4" />
        <h2 className="font-serif text-[22px] font-normal leading-8 text-ink-700 mb-2">{t('account.loginRequired')}</h2>
        <p className="text-[14px] text-ink-500 mb-6">{t('account.loginRequiredDesc')}</p>
        <button
          onClick={() => navigate('/login')}
          className="px-6 py-2.5 bg-ink-700 text-white rounded-sm text-[14px] hover:bg-ink-900 transition-colors"
        >
          {t('account.goToLogin')}
        </button>
      </div>
    );
  }

  /* ── Data ── */
  const myOrders = settledOrderQuery === orderReadKey ? orders.filter(order => order.memberId === currentUser.id) : [];
  const visibleOrders = myOrders;
  const access = accountAccess(currentUser);
  const accountDirty = accountForm.phone !== currentUser.phone || accountForm.address !== currentUser.address;

  const memberRecord = members.find((m) => m.id === currentUser.id);
  const approvalStatus = currentUser.isAdmin ? 'approved' : (memberRecord?.status ?? currentUser.status);

  /* ── Handlers ── */
  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (access !== 'contact') return;
    if (!accountForm.companyName.trim() || !accountForm.representative.trim()) {
      showToast(t('common.required'), 'error');
      return;
    }
    if (accountBusy.current || !accountDirty) return;
    const phone = internationalPhone(accountForm.phone, phoneRegion);
    if (!phone) { showToast(t('signup.invalidPhone'), 'error'); return; }
    accountBusy.current = true; setAccountSaving(true);
    try {
      const owner = currentUser!.id;
      const saved = await db.updateMyContact(phone, accountForm.address);
      if (useStore.getState().currentUser?.id !== owner || saved.id !== owner) return;
      useStore.setState({currentUser:saved});
      setAccountForm({companyName:saved.companyName,representative:saved.representative,phone:saved.phone,address:saved.address});
      showToast(t('account.infoUpdated'), 'success');
    } catch { showToast(t('common.error'), 'error'); }
    finally { accountBusy.current = false; setAccountSaving(false); }
  }

  async function handleReorder(order: Order) {
    const initial = useStore.getState();
    if (reorderBusy.current || initial.currentUser?.id !== order.memberId || initial.currentUser.status !== 'approved' || !canEditCart(initial)) return;
    reorderBusy.current = true; setReordering(order.id); setReorderError(null);
    const originalCart = initial.cart;
    try {
      const products = await db.fetchProductsByIds(order.items.map(item => item.product.id));
      const result = prepareReorder(order.items, products, originalCart);
      if (result.issues.length || !result.items.length) {
        setReorderError({ orderId: order.id, productIds: [...new Set(result.issues.map(issue => issue.productId))] });
        return;
      }
      const combined = mergeReorderCart(originalCart, result.items);
      const priced = await db.quoteOrder(combined, order.shippingAddress || {});
      const current = useStore.getState();
      // An identity or cart change during either read invalidates the entire attempt.
      if (current.currentUser?.id !== initial.currentUser?.id || current.currentUser?.status !== 'approved' || current.cart !== originalCart || !canEditCart(current)) return;
      if (priced.error || !cartQuoteMatches(priced.quote, combined)) throw new Error('Reorder quote unavailable');
      if (!await current.addCartBatch(result.items)) throw new Error('Cart unavailable');
      navigate('/checkout');
    } catch { setReorderError({ orderId: order.id, productIds: [] }); }
    finally { reorderBusy.current = false; setReordering(null); }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwForm.current || !pwForm.next || !pwForm.confirm) {
      showToast(t('common.required'), 'error');
      return;
    }
    if (pwForm.next.length < MIN_PASSWORD_LENGTH) {
      showToast(t('account.passwordHint'), 'error');
      return;
    }
    if (pwForm.next !== pwForm.confirm) {
      showToast(t('auth.passwordMismatch'), 'error');
      return;
    }
    if (pwSaving) return;
    setPwSaving(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email: currentUser!.email, password: pwForm.current });
      if (signInErr) { showToast(t(authErrorKey(signInErr)), 'error'); return; }
      const { error: updateErr } = await supabase.auth.updateUser({ password: pwForm.next, current_password: pwForm.current });
      if (updateErr) { showToast(t(authErrorKey(updateErr)), 'error'); return; }
      setPwForm({ current: '', next: '', confirm: '' });
      showToast(t('account.passwordUpdated'), 'success');
    } catch (error) { showToast(t(authErrorKey(error)), 'error'); }
    finally { setPwSaving(false); }
  }

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: t('accountHub.overview'), icon: <LayoutDashboard size={16} /> },
    { key: 'orders',   label: t('account.myOrders'),    icon: <Package size={16} /> },
    { key: 'account',  label: t('account.accountInfo'), icon: <User size={16} /> },
    { key: 'security', label: t('account.security'),    icon: <Lock size={16} /> },
  ];

  // Status is a 6px dot + text; only completed/cancelled earn a signal color
  const statusDot: Record<string, string> = {
    pending:    'bg-ink-300',
    processing: 'bg-ink-500',
    shipped:    'bg-ink-900',
    completed:  'bg-signal-ok',
    cancelled:  'bg-signal-error',
  };

  return (
    <div className="bg-canvas min-h-screen pb-16">
      {/* Page header */}
      <div className="bg-white border-b border-line">
        <div className="max-w-[1200px] mx-auto px-4 py-8">
          <h1 className="font-serif text-[30px] font-normal leading-[38px] text-ink-700">{t('account.title')}</h1>
          <p className="mt-2 text-sm text-ink-500">{t('accountHub.subtitle')}</p>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 pt-6 flex flex-col lg:flex-row gap-6">

        {/* ── Sidebar ── */}
        <aside className="lg:w-[240px] shrink-0 space-y-3">
          {/* Profile card */}
          <div className="bg-white rounded-sm border border-line p-4">
            <div className="w-12 h-12 rounded-full border border-line flex items-center justify-center mb-3">
              <User size={22} className="text-ink-700" />
            </div>
            <p className="text-[14px] font-bold text-ink-900 leading-tight">{currentUser.companyName}</p>
            <p className="text-[12px] text-ink-500 mt-1 break-all">{currentUser.email}</p>
            <div className="mt-3">
              {approvalStatus === 'approved' ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-signal-ok" /> {t('account.verifiedBusiness')}
                </span>
              ) : approvalStatus === 'pending' ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-ink-500" /> {t('account.pendingReview')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-signal-error" /> {approvalStatus==='suspended'?t('accountHub.suspended',{defaultValue:'Trading access suspended'}):t('account.notApproved')}
                </span>
              )}
            </div>
          </div>

          {/* Nav */}
          <div className="bg-white rounded-none border border-line overflow-hidden grid grid-cols-2 lg:block">
            {tabs.map((tabItem) => (
              <button
                key={tabItem.key}
                onClick={() => setTab(tabItem.key)}
                aria-current={tab === tabItem.key ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-4 py-3.5 text-[13px] font-medium transition-colors border-b border-line last:border-0 ${
                  tab === tabItem.key
                    ? 'bg-sunken font-bold text-ink-900 shadow-[inset_2px_0_0_var(--wm-ink-900)]'
                    : 'text-ink-700 hover:bg-sunken'
                }`}
              >
                <span className="flex items-center gap-2">
                  {tabItem.icon}
                  {tabItem.label}
                </span>
                <ChevronRight size={14} className="text-line-strong" />
              </button>
            ))}
            {approvalStatus === 'approved' && <>
              <Link to="/quotations" className="w-full flex items-center justify-between px-4 py-3.5 text-[13px] font-medium text-ink-700 hover:bg-sunken border-b border-line">
                <span className="flex items-center gap-2"><Package size={16} />{t('rfq.title', {defaultValue:'Quotations'})}</span><ChevronRight size={14} className="text-line-strong" />
              </Link>
              <Link to="/supply-availability" className="block border-b border-line px-4 py-3.5 text-[13px]">{t('productDetail.reviewAvailability', {defaultValue:'Supply and purchase conditions'})}</Link>
              <Link to="/product-reviews" className="block border-b border-line px-4 py-3.5 text-[13px]">{t('productDetail.reviewDocuments', {defaultValue:'Product and destination evidence'})}</Link>
              <Link to="/trade-documents" className="w-full flex items-center justify-between px-4 py-3.5 text-[13px] font-medium text-ink-700 hover:bg-sunken border-b border-line">
                <span className="flex items-center gap-2"><Printer size={16} />{t('tradeDocuments.title', {defaultValue:'Trade documents'})}</span><ChevronRight size={14} className="text-line-strong" />
              </Link>
            </>}
            <button
              onClick={() => navigate('/wishlist')}
              className="w-full flex items-center justify-between px-4 py-3.5 text-[13px] font-medium transition-colors text-ink-500 hover:bg-sunken"
            >
              <span className="flex items-center gap-2">
                <Heart size={16} />
                {t('account.wishlist')}
              </span>
              <ChevronRight size={14} className="text-line-strong" />
            </button>
          </div>
        </aside>

        {/* ── Main Content ── */}
        <div className="flex-1 min-w-0">

          {tab === 'overview' && <div className="space-y-6">
            <section className="bg-[#FAFAF8] border border-line p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4"><div><p className="text-xs tracking-widest text-ink-500">WELMES BUSINESS</p><h2 className="font-serif text-2xl mt-3 break-words">{currentUser.companyName}</h2><p className="mt-3 text-sm leading-6 text-ink-500">{approvalStatus==='suspended'?t('accountHub.suspensionHelp',{defaultValue:'New price access, quotations and orders are restricted. Contact WELMES for review. Existing order and support records remain available.'}):t(approvalStatus === 'approved' ? 'accountHub.approvedIntro' : 'accountHub.pendingIntro')}</p></div>{approvalStatus === 'approved' ? <CheckCircle2 className="shrink-0 mt-1" size={24} /> : <AlertCircle className="shrink-0 mt-1" size={24} />}</div>
              {approvalStatus !== 'approved' && <Link to="/pending" className="inline-flex mt-4 underline text-sm">{t('accountHub.application')}</Link>}
              {currentUser.reviewReason && <p className="mt-3 text-sm">{currentUser.reviewReason}</p>}
              <Link to="/products" className="inline-flex items-center gap-2 mt-5 px-5 py-3 bg-ink-900 text-white text-sm rounded-sm">{t('account.startShopping')}<ArrowUpRight size={16} /></Link>
            </section>
            {approvalStatus === 'approved' && <PublicBuyerInvite />}
            <div className="grid grid-cols-3 gap-2 sm:gap-4">{[{label:t('account.myOrders'),value:counts.all,status:'all'},{label:t('accountHub.active'),value:counts.active,status:'active'},{label:t('accountHub.unpaid'),value:counts.unpaid,status:'unpaid'}].map(item => <button key={item.label} onClick={() => {setOrderStatus(item.status);setTab('orders');}} className="bg-white border border-line p-4 sm:p-5 text-left hover:border-ink-500"><p className="text-xs text-ink-500">{item.label}</p><p className="text-3xl mt-3 tabular-nums">{orderLoading || orderError ? '—' : item.value}</p></button>)}</div>
            <section className="bg-white border border-line p-5 sm:p-6"><div className="flex justify-between gap-3"><h2 className="font-serif text-xl">{t('accountHub.recent')}</h2><button onClick={() => setTab('orders')} className="text-sm underline">{t('accountHub.viewOrders')}</button></div>
              {orderLoading ? <p role="status" className="py-8 text-sm">{t('common.loading')}</p> : orderError ? <button onClick={() => void refreshOrders()} className="mt-5 text-sm underline">{t('accountHub.loadError')}</button> : !myOrders.length ? <p className="mt-5 text-sm text-ink-500">{t('account.noOrdersDesc')}</p> : myOrders.slice(0,3).map(order => <button key={order.id} onClick={() => {setExpandedOrder(order.id);setSearch('');setOrderStatus('all');setFrom('');setTo('');setPages({query:'',history:[]});setTab('orders');}} className="w-full text-left py-4 border-b border-line last:border-0 flex justify-between gap-3"><div className="min-w-0"><p className="text-sm font-medium break-all">{order.id}</p><p className="text-xs text-ink-500 mt-1">{order.date} · {t(`status.${order.status}`)}</p></div><span className="text-sm shrink-0">{formatRecordedAmount(order.chargeAmount ?? order.total,i18n.language,order.chargeCurrency || 'JPY')}</span></button>)}
            </section>
            <div className="grid sm:grid-cols-2 gap-4">{[{label:t('account.accountInfo'),body:t('accountHub.profileIntro'),tab:'account' as Tab},{label:t('account.security'),body:t('accountHub.securityIntro'),tab:'security' as Tab}].map(item => <button key={item.tab} onClick={() => setTab(item.tab)} className="border border-line bg-white p-6 text-left hover:border-ink-500"><h3 className="font-medium">{item.label}</h3><p className="mt-2 text-sm leading-6 text-ink-500">{item.body}</p></button>)}</div>
          </div>}
          {/* ══ TAB: MY ORDERS ══ */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[22px] font-normal leading-8 text-ink-700">{t('account.orderHistory')}</h2>
                <span className="text-[13px] text-ink-500">{t('account.orders', { count: counts.all })}</span>
              </div>

              <div className="bg-white border border-line p-4 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-ink-500" /><input aria-label={t('accountHub.search')} placeholder={t('accountHub.search')} value={search} onChange={e => setSearch(e.target.value)} className={`${inputCls} pl-9`} /></div>
                <select aria-label={t('accountHub.filter')} value={orderStatus} onChange={e => setOrderStatus(e.target.value)} className={inputCls + ' sm:!w-auto'}>{['all','active','unpaid','pending','processing','shipped','completed','cancelled'].map(status => <option key={status} value={status}>{t(['all','active','unpaid'].includes(status) ? `accountHub.${status}` : `status.${status}`)}</option>)}</select>
                <button aria-label={t('accountHub.refresh')} disabled={orderLoading} onClick={() => void refreshOrders()} className="border border-line px-3 py-2 flex items-center justify-center gap-2 disabled:opacity-50"><RefreshCw size={16} />{t('accountHub.refresh')}</button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label>{t('supply.startDate')} <input type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)} /></label>
                <label>{t('supply.endDate')} <input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)} /></label>
                {cursor && <button disabled={orderLoading} onClick={()=>setPages({query,history:pages.history.slice(0,-1)})}>{t('supply.previous')}</button>}
                {next && !orderError && <button disabled={orderLoading} onClick={()=>setPages({query,history:[...(pages.query===query?pages.history:[]),next]})}>{t('supply.next')}</button>}
              </div>
              <p className="text-xs text-ink-500">{t('accountHub.recordedPrices')}</p>
              {orderError && <div role="alert" className="border border-line bg-white p-4 text-sm"><p>{t('accountHub.loadError')}</p><button onClick={() => void refreshOrders()} className="underline mt-2">{t('brands.retry')}</button></div>}
              {orderLoading ? <div role="status" className="bg-white border border-line p-10 text-sm">{t('common.loading')}</div> : orderError ? null : counts.all === 0 ? (
                <div className="bg-white rounded-sm border border-line py-16 text-center">
                  <Package size={44} className="mx-auto text-line-strong mb-3" />
                  <p className="text-[14px] text-ink-500 mb-1">{t('account.noOrders')}</p>
                  <p className="text-[12px] text-ink-300 mb-5">{t('account.noOrdersDesc')}</p>
                  <Link
                    to="/products"
                    className="inline-block px-5 py-2 bg-ink-700 text-white text-[13px] rounded-sm hover:bg-ink-900 transition-colors"
                  >
                    {t('account.startShopping')}
                  </Link>
                </div>
              ) : (
                !visibleOrders.length ? <div className="p-10 text-center bg-white border border-line"><p>{t('accountHub.noMatches')}</p><button className="underline mt-3 text-sm" onClick={() => {setSearch('');setOrderStatus('all');setFrom('');setTo('');setPages({query:'',history:[]});}}>{t('accountHub.clear')}</button></div> : visibleOrders.map((order) => {
                  const dotCls = statusDot[order.status] ?? statusDot.pending;
                  const isExpanded = expandedOrder === order.id;
                  return (
                    <div key={order.id} className="bg-white rounded-sm border border-line overflow-hidden">
                      {/* Order header */}
                      <button
                        aria-expanded={isExpanded}
                        aria-controls={`order-${order.id}`}
                        onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                        className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sunken transition-colors text-left"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <div>
                            <p className="text-[13px] font-bold text-ink-900 font-mono">{order.id}</p>
                            <p className="text-[12px] text-ink-300 mt-0.5">{order.date}</p>
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-700 w-fit">
                            <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />{t(`status.${order.status}`)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="text-[16px] font-bold tabular-nums text-ink-900">{formatRecordedAmount(order.chargeAmount ?? order.total, i18n.language, order.chargeCurrency || 'JPY')}</p>
                            {order.vat !== undefined && (
                              <>
                              <p className="text-[11px] text-ink-500">{t('accountHub.payment')}: {t(`accountHub.${order.paymentStatus || 'unknown'}`)}</p>
                              {order.paymentReviewRequired && <p className="mt-1 text-xs text-amber-800">{t('accountHub.paymentReviewRequired',{defaultValue:'Payment review required'})}</p>}
                              {!!order.refundedAmount && <p className="mt-1 text-xs">{t('accountHub.recordedRefund',{defaultValue:'Refunded amount (recorded)'})}: {formatRecordedAmount(order.refundedAmount,i18n.language,order.refundCurrency||order.chargeCurrency||'JPY')}</p>}
                              {order.disputeStatus && <p className="mt-1 text-xs">{t('accountHub.dispute',{defaultValue:'Payment dispute'})}: {order.disputeStatus}</p>}
                              </>
                            )}
                          </div>
                          <ChevronRight
                            size={16}
                            className={`text-line-strong transition-transform shrink-0 ${isExpanded ? 'rotate-90' : ''}`}
                          />
                        </div>
                      </button>

                      {order.status !== 'cancelled' && order.sourcingPaymentState === 'held' && <p className="px-5 pb-3 text-sm" role="note">{t('supply.paymentHeld')}</p>}
                      {isExpanded && order.status !== 'cancelled' && order.sourcingPaymentState === 'released' && order.paymentStatus === 'unpaid' && !order.paymentReviewRequired &&
                        order.items.every(item=>!item.supplyConfirmation || item.supplyConfirmation.state==='confirmed') && <div className="px-5 pb-3 text-sm">
                        {order.paymentDueAt && <p>{t('checkout.paymentDueNote',{date:new Date(order.paymentDueAt).toLocaleDateString(i18n.language)})}</p>}
                        {BANK_ACCOUNT.accountName.trim() && BANK_ACCOUNT.currency === order.chargeCurrency
                          ? <WiseTransferInstructions orderPlaced copiedField={copiedField} onCopy={(value,field)=>{void navigator.clipboard.writeText(value).then(()=>setCopiedField(field),()=>showToast(t('common.error'),'error'));}} />
                          : <p>{t('checkout.bankTransferContact')}</p>}
                      </div>}
                      {approvalStatus === 'approved' && order.items.length > 0 && <div className="px-5 pb-4 space-y-2">
                        <button type="button" disabled={reordering !== null} onClick={() => void handleReorder(order)} className="border border-line px-3 py-2 text-xs font-medium disabled:opacity-50" aria-busy={reordering === order.id}>{reordering === order.id ? t('common.loading') : recovery.reorder}</button>
                        <p className="text-xs leading-5 text-ink-500">{recovery.reorderReview}</p>
                        {reorderError?.orderId === order.id && <div role="alert" className="text-xs text-signal-error"><p>{recovery.reorderError}</p>{reorderError.productIds.map(id => <Link key={id} to={`/products/${id}`} className="mt-2 mr-3 inline-block underline">{localizedName(order.items.find(item => item.product.id === id)!.product, i18n.language)}</Link>)}</div>}
                      </div>}
                      <div className="px-5 pb-3 flex flex-wrap justify-between items-center gap-3 text-xs text-ink-500">
                        <Link className="underline" to={`/fulfilments?order=${encodeURIComponent(order.id)}`}>{t('accountHub.fulfilments', {defaultValue:'Shipments, delivery and returns'})}</Link>
                        {buyerSupportEnabled && <button type="button" className="text-xs underline" onClick={()=>useBuyerSupport.getState().show({orderId:order.id})}>{(supportCopy[i18n.language] || supportCopy.en).launcher}</button>}
                        <span>{order.paymentMethod ? order.paymentMethod === 'paypal' ? 'PayPal' : t('checkout.bankTransfer') : t('accountHub.unknown')}</span>                          <Link
                            to={`/order/${order.id}/print`}
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 w-8 h-8 flex items-center justify-center text-ink-500 hover:text-ink-900 hover:bg-sunken rounded-sm transition-colors border border-line"
                            title={t('account.printOrder')}
                            aria-label={t('account.printOrder')}
                          >
                            <Printer size={14} />
                          </Link>
</div>
                      {/* Expanded details */}
                      {isExpanded && (
                        <div id={`order-${order.id}`} className="border-t border-line px-5 py-4 space-y-4">
                          {/* Items */}
                          {order.items.length > 0 ? (
                            <div>
                              <p className="text-[11px] font-bold text-ink-500 uppercase tracking-[0.02em] mb-3">{t('account.itemsOrdered')}</p>
                              <div className="space-y-3">
                                {order.items.map((item, idx) => (
                                  <div key={idx} className="flex items-center gap-3">
                                    <img
                                      src={item.product.image}
                                      alt={localizedName(item.product, i18n.language)}
                                      onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/48x48/f0f0f0/999?text=IMG'; }}
                                      className="w-12 h-12 object-cover rounded-sm border border-line shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-[12px] text-ink-300 uppercase">{brandDisplayName(item.product.brand, i18n.language)}</p>
                                      <p className="text-[13px] text-ink-700 truncate">{localizedName(item.product, i18n.language)}</p>
                                      {item.supplyConfirmation && <p className="mt-1 text-xs text-ink-500">
                                        {t('supply.progress.'+item.supplyConfirmation.state)}{['partial','confirmed'].includes(item.supplyConfirmation.state) ? ` · ${item.supplyConfirmation.confirmed}/${item.supplyConfirmation.requested}` : ''}
                                      </p>}
                                      {item.supplyConfirmation?.item && typeof item.supplyConfirmation.revision==='number' && ['pending','processing'].includes(order.status) && ['partial','failed'].includes(item.supplyConfirmation.state) &&
                                        <div className="my-1 space-y-1 text-xs">
                                          <p>{t('supply.response.notice')}</p>
                                          {item.supplyConfirmation.choice ? <p>{t('supply.response.saved')} · {t('supply.response.'+item.supplyConfirmation.choice)}</p> :
                                            <div className="flex flex-wrap gap-2">{(['quote','wait','cancel'] as const).map(choice=><button key={choice} disabled={decisionBusy}
                                              className="underline" onClick={()=>void respondToSupply(item.supplyConfirmation!.item!,item.supplyConfirmation!.revision!,choice)}>{t('supply.response.'+choice)}</button>)}</div>}
                                          {item.supplyConfirmation.choice==='quote'&&item.supplyConfirmation.rfq&&<Link to="/quotations" className="underline">{t('supply.response.terms')}</Link>}
                                        </div>}
                                      {item.setOption && (
                                        <p className="text-[11px] text-ink-500 truncate">
                                          <span className="font-bold text-ink-900">{item.setOption.id}</span> · {item.setOption.description}
                                        </p>
                                      )}
                                    </div>
                                    <div className="text-right shrink-0">
                                      <p className="text-[13px] font-semibold">×{item.quantity}</p>
                                      <p className="text-[12px] tabular-nums text-ink-500">{formatPrice((item.setOption?.wholesalePrice ?? item.product.wholesalePrice) * item.quantity)}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-[12px] text-ink-300">{t('accountHub.noItems')}</p>
                          )}

                          {/* Shipping */}
                          {order.shippingAddress && (
                            <div className="bg-sunken rounded-sm p-3">
                              <p className="text-[11px] font-bold text-ink-500 uppercase tracking-[0.02em] mb-1.5">{t('account.shippingAddress')}</p>
                              <p className="text-[13px] text-ink-500">
                                {order.shippingAddress.company} · {t('checkout.attn')}: {order.shippingAddress.recipient}
                              </p>
                              <p className="text-[12px] text-ink-500">
                                {order.shippingAddress.addressLine1}, {order.shippingAddress.city} {order.shippingAddress.zipCode}, {order.shippingAddress.country}
                              </p>
                            </div>
                          )}

                          {/* Tracking */}
                          {order.trackingNumber && (
                            <div className="bg-sunken border border-line rounded-sm p-3">
                              <p className="text-[11px] font-bold text-ink-500 uppercase tracking-[0.02em] mb-2 flex items-center gap-1.5">
                                <Truck size={13} />
                                {t('account.shipmentTracking')}
                              </p>
                              <div className="flex items-center justify-between gap-3 flex-wrap">
                                <div>
                                  <p className="text-[13px] text-ink-700 font-medium">{order.trackingCarrier}</p>
                                  <p className="text-[13px] font-mono text-ink-500">{order.trackingNumber}</p>
                                  {order.trackingShippedAt && (
                                    <p className="text-[11px] text-ink-300 mt-0.5">{t('account.shippedOn')} {order.trackingShippedAt}</p>
                                  )}
                                </div>
                                <a
                                  href={`https://www.17track.net/en/track#nums=${encodeURIComponent(order.trackingNumber)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="shrink-0 h-8 px-4 bg-ink-700 text-white text-[12px] rounded-sm flex items-center gap-1.5 hover:bg-ink-900 transition-colors"
                                >
                                  <Truck size={12} />
                                  {t('account.trackPackage')}
                                </a>
                              </div>
                            </div>
                          )}

                          {/* PO / Notes */}
                          {(order.poNumber || order.notes) && (
                            <div className="flex gap-4 text-[12px] text-ink-500">
                              {order.poNumber && <p>{t('account.po')}: <span className="font-medium text-ink-500">{order.poNumber}</span></p>}
                              {order.notes && <p>{t('account.notes')}: <span className="font-medium text-ink-500">{order.notes}</span></p>}
                            </div>
                          )}

                          {/* Price breakdown */}
                          <div className="border-t border-line pt-3 space-y-1 text-[13px]">
                            {order.subtotal !== undefined && (
                              <div className="flex justify-between text-ink-500">
                                <span>{t('checkout.subtotal')}</span>
                                <span className="tabular-nums">{formatPrice(order.subtotal)}</span>
                              </div>
                            )}
                            {order.vat !== undefined && (
                              <div className="flex justify-between text-ink-500">
                                <span>{t('accountHub.tax')}</span>
                                <span className="tabular-nums">{formatPrice(order.vat)}</span>
                              </div>
                            )}
                            <div className="flex justify-between font-bold text-ink-900 pt-1 border-t border-line">
                              <span>{t('account.total')}</span>
                              <span className="tabular-nums">{formatPrice(order.total)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ══ TAB: ACCOUNT INFO ══ */}
          {tab === 'account' && (
            <div className="space-y-5">
              <h2 className="font-serif text-[22px] font-normal leading-8 text-ink-700">{t('account.accountInfo')}</h2>

              {/* Read-only info */}
              <div className="bg-white rounded-sm border border-line overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex items-center gap-2">
                  <CreditCard size={15} className="text-ink-500" />
                  <h3 className="text-[14px] font-medium text-ink-700">{t('account.businessReg')}</h3>
                  <span className="text-[11px] text-ink-300 ml-1">({t('account.readOnly')})</span>
                </div>
                <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InfoRow label={t('auth.email')} value={currentUser.email} />
                  <InfoRow label={t('auth.businessRegNo')} value={currentUser.businessNumber} />
                  {/* `members` is only loaded for admins — fall back to the
                      signed-in user's own record so this isn't always "—" */}
                  <InfoRow label={t('accountHub.memberSince')} value={memberRecord?.registeredDate ?? currentUser.registeredDate ?? '—'} />
                  <InfoRow
                    label={t('account.status')}
                    value={
                      approvalStatus === 'approved' ? t('account.verifiedBusiness')
                      : approvalStatus === 'pending' ? t('account.pendingReview')
                      : approvalStatus==='suspended'?t('accountHub.suspended',{defaultValue:'Trading access suspended'}):t('account.notApproved')
                    }
                  />
                </div>
              </div>

              <div className="bg-[#FAFAF8] border border-line p-5 text-sm leading-6">
                <p>{access==='restricted'?t('accountHub.suspensionHelp',{defaultValue:'New price access, quotations and orders are restricted. Contact WELMES for review. Existing order and support records remain available.'}):t(access === 'contact' ? 'accountGuard.identity' : access === 'review' ? 'accountGuard.review' : 'accountGuard.application')}</p>
                {access === 'contact'||access==='restricted' ? <Link to="/support" className="inline-block mt-3 underline">{t('footer.support')}</Link> : <Link to={access === 'review' ? '/pending' : '/register'} className="inline-block mt-3 underline">{t(access === 'review' ? 'accountHub.application' : 'accountGuard.editApplication')}</Link>}
              </div>
              {/* Editable contact fields only for approved businesses */}
              {access === 'contact' && <div className="bg-white rounded-sm border border-line overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex items-center gap-2">
                  <Building2 size={15} className="text-ink-500" />
                  <h3 className="text-[14px] font-medium text-ink-700">{t('account.companyDetails')}</h3>
                </div>
                <form onSubmit={handleSaveAccount} className="px-5 py-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <AField label={t('auth.companyName')}>
                      <input
                        aria-label={t('auth.companyName')} required autoComplete="organization"
                        readOnly
                        value={accountForm.companyName}
                        onChange={(e) => setAccountForm({ ...accountForm, companyName: e.target.value })}
                        className={inputCls}
                      />
                    </AField>
                    <AField label={t('auth.representative')}>
                      <input
                        aria-label={t('auth.representative')} required autoComplete="name"
                        readOnly
                        value={accountForm.representative}
                        onChange={(e) => setAccountForm({ ...accountForm, representative: e.target.value })}
                        className={inputCls}
                      />
                    </AField>
                  </div>
                  <AField label={t('auth.phone')}>
                    <div className="relative">
                      <select aria-label={t('signup.phoneCountry')} disabled={accountSaving} value={phoneRegion} onChange={e => setPhoneRegion(e.target.value as CountryCode)} className={inputCls + ' mb-2'}>{PHONE_COUNTRIES.map(country => <option key={country} value={country}>{new Intl.DisplayNames([i18n.language], {type:'region'}).of(country)} (+{getCountryCallingCode(country)})</option>)}</select>
                      <input
                        aria-label={t('auth.phone')}
                        disabled={accountSaving}
                        value={accountForm.phone}
                        onChange={(e) => {const value=e.target.value;if(value.trim().startsWith('+'))setPhoneRegion(splitPhone(value,phoneRegion).country);setAccountForm({ ...accountForm, phone: value });}}
                        type="tel" autoComplete="tel"
                        className={inputCls}
                      />
                    </div>
                  </AField>
                  <AField label={t('auth.address')}>
                    <div className="relative">
                      <MapPin size={14} className="absolute left-3 top-3.5 text-ink-300" />
                      <textarea
                        aria-label={t('auth.address')} autoComplete="street-address"
                        disabled={accountSaving}
                        value={accountForm.address}
                        onChange={(e) => setAccountForm({ ...accountForm, address: e.target.value })}
                        rows={2}
                        className={`${inputCls} pl-8 resize-none`}
                      />
                    </div>
                  </AField>
                  <div className="flex justify-end gap-3 pt-1">
                    <button type="button" onClick={resetAccount} disabled={accountSaving || !accountDirty} className="px-4 py-2 text-sm underline disabled:opacity-50">{t('accountHub.cancelChanges')}</button>
                    <button
                      type="submit"
                      disabled={accountSaving || !accountDirty}
                      className="px-6 py-2.5 bg-ink-700 text-white rounded-sm text-[13px] hover:bg-ink-900 transition-colors disabled:opacity-50"
                    >
                      {accountSaving ? t('account.saving') : t('account.saveChanges')}
                    </button>
                  </div>
                </form>
              </div>}
            </div>
          )}

          {/* ══ TAB: SECURITY ══ */}
          {tab === 'security' && (
            <div className="space-y-5">
              <h2 className="font-serif text-[22px] font-normal leading-8 text-ink-700">{t('account.securitySettings')}</h2>

              <div className="bg-white rounded-sm border border-line overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex items-center gap-2">
                  <Lock size={15} className="text-ink-500" />
                  <h3 className="text-[14px] font-medium text-ink-700">{t('account.changePassword')}</h3>
                </div>

                <form onSubmit={handleChangePassword} className="px-5 py-5 space-y-4 max-w-[400px]">
                  {[
                    { key: 'current' as const, label: t('account.currentPassword') },
                    { key: 'next'    as const, label: t('account.newPassword') },
                    { key: 'confirm' as const, label: t('account.confirmNewPassword') },
                  ].map(({ key, label }) => (
                    <AField key={key} label={label}>
                      <div className="relative">
                        <input
                          type={showPw[key] ? 'text' : 'password'}
                          aria-label={label}
                          value={pwForm[key]}
                          onChange={(e) => setPwForm({ ...pwForm, [key]: e.target.value })}
                          className={`${inputCls} pr-10`}
                          autoComplete={key === 'current' ? 'current-password' : 'new-password'}
                          required
                          minLength={key === 'current' ? undefined : MIN_PASSWORD_LENGTH}
                        />
                        <button
                          type="button"
                          aria-label={t(showPw[key] ? 'signup.hidePassword' : 'signup.showPassword')}
                          onClick={() => setShowPw({ ...showPw, [key]: !showPw[key] })}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-300 hover:text-ink-500"
                        >
                          {showPw[key] ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </AField>
                  ))}

                  <div className="bg-sunken rounded-sm p-3 flex gap-2 text-[12px] text-ink-500">
                    <AlertCircle size={14} className="text-ink-300 shrink-0 mt-0.5" />
                    <span>{t('account.passwordHint')}</span>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={pwSaving}
                      className="px-6 py-2.5 bg-ink-700 text-white rounded-sm text-[13px] hover:bg-ink-900 transition-colors disabled:opacity-50"
                    >
                      {pwSaving ? t('account.updating') : t('account.updatePassword')}
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-white border border-line p-5"><h3 className="font-medium text-sm">{t('accountHub.devices')}</h3><p className="text-sm leading-6 text-ink-500 mt-2">{t('accountHub.devicesIntro')}</p><button type="button" className="flex items-center gap-2 mt-4 text-sm underline" onClick={async () => {if(window.confirm(t('accountHub.confirmLogout')) && await logout('global'))navigate('/login');}}><LogOut size={15} />{t('accountHub.logoutAll')}</button></div>
              {/* Login info */}
              <div className="bg-white rounded-sm border border-line overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex items-center gap-2">
                  <User size={15} className="text-ink-500" />
                  <h3 className="text-[14px] font-medium text-ink-700">{t('account.loginInfo')}</h3>
                </div>
                <div className="px-5 py-4 space-y-3">
                  <InfoRow label={t('account.loginEmail')} value={currentUser.email} />
                  <InfoRow label={t('account.accountType')} value={currentUser.isAdmin ? t('account.administrator') : t('account.businessMember')} />
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

/* ── Shared helpers ── */
const inputCls =
  'w-full px-3 py-2.5 border border-line-control rounded-sm bg-white text-[13px] text-ink-700 placeholder:text-ink-300 focus:outline-none focus:border-ink-900 transition-colors';

function AField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[12px] font-medium text-ink-500 mb-1">{label}<span className="block mt-1">{children}</span></label>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-bold text-ink-500 uppercase tracking-[0.02em] mb-0.5">{label}</p>
      <p className="text-[13px] text-ink-700 font-medium">{value || '—'}</p>
    </div>
  );
}
