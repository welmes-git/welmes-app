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

export type PaidOffer = {id:string; version:string; terms:string; accepted_at:string|null; ready:boolean};

export function PaidAgreement({offer, reload}:{offer:PaidOffer;reload:()=>void}) {
  const {i18n}=useTranslation();
  const labels=i18n.language.startsWith('ko')
    ? ['유상 제휴 약관','위 계약서 원문을 읽고 해당 버전에 동의합니다.','전자 동의 기록','다시 불러와 최신 계약서를 확인하세요.','동의 완료','수익 활동은 프로그램과 파트너 자격이 모두 활성화된 후 가능합니다.']
    : i18n.language.startsWith('ja')
    ? ['有償提携契約','上記の契約全文を読み、この版に同意します。','電子同意を記録','再読み込みして最新の契約を確認してください。','同意済み','報酬対象の活動にはプログラム開始と参加資格が必要です。']
    : ['Paid affiliate agreement','I have read and agree to this version of the agreement.','Record electronic acceptance','Reload to review the latest agreement.','Accepted','Earning requires both program activation and partner eligibility.'];
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  async function accept(){
    if(!confirmed || busy) return;
    setBusy(true);
    try {
      const {data,error}=await supabase.rpc('accept_affiliate_lifetime_terms',{p_version:'offer-'+offer.id});
      if(error || data!==true) throw new Error();
      reload();
    } catch {setFailed(true);}
    finally {setBusy(false);}
  }
  return <section className="mb-6 space-y-3 border border-line p-5 text-sm">
    <details open={!offer.accepted_at}>
      <summary className="cursor-pointer font-semibold">{labels[0]} · {offer.version}</summary>
      <div className="my-4 max-h-96 overflow-auto whitespace-pre-wrap break-words leading-6" tabIndex={0}>{offer.terms}</div>
    </details>
    {offer.accepted_at ? <p>{labels[4]} · {new Date(offer.accepted_at).toLocaleString()}</p> : <>
      <label className="flex gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{labels[1]}</label>
      <button disabled={!confirmed || busy} onClick={()=>void accept()} className="min-h-11 bg-ink-900 px-4 text-white disabled:opacity-50">{labels[2]}</button>
    </>}
    {!offer.ready && <p>{labels[5]}</p>}
    {failed && <p role="alert">{labels[3]}</p>}
  </section>;
}

export function LifetimeShare({ enabled, productsEnabled }: { enabled: boolean; productsEnabled:boolean }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function invite() {
    setBusy(true); setMessage('');
    try {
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
    <div className="grid gap-6 md:grid-cols-2">
      {productsEnabled && <div><h3 className="font-semibold">{t('lifetimeAffiliate.products')}</h3><p className="mt-2 text-sm leading-6">{t('lifetimeAffiliate.productHelp')}</p><Link to="/partners/products" className="mt-3 inline-flex min-h-10 items-center border border-line-strong px-4 text-sm">{t('lifetimeAffiliate.browse')}</Link></div>}
      <div><h3 className="font-semibold">{t('lifetimeAffiliate.invite')}</h3><p className="mt-2 text-sm leading-6">{t('lifetimeAffiliate.inviteHelp')}</p><button disabled={!enabled || busy} onClick={() => void invite()} className="mt-3 min-h-10 bg-ink-900 px-4 text-sm text-white disabled:opacity-50">{t('lifetimeAffiliate.copy')}</button></div></div>
    {!enabled && <p className="text-sm text-ink-500">{t('lifetimeAffiliate.closed')}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
