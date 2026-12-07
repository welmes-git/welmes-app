import { useAdminLanguage } from '../../context/AdminLanguageContext';
import SupplyWorkQueue from './SupplyWorkQueue';
import ProcurementTasks from './ProcurementTasks';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../../lib/supabase';

type Target = {id:number; option:string; revision:number};
type Policy = {supply_type:string;availability:string;order_policy:string;available_units:number|null;online_limit:number|null;valid_until:string|null;evidence:string};
const field = 'block w-full rounded-sm border border-line p-2';
const choices = {
  supply_type:['unknown','owned','manufacturer','wholesaler','marketplace','sourcing','multiple'],
  availability:['unknown','unquantified','physical','supplier','temporary','depleted','discontinued'],
  order_policy:['conditional','immediate','request','quote','approval','blocked'],
};

export default function SupplyPolicyEditor({productId,optionId}:{productId:string;optionId:string}) {
  const {a}=useAdminLanguage();
  const [preview,setPreview]=useState<{rows:Target[];policy:Policy}|null>(null);
  const [option,setOption]=useState(optionId);
  const [loaded,setLoaded]=useState<{id:number;option:string;revision:number;policy:Policy}|null>(null);
  const [idsText,setIdsText]=useState(productId);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function loadCurrent() {
    setPreview(null);setBusy(true);setMessage('');
    try {
      const id=Number(idsText);
      if(!Number.isSafeInteger(id)||id<=0)throw new Error('단일 상품 ID를 선택하세요.');
      const {data,error}=await supabase.from('product_supply_policies').select('revision,supply_type,availability,order_policy,available_units,online_limit,valid_until,evidence')
        .eq('product_id',id).eq('option_key',option.trim()).maybeSingle();
      if(error)throw error;
      setLoaded(data?{id,option:option.trim(),revision:Number(data.revision),policy:data as Policy}:null);
      setMessage(data?'현재 정책을 불러왔습니다.':'개별 설정이 없습니다.');
    } catch(e){setMessage(e instanceof Error?e.message:'조회에 실패했습니다.');}finally{setBusy(false);}
  }
  const policy=loaded?.policy;
  const expiry=policy?.valid_until ? new Date(policy.valid_until) : null;
  const localExpiry=expiry ? new Date(expiry.getTime()-expiry.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  async function inspect(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const ids=[...new Set(String(form.get('ids')).trim().split(/[\s,]+/).map(Number))];
    const option=String(form.get('option')||'').trim();
    setPreview(null); setMessage(''); setBusy(true);
    try {
      if(ids.length>100 || !ids.every(id=>Number.isSafeInteger(id)&&id>0)) throw new Error('상품 ID를 1~100개 입력하세요.');
      const {data:products,error}=await supabase.from('products_admin').select('id').in('id',ids);
      if(error || products?.length!==ids.length) throw new Error('상품 ID를 확인하세요.');
      const policies=await supabase.from('product_supply_policies').select('product_id,revision').eq('option_key',option).in('product_id',ids);
      if(policies.error) throw policies.error;
      const rows=ids.map(id=>({id,option,revision:Number(policies.data.find(p=>Number(p.product_id)===id)?.revision ?? 0)}));
      if(rows.length===1 && rows[0].revision>0 && (!loaded||loaded.id!==rows[0].id||loaded.option!==option||loaded.revision!==rows[0].revision)) throw new Error('현재 설정을 불러온 뒤 수정하세요.');
      const policy:Policy={supply_type:String(form.get('supply_type')),availability:String(form.get('availability')),order_policy:String(form.get('order_policy')),
        available_units:form.get('available_units')!==''?Number(form.get('available_units')):null,online_limit:form.get('online_limit')!==''?Number(form.get('online_limit')):null,
        valid_until:form.get('valid_until')?new Date(String(form.get('valid_until'))).toISOString():null,evidence:String(form.get('evidence')).trim()};
      if(rows.length>1 && (rows.some(r=>r.revision>0)||policy.available_units!==null)) throw new Error('기존 개별 설정과 실재고는 상품별로 확인하세요.');
      if((policy.availability==='physical')!==(policy.available_units!==null) || (['physical','supplier'].includes(policy.availability)&&!policy.valid_until) ||
        (policy.order_policy==='immediate'&&policy.availability!=='physical') || (policy.order_policy==='conditional'&&(!policy.online_limit||!['supplier','unquantified','unknown'].includes(policy.availability)))) throw new Error('확인 상태에 맞는 실재고, 기한 또는 온라인 한도를 입력하세요.');
      setPreview({rows,policy});
    } catch(e) {setMessage(e instanceof Error?e.message:'조회에 실패했습니다.');} finally {setBusy(false);}
  }
  async function save() {
    if(!preview||busy)return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc('admin_set_supply_batch',{p_rows:preview.rows,p_policy:preview.policy});
      setMessage(error?'저장되지 않았습니다. 현재 설정을 다시 조회하세요.':a('{0}개 정책을 저장했습니다.',preview.rows.length));
    } finally {setPreview(null);setBusy(false);}
  }
  return <details className="border border-line p-4"><summary className="cursor-pointer font-medium">{a('공급 및 온라인 주문 정책')}</summary>
    <ProcurementTasks/>
    <SupplyWorkQueue choices={choices} pick={ids=>{setIdsText(ids);setOption('');setPreview(null);setLoaded(null);}} />
    <button type="button" disabled={busy} onClick={()=>void loadCurrent()} className="mt-2 underline">{a('단일 상품의 현재 설정 불러오기')}</button>
    <form key={loaded?loaded.id+':'+loaded.option+':'+loaded.revision:'new'} className="mt-4 grid gap-3 text-sm sm:grid-cols-2" onSubmit={inspect} onChange={()=>{setPreview(null);setMessage('');}}>
      <fieldset disabled={busy} className="contents">
        <label>{a('상품 ID · 쉼표로 구분')}<input name="ids" value={idsText} onChange={e=>{setIdsText(e.target.value);setLoaded(null);}} required className={field}/></label>
        <label>{a('독립 재고 옵션 ID · 공통 풀은 공란')}<input name="option" value={option} onChange={e=>{setOption(e.target.value);setLoaded(null);}} className={field}/></label>
        {Object.entries(choices).map(([key,values],i)=><label key={key}>{a(['공급 방식','수량 확인 상태','주문 정책'][i])}<select name={key} defaultValue={policy?.[key as keyof typeof choices]} className={field}>{values.map(value=><option key={value}>{value}</option>)}</select></label>)}
        <label>{a('현재 판매 가능 실재고 · 낱개')}<input name="available_units" defaultValue={policy?.available_units??''} type="number" min="0" className={field}/></label>
        <label>{a('주문당 온라인 한도 · 낱개')}<input name="online_limit" defaultValue={policy?.online_limit??''} type="number" min="1" className={field}/></label>
        <label>{a('확인 유효기한 · 현지 시각')}<input name="valid_until" defaultValue={localExpiry} type="datetime-local" className={field}/></label>
        <label>{a('확인 근거')}<input name="evidence" defaultValue={policy?.evidence||''} required maxLength={500} className={field}/></label>
        <button className="self-end border border-line p-2">{a('변경 미리보기')}</button>
      </fieldset>
    </form>
    {preview && <div className="mt-3 text-sm"><p>{a('{0}개',preview.rows.length)} · {preview.policy.supply_type} / {preview.policy.availability} / {preview.policy.order_policy}</p>
      <p>{a('실재고')} {policy?.available_units??a('미확정')} → {preview.policy.available_units??a('미확정')} · {a('온라인 한도')} {policy?.online_limit??'—'} → {preview.policy.online_limit??'—'} · {a('유효기한')} {preview.policy.valid_until??'—'}</p>
      <p className="break-words">{preview.rows.map(r=>`#${r.id} (${r.revision})`).join(', ')}</p>
      <button disabled={busy} className="mt-2 border border-line p-2" onClick={()=>void save()}>{a('확인한 대상에 적용')}</button></div>}
    {message && <p role="status" className="mt-2 text-sm">{a(message)}</p>}
  </details>;
}
