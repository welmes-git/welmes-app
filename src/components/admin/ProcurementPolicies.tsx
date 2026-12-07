import CatalogNormalizationBatch from './CatalogNormalizationBatch';
import { useState } from 'react';
import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { supabase } from '../../lib/supabase';
import type { Supplier } from '../../lib/supply';

type Rule = { supplier_id: string | null; brand: string; online_limit: number; order_policy: string; review_days: number; refresh_days?:number|null; revision: number };
type PlanRow = { id:number; name:string; prior_stock:number|null; decision:string; cap:number; policy:string; scope:string; effective:{scope:string;cap:number;policy:string}|null };
const field = 'border border-line px-2 py-1';
export default function ProcurementPolicies({ suppliers }: { suppliers: Supplier[] }) {
  const { a } = useAdminLanguage();
  const [supplier,setSupplier] = useState('');
  const [brand,setBrand] = useState('');
  const [ids,setIds] = useState('');
  const [rules,setRules] = useState<Rule[]>([]);
  const [closures,setClosures]=useState<string[]>([]);
  const [date,setDate]=useState('');
  async function calendar(change?:boolean) {
    if(change!==undefined){const {error}=await supabase.rpc('admin_procurement_closure',{day:date,closed:change});if(error)throw error;}
    const {data,error}=await supabase.from('procurement_closures').select('closed_on').order('closed_on');
    if(error)throw error;setClosures((data||[]).map(r=>r.closed_on));
  }
  const [cap,setCap] = useState('');
  const [policy,setPolicy] = useState('conditional');
  const [cadence,setCadence] = useState('');
  const [brands,setBrands] = useState<{brand:string;products:number}[]>([]);
  const [days,setDays] = useState('');
  const [preview,setPreview] = useState<{affected:number;stamp:string}|null>(null);
  const [rows,setRows] = useState<PlanRow[]|null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const current = rules.find(r=>r.supplier_id===(supplier||null) && r.brand===brand.trim());
  function reset() { setRows(null);setPreview(null);setMessage(''); }
  async function run(action:()=>Promise<void>) {
    setBusy(true);setMessage('');
    try { await action(); } catch { reset();setMessage('처리하지 못했습니다. 현재 정책과 대상을 다시 확인하세요.'); } finally { setBusy(false); }
  }
  async function load() {
    const {data,error} = await supabase.from('procurement_rules').select('supplier_id,brand,online_limit,order_policy,review_days,refresh_days,revision').order('id');
    if(error)throw error;
    setRules(data||[]);return (data||[]) as Rule[];
  }
  function choose(r:Rule) {
    reset();setSupplier(r.supplier_id||'');setBrand(r.brand);setCap(String(r.online_limit));setPolicy(r.order_policy);setDays(String(r.review_days));setCadence(r.refresh_days?String(r.refresh_days):'');setBrands([]);
  }
  async function rule(save:boolean) {
    const {data,error}=await supabase.rpc('admin_procurement_rule',{sid:supplier||null,brand_name:brand.trim(),cap:Number(cap),policy,days:Number(days),
      expected:current?.revision||0,apply_change:save,refresh:cadence?Number(cadence):null,approved_preview:save?preview?.stamp:null});
    if(error||!data)throw new Error();
    if(save){reset();await load();setMessage('정책을 저장했습니다.');}else{setPreview(data);setRows(null);}
  }
  async function enroll(save:boolean) {
    const selected=ids.trim()?ids.trim().split(/[\s,]+/).map(Number):null;
    if(selected?.some(id=>!Number.isSafeInteger(id)||id<=0))throw new Error();
    const {data,error}=await supabase.rpc('admin_procurement_enroll',{sid:supplier,brand_name:brand.trim(),ids:selected,approved_rows:save?rows:null});
    if(error||!Array.isArray(data))throw new Error();
    if(save){reset();setMessage('선택한 공급 정책을 적용했습니다.');}else{setRows(data);setPreview(null);}
  }
  return <details className="mb-4 border border-line p-4"><summary className="cursor-pointer font-medium">{a('외부 조달 정책 및 적용 대상')}</summary>
    <CatalogNormalizationBatch />
    <fieldset disabled={busy} className="mt-3 space-y-3 text-sm">
      <button className={field} onClick={()=>void run(async()=>{reset();const list=await load();if(!list.length)setMessage('등록된 정책이 없습니다.');})}>{a('저장된 정책 불러오기')}</button>
      <div className="flex flex-wrap gap-2">{rules.map(r=><button key={(r.supplier_id||'global')+r.brand} className="underline" onClick={()=>choose(r)}>
        {suppliers.find(s=>s.id===r.supplier_id)?.name||a('전체')} {r.brand} · {r.online_limit} · {r.order_policy}</button>)}</div>
      <div className="flex flex-wrap gap-3" onChange={reset}>
        <label>{a('공급사')} <select className={field} value={supplier} onChange={e=>{const sid=e.target.value;setSupplier(sid);setBrand('');setBrands([]);if(sid)void run(async()=>{const res=await supabase.rpc('admin_procurement_brands',{sid});if(res.error)throw res.error;setBrands(res.data);});}}>
          <option value="">{a('전체')}</option>{suppliers.filter(s=>!s.isInternal).map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
        <label>{a('브랜드')} <input className={field} list="procurement-linked-brands" disabled={!supplier} value={brand} onChange={e=>setBrand(e.target.value)} /></label>
        <datalist id="procurement-linked-brands">{brands.map(b=><option value={b.brand} key={b.brand}>{b.products}</option>)}</datalist>
        <label>{a('공급 정보 재확인 주기 · 일')} <input className={field+' w-20'} type="number" min="1" max="365" value={cadence} onChange={e=>setCadence(e.target.value)}/></label>
        <label>{a('주문당 온라인 한도 · 낱개')} <input className={field+' w-24'} value={cap} onChange={e=>setCap(e.target.value)} type="number" min="1" /></label>
        <label>{a('주문 정책')} <select className={field} value={policy} onChange={e=>setPolicy(e.target.value)}>{['conditional','request','quote','approval','blocked'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>{a('공급 확인 목표 · 영업일')} <input className={field+' w-20'} value={days} onChange={e=>setDays(e.target.value)} type="number" min="1" max="30"/></label>
      </div>
      <button className={field} disabled={Number(cap)<1||Number(days)<1} onClick={()=>void run(()=>rule(false))}>{a('정책 변경 미리보기')}</button>
      {preview&&<div>{a('상속 적용 상품')} {preview.affected} · {current?.online_limit??'—'} → {cap} · {policy} · {days} {a('영업일')} <button className={field} onClick={()=>void run(()=>rule(true))}>{a('정책 저장')}</button></div>}
      <div className="flex flex-wrap gap-2"><label>{a('상품 ID · 공란은 연결된 상품 전체')} <input className={field} value={ids} onChange={e=>{reset();setIds(e.target.value);}} /></label>
        <button disabled={!supplier} className={field} onClick={()=>void run(()=>enroll(false))}>{a('연결 상품 미리보기')}</button></div>
      {rows&&<div><ul className="max-h-56 overflow-y-auto">{rows.map(r=><li key={r.id}>#{r.id} {r.name} · {r.decision} · {a('기존 수량')} {r.prior_stock??'—'} · {r.effective?.scope||r.scope} {r.effective?.policy||r.policy} {r.effective?(r.effective.cap??'—'):r.cap}</li>)}</ul>
        <button className={field} disabled={!rows.some(r=>r.decision==='eligible')} onClick={()=>void run(()=>enroll(true))}>{a('확인한 대상에 적용')} ({rows.filter(r=>r.decision==='eligible').length})</button></div>}
      <details><summary>{a('공급 확인 휴무일 · 일본 시각')}</summary><div className="flex flex-wrap gap-2">
        <button className={field} onClick={()=>void run(()=>calendar())}>{a('휴무일 조회')}</button>
        <input type="date" aria-label={a('휴무일')} value={date} onChange={e=>setDate(e.target.value)}/>
        <button className={field} disabled={!date} onClick={()=>void run(()=>calendar(true))}>{a('휴무일 등록')}</button>
        <button className={field} disabled={!date||!closures.includes(date)} onClick={()=>void run(()=>calendar(false))}>{a('영업일로 변경')}</button></div>
        <p>{closures.join(' · ')}</p></details>
      {message&&<p role="status">{a(message)}</p>}
    </fieldset></details>;
}
