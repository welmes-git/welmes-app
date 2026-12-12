import { BUSINESS_COUNTRIES } from '../config/businessCountryCodes';
import { LANGUAGE_NAMES, LOCALES } from '../lib/localeRouting';
import PublicBuyerInvite from '../components/PublicBuyerInvite';
import { useTranslation } from 'react-i18next';
import { affiliateIntakeCopy, intakeVersion } from '../content/affiliateIntake';
import { PaidAgreement, type PaidOffer, LifetimeShare, LifetimeSummary, type LifetimeMetrics } from '../components/LifetimeAffiliate';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BarChart3, ChartNoAxesCombined, CircleHelp, Copy, Link2, PackageSearch, Search, Wallet, Download } from 'lucide-react';
import { useStore } from '../store/useStore';
import { supabase } from '../lib/supabase';
import { serializeAffiliateCsv } from '../lib/affiliateCsv';

type Application = {
  id: string;
  status: string;
  terms_version: string;
  review_reason: string | null;
  created_at: string;
};

type AffiliateProduct = {
  product: {
    id: number;
    name: string;
    name_en?: string | null;
    brand?: string | null;
    category?: string | null;
    image?: string | null;
    jan?: string | null;
    supply_status?: string;
  };
  direct_rate_bps: number;
};

type AffiliateLink = {
  id: string;
  code: string;
  product_id: number | null;
  link_type?: 'product' | 'invitation' | 'category' | 'campaign' | 'collection';
  channel_label: string | null;
  campaign_label: string | null;
  status: string;
  created_at: string;
};

const navigation = [
  { path: '/partners/dashboard', label: 'Overview', icon: ChartNoAxesCombined },
  { path: '/partners/products', label: 'Products', icon: PackageSearch },
  { path: '/partners/links', label: 'Links', icon: Link2 },
  { path: '/partners/referrals', label: 'Lifetime Referrals', icon: ChartNoAxesCombined },
  { path: '/partners/earnings', label: 'Earnings', icon: Wallet },
  { path: '/partners/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/partners/payouts', label: 'Payouts', icon: Wallet },
  { path: '/partners/resources', label: 'Resources', icon: CircleHelp },
  { path: '/partners/settings', label: 'Settings', icon: CircleHelp },
];

type PartnerReport = {
  lifetime?: LifetimeMetrics;
  generated_at: string;
  days: number;
  balance: { available_minor: number; net_balance_minor: number; paid_minor: number; confirmed_gross_minor: number; confirmed_net_minor: number };
  settlement?: { period_start: string; cutoff_at: string; eligible_minor: number; policy_ready: boolean };
  kpis: { estimated_minor: number; on_hold_minor: number; confirmed_minor: number; paid_minor: number; qualified_clicks: number; attributed_orders: number; paid_orders: number; referred_sales_minor: number };
  daily: { day: string; clicks: number; orders: number; sales_minor: number; commission_minor: number }[];
  links: (AffiliateLink & { qualified_clicks: number; orders: number; sales_minor: number })[];
  earnings: { commission_type?: string; order_id?: string; id: number; type: string; status: string; amount_minor: number; created_at: string; reason: string; product_id: number | null; rate_bps: number | null; eligible_net_minor: number | null; order_line_id: number | null }[];
  payouts: { id: string; amount_minor: number; status: string; period_start: string; period_end: string; requested_at: string; paid_at: string | null; reason: string | null; transfer_reference: string | null; evidence_reference: string | null }[];
  profile: { account_status: string; partner_type: string; application_id: string; country: string; language: string; contact_name: string; contact_email: string; business_name: string | null; channels: { type: string; url: string }[] };
  terms: { version: string; accepted_at: string; source: string }[];
};

export default function Partners() {
  const owner = useStore(state => state.currentUser?.authId);
  return <PartnerWorkspace key={owner ?? 'guest'} />;
}

function PartnerWorkspace() {
  const location = useLocation();
  const { i18n } = useTranslation();
  const intake = affiliateIntakeCopy(i18n.language);
  const regions = new Intl.DisplayNames([intake.language], { type: 'region' });
  const { isAuthenticated, currentUser } = useStore();
  const email = currentUser?.email ?? '';
  const [application, setApplication] = useState<Application | null>(null);
  const [accountStatus, setAccountStatus] = useState<'loading' | 'active' | 'none' | 'error'>('loading');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [acceptedRevision, setAcceptedRevision] = useState(0);
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [linkChannelLabel, setLinkChannelLabel] = useState('');
  const [linkCampaignLabel, setLinkCampaignLabel] = useState('');
  const [rateFilter, setRateFilter] = useState('all');
  const [productSort, setProductSort] = useState('newest');
  const [productPage, setProductPage] = useState(0);
  const [products, setProducts] = useState<AffiliateProduct[]>([]);
  const [productTotal, setProductTotal] = useState(0);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [creatingProductId, setCreatingProductId] = useState<number | null>(null);
  const [links, setLinks] = useState<AffiliateLink[]>([]);
  const [linksLoading, setLinksLoading] = useState(false);
  const [linksError, setLinksError] = useState('');
  const [report, setReport] = useState<PartnerReport | null>(null);
  const [reportError, setReportError] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [commissionType, setCommissionType] = useState('all');
  const [reportDays, setReportDays] = useState(30);
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [programStatus,setProgramStatus] = useState<{program_public:boolean;lifetime_acquisition_enabled?:boolean;invitation_links_enabled?:boolean;applications_open:boolean;link_creation_enabled:boolean;payout_requests_enabled:boolean;direct_commission_enabled?:boolean;attribution_enabled?:boolean;minimum_payout_minor:number}|null>(null);
  const [form, setForm] = useState({
    partnerType: 'individual', country: '', language: intake.language as string, contactName: '', businessName: '',
    channelType: 'website', channelUrl: '', accepted: false,
  });
  const isApply = location.pathname === '/partners/apply';
  const activeNav = navigation.find(item => location.pathname.startsWith(item.path));
  const enabled=Boolean(programStatus?.program_public && programStatus.applications_open);
  const linkCreationEnabled=programStatus?.link_creation_enabled ?? false;
  const earningActive=Boolean(programStatus?.lifetime_acquisition_enabled && programStatus?.direct_commission_enabled && programStatus?.attribution_enabled);
  const intakeOnly=!earningActive;
  const [offer,setOffer]=useState<PaidOffer|null>(null);
  const [offerError,setOfferError]=useState(false);
  const partnerReady=earningActive && Boolean(offer?.ready && offer.accepted_at);
  useEffect(()=>{
    if(accountStatus!=='active')return;
    let live=true;
    void supabase.rpc('affiliate_my_offer').then(({data,error})=>{
      if(!live)return;
      setOfferError(Boolean(error));
      setOffer(error?null:data as PaidOffer|null);
    });
    return ()=>{live=false;};
  },[accountStatus,acceptedRevision,location.pathname]);

  useEffect(()=>{
    let live=true;
    void supabase.rpc('affiliate_public_status').then(({data})=>{if(live&&data)setProgramStatus(data as typeof programStatus);});
    return()=>{live=false;};
  },[]);

  useEffect(() => {
    const reportPaths = ['/partners/referrals','/partners/dashboard','/partners/analytics','/partners/earnings','/partners/payouts','/partners/settings','/partners/links'];
    if (accountStatus !== 'active' || !reportPaths.includes(location.pathname)) return;
    let live = true;
    const timer=window.setTimeout(() => {
      setReportLoading(true);
      setReportError('');
      void supabase.rpc('affiliate_partner_report', { p_days: reportDays }).then(({ data, error }) => {
        if (!live) return;
        if (error) {
          setReport(null);
          setReportError('Partner reporting data could not be loaded.');
        } else setReport(data as PartnerReport);
        setReportLoading(false);
      });
    },0);
    return () => { live = false; window.clearTimeout(timer); };
  }, [accountStatus, location.pathname, reportDays]);

  useEffect(() => {
    let live = true;
    async function loadPartnerState() {
      if (!isAuthenticated) {
        if (live) setAccountStatus('none');
        return;
      }
      const { data: auth } = await supabase.auth.getUser();
      const authId = auth.user?.id;
      if (!authId) {
        if (live) setAccountStatus('error');
        return;
      }
      const [accountResult, applicationResult] = await Promise.all([
        supabase.from('affiliate_accounts').select('id,status').eq('auth_user_id', authId).maybeSingle(),
        supabase.from('affiliate_applications').select('id,status,review_reason,created_at,terms_version').eq('auth_user_id', authId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (!live) return;
      if (accountResult.error || applicationResult.error) {
        setAccountStatus('error');
        return;
      }
      setAccountStatus(accountResult.data?.status === 'active' ? 'active' : 'none');
      setApplication(applicationResult.data as Application | null);
    }
    void loadPartnerState();
    return () => { live = false; };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!partnerReady || !linkCreationEnabled || location.pathname !== '/partners/products') return;
    let live = true;
    const [minRate, maxRate] = rateFilter === 'all' ? [null, null] : [100, 100];
    const request = window.setTimeout(() => {
      if (!live) return;
      setProductsLoading(true);
      setProductsError('');
      void supabase.rpc('affiliate_search_products', {
        p_search: productSearch.trim() || null,
        p_category: productCategory.trim() || null,
        p_min_rate_bps: minRate,
        p_max_rate_bps: maxRate,
        p_sort: productSort,
        p_limit: 24,
        p_offset: productPage * 24,
      }).then(({ data, error }) => {
        if (!live) return;
        if (error) {
          setProductsError(error.message.includes('CLOSED')
            ? 'Product discovery and link creation are currently closed.'
            : 'Products could not be loaded. Try again later.');
          setProducts([]);
          setProductTotal(0);
        } else {
          const result = data as { items?: AffiliateProduct[]; total?: number };
          setProducts(result.items || []);
          setProductTotal(Number(result.total || 0));
        }
        setProductsLoading(false);
      });
    }, 0);
    return () => { live = false; window.clearTimeout(request); };
  }, [accountStatus, location.pathname, productSearch, productCategory, rateFilter, productSort, productPage, partnerReady, linkCreationEnabled]);

  useEffect(() => {
    if (accountStatus !== 'active' || location.pathname !== '/partners/links') return;
    let live = true;
    const request = window.setTimeout(() => {
      if (!live) return;
      setLinksLoading(true);
      setLinksError('');
      void supabase.from('affiliate_links')
        .select('id,code,link_type,product_id,channel_label,campaign_label,status,created_at')
        .order('created_at', { ascending: false })
        .limit(100)
        .then(({ data, error }) => {
          if (!live) return;
          if (error) setLinksError('Links could not be loaded. Try again later.');
          else setLinks((data || []) as AffiliateLink[]);
          setLinksLoading(false);
        });
    }, 0);
    return () => { live = false; window.clearTimeout(request); };
  }, [accountStatus, location.pathname]);

  async function copyLink(code: string) {
    const url = new URL(`/r/${encodeURIComponent(code)}`, window.location.origin).toString();
    await navigator.clipboard.writeText(url);
    setMessage('Affiliate link copied.');
  }

  async function createProductLink(productId: number) {
    setCreatingProductId(productId);
    setMessage('');
    const idempotencyKey = crypto.randomUUID();
    const { data, error } = await supabase.rpc('create_affiliate_product_link', {
      p_product_id: productId,
      p_channel_label: linkChannelLabel.trim() || null,
      p_campaign_label: linkCampaignLabel.trim() || null,
      p_idempotency_key: idempotencyKey,
    });
    setCreatingProductId(null);
    if (error || !data) {
      setMessage(error?.message.includes('CLOSED')
        ? 'Link creation is currently closed.'
        : 'This product is not available for affiliate links.');
      return;
    }
    const created = data as AffiliateLink;
    setLinks(current => [created, ...current.filter(link => link.id !== created.id)]);
    try {
      await copyLink(created.code);
    } catch {
      setMessage(`Link created: ${new URL(`/r/${encodeURIComponent(created.code)}`, window.location.origin)}`);
    }
  }

  async function submitProductSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProductPage(0);
  }

  async function setLinkStatus(link: AffiliateLink, status: 'active' | 'disabled') {
    const { data, error } = await supabase.rpc('set_affiliate_link_status', { p_link_id: link.id, p_status: status });
    if (error) {
      setMessage(error.message.includes('CLOSED') ? 'Links cannot be reactivated while the program is closed.' : 'Link status could not be updated.');
      return;
    }
    setLinks(current => current.map(item => item.id === link.id ? { ...item, status: String(data) } : item));
    setMessage(status === 'disabled' ? 'Link deactivated.' : 'Link reactivated.');
  }

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    if (!enabled) {
      setMessage('Applications are currently closed.');
      return;
    }
    if (!form.accepted) {
      setMessage('Read and acknowledge the application terms and privacy notice to continue.');
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.rpc('submit_affiliate_application', {
      p_partner_type: form.partnerType,
      p_country_code: form.country,
      p_language: form.language,
      p_contact_name: form.contactName.trim(),
      p_contact_email: email,
      p_business_name: form.partnerType === 'business' ? form.businessName.trim() : null,
      p_channels: form.partnerType === 'individual' ? [{type:'member'}] : [{ type: form.channelType, url: form.channelUrl.trim() }],
      p_terms_version: intakeVersion,
    });
    setSubmitting(false);
    if (error) {
      setMessage(error.message.includes('CLOSED') ? 'Applications are currently closed.' : 'We could not submit your application. Review the details and try again.');
      return;
    }
    setApplication({ id: String(data), terms_version: intakeVersion, status: 'submitted', review_reason: null, created_at: new Date().toISOString() });
    setMessage('');
    setForm({...form, contactName:'', businessName:'', channelUrl:'', accepted:false});
  }

  async function withdraw() {
    if (!application || submitting || !window.confirm(intake.confirmWithdraw)) return;
    setSubmitting(true);
    const {data,error} = await supabase.rpc('withdraw_affiliate_intake', {p_application_id:application.id});
    setSubmitting(false);
    if (error || data !== true) { setMessage(intake.refresh); return; }
    setApplication(null);
    setMessage(intake.withdrawn);
  }

  async function requestPayout() {
    if (!report?.settlement?.policy_ready || report.settlement.eligible_minor < (programStatus?.minimum_payout_minor ?? 1000)) return;
    setPayoutSubmitting(true);
    setMessage('');
    const period = report.settlement.period_start;
    const { error } = await supabase.rpc('affiliate_request_payout', { p_period_start: period, p_idempotency_key: crypto.randomUUID() });
    setPayoutSubmitting(false);
    if (error) setMessage(error.message.includes('CLOSED') ? 'Payout requests are currently closed.' : error.message.includes('MINIMUM') ? 'The minimum payout balance has not been reached.' : 'Payout request could not be submitted.');
    else {
      setMessage('Payout request submitted for review.');
      const { data } = await supabase.rpc('affiliate_partner_report', { p_days: reportDays });
      if (data) setReport(data as PartnerReport);
    }
  }

  function downloadAnalytics() {
    if (!report) return;
    const rows = [['Day','Qualified clicks','Attributed orders','Paid sales (JPY)','Commission entries (JPY)'], ...report.daily.map(row => [row.day,String(row.clicks),String(row.orders),String(row.sales_minor),String(row.commission_minor)])];
    const csv = serializeAffiliateCsv(rows);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href=url; anchor.download='welmes-partner-analytics.csv'; anchor.click(); URL.revokeObjectURL(url);
  }

  const canApply = accountStatus === 'none' && (!application || ['changes_requested','rejected'].includes(application.status));
  const visibleNav = accountStatus === 'active' ? navigation : navigation.filter(item =>
    ['/partners/dashboard','/partners/resources'].includes(item.path));
  const applicationStatus = application && <div className="my-5 border border-line bg-sunken p-4" role="status">
    <p className="font-medium text-ink-900">{intake.status} · {['submitted','under_review','changes_requested'].includes(application.status)
      ? intake[application.status as 'submitted'|'under_review'|'changes_requested'] : application.status.replaceAll('_', ' ')}</p>
    {application.review_reason && <p className="mt-2 break-words text-sm text-ink-700">{application.review_reason}</p>}
    {[intakeVersion, 'application-2026-12-12'].includes(application.terms_version) && ['submitted','under_review','changes_requested'].includes(application.status) &&
      <button type="button" className="mt-3 min-h-10 text-sm underline" disabled={submitting} onClick={() => void withdraw()}>{intake.withdraw}</button>}
  </div>;
  const title = activeNav?.label || (isApply ? 'Apply to WELMES Partners' : 'WELMES Partners');

  return <div data-welmes-partners="true" className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:py-12">
    {location.pathname === '/partners' ? <>
      <section className="grid gap-10 border-b border-line pb-12 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.12em] text-ink-500">WELMES BUSINESS</p>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight text-ink-900 sm:text-5xl">{earningActive ? 'Refer Once. Earn for a Lifetime.' : intake.title}</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-ink-700">{!enabled && intakeOnly ? intake.waiting : earningActive ? 'Approved partners can earn 1% on eligible repeat purchases under their active program agreement.' : intake.summary}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/partners/apply" className="inline-flex min-h-11 items-center gap-2 bg-ink-900 px-5 text-sm font-medium text-white hover:bg-ink-700">{intake.apply} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link to={isAuthenticated ? '/partners/dashboard' : '/login?returnTo=%2Fpartners%2Fdashboard'} className="inline-flex min-h-11 items-center border border-line-strong px-5 text-sm font-medium text-ink-900">{isAuthenticated ? intake.workspace : intake.login}</Link>
          </div>
          {programStatus && !enabled && <p className="mt-3 text-sm text-ink-500" role="status">{intake.closed}</p>}
        </div>
        <div className="grid grid-cols-3 border-y border-line py-5">
          <div className="pr-3"><p className="text-2xl font-semibold tabular-nums text-ink-900">1%</p><p className="mt-1 text-xs text-ink-500">{earningActive ? 'Eligible purchase commission' : 'Planned eligible purchase rate · not earning yet'}</p></div>
          <div className="border-l border-line px-4"><p className="text-2xl font-semibold tabular-nums text-ink-900">Lifetime</p><p className="mt-1 text-xs text-ink-500">{earningActive ? 'Member referral duration' : 'Planned referral duration · not active'}</p></div>
          <div className="border-l border-line pl-4"><p className="text-2xl font-semibold tabular-nums text-ink-900">JPY</p><p className="mt-1 text-xs text-ink-500">{programStatus?.payout_requests_enabled ? 'Payout requests open' : 'Payouts closed'}</p></div>
        </div>
      </section>
      <section className="grid gap-10 border-b border-line py-10 md:grid-cols-3">
        {[
          ['01', 'Apply', 'Choose your applicant type and location. Members can apply without a website. Applications are reviewed before access is granted.'],
          ['02', intakeOnly ? 'Track your application' : 'Share', intakeOnly ? 'Sign in to your workspace to check your application status. No partner account or earning rights are created by applying.' : 'Use the links enabled in your dashboard and clearly disclose affiliate relationships.'],
          ['03', intakeOnly ? 'Wait for activation' : 'Earn', intakeOnly ? 'Referral links, permanent referrals, commissions and payouts are not available yet. We will provide the applicable agreement before compensated activity starts.' : 'Eligible JPY orders are reviewed for payment, delivery and returns before settlement.'],
        ].map(([n, heading, body]) => <article key={n}><p className="text-xs font-medium text-ink-500">{n}</p><h2 className="mt-3 text-lg font-semibold text-ink-900">{heading}</h2><p className="mt-2 max-w-sm text-sm leading-6 text-ink-700">{body}</p></article>)}
      </section>
      <section className="grid gap-10 border-b border-line py-10 md:grid-cols-[.8fr_1.2fr]">
        <div><h2 className="text-2xl font-semibold text-ink-900">How commission is calculated</h2><p className="mt-3 text-sm leading-6 text-ink-700">{earningActive ? 'Commission uses the eligible net product amount at the rate fixed for the order.' : 'The intended future rate is 1%. Applying does not start commissions or create a right to payment.'}</p></div>
        <div className="max-w-xl border border-line p-5">
          <p className="text-sm font-semibold text-ink-900">Eligible net product amount × 1%</p>
          <p className="mt-3 text-sm leading-6 text-ink-700">Shipping, taxes and duties are excluded. Product attribution takes priority for the matching item, and cancellations, refunds, chargebacks and other program eligibility rules can reduce or remove commission.</p>
        </div>
      </section>
      <section className="border-t border-line py-8">
        <h2 className="text-xl font-semibold text-ink-900">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-line border-y border-line">
          {[
            ['Do I need a wholesale account?', 'No. WELMES Partners access is separate from buyer approval and does not grant wholesale pricing or ordering permissions.'],
            ['How is an order attributed?', intakeOnly ? 'Referral attribution is not active. No permanent referrer or commission is assigned through this application.' : 'Product attribution takes priority for matching items. An eligible purchase earns one commission only; existing members are not reassigned.'],
            ['Which orders qualify?', intakeOnly ? 'No new orders earn affiliate commission during application intake. The existing store and wholesale ordering service continue separately.' : 'Only approved products in eligible JPY orders qualify; self-purchases, cancelled orders and excluded products do not.'],
            ['When are commissions confirmed?', intakeOnly ? 'Commission earning has not started. The applicable delivery, return and payment conditions will be provided before activation.' : 'Payment, eligible amounts, delivery and the return period must be verified. Refunds can reverse commission.'],
            ['How are payouts handled?', programStatus?.payout_requests_enabled ? 'Eligible partners may request review of confirmed JPY balances after JST month end. Payment is reviewed separately. Earlier mandatory deadlines take priority.' : 'Payouts are closed. Applying does not create a payment obligation. Compensated activity will open only where WELMES can meet the applicable contract and legal payment deadlines.'],
          ].map(([question, answer]) => <details key={question} className="group py-4"><summary className="cursor-pointer list-none pr-6 text-sm font-medium text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{question}</summary><p className="mt-3 max-w-3xl text-sm leading-6 text-ink-700">{answer}</p></details>)}
        </div>
      </section>
      <section id="program-terms" className="border-t border-line py-8">
        <h2 className="text-xl font-semibold text-ink-900">Current availability and application terms</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink-700" lang={intake.language}>{intakeOnly ? intake.waiting : 'Earning is available only to approved partners under the applicable program agreement.'}</p>
        <p className="mt-3 text-sm"><Link to="/partners/apply#application-notice" className="underline">{intake.privacyLink}</Link> · <Link to="/partners/dashboard" className="underline">Application workspace</Link></p>
        <nav className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm underline"><Link to="/terms">Store terms</Link><Link to="/privacy">Privacy notice</Link><Link to="/partners/resources">Advertising guidance</Link></nav>
      </section>
    </> : <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="lg:border-r lg:border-line lg:pr-6">
        <Link to="/partners" className="text-sm font-medium text-ink-900">WELMES Partners</Link>
        <nav aria-label="Partner navigation" className="mt-5 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
          {visibleNav.map(({ path, label, icon: Icon }) => <Link key={path} to={path} aria-current={location.pathname.startsWith(path) ? 'page' : undefined} className={`flex min-h-10 items-center gap-2 px-3 text-sm ${location.pathname.startsWith(path) ? 'bg-sunken font-medium text-ink-900' : 'text-ink-700 hover:bg-sunken'}`}><Icon size={16} aria-hidden="true" />{label}</Link>)}
        </nav>
      </aside>
      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div><p className="text-xs uppercase tracking-[.1em] text-ink-500">Partner workspace</p><h1 className="mt-2 text-2xl font-semibold text-ink-900">{isApply ? intake.apply : title}</h1></div>
          {accountStatus === 'active' && <span className="border border-[#9ac6ad] px-2.5 py-1 text-xs font-medium text-[#17603b]">Approved partner</span>}
        </div>
        {isApply ? <div className="max-w-3xl py-6">
          <section id="application-notice" lang={intake.language} className="space-y-3 border-b border-line pb-6 text-sm leading-6">
            <h2 className="text-lg font-semibold">{intake.privacyTitle}</h2>
            <p>Effective 2026-12-12 · {intakeVersion} · English / 日本語 / 한국어</p>
            <p>{intake.terms}</p><p>{intake.data}</p><p>{intake.providers}</p><p>{intake.retention}</p>
            <p><a href="mailto:welmes0001@gmail.com" className="underline">welmes0001@gmail.com</a> · <a href="https://supabase.com/legal/dpa" className="underline">Supabase DPA</a> · <a href="https://vercel.com/legal/dpa" className="underline">Vercel DPA</a></p>
          </section>
          {applicationStatus}
          {message && <p role="status" className="my-3 text-sm">{message}</p>}
          {accountStatus === 'error' && <p role="alert">{intake.refresh}</p>}
          {!isAuthenticated ? <div className="py-8"><p className="text-sm text-ink-700">{intake.signInHelp}</p><div className="mt-4 flex gap-3"><Link className="bg-ink-900 px-4 py-2.5 text-sm text-white" to="/login?returnTo=%2Fpartners%2Fapply">{intake.login}</Link><Link className="border border-line-strong px-4 py-2.5 text-sm" to="/register?partner=1">{intake.create}</Link></div></div> : canApply && <form onSubmit={submitApplication} className="grid gap-5 py-6 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.type}<select className="h-11 border border-line-strong bg-white px-3" value={form.partnerType} onChange={e => setForm({ ...form, partnerType: e.target.value, accepted:false, businessName:'', channelUrl:'' })}><option value="individual">{intake.individual}</option><option value="creator">{intake.creator}</option><option value="business">{intake.company}</option></select></label>
            <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.country}<select required className="h-11 w-full border border-line-strong bg-white px-3" value={form.country} onChange={e => setForm({ ...form, country: e.target.value })}><option value="">—</option>{BUSINESS_COUNTRIES.filter(c=>c!=='OTHER').map(c=><option key={c} value={c}>{regions.of(c)} ({c})</option>)}</select></label>
            <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.preferred}<select className="h-11 border border-line-strong bg-white px-3" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>{LOCALES.map(c=><option key={c} value={c}>{LANGUAGE_NAMES[c]}</option>)}</select></label>
            <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.contact}<input required maxLength={120} className="h-11 border border-line-strong px-3" value={form.contactName} onChange={e => setForm({ ...form, contactName: e.target.value })} /></label>
            <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.email}<input readOnly type="email" className="h-11 border border-line-strong px-3" value={email} /></label>
            {form.partnerType === 'business' && <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.business}<input required maxLength={160} className="h-11 border border-line-strong px-3" value={form.businessName} onChange={e => setForm({ ...form, businessName: e.target.value })} /></label>}
            {form.partnerType !== 'individual' && <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.channel}<select className="h-11 border border-line-strong bg-white px-3" value={form.channelType} onChange={e => setForm({ ...form, channelType: e.target.value })}><option value="website">Website</option><option value="social">Social media</option><option value="video">Video channel</option><option value="newsletter">Newsletter</option><option value="other">Other</option></select></label>}
            {form.partnerType !== 'individual' && <label className="grid gap-2 text-sm font-medium text-ink-700">{intake.url}<input required type="url" pattern="https://[a-zA-Z0-9.\-]+(/[^\s?#]*)?" maxLength={2048} placeholder="https://" className="h-11 border border-line-strong px-3" value={form.channelUrl} onChange={e => setForm({ ...form, channelUrl: e.target.value })} /></label>}
            <label className="flex items-start gap-3 text-sm leading-6 text-ink-700 sm:col-span-2"><input type="checkbox" required checked={form.accepted} onChange={e => setForm({ ...form, accepted: e.target.checked })} className="mt-1 size-4 accent-black" /><span>{intake.consent}</span></label>
            <div className="sm:col-span-2"><button disabled={!enabled || submitting} className="inline-flex min-h-11 items-center gap-2 bg-ink-900 px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? '…' : intake.submit} <ArrowRight size={16} aria-hidden="true" /></button>{!enabled && <p className="mt-3 text-sm text-ink-500">{intake.closed}</p>}</div>
          </form>}
        </div> : <div className="py-8">
          {accountStatus === 'loading' && <p className="text-sm text-ink-500" aria-live="polite">Loading partner status…</p>}
          {accountStatus === 'error' && <div role="alert" className="border border-red-300 p-4 text-sm text-ink-700">Partner information is temporarily unavailable. Refresh to try again.</div>}
          {accountStatus === 'none' && location.pathname !== '/partners/resources' && <div className="max-w-2xl border border-line p-5" lang={intake.language}><h2 className="text-lg font-semibold text-ink-900">{intake.workspace}</h2><p className="mt-2 text-sm leading-6 text-ink-700">{intake.workspaceHelp}</p><Link to="/partners/apply" className="mt-4 inline-flex min-h-10 items-center gap-2 bg-ink-900 px-4 text-sm text-white">{intake.continueApplication} <ArrowRight size={15} aria-hidden="true" /></Link>{applicationStatus}{message && <p role="status">{message}</p>}</div>}
          {accountStatus==='active' && ['/partners/dashboard','/partners/links','/partners/products','/partners/settings'].includes(location.pathname) && <>
            {offerError && <p role="alert">{intake.refresh}</p>}
            {offer && <PaidAgreement key={offer.id} offer={offer} reload={()=>setAcceptedRevision(r=>r+1)} />}
            {partnerReady && location.pathname!=='/partners/settings' && <LifetimeShare enabled={Boolean(programStatus?.invitation_links_enabled)} productsEnabled={linkCreationEnabled} />}
            {!partnerReady && !offer && !offerError && <p className="mb-4 text-sm">{intake.workspaceHelp}</p>}
          </>}
          {isAuthenticated && !partnerReady && location.pathname === '/partners/dashboard' && <PublicBuyerInvite />}
          {accountStatus === 'active' && !['/partners/products','/partners/links','/partners/resources'].includes(location.pathname) && <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
            <label className="grid gap-1 text-xs text-ink-600">Reporting period<select className="h-10 border border-line-strong bg-white px-3 text-sm" value={reportDays} onChange={event => setReportDays(Number(event.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 365 days</option></select></label>
            {report?.generated_at && <p className="text-xs text-ink-500">Updated {new Date(report.generated_at).toLocaleString()} · JPY · Asia/Tokyo</p>}
          </div>}
          {accountStatus === 'active' && reportLoading && <p className="mb-5 text-sm text-ink-500" aria-live="polite">Loading partner report…</p>}
          {accountStatus === 'active' && reportError && <div role="alert" className="mb-5 border border-red-300 p-4 text-sm text-ink-700">{reportError}</div>}
          {accountStatus === 'active' && report?.lifetime && ['/partners/dashboard','/partners/referrals'].includes(location.pathname) && <LifetimeSummary metrics={report.lifetime} details={location.pathname === '/partners/referrals'} />}
          {accountStatus === 'active' && report && location.pathname === '/partners/dashboard' && <div className="space-y-8">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Estimated commission', report.kpis.estimated_minor],
                ['Confirmed commission · lifetime', report.balance.confirmed_net_minor],
                ['On hold', report.kpis.on_hold_minor],
                ['Available for payout · now', report.balance.available_minor],
                ['Total paid · lifetime', report.balance.paid_minor],
                ['Referred sales', report.kpis.referred_sales_minor],
                ['Qualified clicks', report.kpis.qualified_clicks],
                ['Attributed orders', report.kpis.attributed_orders],
                ['Conversion rate', report.kpis.qualified_clicks ? `${(report.kpis.paid_orders / report.kpis.qualified_clicks * 100).toFixed(2)}%` : '0.00%'],
              ].map(([label,value]) => <div key={String(label)} className="border border-line p-4"><p className="text-xs text-ink-500">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums text-ink-900">{typeof value === 'number' && !String(label).includes('clicks') && !String(label).includes('orders') ? `¥${value.toLocaleString('ja-JP')}` : value}</p></div>)}
            </div>
            <section><div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold">Performance trend</h2><Link to="/partners/analytics" className="text-sm underline">View analytics</Link></div><div className="mt-3 overflow-x-auto border-y border-line"><table className="w-full min-w-[600px] text-left text-sm"><thead className="text-xs text-ink-500"><tr><th className="py-3 pr-4">Date</th><th className="py-3 pr-4">Qualified clicks</th><th className="py-3 pr-4">Orders</th><th className="py-3 pr-4">Sales</th><th className="py-3">Commission</th></tr></thead><tbody className="divide-y divide-line">{report.daily.slice(-14).map(row => <tr key={row.day}><td className="py-3 pr-4 tabular-nums">{row.day}</td><td className="py-3 pr-4 tabular-nums">{row.clicks}</td><td className="py-3 pr-4 tabular-nums">{row.orders}</td><td className="py-3 pr-4 tabular-nums">¥{row.sales_minor.toLocaleString('ja-JP')}</td><td className="py-3 tabular-nums">¥{row.commission_minor.toLocaleString('ja-JP')}</td></tr>)}</tbody></table></div></section>
            <section><h2 className="text-base font-semibold">Top links</h2><div className="mt-3 divide-y divide-line border-y border-line">{report.links.slice(0,5).map(link => <div key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0 truncate">Product {link.product_id} · {link.channel_label || 'Unlabelled channel'}</span><span className="tabular-nums text-ink-600">{link.qualified_clicks} clicks · {link.orders} orders · ¥{link.sales_minor.toLocaleString('ja-JP')}</span></div>)}{report.links.length===0 && <p className="py-4 text-sm text-ink-500">No link activity in this period.</p>}</div></section>
            <p className="text-xs leading-5 text-ink-500">Conversion rate is paid attributed orders divided by deduplicated qualified clicks. Sales exclude unpaid orders. Financial availability is calculated from confirmed ledger entries and reservations.</p>
          </div>}
          {accountStatus === 'active' && report && location.pathname === '/partners/analytics' && <section>
            <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-base font-semibold">Link performance</h2><button type="button" onClick={downloadAnalytics} className="inline-flex min-h-10 items-center gap-2 border border-line-strong px-3 text-sm"><Download size={15} aria-hidden="true" />Export CSV</button></div>
            <div className="overflow-x-auto border-y border-line"><table className="w-full min-w-[720px] text-left text-sm"><thead className="text-xs text-ink-500"><tr><th className="py-3 pr-4">Link</th><th className="py-3 pr-4">Channel</th><th className="py-3 pr-4">Qualified clicks</th><th className="py-3 pr-4">Orders</th><th className="py-3">Net eligible sales</th></tr></thead><tbody className="divide-y divide-line">{report.links.map(link => <tr key={link.id}><td className="py-3 pr-4"><button type="button" className="underline" onClick={() => void copyLink(link.code)}>/r/{link.code}</button></td><td className="py-3 pr-4">{link.channel_label || '—'}</td><td className="py-3 pr-4 tabular-nums">{link.qualified_clicks}</td><td className="py-3 pr-4 tabular-nums">{link.orders}</td><td className="py-3 tabular-nums">¥{link.sales_minor.toLocaleString('ja-JP')}</td></tr>)}</tbody></table></div>
            {report.links.length===0 && <p className="py-6 text-sm text-ink-500">No links have been issued.</p>}
          </section>}
          {accountStatus === 'active' && report && location.pathname === '/partners/earnings' && <section>
            <label className="mb-4 grid max-w-sm gap-2 text-sm">Commission source<select className="h-10 border border-line px-3" value={commissionType} onChange={event => setCommissionType(event.target.value)}><option value="all">All commissions</option><option value="product_affiliate">Product affiliate</option><option value="lifetime_referral">Lifetime referral</option></select></label>
            <div className="mb-4 grid gap-3 sm:grid-cols-4"><div className="border border-line p-4"><p className="text-xs text-ink-500">Estimated</p><p className="mt-2 text-lg font-semibold tabular-nums">¥{report.kpis.estimated_minor.toLocaleString('ja-JP')}</p></div><div className="border border-line p-4"><p className="text-xs text-ink-500">On hold</p><p className="mt-2 text-lg font-semibold tabular-nums">¥{report.kpis.on_hold_minor.toLocaleString('ja-JP')}</p></div><div className="border border-line p-4"><p className="text-xs text-ink-500">Confirmed net</p><p className="mt-2 text-lg font-semibold tabular-nums">¥{report.balance.confirmed_net_minor.toLocaleString('ja-JP')}</p></div><div className="border border-line p-4"><p className="text-xs text-ink-500">Available after reservations</p><p className="mt-2 text-lg font-semibold tabular-nums">¥{report.balance.available_minor.toLocaleString('ja-JP')}</p></div></div>
            <div className="overflow-x-auto border-y border-line"><table className="w-full min-w-[700px] text-left text-sm"><thead className="text-xs text-ink-500"><tr><th className="py-3 pr-4">Recorded</th><th className="py-3 pr-4">Entry</th><th className="py-3 pr-4">Status</th><th className="py-3 pr-4">Rate</th><th className="py-3 pr-4">Eligible sales</th><th className="py-3">Amount</th></tr></thead><tbody className="divide-y divide-line">{report.earnings.filter(entry => commissionType === 'all' || (entry.commission_type || 'product_affiliate') === commissionType).map(entry => <tr key={entry.id}><td className="py-3 pr-4 tabular-nums">{new Date(entry.created_at).toLocaleDateString()}</td><td className="py-3 pr-4">{entry.type.replaceAll('_',' ')}<span className="block text-xs text-ink-500">{(entry.commission_type || 'product_affiliate').replaceAll('_',' ')}{entry.order_id ? ` · ${entry.order_id}` : ''}</span></td><td className="py-3 pr-4">{entry.status.replaceAll('_',' ')}</td><td className="py-3 pr-4">{entry.rate_bps === null ? '—' : `${(entry.rate_bps/100).toFixed(0)}%`}</td><td className="py-3 pr-4 tabular-nums">{entry.eligible_net_minor === null ? '—' : `¥${entry.eligible_net_minor.toLocaleString('ja-JP')}`}</td><td className="py-3 tabular-nums">¥{entry.amount_minor.toLocaleString('ja-JP')}</td></tr>)}</tbody></table></div>
            {report.earnings.length===0 && <p className="py-6 text-sm text-ink-500">No commission ledger entries in this period.</p>}
          </section>}
          {accountStatus === 'active' && report && location.pathname === '/partners/payouts' && <section className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-3"><div className="border border-line p-4"><p className="text-xs text-ink-500">Available for payout</p><p className="mt-2 text-xl font-semibold tabular-nums">¥{report.balance.available_minor.toLocaleString('ja-JP')}</p></div><div className="border border-line p-4"><p className="text-xs text-ink-500">Minimum payout</p><p className="mt-2 text-xl font-semibold tabular-nums">¥1,000</p></div><div className="border border-line p-4"><p className="text-xs text-ink-500">Settlement</p><p className="mt-2 text-sm font-medium">Monthly · Asia/Tokyo · JPY</p></div></div>
            <p className="text-sm text-ink-600">Closed month {report.settlement?.period_start ?? '—'} · Eligible at month end: ¥{(report.settlement?.eligible_minor ?? 0).toLocaleString('ja-JP')}. Later confirmations carry forward; later refunds can reduce this amount.</p>{!report.settlement?.policy_ready && <p role="status" className="text-sm">Country, tax or program policy approval is pending. Reports remain available; payout requests are held.</p>}<div className="flex flex-wrap items-center gap-3"><button type="button" disabled={payoutSubmitting || !report.settlement?.policy_ready || (report.settlement?.eligible_minor??0)<(programStatus?.minimum_payout_minor??1000) || !programStatus?.payout_requests_enabled} onClick={() => void requestPayout()} className="min-h-10 bg-ink-900 px-4 text-sm text-white disabled:opacity-50">{payoutSubmitting ? 'Submitting…' : 'Request payout review'}</button><span className="text-xs text-ink-500">{programStatus?.payout_requests_enabled?'Manual transfer only. Submitting a request does not initiate a transfer.':'Payout requests are currently closed.'}</span></div>
            {message && <p role="status" className="text-sm">{message}</p>}
            <div className="divide-y divide-line border-y border-line">{report.payouts.map(item => <article key={item.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]"><div><p className="text-sm font-medium">{item.period_start} · {item.status.replaceAll('_',' ')}</p><p className="mt-1 text-xs text-ink-500">Requested {new Date(item.requested_at).toLocaleDateString()}{item.reason ? ` · ${item.reason}` : ''}</p>{item.transfer_reference && <p className="mt-1 text-xs text-ink-500">Transfer reference {item.transfer_reference}</p>}</div><p className="text-sm font-semibold tabular-nums">¥{item.amount_minor.toLocaleString('ja-JP')}</p></article>)}{report.payouts.length===0 && <p className="py-6 text-sm text-ink-500">No payout requests have been recorded.</p>}</div>
          </section>}
          {accountStatus === 'active' && report && location.pathname === '/partners/settings' && <section className="max-w-3xl space-y-8">
            <div><h2 className="text-base font-semibold">Partner account</h2><dl className="mt-3 grid gap-3 border-y border-line py-4 text-sm sm:grid-cols-2"><dt className="text-ink-500">Status</dt><dd>{report.profile.account_status}</dd><dt className="text-ink-500">Partner type</dt><dd>{report.profile.partner_type}</dd><dt className="text-ink-500">Contact</dt><dd>{report.profile.contact_name} · {report.profile.contact_email}</dd><dt className="text-ink-500">Country and language</dt><dd>{report.profile.country} · {report.profile.language}</dd><dt className="text-ink-500">Channels</dt><dd>{report.profile.channels.map(channel=>!channel.url ? channel.type : `${channel.type}: ${channel.url}`).join(', ') || '—'}</dd><dt className="text-ink-500">Settlement currency</dt><dd>JPY</dd><dt className="text-ink-500">Payout details</dt><dd>Managed separately through verified support</dd></dl><p className="mt-3 text-xs text-ink-500">To update contact details or channels, submit a profile change request through support. Payout account data is collected only after country and tax review.</p></div>
            <div><h2 className="text-base font-semibold">Accepted terms</h2><div className="mt-3 divide-y divide-line border-y border-line">{report.terms.map((term,index) => <p key={`${term.version}-${index}`} className="py-3 text-sm">{term.version} · {term.source} · {new Date(term.accepted_at).toLocaleString()}</p>)}{report.terms.length===0 && <p className="py-4 text-sm text-ink-500">No terms acceptance history is available.</p>}</div></div>
          </section>}
          {partnerReady && linkCreationEnabled && location.pathname === '/partners/products' && <div className="space-y-6">
            <form onSubmit={submitProductSearch} className="grid gap-3 border-b border-line pb-5 md:grid-cols-[minmax(220px,1fr)_minmax(140px,.6fr)_150px_160px_auto]">
              <label className="grid gap-1.5 text-xs font-medium text-ink-700">Product, brand, JAN or SKU
                <span className="flex h-11 items-center gap-2 border border-line-strong px-3"><Search size={16} aria-hidden="true" /><input className="min-w-0 flex-1 outline-none" value={productSearch} onChange={event => { setProductSearch(event.target.value); setProductPage(0); }} /></span>
              </label>
              <label className="grid gap-1.5 text-xs font-medium text-ink-700">Category<input className="h-11 border border-line-strong px-3 text-sm" value={productCategory} onChange={event => { setProductCategory(event.target.value); setProductPage(0); }} /></label>
              <label className="grid gap-1.5 text-xs font-medium text-ink-700">Commission<select className="h-11 border border-line-strong bg-white px-3 text-sm" value={rateFilter} onChange={event => { setRateFilter(event.target.value); setProductPage(0); }}><option value="all">All rates</option><option value="100">1%</option></select></label>
              <label className="grid gap-1.5 text-xs font-medium text-ink-700">Sort by<select className="h-11 border border-line-strong bg-white px-3 text-sm" value={productSort} onChange={event => { setProductSort(event.target.value); setProductPage(0); }}><option value="newest">New products</option><option value="commission">Commission rate</option><option value="popular">Qualified clicks</option></select></label>
              <button className="mt-auto inline-flex h-11 items-center justify-center gap-2 bg-ink-900 px-4 text-sm font-medium text-white"><Search size={15} aria-hidden="true" />Search</button>
            </form>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-medium text-ink-700">Channel label<input maxLength={80} placeholder="Website, Instagram…" className="h-10 border border-line-strong px-3 text-sm" value={linkChannelLabel} onChange={event => setLinkChannelLabel(event.target.value)} /></label>
              <label className="grid gap-1.5 text-xs font-medium text-ink-700">Campaign label<input maxLength={100} placeholder="Winter edit…" className="h-10 border border-line-strong px-3 text-sm" value={linkCampaignLabel} onChange={event => setLinkCampaignLabel(event.target.value)} /></label>
            </div>
            {message && <p role="status" className="text-sm text-ink-700">{message}</p>}
            {productsError && <div role="alert" className="border border-line p-4 text-sm text-ink-700">{productsError}</div>}
            {productsLoading && <p className="text-sm text-ink-500" aria-live="polite">Loading eligible products…</p>}
            {!productsLoading && !productsError && products.length === 0 && <div className="border border-line p-6"><h2 className="font-medium text-ink-900">No eligible products found</h2><p className="mt-2 text-sm text-ink-600">Try a different search or check back when more products are approved.</p></div>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.map(({ product, direct_rate_bps: rate }) => <article key={product.id} className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 border border-line p-4">
                {product.image ? <img src={product.image} alt="" loading="lazy" className="size-[88px] bg-sunken object-contain" /> : <div className="flex size-[88px] items-center justify-center bg-sunken text-ink-400"><PackageSearch size={22} aria-hidden="true" /></div>}
                <div className="min-w-0"><p className="truncate text-xs text-ink-500">{product.brand || product.category || 'WELMES product'}</p><h2 className="mt-1 line-clamp-2 text-sm font-medium text-ink-900">{product.name_en || product.name}</h2><p className="mt-2 text-sm font-semibold tabular-nums text-ink-900">{(rate / 100).toFixed(0)}% commission</p><p className="mt-1 text-xs text-ink-500">{product.supply_status === 'order' ? 'Available to order' : 'Availability subject to confirmation'}</p></div>
                <button type="button" disabled={!linkCreationEnabled || creatingProductId === product.id} onClick={() => void createProductLink(product.id)} className="col-span-2 inline-flex min-h-10 items-center justify-center gap-2 border border-line-strong px-3 text-sm font-medium text-ink-900 disabled:opacity-50"><Copy size={15} aria-hidden="true" />{creatingProductId === product.id ? 'Creating…' : 'Get affiliate link'}</button>
              </article>)}
            </div>
            {productTotal > 24 && <nav aria-label="Product pages" className="flex items-center justify-between border-t border-line pt-4"><button type="button" disabled={productPage === 0} onClick={() => setProductPage(page => Math.max(0,page-1))} className="min-h-10 border border-line px-3 text-sm disabled:opacity-40">Previous</button><span className="text-sm tabular-nums text-ink-600">Page {productPage + 1} of {Math.ceil(productTotal / 24)}</span><button type="button" disabled={(productPage + 1) * 24 >= productTotal} onClick={() => setProductPage(page => page+1)} className="min-h-10 border border-line px-3 text-sm disabled:opacity-40">Next</button></nav>}
          </div>}
          {accountStatus === 'active' && location.pathname === '/partners/links' && <div className="py-2">
            {message && <p role="status" className="mb-4 text-sm text-ink-700">{message}</p>}
            {linksError && <div role="alert" className="border border-line p-4 text-sm text-ink-700">{linksError}</div>}
            {linksLoading && <p className="text-sm text-ink-500" aria-live="polite">Loading links…</p>}
            {!linksLoading && !linksError && links.length === 0 && <div className="border border-line p-6"><h2 className="font-medium text-ink-900">No links yet</h2><p className="mt-2 text-sm text-ink-600">Create a link from an eligible product when your link tools are enabled.</p><Link to="/partners/products" className="mt-4 inline-flex min-h-10 items-center gap-2 bg-ink-900 px-4 text-sm text-white">Browse products <ArrowRight size={15} aria-hidden="true" /></Link></div>}
            <div className="divide-y divide-line border-y border-line">
              {links.map(link => <article key={link.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0"><p className="text-sm font-medium text-ink-900">{link.link_type === 'invitation' ? 'WELMES invitation' : `Product ${link.product_id}`}{link.channel_label ? ` · ${link.channel_label}` : ''}</p><p className="mt-1 break-all text-sm text-ink-600">/r/{link.code}</p><p className="mt-1 text-xs text-ink-500">{[link.campaign_label,link.status,new Date(link.created_at).toLocaleDateString()].filter(Boolean).join(' · ')}</p>{report?.links.find(item=>item.id===link.id) && <p className="mt-1 text-xs tabular-nums text-ink-600">{report.links.find(item=>item.id===link.id)?.qualified_clicks} qualified clicks · {report.links.find(item=>item.id===link.id)?.orders} orders · ¥{report.links.find(item=>item.id===link.id)?.sales_minor.toLocaleString('ja-JP')} sales</p>}</div>
                <div className="flex flex-wrap gap-2">
                  {link.status === 'active' && <><button type="button" disabled={!partnerReady || !(link.link_type==='invitation'?programStatus?.invitation_links_enabled:linkCreationEnabled)} onClick={() => void copyLink(link.code).catch(() => setMessage('Clipboard access is unavailable in this browser.'))} className="inline-flex min-h-10 items-center gap-2 border border-line-strong px-3 text-sm"><Copy size={15} aria-hidden="true" />Copy</button><button type="button" onClick={() => void setLinkStatus(link,'disabled')} className="min-h-10 px-3 text-sm underline">Deactivate</button></>}
                  {link.status === 'disabled' && <button type="button" onClick={() => void setLinkStatus(link,'active')} className="min-h-10 border border-line-strong px-3 text-sm">Reactivate</button>}
                </div>
              </article>)}
            </div>
          </div>}
          {location.pathname === '/partners/resources' && <section className="space-y-6"><div><h2 className="text-base font-semibold">Advertising disclosure examples</h2><div className="mt-3 grid gap-3 md:grid-cols-3"><p className="border border-line p-4 text-sm leading-6">This content contains affiliate links. I may earn a commission from qualifying purchases through WELMES Partners.</p><p className="border border-line p-4 text-sm leading-6">【PR】本コンテンツにはアフィリエイトリンクが含まれています。対象商品の購入により報酬を受け取ることがあります。</p><p className="border border-line p-4 text-sm leading-6">이 콘텐츠에는 제휴 링크가 포함되어 있으며, 해당 링크를 통한 구매 시 일정 수수료를 제공받을 수 있습니다.</p></div><p className="mt-3 text-xs text-ink-500">Use clear disclosure when compensated promotion is authorized. These examples are guidance, not authorization to promote or earn before activation.</p></div><div><h2 className="text-base font-semibold">Promotion rules</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-ink-700"><li>Disclose the affiliate relationship clearly near each link.</li><li>Do not make unsupported medical, health or product claims.</li><li>Do not use forced redirects, cookie stuffing, spam or misleading placement.</li><li>Only use WELMES product assets that are provided for promotional use.</li></ul></div></section>}
        </div>}
        <div className="border-t border-line pt-4 text-xs text-ink-500">WELMES Partners · Questions? <Link to="/support" className="underline">Contact support</Link></div>
      </section>
    </div>}
  </div>;
}
