import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export type LifetimeMetrics = {
  referrals: number; product_signups: number; invitation_signups: number; purchasing_members: number;
  repeat_purchasing_members: number; eligible_sales_minor: number; product_commission_minor: number;
  lifetime_commission_minor: number; product_referral_touches: number; invitation_referral_touches: number;
  affiliate_eligible_sales_minor: number; referral_cohort_commission_minor: number;
  total_earned_minor: number; current_month_earned_minor: number;
  by_source_link: { link_id: string; code: string; link_type: string; qualified_visits: number; new_members: number; eligible_sales_minor: number }[];
  monthly: { month: string; new_members: number }[];
  monthly_sales: { month: string; eligible_sales_minor: number }[];
  members: { referral: string; joined_at: string; source: string; activity: string }[];
};
const money = (value: number) => `¥${Number(value).toLocaleString('ja-JP')}`;

export function LifetimeSummary({ metrics, details = false }: { metrics: LifetimeMetrics; details?: boolean }) {
  const { t } = useTranslation();
  return <section className="space-y-5 border-y border-line py-6">
    <h2 className="text-lg font-semibold">{t('lifetimeAffiliate.title')}</h2>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[
        [t('lifetimeAffiliate.totalEarned'), money(metrics.total_earned_minor)], [t('lifetimeAffiliate.monthEarned'), money(metrics.current_month_earned_minor)],
        [t('lifetimeAffiliate.members'), metrics.referrals], [t('lifetimeAffiliate.buyers'), metrics.purchasing_members],
        [t('lifetimeAffiliate.repeatBuyers'), metrics.repeat_purchasing_members], [t('lifetimeAffiliate.sales'), money(metrics.eligible_sales_minor)],
        [t('lifetimeAffiliate.productEarnings'), money(metrics.product_commission_minor)], [t('lifetimeAffiliate.lifetimeEarnings'), money(metrics.lifetime_commission_minor)],
        [t('lifetimeAffiliate.productSignups'), metrics.product_signups], [t('lifetimeAffiliate.invitationSignups'), metrics.invitation_signups],
        [t('lifetimeAffiliate.productTouches'), metrics.product_referral_touches], [t('lifetimeAffiliate.invitationTouches'), metrics.invitation_referral_touches],
      ].map(([label, value]) => <div key={label}><p className="text-xs text-ink-500">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value}</p></div>)}
    </div>
    {details && <>
      <p className="text-sm text-ink-600">{t('lifetimeAffiliate.privacy')}</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="py-3">{t('lifetimeAffiliate.member')}</th><th>{t('lifetimeAffiliate.joined')}</th><th>{t('lifetimeAffiliate.source')}</th><th>{t('lifetimeAffiliate.activity')}</th></tr></thead><tbody>{metrics.members.map(member => <tr key={member.referral} className="border-t border-line"><td className="py-3">{member.referral.slice(0, 8)}</td><td>{new Date(member.joined_at).toLocaleDateString()}</td><td>{t(`lifetimeAffiliate.${member.source === 'product' ? 'product' : 'invitation'}`)}</td><td>{t(`lifetimeAffiliate.${member.activity}`)}</td></tr>)}</tbody></table></div>
      <div className="grid gap-6 sm:grid-cols-2"><div><h3 className="font-medium">{t('lifetimeAffiliate.monthlyMembers')}</h3>{metrics.monthly.map(row => <p className="flex justify-between py-2 text-sm" key={row.month}><span>{row.month}</span><span>{row.new_members}</span></p>)}</div><div><h3 className="font-medium">{t('lifetimeAffiliate.monthlySales')}</h3>{metrics.monthly_sales.map(row => <p className="flex justify-between py-2 text-sm" key={row.month}><span>{row.month}</span><span>{money(row.eligible_sales_minor)}</span></p>)}</div></div>
      <div><h3 className="font-medium">{t('lifetimeAffiliate.linkContribution')}</h3><div className="divide-y divide-line">{metrics.by_source_link.map(link => <div key={link.link_id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="break-all">/r/{link.code}</span><span>{link.new_members} / {link.qualified_visits} · {money(link.eligible_sales_minor)}</span></div>)}</div></div>
    </>}
  </section>;
}

export function LifetimeShare({ enabled, productsEnabled, onProductAcceptance }: {
  enabled: boolean;
  productsEnabled?: boolean;
  onProductAcceptance?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [agreement, confirm, done] = i18n.language.startsWith('ja')
    ? ['別途交付された契約書を確認した場合のみ同意してください。申請時の案内は報酬契約ではありません。', '同意して対象商品を表示', '同意を記録しました。']
    : i18n.language.startsWith('ko')
      ? ['별도로 받은 제휴 계약서를 확인한 경우에만 동의하세요. 신청 안내는 수익 계약이 아닙니다.', '동의하고 대상 상품 보기', '동의가 기록되었습니다.']
      : ['Only accept after reviewing the separate agreement supplied to you. The application notice does not cover paid activity.', 'Accept and view eligible products', 'Agreement recorded.'];
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function accept(forProduct = false) {
    setBusy(true); setMessage('');
    try {
      const acceptance = await supabase.rpc('accept_affiliate_lifetime_terms', { p_version: 'lifetime-1' });
      if (acceptance.error || acceptance.data !== true) throw new Error();
      if (forProduct) {
        onProductAcceptance?.();
        setMessage(done);
        return;
      }
      const { data, error } = await supabase.rpc('create_affiliate_invitation_link');
      if (error || !data?.code || data.status !== 'active') throw new Error();
      await navigator.clipboard.writeText(new URL(`/r/${encodeURIComponent(data.code)}`, window.location.origin).toString());
      setMessage(t('lifetimeAffiliate.copied'));
    } catch { setMessage(t('lifetimeAffiliate.unavailable')); }
    finally { setBusy(false); }
  }
  return <section className="mb-8 space-y-4 border-y border-line py-6">
    <h2 className="text-xl font-semibold">{t('lifetimeAffiliate.share')}</h2>
    <p className="max-w-3xl text-sm leading-6">{t('lifetimeAffiliate.promise')}</p>
    <p className="text-sm">{agreement}</p>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={accepted} onChange={event => setAccepted(event.target.checked)} /><span>{t('lifetimeAffiliate.accept')} · lifetime-1</span></label>
    <div className="grid gap-6 md:grid-cols-2"><div><h3 className="font-semibold">{t('lifetimeAffiliate.products')}</h3><p className="mt-2 text-sm leading-6">{t('lifetimeAffiliate.productHelp')}</p> {onProductAcceptance ? <button disabled={!productsEnabled || !accepted || busy} className="mt-3 min-h-10 border border-line-strong px-4 text-sm disabled:opacity-50" onClick={()=>void accept(true)}>{confirm}</button> : <Link to="/partners/products" className="mt-3 inline-flex min-h-10 items-center border border-line-strong px-4 text-sm">{t('lifetimeAffiliate.browse')}</Link>}</div>
      <div><h3 className="font-semibold">{t('lifetimeAffiliate.invite')}</h3><p className="mt-2 text-sm leading-6">{t('lifetimeAffiliate.inviteHelp')}</p><button disabled={!enabled || !accepted || busy} onClick={() => void accept()} className="mt-3 min-h-10 bg-ink-900 px-4 text-sm text-white disabled:opacity-50">{t('lifetimeAffiliate.copy')}</button></div></div>
    {!enabled && <p className="text-sm text-ink-500">{t('lifetimeAffiliate.closed')}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
