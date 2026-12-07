import { useState } from 'react';
import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { supabase } from '../../lib/supabase';

type Plan = { rows: { id:number; reason:string; customer_status:'order'|'request'|'temporary'|null; stock:number|null }[]; limit:number; policy:string; days:number };
const reasons:Record<string,string> = {eligible:'전환 가능',physical_evidence:'실재고 증빙',individual_policy:'개별 정책 또는 독립 재고',
  named_program:'별도 공급 프로그램',supplier_link:'공급처 연결',unavailable:'공급 중단 신호',open_commitment:'진행 중 거래',invalid_options:'옵션 확인 필요',not_50:'재고 변경'};
const button = 'border border-line px-2 py-1';
export default function CatalogNormalizationBatch() {
  const {a}=useAdminLanguage();
  const [after,setAfter]=useState('0');
  const [size,setSize]=useState('10');
  const [batch,setBatch]=useState<{plan:Plan;key:string}|null>(null);
  const [receipt,setReceipt]=useState('');
  const [history,setHistory]=useState<{request_id:string;created_at:string}[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function run(action:()=>Promise<void>){
    setBusy(true);setMessage('');
    try {await action();} catch (error) {
      const detail=typeof error==='object' && error && 'message' in error ? String(error.message) : '';
      if(detail.includes('GLOBAL_RULE_REQUIRED')) setMessage(a('전체 공급 정책의 주문 한도와 확인 기한을 먼저 저장하세요.'));
      else if(detail.includes('STALE_PREVIEW')){setBatch(null);setMessage(a('상품 또는 정책이 변경되었습니다. 다시 미리보세요.'));}
      else setMessage(a('처리 결과를 확인하지 못했습니다. 동일 요청을 재시도하거나 최신 상태를 미리보세요.'));
    }
    finally {setBusy(false);}
  }
  async function preview(cursor:number) {
    const {data,error}=await supabase.rpc('admin_normalize_catalog',{p_after:cursor,p_size:Number(size)});
    if(error) throw error;
    if(!Array.isArray(data?.rows))throw new Error();
    setBatch({plan:data,key:crypto.randomUUID()});setAfter(String(cursor));
  }
  const eligible=batch?.plan.rows.filter(r=>r.reason==='eligible').length || 0;
  return <details className="my-3 border border-line p-3"><summary>{a('기존 재고 50 일괄 검토')}</summary>
    <fieldset disabled={busy} className="mt-2 space-y-2 text-sm">
      <label>{a('시작 상품 ID 초과')} <input type="number" min="0" className={button} value={after} onChange={e=>{setBatch(null);setAfter(e.target.value);}}/></label>{' '}
      <label>{a('검토 상품 수')} <input className={button+' w-20'} type="number" min="1" max="500" value={size} onChange={e=>{setBatch(null);setSize(e.target.value);}}/></label>{' '}
      <button className={button} disabled={!Number.isInteger(Number(size)) || Number(size)<1 || Number(size)>500 || !after || !Number.isSafeInteger(Number(after)) || Number(after)<0} onClick={()=>void run(()=>preview(Number(after)))}>{a('최대 500개 미리보기')}</button>
      {batch && <div className="space-y-2"><p>{a('전체')} {batch.plan.rows.length} · {a('전환 가능')} {eligible} · {a('기존 수량')} 50 → {a('미확정')} · {a('공급처 미지정')}</p>
        <p>{batch.plan.policy} · {a('SKU당 낱개 한도')} {batch.plan.limit} · {a('확인 목표 영업일')} {batch.plan.days}</p>
        <ul className="max-h-40 overflow-y-auto">{batch.plan.rows.map(r=><li key={r.id}>#{r.id} · {a(reasons[r.reason] || r.reason)} {r.customer_status && ' · '+({order:'Available to Order',request:'Available on Request',temporary:'Temporarily Unavailable'}[r.customer_status])}</li>)}</ul>
        <button className={button} disabled={!eligible} onClick={()=>void run(async()=>{
          const {data,error}=await supabase.rpc('admin_normalize_catalog',{p_after:Number(after),p_preview:batch.plan,p_key:batch.key});
          if(error)throw error;
          setReceipt(batch.key);setMessage(a('적용 완료')+' '+data.applied+' · '+a('현재 적용')+' '+data.current+' · '+batch.key);
        })}>{a('미리본 대상 적용')}</button>{' '}
        {!!batch.plan.rows.length && <button className={button} onClick={()=>void run(()=>preview(batch.plan.rows[batch.plan.rows.length-1].id))}>{a('다음 대상 미리보기')}</button>}
      </div>}
      <details><summary>{a('미사용 항목 복원')}</summary>
        <button className={button} onClick={()=>void run(async()=>{
          const {data,error}=await supabase.from('catalog_normalization_runs').select('request_id,created_at').order('created_at',{ascending:false}).limit(10);
          if(error)throw error;setHistory(data || []);
        })}>{a('최근 적용 기록')}</button>
        <ul>{history.map(r=><li key={r.request_id}><button className="underline" onClick={()=>setReceipt(r.request_id)}>{r.created_at} · {r.request_id}</button></li>)}</ul>
        <label>{a('적용 기록 ID')} <input className={button} value={receipt} onChange={e=>setReceipt(e.target.value)}/></label>{' '}
        <button className={button} disabled={!/^[0-9a-f-]{36}$/i.test(receipt)} onClick={()=>void run(async()=>{
          const {data,error}=await supabase.rpc('admin_rollback_catalog',{p_key:receipt});if(error)throw error;
          setBatch(null);setMessage(a('복원')+' '+data.restored+' · '+a('보호된 상품 ID')+' '+(data.protected.join(', ')||'—'));
        })}>{a('미사용 항목 복원')}</button></details>
      {message && <p role="status">{message}</p>}
    </fieldset></details>;
}
