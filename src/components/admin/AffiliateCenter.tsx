import LifetimeAffiliateReport from './LifetimeAffiliateReport';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

const views = ['lifetime','applications','partners','products','links','orders','ledger','refunds','fulfilment','risk','settlements','reconciliation','audit','policies','clearances','worker','alerts','settings'] as const;
type View = typeof views[number];
type Row = Record<string, unknown>;
const labels: Record<View,string> = { lifetime:'Lifetime Referrals',applications:'Applications',partners:'Partners',products:'Product rules',links:'Links',orders:'Attributed orders',ledger:'Commission ledger',refunds:'Refund review',fulfilment:'Fulfilment review',risk:'Risk review',settlements:'Settlements',reconciliation:'Reconciliation',audit:'Audit log',policies:'Release policies',clearances:'Partner clearances',worker:'Worker runs',alerts:'Operations alerts',settings:'Program settings' };
const flags = ['lifetime_acquisition_enabled','invitation_links_enabled','program_public','applications_open','link_creation_enabled','attribution_enabled','direct_commission_enabled','indirect_commission_enabled','campaigns_enabled','payout_requests_enabled','cross_device_enabled','international_payouts_enabled','b2b_quote_attribution_enabled'] as const;
const jpy = (value: unknown) => `¥${Number(value || 0).toLocaleString('ja-JP')}`;

export default function AffiliateCenter() {
  const [view,setView] = useState<View>('applications');
  const [rows,setRows] = useState<Row[]>([]);
  const [settings,setSettings] = useState<Row | null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [reason,setReason] = useState('');
  const [bulkReason,setBulkReason] = useState('');
  const [productId,setProductId] = useState('');
  const [productIds,setProductIds] = useState('');
  const [eligible,setEligible] = useState(true);
  const [rate,setRate] = useState(100);
  const [period,setPeriod] = useState('');
  const [transferReference,setTransferReference] = useState('');
  const [evidenceReference,setEvidenceReference] = useState('');
  const [refundId,setRefundId]=useState('');
  const [refundLineId,setRefundLineId]=useState('');
  const [refundAmount,setRefundAmount]=useState('');
  const [refundEvidence,setRefundEvidence]=useState('');
  const [refundBasis,setRefundBasis]=useState('provider_item_detail');

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    const relation: Record<View,string> = { lifetime:'affiliate_member_referrals',applications:'affiliate_applications',partners:'affiliate_accounts',products:'affiliate_product_rules',links:'affiliate_links',orders:'affiliate_order_attributions',ledger:'affiliate_commission_ledger',refunds:'affiliate_refund_reviews',fulfilment:'affiliate_fulfilment_reviews',risk:'affiliate_risk_flags',settlements:'affiliate_payout_batches',reconciliation:'affiliate_outbox',audit:'affiliate_audit_log',policies:'affiliate_release_policies',clearances:'affiliate_partner_clearances',worker:'affiliate_worker_runs',alerts:'affiliate_alert_deliveries',settings:'affiliate_program_settings' };
    const selection: Record<View,string> = {
      lifetime:'id,member_id,partner_id,source_link_id,acquisition_source,initial_product_id,policy_version,rate_bps,registered_at,confirmed_at',
      applications:'id,auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,business_name,channels,status,review_reason,created_at',
      partners:'id,auth_user_id,application_id,partner_type,status,approved_at,created_at',
      products:'id,product_id,eligible,direct_rate_bps,valid_from,valid_until,policy_version,reason,actor_id',
      links:'id,partner_id,code,product_id,channel_label,campaign_label,status,created_at',
      orders:'id,order_id,commission_type,member_referral_id,partner_id,link_id,attributed_at,policy_version,currency,attribution_window_hours,reason',
      ledger:'id,partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at',
      refunds:'id,refund_id,order_id,order_line_id,refunded_product_minor,evidence_reference,allocation_basis,status,submitted_at,review_reason',
      fulfilment:'order_id,payment_status,paid_amount,refunded_amount,refund_currency,payment_error,payment_review_required,created_at,paid_at,partner_id,link_id',
      risk:'id,partner_id,order_id,severity,reason_code,evidence,review_status,created_at',
      settlements:'id,period_start,period_end,currency,status,total_minor,idempotency_key,created_by,approved_by,created_at,transfer_reference,evidence_reference,reason',
      reconciliation:'id,event_key,event_type,aggregate_id,status,attempts,available_at,last_error,created_at',
      audit:'id,actor_id,action,entity_type,entity_id,reason,prior_value,new_value,created_at',
      policies:'id,kind,country_code,version,status,effective_at,expires_at,evidence_reference,decision,submitted_by,reviewed_by,created_at',
      clearances:'partner_id,country_policy_id,status,submitted_by,reviewed_by,updated_at',
      worker:'id,source,started_at,finished_at,status,claimed,processed,deferred,error_code',
      alerts:'id,alert_id,kind,status,attempts,provider_reference,last_error,received_at,acknowledged_by',
      settings:'id,lifetime_acquisition_enabled,invitation_links_enabled,program_public,applications_open,link_creation_enabled,attribution_enabled,direct_commission_enabled,indirect_commission_enabled,campaigns_enabled,payout_requests_enabled,cross_device_enabled,international_payouts_enabled,b2b_quote_attribution_enabled,policy_version,default_direct_rate_bps,default_indirect_rate_bps,attribution_window_hours,minimum_payout_minor,settlement_currency,settlement_timezone,commission_return_hold_days,updated_at',
    };
    const orderBy = view==='applications' || view==='fulfilment' || view==='policies' ? 'created_at' : view==='worker'?'started_at':view==='clearances'?'updated_at':'id';
    const result = await supabase.from(relation[view] as never).select(selection[view]).order(orderBy,{ascending:false}).limit(100);
    if (result.error) { setError('Affiliate operations data could not be loaded. Confirm administrator access and migration status.'); setRows([]); }
    else {
      const values=(result.data || []) as unknown as Row[]; setRows(values); setError('');
      if (view==='settings') setSettings(values[0] || null);
    }
    setLoading(false);
  },[view]);
  useEffect(()=>{const timer=window.setTimeout(()=>void refresh(),0);return()=>window.clearTimeout(timer);},[refresh]);

  async function act(name:string,args:Record<string,unknown>) {
    setNotice(''); setError('');
    const {error:rpcError}=await supabase.rpc(name as never,args as never);
    if(rpcError) setError(rpcError.message.includes('ADMIN_REQUIRED') ? 'Administrator authorization was rejected.' : `Action failed: ${rpcError.message}`);
    else {setNotice('Change recorded.'); await refresh();}
  }
  async function applicationReview(row:Row,decision:string) {
    const why=window.prompt(`Reason for ${decision}`); if(!why?.trim()) return;
    await act('review_affiliate_application',{p_application_id:row.id,p_decision:decision,p_reason:why});
  }
  async function productRule(event:React.FormEvent) {
    event.preventDefault(); if(!reason.trim()) return;
    await act('admin_set_affiliate_product_rule',{p_product_id:Number(productId),p_eligible:eligible,p_rate_bps:rate,p_reason:reason});
    setProductId(''); setReason('');
  }
  async function bulkProductRule(event:React.FormEvent) {
    event.preventDefault();
    const ids=[...new Set(productIds.split(/[\s,;]+/u).filter(Boolean).map(Number))];
    if(ids.length===0||ids.some(id=>!Number.isSafeInteger(id)||id<=0)||!bulkReason.trim())return;
    await act('admin_set_affiliate_product_rules',{p_product_ids:ids,p_eligible:eligible,p_rate_bps:rate,p_reason:bulkReason});
    setProductIds('');setBulkReason('');
  }
  async function submitRefundAllocation(event:React.FormEvent) {
    event.preventDefault();if(!refundId.trim()||!refundEvidence.trim())return;
    await act('submit_affiliate_refund_allocation',{p_refund_id:refundId.trim(),p_order_line_id:Number(refundLineId),p_refunded_product_minor:Number(refundAmount),p_evidence_reference:refundEvidence.trim(),p_allocation_basis:refundBasis});
    setRefundId('');setRefundLineId('');setRefundAmount('');setRefundEvidence('');
  }
  async function settlementAction(row:Row,action:'approve'|'start'|'paid'|'failed'|'uncertain'|'reconcile_paid'|'reconcile_failed') {
    const why=window.prompt(`Reason for ${action}`); if(!why?.trim()) return;
    const args={p_batch_id:row.id,p_reason:why};
    if(action==='approve') await act('admin_approve_affiliate_payout_batch',args);
    if(action==='start') await act('admin_start_affiliate_payout_batch',args);
    if(action==='paid'||action==='failed'||action==='uncertain') await act('admin_record_affiliate_payout_result',{...args,p_result:action==='uncertain'?'reconciliation_required':action,p_transfer_reference:transferReference,p_evidence_reference:evidenceReference});
    if(action==='reconcile_paid'||action==='reconcile_failed') await act('admin_reconcile_affiliate_payout_batch',{...args,p_resolution:action==='reconcile_paid'?'paid':'failed',p_transfer_reference:transferReference,p_evidence_reference:evidenceReference});
  }
  async function createBatch(event:React.FormEvent) {
    event.preventDefault(); if(!period||!reason.trim()) return;
    await act('admin_create_affiliate_payout_batch',{p_period_start:period,p_idempotency_key:crypto.randomUUID(),p_reason:reason});
    setReason('');
  }
  async function saveFlags(event:React.FormEvent) {
    event.preventDefault(); if(!settings||!reason.trim()) return;
    const update=Object.fromEntries(flags.map(flag=>[flag,Boolean(settings[flag])]));
    await act('admin_set_affiliate_flags',{p_flags:update,p_reason:reason}); setReason('');
  }
  function setFlag(flag:string,value:boolean) { setSettings(current=>current?{...current,[flag]:value}:current); }

  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Affiliate operations</h2><p className="mt-1 text-sm text-ink-600">Financial entries are append-only. Administrative changes require a reason and are audited.</p></div><button type="button" onClick={()=>void refresh()} className="min-h-10 border border-line-strong px-3 text-sm">Refresh</button></div>
    <nav aria-label="Affiliate operations" className="flex gap-1 overflow-x-auto border-b border-line pb-2">{views.map(item=><button key={item} type="button" aria-current={view===item?'page':undefined} onClick={()=>setView(item)} className={`min-h-9 shrink-0 px-3 text-sm ${view===item?'bg-ink-900 text-white':'text-ink-700 hover:bg-sunken'}`}>{labels[item]}</button>)}</nav>
    {notice&&<p role="status" className="border border-green-300 p-3 text-sm">{notice}</p>}{error&&<p role="alert" className="border border-red-300 p-3 text-sm">{error}</p>}{loading&&<p aria-live="polite" className="text-sm text-ink-500">Loading records…</p>}
    {view==='lifetime'&&<LifetimeAffiliateReport />}
    {view==='products'&&<><form onSubmit={event=>void productRule(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-[140px_130px_160px_minmax(180px,1fr)_auto]"><label className="grid gap-1 text-xs">Product ID<input required type="number" min="1" value={productId} onChange={event=>setProductId(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Rate<select value={rate} onChange={event=>setRate(Number(event.target.value))} className="h-10 border border-line-strong bg-white px-2 text-sm"><option value={100}>1%</option></select></label><label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" checked={eligible} onChange={event=>setEligible(event.target.checked)} />Eligible</label><label className="grid gap-1 text-xs">Reason<input required minLength={3} value={reason} onChange={event=>setReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><button className="mt-auto min-h-10 bg-ink-900 px-3 text-sm text-white">Save rule</button></form><form onSubmit={event=>void bulkProductRule(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-[minmax(220px,1fr)_140px_160px_auto]"><label className="grid gap-1 text-xs">Product IDs<input required value={productIds} onChange={event=>setProductIds(event.target.value)} placeholder="900001, 900002" className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Bulk rate<select value={rate} onChange={event=>setRate(Number(event.target.value))} className="h-10 border border-line-strong bg-white px-2 text-sm"><option value={100}>1%</option></select></label><label className="grid gap-1 text-xs">Reason<input required minLength={3} value={bulkReason} onChange={event=>setBulkReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><button className="mt-auto min-h-10 border border-line-strong px-3 text-sm">Apply to IDs</button></form></>}
    {view==='refunds'&&<form onSubmit={event=>void submitRefundAllocation(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-2 xl:grid-cols-6"><label className="grid gap-1 text-xs">Completed refund ID<input required value={refundId} onChange={event=>setRefundId(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Order line ID<input required type="number" min="1" value={refundLineId} onChange={event=>setRefundLineId(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Product principal (JPY)<input required type="number" min="1" value={refundAmount} onChange={event=>setRefundAmount(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Allocation basis<select value={refundBasis} onChange={event=>setRefundBasis(event.target.value)} className="h-10 border border-line-strong bg-white px-2 text-sm"><option value="provider_item_detail">Provider item detail</option><option value="admin_verified_invoice">Verified invoice</option><option value="return_receipt">Return receipt</option></select></label><label className="grid gap-1 text-xs xl:col-span-2">Evidence reference<input required minLength={3} value={refundEvidence} onChange={event=>setRefundEvidence(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><button className="min-h-10 bg-ink-900 px-3 text-sm text-white xl:col-span-6">Submit allocation for independent review</button></form>}
    {view==='settlements'&&<><form onSubmit={event=>void createBatch(event)} className="grid gap-3 border border-line p-4 sm:grid-cols-[180px_minmax(180px,1fr)_auto]"><label className="grid gap-1 text-xs">Closed month<input required type="date" value={period} onChange={event=>setPeriod(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Reason<input required minLength={3} value={reason} onChange={event=>setReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><button className="mt-auto min-h-10 bg-ink-900 px-3 text-sm text-white">Create monthly batch</button></form><div className="grid gap-3 border border-line p-4 sm:grid-cols-2"><label className="grid gap-1 text-xs">Transfer reference<input value={transferReference} onChange={event=>setTransferReference(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><label className="grid gap-1 text-xs">Evidence reference<input value={evidenceReference} onChange={event=>setEvidenceReference(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label></div></>}
    {view==='settings'&&settings&&<form onSubmit={event=>void saveFlags(event)} className="grid gap-3 sm:grid-cols-2">{flags.map(flag=><label key={flag} className="flex min-h-11 items-center justify-between border-b border-line px-2 text-sm"><span>{flag.replaceAll('_',' ')}</span><input type="checkbox" checked={Boolean(settings[flag])} onChange={event=>setFlag(flag,event.target.checked)} /></label>)}<label className="grid gap-1 text-xs sm:col-span-2">Change reason<input required minLength={3} value={reason} onChange={event=>setReason(event.target.value)} className="h-10 border border-line-strong px-2 text-sm" /></label><button className="min-h-10 justify-self-start bg-ink-900 px-4 text-sm text-white">Save feature flags</button><p className="text-xs text-ink-500">Return-hold days remain unset until operations approval. This screen does not enable a return window.</p></form>}
    {view==='policies'&&<ReleasePolicyForms onAction={act} />}
    {view==='clearances'&&<PartnerClearanceForm onAction={act} />}
    {!loading&&rows.length===0&&view!=='settings'&&<p className="border border-line p-5 text-sm text-ink-500">No records found.</p>}
    {!loading&&rows.length>0&&<div className="overflow-x-auto border-y border-line"><table className="w-full min-w-[800px] text-left text-xs"><thead><tr>{Object.keys(rows[0]).map(key=><th key={key} className="whitespace-nowrap py-3 pr-4 font-medium text-ink-500">{key.replaceAll('_',' ')}</th>)}<th className="py-3 font-medium text-ink-500">Actions</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row,index)=><tr key={String(row.id||index)}>{Object.entries(row).map(([key,value])=><td key={key} className="max-w-64 whitespace-pre-wrap break-words py-3 pr-4">{key.includes('amount_minor')||key==='total_minor'||key==='refunded_product_minor'?jpy(value):typeof value==='object'&&value!==null?JSON.stringify(value):String(value??'—')}</td>)}<td className="py-3"><div className="flex flex-wrap gap-2">
      {view==='policies'&&<>{row.status==='pending'&&<button className="underline" onClick={()=>{const reason=window.prompt('Independent policy approval evidence and reason');if(reason?.trim())void act('admin_review_affiliate_release_policy',{p_policy_id:row.id,p_decision:'approved',p_reason:reason});}}>Approve policy</button>}{row.status==='approved'&&<button className="underline" onClick={()=>{const reason=window.prompt('Policy suspension reason');if(reason?.trim())void act('admin_review_affiliate_release_policy',{p_policy_id:row.id,p_decision:'suspended',p_reason:reason});}}>Suspend policy</button>}</>}
      {view==='clearances'&&row.status==='pending'&&<button className="underline" onClick={()=>{const reason=window.prompt('Independent tax and payout profile review');if(reason?.trim())void act('admin_review_affiliate_partner_clearance',{p_partner_id:row.partner_id,p_decision:'approved',p_reason:reason});}}>Approve clearance</button>}
      {view==='alerts'&&row.status==='sent'&&!row.received_at&&<button className="underline" onClick={()=>{const reason=window.prompt('Confirm receipt in the intended inbox');if(reason?.trim())void act('acknowledge_affiliate_alert',{p_delivery_id:row.id,p_reason:reason});}}>Confirm receipt</button>}
      {view==='applications'&&row.status==='submitted'&&<><button onClick={()=>void applicationReview(row,'approved')} className="underline">Approve</button><button onClick={()=>void applicationReview(row,'rejected')} className="underline">Reject</button><button onClick={()=>void applicationReview(row,'changes_requested')} className="underline">Request changes</button></>}
      {view==='partners'&&row.status==='active'&&<button onClick={()=>{const why=window.prompt('Suspension reason');if(why?.trim())void act('admin_set_affiliate_partner_status',{p_partner_id:row.id,p_status:'suspended',p_reason:why});}} className="underline">Suspend</button>}
      {view==='refunds'&&row.status==='submitted'&&<button onClick={()=>{const why=window.prompt('Independent reviewer reason');if(why?.trim())void act('approve_affiliate_refund_allocation',{p_review_id:row.id,p_reason:why});}} className="underline">Approve allocation</button>}
      {view==='fulfilment'&&row.payment_review_required?<button onClick={()=>{const refunded=Number(row.refunded_amount)||0;const paid=Number(row.paid_amount)||0;const disp=refunded>=paid?'full_refund_verified':refunded>0?'partial_refund_verified':'delivery_confirmed';const why=window.prompt('Fulfilment review completed. Reason:');if(why?.trim())void act('admin_close_fulfilment_review',{p_order_id:String(row.order_id),p_disposition:disp,p_reason:why});}} className="underline">Close review</button>:null}
      {view==='risk'&&['open','under_review','appealed'].includes(String(row.review_status))&&<button onClick={()=>{const why=window.prompt('Review reason');if(why?.trim())void act('admin_review_affiliate_risk_flag',{p_flag_id:row.id,p_decision:'cleared',p_reason:why});}} className="underline">Clear flag</button>}
      {view==='settlements'&&row.status==='draft'&&<button onClick={()=>void settlementAction(row,'approve')} className="underline">Approve</button>}{view==='settlements'&&row.status==='approved'&&<button onClick={()=>void settlementAction(row,'start')} className="underline">Start</button>}{view==='settlements'&&row.status==='processing'&&<><button onClick={()=>void settlementAction(row,'paid')} className="underline">Record paid</button><button onClick={()=>void settlementAction(row,'failed')} className="underline">Record failed</button><button onClick={()=>void settlementAction(row,'uncertain')} className="underline">Mark uncertain</button></>}
      {view==='settlements'&&row.status==='reconciliation_required'&&<><button onClick={()=>void settlementAction(row,'reconcile_paid')} className="underline">Reconcile as paid</button><button onClick={()=>void settlementAction(row,'reconcile_failed')} className="underline">Reconcile as failed</button></>}
      </div></td></tr>)}</tbody></table></div>}
  </section>;
}


type Action = (name:string,args:Record<string,unknown>)=>Promise<void>;
function ReleasePolicyForms({onAction}:{onAction:Action}) {
 const [error,setError]=useState('');
 return <form className="grid gap-3 border border-line p-4 sm:grid-cols-2" onSubmit={event=>{
  event.preventDefault();const f=new FormData(event.currentTarget);let decision:unknown;
  try{decision=JSON.parse(String(f.get('decision')));}catch{setError('Enter a valid decision object.');return;}
  if(!decision||typeof decision!=='object'||Array.isArray(decision)){setError('Enter a decision object.');return;}setError('');
  void onAction('admin_submit_affiliate_release_policy',{p_kind:f.get('kind'),p_country:f.get('country')||'',p_version:f.get('version'),
    p_effective_at:new Date(String(f.get('effective'))).toISOString(),p_expires_at:f.get('expires')?new Date(String(f.get('expires'))).toISOString():null,
    p_evidence:f.get('evidence'),p_decision:decision});
 }}>
 <p className="text-sm sm:col-span-2">Submit documented approval evidence for independent review. Submission alone does not activate a policy. Do not enter bank account numbers or tax documents here; use private evidence references.</p>
 <label className="grid gap-1 text-xs">Policy kind<select name="kind" className="h-10 border p-2">{['country','privacy','disclosure','tax','return_hold','settlement','lifetime_referral'].map(k=><option key={k}>{k}</option>)}</select></label>
 <label className="grid gap-1 text-xs">Country (blank for global)<input name="country" pattern="[A-Z]{2}" maxLength={2} className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">Version<input name="version" required maxLength={80} className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">Effective at<input name="effective" required type="datetime-local" className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">Expires at<input name="expires" type="datetime-local" className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs">Approval evidence reference<input name="evidence" required minLength={3} maxLength={2000} className="h-10 border p-2"/></label>
 <label className="grid gap-1 text-xs sm:col-span-2">Decision JSON<textarea name="decision" required defaultValue="{}" className="border p-2"/></label>
 {error&&<p role="alert">{error}</p>}<button className="h-10 border px-3">Submit policy for independent approval</button>
 </form>;
}
function PartnerClearanceForm({onAction}:{onAction:Action}) {
 return <form className="grid gap-3 border p-4 sm:grid-cols-2" onSubmit={event=>{event.preventDefault();const f=new FormData(event.currentTarget);
 void onAction('admin_submit_affiliate_partner_clearance',{p_partner_id:f.get('partner'),p_country_policy_id:f.get('policy'),p_tax_reference:f.get('tax'),p_payout_reference:f.get('payout')});}}>
 {['partner','policy','tax','payout'].map(k=><label key={k} className="grid gap-1 text-xs">{k==='partner'?'Partner ID':k==='policy'?'Country policy ID':k==='tax'?'Private tax evidence reference':'Private payout profile reference'}<input name={k} required minLength={3} className="h-10 border p-2"/></label>)}
 <button className="h-10 border px-3">Submit clearance for independent review</button></form>;
}
