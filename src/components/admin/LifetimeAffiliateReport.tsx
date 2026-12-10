import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { LifetimeSummary, type LifetimeMetrics } from '../LifetimeAffiliate';

type Report = LifetimeMetrics & { affiliates: number; deduplicated_order_retries: number; attribution_conflicts: number; fraud_reviews: number; qualified_referral_touches: number };
type PartnerPage = { total: number; rows: { partner_id: string }[] };

function AffiliateLifetimeRow({ partnerId }: { partnerId: string }) {
  const [open, setOpen] = useState(false);
  const [metrics, setMetrics] = useState<LifetimeMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function loadMetrics() {
    if (metrics || loading) return;
    setLoading(true);
    setError(false);
    const { data, error: rpcError } = await supabase.rpc('affiliate_lifetime_metrics', { p_partner: partnerId });
    if (rpcError) setError(true);
    else setMetrics(data as LifetimeMetrics);
    setLoading(false);
  }

  return <details onToggle={event => {
    const expanded = event.currentTarget.open;
    setOpen(expanded);
    if (expanded) void loadMetrics();
  }}>
    <summary className="cursor-pointer py-3 text-sm">Affiliate {partnerId}</summary>
    {open && loading && <p aria-live="polite" className="py-3 text-sm">Loading affiliate metrics…</p>}
    {open && error && <p role="alert" className="py-3 text-sm">Affiliate metrics could not be loaded. Check administrator access and the lifetime migrations.</p>}
    {open && metrics && <LifetimeSummary metrics={metrics} />}
  </details>;
}

export default function LifetimeAffiliateReport() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState(false);
  const [partnerPage, setPartnerPage] = useState<PartnerPage | null>(null);
  const [partnerOffset, setPartnerOffset] = useState(0);
  const [partnerPageLoading, setPartnerPageLoading] = useState(true);
  const [partnerPageError, setPartnerPageError] = useState(false);
  useEffect(() => {
    let live = true;
    void supabase.rpc('affiliate_lifetime_admin_report').then(({ data, error }) => {
      if (live) { setReport(error ? null : data as Report); setError(Boolean(error)); }
    });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    let live = true;
    void supabase.rpc('affiliate_lifetime_admin_partners', { p_limit: 50, p_offset: partnerOffset }).then(({ data, error: rpcError }) => {
      if (!live) return;
      setPartnerPage(rpcError ? null : data as PartnerPage);
      setPartnerPageError(Boolean(rpcError));
      setPartnerPageLoading(false);
    });
    return () => { live = false; };
  }, [partnerOffset]);
  if (error) return <p role="alert">Lifetime reporting could not be loaded. Check administrator access and the lifetime migrations.</p>;
  if (!report) return <p aria-live="polite">Loading lifetime metrics…</p>;
  return <section className="space-y-6"><LifetimeSummary metrics={report} details />
    <dl className="grid gap-3 text-sm sm:grid-cols-2"><dt>Affiliate accounts</dt><dd>{report.affiliates}</dd><dt>Qualified referral touches</dt><dd>{report.qualified_referral_touches}</dd><dt>Product priority decisions</dt><dd>{report.attribution_conflicts}</dd><dt>Deduplicated order retries</dt><dd>{report.deduplicated_order_retries}</dd><dt>Open business identity reviews</dt><dd>{report.fraud_reviews}</dd><dt>Signup conversion per qualified touch</dt><dd>{report.qualified_referral_touches ? `${(100 * report.referrals / report.qualified_referral_touches).toFixed(1)}%` : '—'}</dd><dt>Purchase conversion</dt><dd>{report.referrals ? `${(100 * report.purchasing_members / report.referrals).toFixed(1)}%` : '—'}</dd><dt>Repeat purchase rate</dt><dd>{report.purchasing_members ? `${(100 * report.repeat_purchasing_members / report.purchasing_members).toFixed(1)}%` : '—'}</dd><dt>Commission / attributed eligible purchases</dt><dd>{report.affiliate_eligible_sales_minor ? `${(100 * (report.product_commission_minor + report.lifetime_commission_minor) / report.affiliate_eligible_sales_minor).toFixed(2)}%` : '—'}</dd><dt>Observed eligible purchases per referred member</dt><dd>{report.referrals ? `¥${Math.floor(report.eligible_sales_minor / report.referrals).toLocaleString('ja-JP')}` : '—'}</dd><dt>Observed commission cost per acquired member</dt><dd>{report.referrals ? `¥${Math.floor(report.referral_cohort_commission_minor / report.referrals).toLocaleString('ja-JP')}` : '—'}</dd><dt>Gross profit and contribution margin</dt><dd>Verified immutable cost and margin snapshots are required.</dd></dl>
    <section aria-label="Affiliate lifetime details" className="space-y-2">
      <h2 className="text-lg font-semibold">Affiliate lifetime details</h2>
      {partnerPageLoading && <p aria-live="polite" className="text-sm">Loading affiliates…</p>}
      {partnerPageError && <p role="alert" className="text-sm">Affiliate list could not be loaded. Check administrator access and the lifetime migrations.</p>}
      {partnerPage?.rows.map(row => <AffiliateLifetimeRow key={row.partner_id} partnerId={row.partner_id} />)}
      {partnerPage && <div className="flex items-center justify-between gap-4 text-sm">
        <span>{partnerPage.total ? `${partnerOffset + 1}–${Math.min(partnerOffset + partnerPage.rows.length, partnerPage.total)} of ${partnerPage.total}` : 'No affiliates'}</span>
        <div className="flex gap-2">
          <button type="button" disabled={partnerOffset === 0 || partnerPageLoading} onClick={() => { setPartnerPageError(false); setPartnerPageLoading(true); setPartnerOffset(Math.max(0, partnerOffset - 50)); }} className="min-h-10 border border-line px-3 disabled:opacity-50">Previous</button>
          <button type="button" disabled={partnerOffset + 50 >= partnerPage.total || partnerPageLoading} onClick={() => { setPartnerPageError(false); setPartnerPageLoading(true); setPartnerOffset(partnerOffset + 50); }} className="min-h-10 border border-line px-3 disabled:opacity-50">Next</button>
        </div>
      </div>}
    </section>
    <p className="text-sm text-ink-600">Relationships are immutable. Suspected fraud uses Risk review and the existing audited holds. New-acquisition flags do not stop existing lifetime contracts. Commission figures use accrual, adjustment and reversal entries once; confirmations and payouts are not additional earnings.</p>
  </section>;
}
