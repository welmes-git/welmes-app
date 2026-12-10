import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { LifetimeSummary, type LifetimeMetrics } from '../LifetimeAffiliate';

type Report = LifetimeMetrics & { affiliates: number; deduplicated_order_retries: number; attribution_conflicts: number; fraud_reviews: number; qualified_referral_touches: number; by_affiliate: { partner_id: string; metrics: LifetimeMetrics }[] };
export default function LifetimeAffiliateReport() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    void supabase.rpc('affiliate_lifetime_admin_report').then(({ data, error }) => {
      if (live) { setReport(error ? null : data as Report); setError(Boolean(error)); }
    });
    return () => { live = false; };
  }, []);
  if (error) return <p role="alert">Lifetime reporting could not be loaded. Check administrator access and the lifetime migrations.</p>;
  if (!report) return <p aria-live="polite">Loading lifetime metrics…</p>;
  return <section className="space-y-6"><LifetimeSummary metrics={report} details />
    <dl className="grid gap-3 text-sm sm:grid-cols-2"><dt>Affiliate accounts</dt><dd>{report.affiliates}</dd><dt>Qualified referral touches</dt><dd>{report.qualified_referral_touches}</dd><dt>Product priority decisions</dt><dd>{report.attribution_conflicts}</dd><dt>Deduplicated order retries</dt><dd>{report.deduplicated_order_retries}</dd><dt>Open business identity reviews</dt><dd>{report.fraud_reviews}</dd><dt>Signup conversion per qualified touch</dt><dd>{report.qualified_referral_touches ? `${(100 * report.referrals / report.qualified_referral_touches).toFixed(1)}%` : '—'}</dd><dt>Purchase conversion</dt><dd>{report.referrals ? `${(100 * report.purchasing_members / report.referrals).toFixed(1)}%` : '—'}</dd><dt>Repeat purchase rate</dt><dd>{report.purchasing_members ? `${(100 * report.repeat_purchasing_members / report.purchasing_members).toFixed(1)}%` : '—'}</dd><dt>Commission / attributed eligible purchases</dt><dd>{report.affiliate_eligible_sales_minor ? `${(100 * (report.product_commission_minor + report.lifetime_commission_minor) / report.affiliate_eligible_sales_minor).toFixed(2)}%` : '—'}</dd><dt>Observed eligible purchases per referred member</dt><dd>{report.referrals ? `¥${Math.floor(report.eligible_sales_minor / report.referrals).toLocaleString('ja-JP')}` : '—'}</dd><dt>Observed commission cost per acquired member</dt><dd>{report.referrals ? `¥${Math.floor(report.referral_cohort_commission_minor / report.referrals).toLocaleString('ja-JP')}` : '—'}</dd><dt>Gross profit and contribution margin</dt><dd>Verified immutable cost and margin snapshots are required.</dd></dl>
    {report.by_affiliate.map(row => <details key={row.partner_id}><summary className="cursor-pointer py-3 text-sm">Affiliate {row.partner_id}</summary><LifetimeSummary metrics={row.metrics} /></details>)}
    <p className="text-sm text-ink-600">Relationships are immutable. Suspected fraud uses Risk review and the existing audited holds. New-acquisition flags do not stop existing lifetime contracts. Commission figures use accrual, adjustment and reversal entries once; confirmations and payouts are not additional earnings.</p>
  </section>;
}
