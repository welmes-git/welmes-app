import {AffiliateLaunch, AffiliateCatalog} from './AffiliateLaunch';
import LifetimeAffiliateReport from './LifetimeAffiliateReport';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BellRing, ClipboardCheck, RefreshCw, WalletCards } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { useSearchParams } from 'react-router-dom';

const views = [
  'overview', 'lifetime', 'applications', 'settlements', 'partners', 'products', 'links',
  'orders', 'ledger', 'refunds', 'fulfilment', 'risk', 'reconciliation',
  'audit', 'policies', 'clearances', 'worker', 'alerts', 'settings',
] as const;
type View = typeof views[number];
type Row = Record<string, unknown>;
type Policy = { id: string; status: string; kind: string; country_code: string; decision: Record<string, unknown>; effective_at: string; created_at: string; expires_at: string | null };
type Overview = {
  applicationCount: number | null;
  applications: Row[];
  requestCount: number | null;
  requests: Row[];
  batchCount: number | null;
  batches: Row[];
  openAlertCount: number | null;
  openAlerts: Row[];
  deliveryCount: number | null;
  deliveries: Row[];
  refundCount: number | null;
  riskCount: number | null;
  activePartnerCount: number | null;
  clearanceCount: number | null;
  eligibleProductCount: number | null;
  settings: Row | null;
  policies: Policy[];
  policiesLoaded: boolean;
};

const labels: Record<View, string> = {
  overview: '개요', lifetime: '평생 회원 추천', applications: '신청 심사', settlements: '정산 검토',
  partners: '파트너', products: '상품 규칙', links: '링크', orders: '귀속 주문',
  ledger: '수수료 원장', refunds: '환불 검토', fulfilment: '이행 검토',
  risk: '위험 검토', reconciliation: '대사', audit: '감사 기록',
  policies: '출시 정책', clearances: '파트너 클리어런스', worker: '작업 실행',
  alerts: '운영 경보', settings: '프로그램 설정',
};
const flags = [
  'lifetime_acquisition_enabled', 'invitation_links_enabled',
  'program_public', 'applications_open', 'link_creation_enabled', 'attribution_enabled',
  'direct_commission_enabled', 'indirect_commission_enabled', 'campaigns_enabled',
  'payout_requests_enabled', 'cross_device_enabled', 'international_payouts_enabled',
  'b2b_quote_attribution_enabled',
] as const;
const flagLabels: Record<(typeof flags)[number], string> = {
  lifetime_acquisition_enabled: '신규 평생 추천 획득', invitation_links_enabled: '일반 초대 링크',
  program_public: '프로그램 공개', applications_open: '신청 접수',
  link_creation_enabled: '링크 생성', attribution_enabled: '주문 귀속',
  direct_commission_enabled: '직접 수수료 적립', indirect_commission_enabled: '간접 수수료 적립',
  campaigns_enabled: '캠페인', payout_requests_enabled: '지급 요청',
  cross_device_enabled: '기기 간 귀속', international_payouts_enabled: '해외 지급',
  b2b_quote_attribution_enabled: 'B2B 견적 귀속',
};
const relations: Record<Exclude<View, 'overview'>, string> = {
  lifetime: 'affiliate_member_referrals', applications: 'affiliate_applications', partners: 'affiliate_accounts',
  products: 'affiliate_product_rules', links: 'affiliate_links',
  orders: 'affiliate_order_attributions', ledger: 'affiliate_commission_ledger',
  refunds: 'affiliate_refund_reviews', fulfilment: 'affiliate_fulfilment_reviews',
  risk: 'affiliate_risk_flags', settlements: 'affiliate_payout_batches',
  reconciliation: 'affiliate_outbox', audit: 'affiliate_audit_log',
  policies: 'affiliate_release_policies', clearances: 'affiliate_partner_clearances',
  worker: 'affiliate_worker_runs', alerts: 'affiliate_alert_deliveries',
  settings: 'affiliate_program_settings',
};
const selections: Record<Exclude<View, 'overview'>, string> = {
  lifetime: 'id,member_id,partner_id,source_link_id,acquisition_source,initial_product_id,policy_version,rate_bps,registered_at,confirmed_at',
  applications: 'id,auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,business_name,channels,status,review_reason,created_at',
  partners: 'id,auth_user_id,application_id,partner_type,status,approved_at,created_at',
  products: 'id,product_id,eligible,lifetime_eligible,direct_rate_bps,valid_from,valid_until,policy_version,reason,actor_id',
  links: 'id,partner_id,code,product_id,channel_label,campaign_label,status,created_at',
  orders: 'id,order_id,commission_type,member_referral_id,partner_id,link_id,attributed_at,policy_version,currency,attribution_window_hours,reason',
  ledger: 'id,partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at',
  refunds: 'id,refund_id,order_id,order_line_id,refunded_product_minor,evidence_reference,allocation_basis,status,submitted_at,review_reason',
  fulfilment: 'order_id,payment_status,paid_amount,refunded_amount,refund_currency,payment_error,payment_review_required,created_at,paid_at,partner_id,link_id',
  risk: 'id,partner_id,order_id,severity,reason_code,evidence,review_status,created_at',
  settlements: 'id,deadline_line_id,period_start,period_end,currency,status,total_minor,idempotency_key,created_by,approved_by,created_at,transfer_reference,evidence_reference,reason',
  reconciliation: 'id,event_key,event_type,aggregate_id,status,attempts,available_at,last_error,created_at',
  audit: 'id,actor_id,action,entity_type,entity_id,reason,prior_value,new_value,created_at',
  policies: 'id,kind,country_code,version,status,approval_mode,effective_at,expires_at,evidence_reference,decision,submitted_by,reviewed_by,created_at',
  clearances: 'partner_id,country_policy_id,status,submitted_by,reviewed_by,updated_at',
  worker: 'id,source,started_at,finished_at,status,claimed,processed,deferred,error_code',
  alerts: 'id,alert_id,kind,status,attempts,provider_reference,last_error,received_at,acknowledged_by',
  settings: 'id,lifetime_acquisition_enabled,invitation_links_enabled,program_public,applications_open,link_creation_enabled,attribution_enabled,direct_commission_enabled,indirect_commission_enabled,campaigns_enabled,payout_requests_enabled,cross_device_enabled,international_payouts_enabled,b2b_quote_attribution_enabled,policy_version,default_direct_rate_bps,default_indirect_rate_bps,attribution_window_hours,minimum_payout_minor,settlement_currency,settlement_timezone,commission_return_hold_days,updated_at',
};
const statusKeys: Record<string, string> = {
  submitted: '제출됨', under_review: '검토 중', changes_requested: '보완 요청',
  approved: '승인됨', active: '활성', rejected: '반려됨', suspended: '정지됨',
  terminated: '종료됨', requested: '요청됨', draft: '초안', processing: '처리 중',
  paid: '지급 완료', failed: '실패', reconciliation_required: '대사 필요',
  cancelled: '취소됨', open: '열림', resolved: '해결됨', pending: '대기',
  sent: '발송됨', received: '수신 확인', confirmed: '확정', accrued: '적립',
};
const columnLabels: Record<string, string> = {
  id: '기록 ID', deadline_line_id: '기한 예외 항목 ID', business_name:'사업자명', channels:'공개 채널', contact_name: '신청자', contact_email: '이메일', country_code: '국가',
  partner_type: '파트너 유형', status: '상태', review_reason: '심사 사유', created_at: '생성 시각',
  period_start: '기간 시작', period_end: '기간 종료', currency: '통화', total_minor: '금액',
  amount_minor: '금액', requested_at: '요청 시각', reason: '보류 사유', transfer_reference: '송금 참조',
  evidence_reference: '증빙 참조', approved_by: '승인자', approved_at: '승인 시각',
};
const applicationColumns = ['business_name','channels','contact_name', 'contact_email', 'country_code', 'partner_type', 'status', 'created_at', 'review_reason'];
const requestColumns = ['period_start', 'period_end', 'amount_minor', 'currency', 'status', 'requested_at', 'reason'];
const batchColumns = ['deadline_line_id','period_start', 'period_end', 'currency', 'status', 'total_minor', 'created_at', 'reason', 'transfer_reference', 'evidence_reference'];

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value as Row[] : [];
}

function money(value: unknown, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 }).format(Number(value || 0));
}

function timestamp(value: unknown, locale: string) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Tokyo', hourCycle: 'h23',
  }).format(date);
}

function ReviewCard({
  icon: Icon, title, value, detail, holdReason, holdValues, action, onClick,
}: {
  icon: LucideIcon; title: string; value: number | null; detail: string;
  holdReason?: string; holdValues?: unknown[]; action: string; onClick: () => void;
}) {
  const { a, locale } = useAdminLanguage();
  return (
    <section className="min-w-0 border border-line bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2"><Icon size={18} className="shrink-0 text-ink-500"/><h3 className="text-sm font-semibold">{a(title)}</h3></div>
        <span className="shrink-0 font-mono text-xl tabular-nums">{value === null ? '—' : new Intl.NumberFormat(locale).format(value)}</span>
      </div>
      <p className="mt-3 text-sm leading-6 text-ink-700"><span className="font-medium">{a('다음 조치')}:</span> {a(detail)}</p>
      {holdReason && <p className="mt-2 text-sm leading-6 text-amber-900"><span className="font-medium">{a('보류 사유')}:</span> {a(holdReason,...(holdValues||[]))}</p>}
      <button type="button" onClick={onClick} className="mt-4 inline-flex min-h-10 items-center gap-2 border border-line-strong px-3 text-sm font-medium hover:bg-sunken">
        {a(action)}<ArrowRight size={15} aria-hidden="true"/>
      </button>
    </section>
  );
}

const deadlineLabels = {
  ko: ['지급기한 예외', '원장 주문 항목 ID', '역무 제공·급부 수령일', '적용 지급기한', '증빙 관리번호', '기한 기록', '정산 초안 작성', '수령일 포함 60일과 입력 기한 중 빠른 날을 기록합니다. 해당 항목에 한해 30일 대기와 최소액을 면제합니다. 지급 검토와 첫 송금 승인은 유지됩니다.', '수정할 수 없는 기한 기록입니다. 항목과 증빙을 확인했습니까?', '기록된 기한 · 지급 상태는 배치에서 확인하세요.'],
  ja: ['支払期限の例外', '台帳の注文明細ID', '役務提供・給付受領日', '適用支払期日', '証憑管理番号', '期限を記録', '精算案を作成', '受領日を含む60日目と入力期限の早い方を記録します。この明細のみ30日待機と最低額を免除します。支払審査と初回送金承認は必要です。', '変更できない記録です。明細と証憑を確認しましたか？', '記録済みの期限です。支払状況はバッチで確認してください。'],
  en: ['Payment deadline exception', 'Ledger order line ID', 'Service or receipt date', 'Applicable due date', 'Evidence reference', 'Record deadline', 'Prepare draft', 'The earlier of the supplied date and day 60 including receipt applies. Only this line skips the 30-day wait and minimum. Payment review and first transfer approval remain required.', 'This record is permanent. Have you verified the line and evidence?', 'Recorded deadlines. Check the batch for payment status.'],
};

export default function AffiliateCenter() {
  const { a, locale } = useAdminLanguage();
  const [params,setParams]=useSearchParams();
  const rawView=params.get('affiliateView');
  const view:View=views.includes(rawView as View)?rawView as View:'overview';
  const setView=(next:View)=>setParams(previous=>{const updated=new URLSearchParams(previous);updated.set('affiliateView',next);return updated;});
  const [rows, setRows] = useState<Row[]>([]);
  const deadlineText = deadlineLabels[useAdminLanguage().language];
  const [deadlines,setDeadlines] = useState<Row[] | null>(null);
  const [line,setLine] = useState('');
  const [savingDeadline,setSavingDeadline] = useState(false);
  const [requestRows, setRequestRows] = useState<Row[]>([]);
  const [operationalAlerts, setOperationalAlerts] = useState<Row[]>([]);
  const [settings, setSettings] = useState<Row | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dataError, setDataError] = useState('');
  const [overviewError, setOverviewError] = useState('');
  const [notice, setNotice] = useState('');
  const [reason, setReason] = useState('');
  const [bulkReason, setBulkReason] = useState('');
  const [productId, setProductId] = useState('');
  const [productIds, setProductIds] = useState('');
  const [eligible, setEligible] = useState(true);
  const [rate, setRate] = useState(100);
  const [period, setPeriod] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');
  const [refundId, setRefundId] = useState('');
  const [refundLineId, setRefundLineId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundEvidence, setRefundEvidence] = useState('');
  const [refundBasis, setRefundBasis] = useState('provider_item_detail');
  const [applicationFilter, setApplicationFilter] = useState('all');
  const [requestFilter, setRequestFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');

  const activePolicies = useMemo(() => {
    const current=new Map<string,Policy>();
    for(const policy of [...(overview?.policies||[])].sort((left,right)=>Date.parse(right.effective_at)-Date.parse(left.effective_at)||Date.parse(right.created_at)-Date.parse(left.created_at)||right.id.localeCompare(left.id))){
      if(policy.status==='pending'||Date.parse(policy.effective_at)>Date.now())continue;
      const key=`${policy.kind}:${policy.country_code}`;
      if(!current.has(key))current.set(key,policy);
    }
    return [...current.values()].filter(policy=>policy.status==='approved'&&(!policy.expires_at||Date.parse(policy.expires_at)>Date.now()));
  }, [overview?.policies]);
  const activePolicyKinds = useMemo(() => new Set(activePolicies.map(policy => policy.kind)), [activePolicies]);
  const missingPayoutPolicies = useMemo(
    () => ['country', 'privacy', 'disclosure', 'tax', 'settlement', 'return_hold'].filter(kind => !activePolicyKinds.has(kind)),
    [activePolicyKinds],
  );

  const loadOverview = useCallback(async () => {
    const now = new Date().toISOString();
    const [applications, requests, batches, alerts, deliveries, refunds, risks, settingsResult, policies, partners, clearances, products] = await Promise.all([
      supabase.from('affiliate_applications').select('id,country_code,partner_type,status,created_at,review_reason', { count: 'exact' }).in('status', ['submitted', 'under_review']).order('created_at', { ascending: false }).limit(5),
      supabase.from('affiliate_payout_requests').select('id,partner_id,amount_minor,currency,status,period_start,period_end,reason,requested_at', { count: 'exact' }).in('status', ['requested', 'under_review']).order('requested_at', { ascending: false }).limit(5),
      supabase.from('affiliate_payout_batches').select('id,period_start,period_end,currency,status,total_minor,reason,created_at', { count: 'exact' }).in('status', ['draft', 'approved', 'processing', 'reconciliation_required']).order('created_at', { ascending: false }).limit(5),
      supabase.from('affiliate_operational_alerts').select('id,alert_key,status,opened_at', { count: 'exact' }).eq('status', 'open').order('opened_at', { ascending: false }).limit(5),
      supabase.from('affiliate_alert_deliveries').select('id,alert_id,kind,status,attempts,last_error,received_at', { count: 'exact' }).or('status.in.(pending,processing,failed),and(status.eq.sent,received_at.is.null)').order('available_at', { ascending: false }).limit(5),
      supabase.from('affiliate_refund_reviews').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
      supabase.from('affiliate_risk_flags').select('id', { count: 'exact', head: true }).in('severity', ['high', 'critical']).in('review_status', ['open', 'under_review', 'appealed']),
      supabase.from('affiliate_program_settings').select('id,program_public,applications_open,link_creation_enabled,attribution_enabled,direct_commission_enabled,indirect_commission_enabled,payout_requests_enabled,policy_version,minimum_payout_minor,settlement_currency,settlement_timezone,commission_return_hold_days').eq('id', true).maybeSingle(),
      supabase.from('affiliate_release_policies').select('id,status,kind,country_code,decision,effective_at,created_at,expires_at', {count:'exact'}).neq('status','pending').lte('effective_at', now).order('effective_at',{ascending:false}).limit(100),
      supabase.from('affiliate_accounts').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('affiliate_partner_clearances').select('partner_id', { count: 'exact', head: true }).eq('status', 'approved'),
      supabase.from('affiliate_product_rules').select('id', { count: 'exact', head: true }).eq('eligible', true).lte('valid_from', now).or(`valid_until.is.null,valid_until.gt.${now}`),
    ]);
    const failed = [applications, requests, batches, alerts, deliveries, refunds, risks, settingsResult, policies, partners, clearances, products].some(result => result.error);
    setOverview({
      applicationCount: applications.error ? null : applications.count,
      applications: asRows(applications.data),
      requestCount: requests.error ? null : requests.count,
      requests: asRows(requests.data),
      batchCount: batches.error ? null : batches.count,
      batches: asRows(batches.data),
      openAlertCount: alerts.error ? null : alerts.count,
      openAlerts: asRows(alerts.data),
      deliveryCount: deliveries.error ? null : deliveries.count,
      deliveries: asRows(deliveries.data),
      refundCount: refunds.error ? null : refunds.count,
      riskCount: risks.error ? null : risks.count,
      activePartnerCount: partners.error ? null : partners.count,
      clearanceCount: clearances.error ? null : clearances.count,
      eligibleProductCount: products.error ? null : products.count,
      settings: settingsResult.error ? null : (settingsResult.data as unknown as Row | null),
      policies: policies.error ? [] : asRows(policies.data) as unknown as Policy[],
      policiesLoaded: !policies.error && policies.count!==null && policies.count<=asRows(policies.data).length,
    });
    setOverviewError(failed ? 'OVERVIEW_LOAD_FAILED' : '');
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    setDataError('');
    if (view === 'overview') {
      await loadOverview();
      setLoading(false);
      return;
    }

    if (view === 'lifetime') {
      setRows([]);
      setLoading(false);
      return;
    }

    if (view === 'settlements') {
      let requestQuery = supabase.from('affiliate_payout_requests').select('id,partner_id,amount_minor,currency,status,period_start,period_end,reason,requested_at').order('requested_at', { ascending: false }).limit(100);
      let batchQuery = supabase.from('affiliate_payout_batches').select(selections.settlements).order('created_at', { ascending: false }).limit(100);
      if (requestFilter !== 'all') requestQuery = requestQuery.eq('status', requestFilter);
      if (batchFilter !== 'all') batchQuery = batchQuery.eq('status', batchFilter);
      const [requests, batches, dates] = await Promise.all([requestQuery, batchQuery,
        supabase.from('affiliate_payment_deadlines').select('line_id,due_on').order('due_on').limit(100)]);
      setDeadlines(dates.error ? null : asRows(dates.data));
      if (requests.error || batches.error) {
        setDataError('OPERATIONS_LOAD_FAILED');
        setRequestRows([]);
        setRows([]);
      } else {
        setError('');
        setRequestRows(asRows(requests.data));
        setRows(asRows(batches.data));
      }
      setLoading(false);
      return;
    }

    const table = relations[view];
    let query = supabase.from(table as never).select(selections[view] as never).limit(100);
    const orderBy = view === 'applications' || view === 'fulfilment' || view === 'policies'
      ? 'created_at' : view === 'worker' ? 'started_at' : view === 'clearances' ? 'updated_at' : 'id';
    query = query.order(orderBy, { ascending: false });
    if (view === 'applications' && applicationFilter !== 'all') query = query.eq('status', applicationFilter);
    if (view === 'alerts') query = query.order('available_at', { ascending: false });
    const result = await query;
    if (result.error) {
      setDataError('OPERATIONS_LOAD_FAILED');
      setRows([]);
    } else {
      const values = asRows(result.data);
      setRows(values);
      setError('');
      if (view === 'settings') setSettings(values[0] || null);
      if (view === 'alerts') {
        const open = await supabase.from('affiliate_operational_alerts').select('id,alert_key,status,opened_at').eq('status', 'open').order('opened_at', { ascending: false }).limit(100);
        if(open.error){setOperationalAlerts([]);setDataError('OPERATIONS_LOAD_FAILED');}
        else setOperationalAlerts(asRows(open.data));
      }
    }
    setLoading(false);
  }, [applicationFilter, batchFilter, loadOverview, requestFilter, view]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);
  useEffect(()=>{
    if(view==='overview')return;
    const timer=window.setTimeout(()=>void loadOverview(),0);
    return()=>window.clearTimeout(timer);
  },[loadOverview,view]);

  async function act(name: string, args: Record<string, unknown>) {
    setNotice('');
    setError('');
    const { error: rpcError } = await supabase.rpc(name as never, args as never);
    if (rpcError) {
      const message = rpcError.message || '';
      if (message.includes('SECOND_ADMIN') || message.includes('INDEPENDENT_REVIEWER')) setError('INDEPENDENT_ADMIN_REQUIRED');
      else if (message.includes('ADMIN_REQUIRED')) setError('ADMIN_REJECTED');
      else if (message.includes('AFFILIATE_COUNTRY_POLICY_PENDING')) setError('COUNTRY_POLICY_BLOCK');
      else if (message.includes('AFFILIATE_POLICY_APPROVAL_REQUIRED')) setError('POLICY_BLOCK');
      else if (message.includes('PAYOUT_REQUESTS_CLOSED')) setError('PAYOUTS_CLOSED');
      else if (message.includes('PAYOUT_MINIMUM_NOT_MET')) setError('PAYOUT_MINIMUM');
      else if (message.includes('PAYOUT_PERIOD')) setError('PAYOUT_PERIOD');
      else if (message.includes('REQUIRES_APPROVED_BATCH') || message.includes('REQUIRES_PROCESSING_AND_SEPARATION')) setError('PAYOUT_SEQUENCE_REQUIRED');
      else setError('ACTION_FAILED');
    } else {
      setNotice('변경이 기록됐습니다.');
      await refresh();
      if (view !== 'overview') void loadOverview();
    }
  }

  async function applicationReview(row: Row, decision: 'approved' | 'rejected' | 'changes_requested' | 'under_review') {
    const decisionLabel = a(decision === 'under_review' ? '심사 시작' : decision === 'approved' ? '신청 승인' : decision === 'rejected' ? '신청 반려' : '보완 요청');
    const why = window.prompt(`${a('신청 심사 사유')} · ${decisionLabel}`);
    if (!why?.trim()) return;
    await act('review_affiliate_application', { p_application_id: row.id, p_decision: decision, p_reason: why });
  }

  async function productRule(event: React.FormEvent) {
    event.preventDefault();
    if (!reason.trim()) return;
    await act('admin_set_affiliate_product_rule', { p_product_id: Number(productId), p_eligible: eligible, p_rate_bps: rate, p_reason: reason });
    setProductId('');
    setReason('');
  }

  async function bulkProductRule(event: React.FormEvent) {
    event.preventDefault();
    const ids = [...new Set(productIds.split(/[\s,;]+/u).filter(Boolean).map(Number))];
    if (!ids.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0) || !bulkReason.trim()) return;
    await act('admin_set_affiliate_product_rules', { p_product_ids: ids, p_eligible: eligible, p_rate_bps: rate, p_reason: bulkReason });
    setProductIds('');
    setBulkReason('');
  }

  async function submitRefundAllocation(event: React.FormEvent) {
    event.preventDefault();
    if (!refundId.trim() || !refundEvidence.trim()) return;
    await act('submit_affiliate_refund_allocation', {
      p_refund_id: refundId.trim(), p_order_line_id: Number(refundLineId),
      p_refunded_product_minor: Number(refundAmount), p_evidence_reference: refundEvidence.trim(),
      p_allocation_basis: refundBasis,
    });
    setRefundId(''); setRefundLineId(''); setRefundAmount(''); setRefundEvidence('');
  }

  async function settlementAction(row: Row, action: 'approve' | 'start' | 'paid' | 'failed' | 'uncertain' | 'reconcile_paid' | 'reconcile_failed') {
    if (action === 'paid' && !window.confirm(a('실제 송금은 별도 승인과 수동 절차가 필요합니다. 이 동작은 송금을 실행하지 않습니다.'))) return;
    const why = window.prompt(a('정산 처리 사유'));
    if (!why?.trim()) return;
    const args = { p_batch_id: row.id, p_reason: why };
    if (action === 'approve') await act('admin_approve_affiliate_payout_batch', args);
    if (action === 'start') await act('admin_start_affiliate_payout_batch', args);
    if (action === 'paid' || action === 'failed' || action === 'uncertain') await act('admin_record_affiliate_payout_result', {
      ...args, p_result: action === 'uncertain' ? 'reconciliation_required' : action,
      p_transfer_reference: transferReference, p_evidence_reference: evidenceReference,
    });
    if (action === 'reconcile_paid' || action === 'reconcile_failed') await act('admin_reconcile_affiliate_payout_batch', {
      ...args, p_resolution: action === 'reconcile_paid' ? 'paid' : 'failed',
      p_transfer_reference: transferReference, p_evidence_reference: evidenceReference,
    });
  }

  async function createBatch(event: React.FormEvent) {
    event.preventDefault();
    if (!period || !reason.trim()) return;
    await act('admin_create_affiliate_payout_batch', { p_period_start: period, p_idempotency_key: crypto.randomUUID(), p_reason: reason });
    setReason('');
  }

  async function saveFlags(event: React.FormEvent) {
    event.preventDefault();
    if (!settings || !reason.trim()) return;
    const update = Object.fromEntries(['program_public','applications_open','payout_requests_enabled','international_payouts_enabled'].map(flag => [flag, Boolean(settings[flag])]));
    await act('admin_set_affiliate_flags', { p_flags: update, p_reason: reason });
    setReason('');
  }

  function setFlag(flag: string, value: boolean) {
    setSettings(current => current ? { ...current, [flag]: value } : current);
  }

  function formatCell(key: string, value: unknown) {
    if (key.endsWith('_minor') || key === 'total_minor' || key === 'refunded_product_minor') return money(value, locale);
    if (key.endsWith('_at') || key === 'created_at' || key === 'requested_at') return timestamp(value, locale);
    if (key === 'status' || key === 'review_status' || key === 'transaction_type') return statusLabel(String(value ?? ''), a);
    if (key === 'reason' && typeof value === 'string') {
      const known:Record<string,string>={
        'Open risk, refund or payment review':'위험·환불·결제 검토가 열려 있어 보류 중입니다.',
        'Available confirmed balance is below the minimum':'확정 잔액이 지급 최소 금액보다 적습니다.',
      };
      return a(known[value] || value);
    }
    if (key === 'channels' && Array.isArray(value)) return value.map(c => c?.url || c?.type).join(' · ');
    if (key === 'partner_type') return a(String(value) === 'creator' ? '크리에이터' : String(value) === 'business' ? '사업자' : String(value) === 'agency' ? '대행사' : String(value) === 'invited' ? '초대' : '개인');
    if (typeof value === 'object' && value !== null) return JSON.stringify(value);
    return String(value ?? '—');
  }

  function table(data: Row[], columns: string[], actionCell?: (row: Row) => React.ReactNode) {
    if (!data.length) return <p className="border border-line p-5 text-sm text-ink-500">{a(view === 'applications' ? (applicationFilter==='all' || applicationFilter==='submitted'?'현재 심사 대기 신청이 없습니다.':'조건에 맞는 신청이 없습니다.') : view === 'settlements' ? '현재 검토할 지급 요청이나 정산 배치가 없습니다.' : '목록이 비어 있습니다.')}</p>;
    return <div className="overflow-x-auto border-y border-line">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead><tr>{columns.map(key => <th key={key} className="whitespace-nowrap py-3 pr-4 text-xs font-medium text-ink-500">{a(columnLabels[key] || key.replaceAll('_', ' '))}</th>)}{actionCell&&<th className="py-3 text-xs font-medium text-ink-500">{a('검토 작업')}</th>}</tr></thead>
        <tbody className="divide-y divide-line">{data.map((row,index)=><tr key={String(row.id || index)}>{columns.map(key=><td key={key} className="max-w-72 whitespace-pre-wrap break-words py-3 pr-4 align-top">{formatCell(key,row[key])}</td>)}{actionCell&&<td className="py-3 align-top">{actionCell(row)}</td>}</tr>)}</tbody>
      </table>
    </div>;
  }

  function approvalHold(row: Row) {
    if (!overview?.policiesLoaded) return 'OVERVIEW_LOAD_FAILED';
    const country = String(row.country_code || '');
    const partnerType = String(row.partner_type || '');
    const policy = activePolicies.find(item => item.kind === 'country' && item.country_code === country);
    const types = Array.isArray(policy?.decision.partner_types) ? policy?.decision.partner_types as string[] : [];
    return policy && types.includes(partnerType) ? '' : 'COUNTRY_POLICY_BLOCK';
  }

  const policyKindLabels: Record<string, string> = {
    country: '국가 정책', privacy: '개인정보 정책', disclosure: '광고 표시 정책',
    tax: '세무 정책', settlement: '정산 정책', return_hold: '반품 보류 정책',
  };
  const approvedKinds = new Set(activePolicies.map(policy => policy.kind));
  const settingsLoaded = overview?.settings !== null && overview?.settings !== undefined;
  const appFlag = settingsLoaded ? Boolean(overview?.settings?.applications_open && overview?.settings?.program_public) : null;
  const linkFlag = settingsLoaded ? Boolean(overview?.settings?.link_creation_enabled && overview?.settings?.program_public) : null;
  const attributionFlag = settingsLoaded ? Boolean(overview?.settings?.attribution_enabled && (overview?.settings?.direct_commission_enabled || overview?.settings?.indirect_commission_enabled)) : null;
  const payoutFlag = settingsLoaded ? Boolean(overview?.settings?.payout_requests_enabled) : null;
  const missingPayoutLabels = missingPayoutPolicies.map(kind => a(policyKindLabels[kind] || kind));

  return <section className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-xl font-semibold">{a('제휴 관리')}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-ink-600">{a('운영 데이터와 정책 상태를 확인합니다. 재무 원장은 추가 기록 방식이며 승인 변경은 사유와 함께 감사 기록에 남습니다.')}</p><p className="mt-1 text-xs text-ink-500">{a('조회 기준 시각은 일본 표준시(JST)입니다.')}</p></div>
      <button type="button" disabled={loading} onClick={()=>void refresh()} title={a('새로고침')} className="inline-flex min-h-10 items-center gap-2 border border-line-strong px-3 text-sm disabled:opacity-50"><RefreshCw size={15} aria-hidden="true" className={loading?'animate-spin':''}/>{a('새로고침')}</button>
    </header>

    <nav aria-label={a('제휴 운영 메뉴')} className="flex gap-1 overflow-x-auto border-b border-line pb-2">
      {views.map(item=><button key={item} type="button" aria-current={view===item?'page':undefined} onClick={()=>setView(item)} className={`min-h-10 shrink-0 border-b-2 px-3 text-sm ${view===item?'border-ink-900 font-medium text-ink-900':'border-transparent text-ink-600 hover:bg-sunken'}`}>{a(labels[item])}</button>)}
    </nav>
    {notice&&<p role="status" className="border border-green-300 bg-green-50 p-3 text-sm text-green-900">{a(notice)}</p>}
    {error&&<p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-900">{a(errorMessage(error))}</p>}
    {dataError&&<p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-900">{a(errorMessage(dataError))}</p>}
    {view==='overview'&&<button className="border border-line-strong px-4 py-3 font-semibold" onClick={()=>setView('settings')}>Lifetime Affiliate · 1% · {a('프로그램 설정')}</button>}
    {view==='lifetime'&&<LifetimeAffiliateReport />}
    {view==='overview'&&overviewError&&<p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-900">{a(errorMessage(overviewError))}</p>}
    {loading&&<p aria-live="polite" className="text-sm text-ink-500">{a('조회 중입니다…')}</p>}

    {view==='overview'&&overview&&<div className="space-y-6">
      <div className="grid gap-3 lg:grid-cols-3">
        <ReviewCard icon={ClipboardCheck} title="신청 심사 대기" value={overview.applicationCount} detail="신청서를 검토하고 근거를 기록하세요." holdReason={overview.policiesLoaded&&overview.applicationCount&&missingPayoutPolicies.includes('country')?'승인 전에 해당 국가의 유효한 국가 정책이 필요합니다.':undefined} action="신청 심사 내역" onClick={()=>setView('applications')}/>
        <ReviewCard icon={WalletCards} title="수수료·정산 검토" value={overview.requestCount===null||overview.batchCount===null?null:overview.requestCount+overview.batchCount} detail="요청별 보류 사유를 확인하고 정산 배치를 검토하세요." holdReason={payoutFlag===null?'설정 조회가 되지 않아 활성화 상태를 확인할 수 없습니다.':payoutFlag&&overview.policiesLoaded&&missingPayoutLabels.length?'필수 정책 미승인: {0}':undefined} holdValues={[missingPayoutLabels.join(' · ')]} action="정산 배치" onClick={()=>setView('settlements')}/>
        <ReviewCard icon={BellRing} title="확인이 필요한 경보" value={overview.openAlertCount===null||overview.deliveryCount===null?null:overview.openAlertCount+overview.deliveryCount} detail="실제 수신함에서 알림을 확인한 뒤 수신 확인을 기록하세요." holdReason={overview.deliveryCount?'미수신 알림이 {0}건 있습니다.':overview.openAlertCount?'열린 운영 경보의 담당자 확인이 필요합니다.':undefined} holdValues={[overview.deliveryCount]} action="경보 확인" onClick={()=>setView('alerts')}/>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <button type="button" onClick={()=>setView('refunds')} className="inline-flex min-h-10 items-center gap-2 border border-line-strong px-3">{a('환불 검토 대기')} <span className="font-mono">{overview.refundCount===null?'—':new Intl.NumberFormat(locale).format(overview.refundCount)}</span><ArrowRight size={14}/></button>
        <button type="button" onClick={()=>setView('risk')} className="inline-flex min-h-10 items-center gap-2 border border-line-strong px-3">{a('고위험 확인 대기')} <span className="font-mono">{overview.riskCount===null?'—':new Intl.NumberFormat(locale).format(overview.riskCount)}</span><ArrowRight size={14}/></button>
      </div>
      <section className="border-y border-line py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-base font-semibold">{a('운영 차단 조건')}</h3><span className="text-xs text-ink-500">{overview.activePartnerCount===null?'—':new Intl.NumberFormat(locale).format(overview.activePartnerCount)} {a('활성 파트너')} · {overview.eligibleProductCount===null?'—':new Intl.NumberFormat(locale).format(overview.eligibleProductCount)} {a('적격 상품 규칙')}</span></div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <GateRow title="신청 접수" state={appFlag} reason={appFlag===null?'설정 조회가 되지 않아 활성화 상태를 확인할 수 없습니다.':appFlag&&approvedKinds.has('country')?'신청서의 국가·파트너 유형을 검토하고 심사 근거를 남기세요.':appFlag?'신청 접수는 열려 있습니다. 파트너 승인은 국가 정책 승인 전까지 서버에서 거부됩니다.':'신청 접수가 닫혀 있습니다. 정책과 출시 범위를 검토한 후 승인된 설정 변경을 진행하세요.'}/>
          <GateRow title="링크 생성" state={linkFlag} reason={linkFlag===null?'설정 조회가 되지 않아 활성화 상태를 확인할 수 없습니다.':linkFlag?(!overview.policiesLoaded?'정책을 모두 조회하지 못해 승인 여부를 확인할 수 없습니다.':missingPayoutPolicies.some(kind=>['country','privacy','disclosure'].includes(kind))||overview.clearanceCount===0?'링크 설정은 열려 있지만 정책 또는 파트너 클리어런스가 준비되지 않았습니다.':'승인된 국가 정책과 개인정보·광고 표시 정책이 필요합니다.'):'링크 생성 설정이 꺼져 있습니다.'}/>
          <GateRow title="주문 귀속·수수료 적립" state={attributionFlag} reason={attributionFlag===null?'설정 조회가 되지 않아 활성화 상태를 확인할 수 없습니다.':attributionFlag?(!overview.policiesLoaded?'정책을 모두 조회하지 못해 승인 여부를 확인할 수 없습니다.':missingPayoutPolicies.some(kind=>['country','privacy','disclosure'].includes(kind))||overview.clearanceCount===0?'귀속 설정은 열려 있지만 유효 정책 승인이 없어 추적이 차단됩니다.':'파트너별 정책·현재 약관·적격 클릭과 주문 조건을 확인하세요.'):'귀속 또는 수수료 설정이 꺼져 있습니다.'}/>
          <GateRow title="지급 요청" state={payoutFlag} reason={payoutFlag===null?'설정 조회가 되지 않아 활성화 상태를 확인할 수 없습니다.':payoutFlag?'지급 요청 설정은 열려 있지만 정책·잔액·정산 기간 검증을 통과해야 합니다.':'지급 요청 설정이 꺼져 있습니다.'}/>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-base font-semibold">{a('승인 정책')}</h3><span className="text-xs text-ink-500">{overview.policiesLoaded?new Intl.NumberFormat(locale).format(activePolicies.length):'—'} {a('승인됨')} · {overview.clearanceCount===null?'—':new Intl.NumberFormat(locale).format(overview.clearanceCount)} {a('파트너 클리어런스')}</span></div>
        {!settingsLoaded&&<p role="status" className="border border-amber-300 p-3 text-sm">{a('설정 조회가 되지 않아 활성화 상태를 확인할 수 없습니다.')}</p>}
        {!overview.policiesLoaded&&<p role="status" className="border border-amber-300 p-3 text-sm">{a('정책을 모두 조회하지 못해 승인 여부를 확인할 수 없습니다.')}</p>}
        {overview.policiesLoaded&&settingsLoaded&&missingPayoutLabels.length>0&&<p role="status" className="border border-amber-300 bg-amber-50 p-3 text-sm leading-6">{a('필수 정책 미승인: {0}',missingPayoutLabels.join(' · '))}{overview.clearanceCount===0?` · ${a('파트너별 세무·지급계좌 확인이 없습니다.')}`:''}{overview.settings?.commission_return_hold_days==null?` · ${a('반품 보류 기간이 정해지지 않았습니다.')}`:''}</p>}
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-y border-line py-3 text-sm">{Object.entries(policyKindLabels).map(([kind,label])=><span key={kind} className="inline-flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${overview.policiesLoaded&&approvedKinds.has(kind)?'bg-green-600':'bg-amber-500'}`}/>{a(label)}: {a(!overview.policiesLoaded?'조회 불가':approvedKinds.has(kind)?'승인됨':'미승인')}</span>)}</div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setView('policies')} className="min-h-10 border border-line-strong px-3 text-sm">{a('출시 정책')}</button><button type="button" onClick={()=>setView('clearances')} className="min-h-10 border border-line-strong px-3 text-sm">{a('파트너 클리어런스')}</button></div>
      </section>
    </div>}

    {view==='applications'&&<section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-base font-semibold">{a('신청 심사 내역')}</h3><p className="mt-1 max-w-3xl text-sm leading-6 text-ink-600">{a('승인 전에 해당 국가의 유효한 국가 정책이 필요합니다.')}</p></div><label className="grid gap-1 text-xs">{a('신청 상태 필터')}<select aria-label={a('신청 상태 필터')} value={applicationFilter} onChange={event=>setApplicationFilter(event.target.value)} className="h-10 min-w-44 border border-line-strong bg-white px-2 text-sm"><option value="all">{a('전체 상태')}</option>{['submitted','under_review','changes_requested','approved','rejected'].map(status=><option key={status} value={status}>{statusLabel(status,a)}</option>)}</select></label></div>
      {!loading&&!dataError&&table(rows, applicationColumns, row=>{
        const hold=approvalHold(row);
        return <div className="flex min-w-40 flex-col items-start gap-2">
          {hold&&['submitted','under_review'].includes(String(row.status))&&<span className="max-w-64 text-xs leading-5 text-amber-900">{a(hold==='COUNTRY_POLICY_BLOCK'?'정책 승인 보류: 해당 국가의 유효 정책이 없어 계정 승인이 거부됐습니다. 출시 정책에서 승인 근거와 적용 기간을 확인하세요.':'운영 요약을 불러오지 못했습니다. 관리자 권한과 데이터 마이그레이션 상태를 확인하세요.')}</span>}
          {['submitted','under_review'].includes(String(row.status))&&<div className="flex flex-wrap gap-3">{row.status==='submitted'&&<button type="button" className="underline" onClick={()=>void applicationReview(row,'under_review')}>{a('심사 시작')}</button>}{!hold&&<button type="button" onClick={()=>void applicationReview(row,'approved')} className="font-medium text-ink-900 underline">{a('신청 승인')}</button>}<button type="button" onClick={()=>void applicationReview(row,'changes_requested')} className="text-ink-700 underline">{a('보완 요청')}</button><button type="button" onClick={()=>void applicationReview(row,'rejected')} className="text-red-800 underline">{a('신청 반려')}</button></div>}
        </div>;
      })}
    </section>}

    {view==='settlements'&&<section className="space-y-6">
      <details className="border border-line p-4 text-sm">
        <summary className="cursor-pointer font-semibold">{deadlineText[0]}</summary>
        <p className="my-3 leading-6">{deadlineText[7]}</p>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={async event=>{
          event.preventDefault();
          if (savingDeadline || !window.confirm(deadlineText[8])) return;
          const fields = new FormData(event.currentTarget);
          setSavingDeadline(true);
          try {
            await act('admin_record_affiliate_deadline', {p_line:line,p_received:fields.get('received'),p_due:fields.get('due'),p_evidence:fields.get('reference')});
          } finally { setSavingDeadline(false); }
        }}>
          <label className="grid gap-1">{deadlineText[1]}<input required inputMode="numeric" pattern="[1-9][0-9]*" maxLength={19} value={line} onChange={e=>setLine(e.target.value)} className="min-w-0 border border-line p-2"/></label>
          <label className="grid gap-1">{deadlineText[4]}<input required name="reference" minLength={3} maxLength={500} className="min-w-0 border border-line p-2"/></label>
          <label className="grid gap-1">{deadlineText[2]}<input required name="received" type="date" className="min-w-0 border border-line p-2"/></label>
          <label className="grid gap-1">{deadlineText[3]}<input required name="due" type="date" className="min-w-0 border border-line p-2"/></label>
          <button disabled={savingDeadline} className="border border-line-strong p-2">{deadlineText[5]}</button>
          <button type="button" disabled={!payoutFlag || savingDeadline || !/^[1-9][0-9]*$/.test(line)} className="border border-line-strong p-2 disabled:opacity-50" onClick={async()=>{
            if (!window.confirm(deadlineText[6]+' · #'+line+'?')) return;
            setSavingDeadline(true);
            try { await act('admin_prepare_affiliate_deadline_batch',{p_line:line}); }
            finally { setSavingDeadline(false); }
          }}>{deadlineText[6]}</button>
        </form>
        {!loading && deadlines===null && <p role="alert">{a('조회 실패')}</p>}
        {!!deadlines?.length && <div className="mt-4"><p>{deadlineText[9]}</p>{deadlines.map(d=><button key={String(d.line_id)} type="button" className="block py-1 underline" onClick={()=>setLine(String(d.line_id))}>#{String(d.line_id)} · {String(d.due_on)} JST</button>)}</div>}
      </details>
      <div className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-base font-semibold">{a('지급 요청 내역')}</h3><p className="mt-1 text-sm leading-6 text-ink-600">{a('지급은 수동 송금 방식입니다. 화면에서 송금이 실행되지는 않습니다.')}</p></div><label className="grid gap-1 text-xs">{a('정산 요청 상태')}<select aria-label={a('정산 요청 상태')} value={requestFilter} onChange={event=>setRequestFilter(event.target.value)} className="h-10 min-w-44 border border-line-strong bg-white px-2 text-sm"><option value="all">{a('전체 상태')}</option>{['requested','under_review','approved','processing','paid','failed','cancelled'].map(status=><option key={status} value={status}>{statusLabel(status,a)}</option>)}</select></label></div>{!loading&&!dataError&&table(requestRows,requestColumns)}</div>
      <div className="space-y-3 border-t border-line pt-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-base font-semibold">{a('정산 배치')}</h3><p className="mt-1 text-sm leading-6 text-ink-600">{a('실제 송금은 별도 승인과 수동 절차가 필요합니다. 이 동작은 송금을 실행하지 않습니다.')}</p></div><label className="grid gap-1 text-xs">{a('정산 배치 상태')}<select aria-label={a('정산 배치 상태')} value={batchFilter} onChange={event=>setBatchFilter(event.target.value)} className="h-10 min-w-44 border border-line-strong bg-white px-2 text-sm"><option value="all">{a('전체 상태')}</option>{['draft','under_review','approved','processing','paid','failed','reconciliation_required','cancelled'].map(status=><option key={status} value={status}>{statusLabel(status,a)}</option>)}</select></label></div>
        {!loading&&!dataError&&table(rows,batchColumns,row=><div className="flex min-w-44 flex-wrap gap-3">
          {row.status==='draft'&&<button type="button" onClick={()=>void settlementAction(row,'approve')} className="font-medium underline">{a('지급 승인')}</button>}
          {row.status==='approved'&&<button type="button" onClick={()=>void settlementAction(row,'start')} className="font-medium underline">{a('수동 송금 시작')}</button>}
          {row.status==='processing'&&<><button type="button" onClick={()=>void settlementAction(row,'paid')} className="font-medium underline">{a('송금 완료 기록')}</button><button type="button" onClick={()=>void settlementAction(row,'failed')} className="underline">{a('송금 실패 기록')}</button><button type="button" onClick={()=>void settlementAction(row,'uncertain')} className="underline">{a('결과 불확실 · 대사 필요')}</button></>}
          {row.status==='reconciliation_required'&&<><button type="button" onClick={()=>void settlementAction(row,'reconcile_paid')} className="underline">{a('지급 완료')}</button><button type="button" onClick={()=>void settlementAction(row,'reconcile_failed')} className="underline">{a('실패')}</button></>}
        </div>)}
      </div>
      <div className="grid gap-3 border-t border-line pt-5 sm:grid-cols-2"><label className="grid gap-1 text-xs">{a('송금 참조')}<input value={transferReference} onChange={event=>setTransferReference(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">{a('증빙 참조')}<input value={evidenceReference} onChange={event=>setEvidenceReference(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label></div>
      <form onSubmit={event=>void createBatch(event)} className="grid gap-3 border-y border-line py-4 sm:grid-cols-[180px_minmax(180px,1fr)_auto]"><label className="grid gap-1 text-xs">{a('종료 월')}<input required type="date" value={period} onChange={event=>setPeriod(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">{a('사유')}<input required minLength={3} value={reason} onChange={event=>setReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><button className="mt-auto min-h-10 bg-ink-900 px-3 text-sm text-white">{a('월 정산 배치 생성')}</button></form>
    </section>}

    {view==='alerts'&&!loading&&!dataError&&<section className="space-y-6">
      <div><h3 className="text-base font-semibold">{a('열린 경보')}</h3>{operationalAlerts.length?table(operationalAlerts,['alert_key','status','opened_at']):<p className="mt-3 border border-line p-5 text-sm text-ink-500">{a('확인할 열린 경보나 미수신 알림이 없습니다.')}</p>}</div>
      <div><h3 className="text-base font-semibold">{a('미수신·실패 알림')}</h3>{rows.length?table(rows,['kind','status','attempts','last_error','received_at'],row=>row.status==='sent'&&!row.received_at?<button type="button" onClick={()=>{const why=window.prompt(a('지정 수신함에서 실제 수신을 확인하세요'));if(why?.trim())void act('acknowledge_affiliate_alert',{p_delivery_id:row.id,p_reason:why});}} className="underline">{a('수신 확인')}</button>:null):<p className="mt-3 border border-line p-5 text-sm text-ink-500">{a('확인할 열린 경보나 미수신 알림이 없습니다.')}</p>}</div>
    </section>}

    {view==='products'&&<><AffiliateCatalog refresh={refresh}/><form onSubmit={event=>void productRule(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-[140px_130px_160px_minmax(180px,1fr)_auto]"><label className="grid gap-1 text-xs">Product ID<input required type="number" min="1" value={productId} onChange={event=>setProductId(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">Rate<select value={rate} onChange={event=>setRate(Number(event.target.value))} className="h-10 border border-line-strong bg-white px-2 text-sm"><option value={100}>1%</option></select></label><label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" checked={eligible} onChange={event=>setEligible(event.target.checked)}/>{a('적격')}</label><label className="grid gap-1 text-xs">{a('사유')}<input required minLength={3} value={reason} onChange={event=>setReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><button className="mt-auto min-h-10 bg-ink-900 px-3 text-sm text-white">{a('규칙 저장')}</button></form><form onSubmit={event=>void bulkProductRule(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-[minmax(220px,1fr)_140px_160px_auto]"><label className="grid gap-1 text-xs">Product IDs<input required value={productIds} onChange={event=>setProductIds(event.target.value)} placeholder="900001, 900002" className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">Rate<select value={rate} onChange={event=>setRate(Number(event.target.value))} className="h-10 border border-line-strong bg-white px-2 text-sm"><option value={100}>1%</option></select></label><label className="grid gap-1 text-xs">{a('사유')}<input required minLength={3} value={bulkReason} onChange={event=>setBulkReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><button className="mt-auto min-h-10 border border-line-strong px-3 text-sm">{a('선택 항목 적용')}</button></form></>}

    {view==='refunds'&&<form onSubmit={event=>void submitRefundAllocation(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-2 xl:grid-cols-6"><label className="grid gap-1 text-xs">Completed refund ID<input required value={refundId} onChange={event=>setRefundId(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">Order line ID<input required type="number" min="1" value={refundLineId} onChange={event=>setRefundLineId(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">{a('환불 상품 원금 (JPY)')}<input required type="number" min="1" value={refundAmount} onChange={event=>setRefundAmount(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><label className="grid gap-1 text-xs">Allocation basis<select value={refundBasis} onChange={event=>setRefundBasis(event.target.value)} className="h-10 border border-line-strong bg-white px-2 text-sm"><option value="provider_item_detail">Provider item detail</option><option value="admin_verified_invoice">Verified invoice</option><option value="return_receipt">Return receipt</option></select></label><label className="grid gap-1 text-xs xl:col-span-2">{a('증빙 참조')}<input required minLength={3} value={refundEvidence} onChange={event=>setRefundEvidence(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><button className="min-h-10 bg-ink-900 px-3 text-sm text-white xl:col-span-6">{a('독립 검토 요청')}</button></form>}

    {view==='settings'&&settings&&<>
      <AffiliateLaunch key={String(settings.updated_at)} settings={settings} refresh={refresh} navigate={setView}/>
      <details><summary className="cursor-pointer font-semibold">개별 설정 · 공개, 모집 및 지급 요청</summary><form onSubmit={event=>void saveFlags(event)} className="grid gap-3 sm:grid-cols-2">{flags.filter(flag=>['program_public','applications_open','payout_requests_enabled','international_payouts_enabled'].includes(flag)).map(flag=><label key={flag} className="flex min-h-11 items-center justify-between border-b border-line px-2 text-sm"><span>{a(flagLabels[flag])}</span><input type="checkbox" checked={Boolean(settings[flag])} onChange={event=>setFlag(flag,event.target.checked)}/></label>)}<label className="grid gap-1 text-xs sm:col-span-2">{a('사유')}<input required minLength={3} value={reason} onChange={event=>setReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm"/></label><button className="min-h-10 justify-self-start bg-ink-900 px-4 text-sm text-white">{a('설정 저장')}</button><p className="text-xs text-ink-500 sm:col-span-2">{a('반품 보류 기간은 승인된 정책이 반영되기 전까지 비어 있어야 합니다.')}</p></form></details></>}
    {view==='policies'&&<ReleasePolicyForms onAction={act} />}
    {view==='clearances'&&<PartnerClearanceForm onAction={act} />}
    {!loading&&view!=='overview'&&view!=='lifetime'&&view!=='applications'&&view!=='settlements'&&view!=='alerts'&&view!=='settings'&&view!=='products'&&view!=='refunds'&&rows.length===0&&<p className="border border-line p-5 text-sm text-ink-500">{a('목록이 비어 있습니다.')}</p>}
    {!loading&&view!=='overview'&&view!=='lifetime'&&view!=='applications'&&view!=='settlements'&&view!=='alerts'&&view!=='settings'&&rows.length>0&&table(rows,Object.keys(rows[0]),row=><div className="flex flex-wrap gap-3">
      {view==='policies'&&row.status==='pending'&&<button type="button" className="underline" onClick={()=>{const why=window.prompt(a('독립 정책 승인 근거와 사유'));if(why?.trim())void act('admin_review_affiliate_release_policy',{p_policy_id:row.id,p_decision:'approved',p_reason:why});}}>{a('정책 승인')}</button>}
      {view==='policies'&&row.status==='approved'&&<button type="button" className="underline" onClick={()=>{const why=window.prompt(a('정책 정지 사유'));if(why?.trim())void act('admin_review_affiliate_release_policy',{p_policy_id:row.id,p_decision:'suspended',p_reason:why});}}>{a('정책 정지')}</button>}
      {view==='clearances'&&row.status==='pending'&&<button type="button" className="underline" onClick={()=>{const why=window.prompt(a('독립 세무·지급 프로필 검토 사유'));if(why?.trim())void act('admin_review_affiliate_partner_clearance',{p_partner_id:row.partner_id,p_decision:'approved',p_reason:why});}}>{a('확인 승인')}</button>}
      {view==='partners'&&row.status==='active'&&<button type="button" className="underline" onClick={()=>{const why=window.prompt(a('정지 사유'));if(why?.trim())void act('admin_set_affiliate_partner_status',{p_partner_id:row.id,p_status:'suspended',p_reason:why});}}>{a('정지')}</button>}
      {view==='refunds'&&['submitted','under_review'].includes(String(row.status))&&<button type="button" className="underline" onClick={()=>{const why=window.prompt(a('독립 검토 사유'));if(why?.trim())void act('approve_affiliate_refund_allocation',{p_review_id:row.id,p_reason:why});}}>{a('환불 배분 승인')}</button>}
      {view==='fulfilment'&&Boolean(row.payment_review_required)&&<button type="button" className="underline" onClick={()=>{const refunded=Number(row.refunded_amount)||0;const paid=Number(row.paid_amount)||0;const disposition=refunded>=paid?'full_refund_verified':refunded>0?'partial_refund_verified':'delivery_confirmed';const why=window.prompt(a('이행 검토 완료 사유'));if(why?.trim())void act('admin_close_fulfilment_review',{p_order_id:String(row.order_id),p_disposition:disposition,p_reason:why});}}>{a('검토 종료')}</button>}
      {view==='risk'&&['open','under_review','appealed'].includes(String(row.review_status))&&<button type="button" className="underline" onClick={()=>{const why=window.prompt(a('검토 사유'));if(why?.trim())void act('admin_review_affiliate_risk_flag',{p_flag_id:row.id,p_decision:'cleared',p_reason:why});}}>{a('위험 해제')}</button>}
    </div>)}
  </section>;
}

function GateRow({title,state,reason}:{title:string;state:boolean|null;reason:string}) {
  const {a}=useAdminLanguage();
  return <div className="min-w-0 border-l-2 border-line pl-3">
    <div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-medium">{a(title)}</h4><span className={`text-xs font-medium ${state===null?'text-amber-800':state?'text-green-800':'text-ink-500'}`}>{a(state===null?'조회 불가':state?'켜짐':'꺼짐')}</span></div>
    <p className="mt-1 text-sm leading-6 text-ink-600">{a(reason)}</p>
  </div>;
}

function statusLabel(status:string, a:(message:string|TemplateStringsArray,...values:unknown[])=>string) {
  return a(statusKeys[status] || status || '—');
}

function errorMessage(error:string) {
  const messages:Record<string,string>={
    OVERVIEW_LOAD_FAILED:'운영 요약을 불러오지 못했습니다. 관리자 권한과 데이터 마이그레이션 상태를 확인하세요.',
    OPERATIONS_LOAD_FAILED:'운영 데이터를 불러오지 못했습니다. 관리자 권한 또는 데이터 마이그레이션 상태를 확인하고 다시 조회하세요.',
    ADMIN_REJECTED:'관리자 권한이 서버에서 거부됐습니다.',
    COUNTRY_POLICY_BLOCK:'정책 승인 보류: 해당 국가의 유효 정책이 없어 계정 승인이 거부됐습니다. 출시 정책에서 승인 근거와 적용 기간을 확인하세요.',
    POLICY_BLOCK:'정책 승인 또는 파트너 클리어런스가 없습니다. 국가·개인정보·광고 표시 및 파트너별 확인을 먼저 완료하세요.',
    PAYOUTS_CLOSED:'지급 요청이 닫혀 있습니다.', PAYOUT_MINIMUM:'지급 최소 금액을 충족하지 않습니다.',
    PAYOUT_PERIOD:'승인된 종료 월만 지급 요청할 수 있습니다.', ACTION_FAILED:'운영 작업을 완료하지 못했습니다. 서버 응답을 확인하고 재시도하세요.',
    INDEPENDENT_ADMIN_REQUIRED:'독립된 관리자 검토가 필요합니다. 작성자·승인자·결과 확인자 분리와 현재 상태를 확인하세요.',
    PAYOUT_SEQUENCE_REQUIRED:'정산 상태 또는 역할 분리 조건이 맞지 않습니다. 배치 승인과 처리 순서를 확인하세요.',
  };
  return messages[error] || error;
}

type Action = (name:string,args:Record<string,unknown>)=>Promise<void>;
function ReleasePolicyForms({onAction}:{onAction:Action}) {
 const {a}=useAdminLanguage();
 const [error,setError]=useState('');
 const [mode,setMode]=useState('authorized_operator');
 return <form className="grid gap-3 border border-line p-4 sm:grid-cols-2" onSubmit={event=>{
  event.preventDefault();const f=new FormData(event.currentTarget);let decision:unknown;
  try{decision=JSON.parse(String(f.get('decision')));}catch{setError('INVALID_POLICY_JSON');return;}
  if(!decision||typeof decision!=='object'||Array.isArray(decision)){setError('INVALID_POLICY_JSON');return;}setError('');
  void onAction(mode==='authorized_operator'?'admin_authorize_affiliate_operating_policy':'admin_submit_affiliate_release_policy',{p_kind:f.get('kind'),p_country:f.get('country')||'',p_version:f.get('version'),
    p_effective_at:new Date(String(f.get('effective'))).toISOString(),p_expires_at:f.get('expires')?new Date(String(f.get('expires'))).toISOString():null,
    p_evidence:f.get('evidence'),p_decision:decision,...(mode==='authorized_operator'?{p_reason:f.get('reason')}:{} )});
 }}>
 <p className="text-sm sm:col-span-2">{a('회사에서 위임받은 관리자는 새 OPERATOR- 버전의 운영 정책을 승인할 수 있습니다. 이는 독립 심사나 전문가 의견이 아닙니다. 기존 기록은 변경하지 않으며 실제 지급 승인은 별도입니다. 세무·계좌 원문 대신 비공개 증빙 참조를 사용하세요.')}</p>
 <label className="grid gap-1 text-xs sm:col-span-2">{a('승인 방식')}<select name="authorization" className="h-10 border p-2" value={mode} onChange={e=>setMode(e.target.value)}><option value="authorized_operator">Company-authorized operator · 회사 위임 운영 승인</option><option value="independent">Independent review · 독립 검토</option></select></label>
 <label className="grid gap-1 text-xs">{a('정책 종류')}<select name="kind" className="h-10 border p-2">{['country','privacy','disclosure','tax','return_hold','settlement','lifetime_referral'].map(k=><option key={k}>{k}</option>)}</select></label>
 <label className="grid gap-1 text-xs">{a('국가 코드 (전역 정책은 비움)')}<input name="country" pattern="[A-Z]{2}" maxLength={2} className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">{a('버전')}<input name="version" required pattern={mode==='authorized_operator'?'OPERATOR-.+':undefined} placeholder={mode==='authorized_operator'?'OPERATOR-20261212-v1':undefined} maxLength={80} className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">{a('적용 시작')}<input name="effective" required type="datetime-local" className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">{a('만료')}<input name="expires" type="datetime-local" className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">{a('승인 증빙 참조')}<input name="evidence" required minLength={3} maxLength={2000} className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs sm:col-span-2">{a('결정 JSON')}<textarea name="decision" required defaultValue="{}" className="border p-2"/></label>
 {mode==='authorized_operator'&&<label className="grid gap-1 text-xs sm:col-span-2">{a('회사 권한과 결정 사유')}<input name="reason" required minLength={3} maxLength={2000} className="h-10 border p-2"/></label>}
 {error&&<p role="alert" className="sm:col-span-2">{a('정책 결정 JSON 형식을 확인하세요.')}</p>}<button className="h-10 border px-3">{a(mode==='authorized_operator'?'새 운영 정책 승인':'독립 정책 심사 요청')}</button>
 </form>;
}

function PartnerClearanceForm({onAction}:{onAction:Action}) {
 const {a}=useAdminLanguage();
 return <form className="grid gap-3 border p-4 sm:grid-cols-2" onSubmit={event=>{event.preventDefault();const f=new FormData(event.currentTarget);
 void onAction('admin_submit_affiliate_partner_clearance',{p_partner_id:f.get('partner'),p_country_policy_id:f.get('policy'),p_tax_reference:f.get('tax'),p_payout_reference:f.get('payout')});}}>
 {['partner','policy','tax','payout'].map(k=><label key={k} className="grid gap-1 text-xs">{a(k==='partner'?'파트너 ID':k==='policy'?'국가 정책 ID':k==='tax'?'비공개 세무 증빙 참조':'비공개 지급 프로필 참조')}<input name={k} required minLength={3} className="h-10 border p-2"/></label>)}
 <button className="h-10 border px-3">{a('독립 확인 요청')}</button></form>;
}
