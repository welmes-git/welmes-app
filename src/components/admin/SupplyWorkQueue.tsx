import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';

type ProductRow={id:number;name:string;supply_type:string|null;availability:string|null;order_policy:string|null};
type OrderLine={order_item_id:number;order_id:string;product_id:number;option_id:string|null;units:number;confirmed_units:number;state:string};
const select='border border-line p-1';
export default function SupplyWorkQueue({pick,choices}:{pick:(ids:string)=>void;choices:Record<string,string[]>}) {
  const {a}=useAdminLanguage();
  const [rows,setRows]=useState<ProductRow[]>([]);
  const [lines,setLines]=useState<OrderLine[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [filters,setFilters]=useState({p_type:'',p_state:'',p_policy:'',p_issue:'unclassified'});
  async function loadProducts(after=0) {
    setBusy(true);setError('');
    try {
      const result=await supabase.rpc('admin_supply_queue',{...filters,p_after:after});
      if(result.error||!Array.isArray(result.data))throw new Error();
      setRows(result.data);
    } catch {setError('상품 목록을 불러오지 못했습니다.');} finally {setBusy(false);}
  }
  async function loadLines(after=0) {
    setBusy(true);setError('');
    try {
      const result=await supabase.rpc('admin_pending_supply_lines',{p_after:after});
      if(result.error||!Array.isArray(result.data))throw new Error();
      setLines(result.data);
    } catch {setError('확인 대기 주문을 불러오지 못했습니다.');} finally {setBusy(false);}
  }
  return <div className="my-4 space-y-3 text-sm"><fieldset disabled={busy} className="flex flex-wrap gap-2">
    {([['p_type','공급 방식',choices.supply_type],['p_state','확인 상태',choices.availability],['p_policy','주문 정책',choices.order_policy],['p_issue','검토 항목',['unclassified','expired','missing_jan']]] as const).map(([key,label,values])=>
      <label key={key}>{a(label)} <select className={select} value={filters[key]} onChange={e=>{setFilters({...filters,[key]:e.target.value});setRows([]);}}><option value="">{a('전체')}</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
    <button onClick={()=>void loadProducts()} className={select}>{a('상품 조회')}</button>
    <button onClick={()=>void loadLines()} className={select}>{a('공급 확인 대기 주문')}</button>
  </fieldset>
  {!!rows.length && <div><ul className="max-h-64 overflow-y-auto">{rows.map(row=><li key={row.id} className="border-b border-line py-1"><button className="text-left underline" onClick={()=>pick(String(row.id))}>#{row.id} {row.name}</button> · {row.order_policy||a('미분류')}</li>)}</ul>
    <button className={select} onClick={()=>pick(rows.map(row=>row.id).join(', '))}>{a('현재 목록을 변경 대상으로 선택')}</button>
    {rows.length===50 && <button disabled={busy} className={select} onClick={()=>void loadProducts(rows[49].id)}>{a('다음 상품')}</button>}</div>}
  {lines.map(line=><form key={line.order_item_id} className="flex flex-wrap gap-2 border-b border-line py-2" onSubmit={async event=>{
    event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);setError('');
    try{const {error}=await supabase.rpc('admin_review_order_supply',{p_item:line.order_item_id,p_expected:line.confirmed_units,p_confirmed:Number(form.get('units')),p_reference:String(form.get('evidence'))});
      if(error)throw error;await loadLines();
    }catch{setError('저장에 실패했습니다. 대기 주문을 다시 조회하세요.');}finally{setBusy(false);}
  }}>
    <span>{line.order_id} · #{line.product_id} {line.option_id} · {line.confirmed_units}/{line.units}개 · {line.state}</span>
    <label>{a('확인 수량')} <input name="units" required type="number" min="0" max={line.units} className="w-20 border border-line" /></label>
    <label>{a('근거')} <input name="evidence" minLength={3} maxLength={500} required className={select}/></label><button disabled={busy}>{a('확인 저장')}</button>
  </form>)}
  {lines.length===50&&<button disabled={busy} className={select} onClick={()=>void loadLines(lines[49].order_item_id)}>{a('다음 주문')}</button>}
  {error&&<p role="alert">{a(error)}</p>}</div>;
}
