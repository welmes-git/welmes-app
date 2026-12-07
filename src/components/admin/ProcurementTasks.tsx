import { useState } from 'react';
import i18n from '../../i18n';
import { LANGUAGE_NAMES, LOCALES } from '../../lib/localeRouting';
import type { Locale } from '../../lib/localeRouting';
import { Link } from 'react-router-dom';
import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { supabase } from '../../lib/supabase';

type Task={item_id:number; order_id:string; supplier:string; brand:string; product_id:number; units:number; confirmed_units:number; state:string;
  sourcing_payment_state?:string|null; payment_status:string; contacted_at?:string; due_at:string; review_revision:number; choice:string|null; hold_choice:string|null; lead_note:string|null; alternative_note:string|null};
type Group={supplier_id:string;supplier:string;brand:string;product_id:number;orders:number;units:number;confirmed:number;remaining:number};
type Report={items:Task[];groups:Group[];overdue:number;awaiting_customer:number;failed:number;payment_review:number;refresh_due:number;rfqs:number;last30?:{orders:number;lines:number;ever_full:number;ever_partial:number;ever_failed:number;cancelled:number;refund_after_failure:number;hours_to_full:number|null}};
const field='border border-line px-2 py-1';
export default function ProcurementTasks() {
  const {a}=useAdminLanguage();
  const [report,setReport]=useState<Report|null>(null);
  const [busy,setBusy]=useState(false);
  const [after,setAfter]=useState(0);
  const [locale,setLocale]=useState<Locale>('en');
  const [stage,setStage]=useState('checking');
  const [draft,setDraft]=useState('');
  const [error,setError]=useState('');
  async function fetchPage(cursor:number){
    const {data,error}=await supabase.rpc('admin_procurement_work',{after_id:cursor});
    if(error||!Array.isArray(data?.items))throw new Error();
    setReport(data);setAfter(cursor);
  }
  async function run(work:()=>Promise<void>){setBusy(true);setError('');try{await work();}catch{setError('저장 또는 조회에 실패했습니다. 확인 근거와 최신 수량을 다시 확인하세요.');}finally{setBusy(false);}}
  return <details className="my-3 border border-line p-3"><summary>{a('공급처별 주문 확인')}</summary>
    <fieldset disabled={busy} className="mt-2 space-y-2 text-sm"><button className={field} onClick={()=>void run(()=>fetchPage(0))}>{a('업무 새로고침')}</button>
    {report&&<>
      <p>{a('공급 정보 재확인')} {report.refresh_due} · {a('목표 초과')} {report.overdue} · {a('고객 응답 대기')} {report.awaiting_customer} · {a('공급 실패')} {report.failed} · {a('결제 확인')} {report.payment_review} · <Link to="/admin/quotations" className="underline">{a('견적 대기')} {report.rfqs}</Link></p>
      {report.last30&&<p>{a('최근 30일')} · {a('주문')} {report.last30.orders} · {a('전량 확인')} {report.last30.ever_full}/{report.last30.lines} · {a('부분 공급')} {report.last30.ever_partial} · {a('공급 실패')} {report.last30.ever_failed} · {a('취소')} {report.last30.cancelled} · {a('공급 실패 이력 및 환불')} {report.last30.refund_after_failure} · {a('전량 확인 평균 시간')} {report.last30.hours_to_full??'—'}</p>}
      <ul>{report.groups.map(g=><li key={g.supplier_id+':'+g.product_id}>{g.supplier || a('공급처 미지정')} · {g.brand} #{g.product_id} · {a('주문')} {g.orders} · {a('확인 수량')} {g.confirmed}/{g.units} · {a('부족 수량')} {g.remaining}</li>)}</ul>
      {report.items.map(line=><div className="border-t border-line pt-2" key={line.item_id}>
        <p>{line.order_id} · #{line.product_id} · {line.supplier || a('공급처 미지정')} · {line.confirmed_units}/{line.units} · {line.state} · {line.payment_status} · {new Date(line.due_at).toLocaleString(undefined,{timeZone:'Asia/Tokyo'})} JST</p>
        <p>{a('다음 업무')} · {a(line.hold_choice==='cancel'?'취소 및 결제 대조':line.hold_choice==='quote'?'변경 견적 제시':line.state==='confirmed'?'결제 및 출고 확인':line.state==='failed'||line.state==='partial'?'고객 응답 및 대체 공급 확인':'공급처 확인')} {line.choice} {line.lead_note} {line.alternative_note}</p>
        {line.sourcing_payment_state==='held' && line.state==='confirmed' && <button className={field} onClick={()=>void run(async()=>{
          const {error}=await supabase.rpc('admin_release_sourcing_payment',{oid:line.order_id});
          if(error)throw error;await fetchPage(after);
        })}>{a('주문 전량 확인 후 입금 안내 열기')}</button>}
        {line.contacted_at?<p>{a('고객 안내 기록')} · {new Date(line.contacted_at).toLocaleString()}</p>:<form className="my-1 flex flex-wrap gap-2" onSubmit={event=>{
          event.preventDefault();const reference=new FormData(event.currentTarget).get('reference');
          void run(async()=>{const {error}=await supabase.rpc('admin_record_procurement_contact',{item:line.item_id,expected:line.review_revision,reference});if(error)throw error;await fetchPage(after);});
        }}><label>{a('기존 상담 기록 번호')} <input name="reference" required minLength={3} maxLength={300} className={field}/></label><button className={field}>{a('안내 이력 기록')}</button></form>}
        {<form className="flex flex-wrap gap-2" onSubmit={event=>{
          event.preventDefault();const form=new FormData(event.currentTarget);
          void run(async()=>{const {error}=await supabase.rpc('admin_allocate_procurement',{item:line.item_id,expected:line.review_revision,
            reference:form.get('reference'),capacity:Number(form.get('capacity')),additional:Number(form.get('additional')),reason:form.get('reason'),lead_info:form.get('lead'),alternative:form.get('alternate')});
            if(error)throw error;await fetchPage(after);});
        }} key={line.review_revision}>
          <label>{a('공급처 확인번호')} <input name="reference" required maxLength={140} className={field}/></label>
          <label>{a('해당 확인번호 총수량')} <input name="capacity" type="number" min="0" required className={field+' w-20'}/></label>
          <label>{a('할당 변경 · 철회는 음수')} <input name="additional" type="number" min={-line.confirmed_units} max={line.units-line.confirmed_units} required className={field+' w-20'}/></label>
          <label>{a('근거')} <input name="reason" minLength={3} maxLength={500} required className={field}/></label>
          <label>{a('예상 조달 기간')} <input name="lead" maxLength={300} className={field}/></label>
          <label>{a('대체 공급 검토')} <input name="alternate" maxLength={300} className={field}/></label>
          <button className={field}>{a('확인 저장')}</button></form>}
      </div>)}
      {report.items.length===50&&<button className={field} onClick={()=>void run(()=>fetchPage(report.items[49].item_id))}>{a('다음 주문')}</button>}
    </>}
    <details><summary>{a('고객 안내 초안')}</summary><div className="mt-2 flex flex-wrap gap-2">
      <select aria-label={a('언어')} value={locale} onChange={e=>{setLocale(e.target.value as Locale);setDraft('');}}>{LOCALES.map(l=><option value={l} key={l}>{LANGUAGE_NAMES[l]}</option>)}</select>
      <select aria-label={a('안내 단계')} value={stage} onChange={e=>{setStage(e.target.value);setDraft('');}}>{['received','checking','confirmed','partial','delayed','failed','payment','ordered','cancellation'].map(v=><option key={v}>{v}</option>)}</select>
      <button className={field} onClick={()=>void run(async()=>{await i18n.loadLanguages(locale);setDraft(i18n.getFixedT(locale)('supply.noticeTemplates.'+stage));})}>{a('초안 보기')}</button></div>
      {draft&&<p className="mt-2" lang={locale}>{draft}</p>}</details>
    {error&&<p role="alert">{a(error)}</p>}</fieldset></details>;
}
