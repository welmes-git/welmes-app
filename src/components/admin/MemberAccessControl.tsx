import {useEffect,useId,useRef,useState} from 'react';
import {useAdminLanguage} from '../../context/AdminLanguageContext';
import {useStore} from '../../store/useStore';
import {fetchMemberAccessEvents,setMemberAccess} from '../../lib/memberAccess';
import type {MemberAccessStatus,MemberAccessEvent} from '../../lib/memberAccess';
const copy={
 ko:{title:'계정 거래 권한',suspend:'거래 권한 정지',restore:'이전 심사 상태로 복원',reason:'작업 사유 (10~2,000자)',help:'정지는 신규 승인 가격·견적·주문을 차단합니다. 기존 주문·결제·지원 기록은 변경하지 않습니다. 사유에 민감정보를 입력하지 마세요.',confirm:'대상 회원과 사유를 확인했습니다.',history:'최근 계정 작업',loading:'조회 중…',empty:'기록된 정지·복원 작업이 없습니다.',saved:'계정 상태를 저장했습니다.',conflict:'상태가 변경됐습니다. 회원을 새로 조회한 뒤 확인하세요.',failed:'저장하지 못했습니다. 계정 상태와 사유를 확인하고 재시도하세요.',readFailed:'계정 작업 기록을 조회하지 못했습니다.',protected:'관리자 계정의 정지는 이 기능에서 허용하지 않습니다.'},
 ja:{title:'アカウント取引権限',suspend:'取引権限を停止',restore:'以前の審査状態に戻す',reason:'操作理由（10～2,000文字）',help:'停止は新規の承認価格・見積・注文を制限します。既存の注文・決済・サポート記録は変更しません。理由に機密情報を入力しないでください。',confirm:'対象会員と理由を確認しました。',history:'最近のアカウント操作',loading:'読み込み中…',empty:'停止・復元の記録はありません。',saved:'アカウント状態を保存しました。',conflict:'状態が変更されました。会員情報を再読み込みして確認してください。',failed:'保存できませんでした。状態と理由を確認して再試行してください。',readFailed:'アカウント操作記録を読み込めませんでした。',protected:'この機能では管理者アカウントを停止できません。'},
};
function MemberAccessView({memberId,status,accessRevision,isAdminTarget=false,onChanged}:{memberId:string;status:MemberAccessStatus;accessRevision:number;isAdminTarget?:boolean;onChanged:()=>void}){
 const {locale}=useAdminLanguage();const labels=locale.startsWith('ja')?copy.ja:copy.ko;
 const identity=useStore(state=>state.currentUser?.id);const [reason,setReason]=useState('');const [confirmed,setConfirmed]=useState(false);const [busy,setBusy]=useState(false);const [result,setResult]=useState('');
 const titleId=useId();const viewKey=`${identity}:${memberId}:${status}:${accessRevision}`;const currentView=useRef(viewKey);
 const [events,setEvents]=useState<MemberAccessEvent[]>([]);const [history,setHistory]=useState<'loading'|'loaded'|'error'>('loading');
 const binding=useRef({key:crypto.randomUUID(),reason:'',action:''});
 useEffect(()=>{currentView.current=viewKey;},[viewKey]);
 useEffect(()=>{let active=true;fetchMemberAccessEvents(memberId).then(rows=>{if(active){setEvents(rows);setHistory('loaded');}}).catch(()=>{if(active)setHistory('error');});return()=>{active=false;};},[memberId,accessRevision,identity]);
 const action=status==='suspended'?'restore':'suspend';
 return <section className="mt-4 border border-line p-4 text-sm" aria-labelledby={titleId}>
  <h3 id={titleId} className="font-medium">{labels.title}</h3><p className="mt-2 leading-6 text-ink-500">{labels.help}</p>
  {isAdminTarget?<p className="mt-3">{labels.protected}</p>:<form className="mt-3 space-y-3" onSubmit={async event=>{
   event.preventDefault();if(busy||!confirmed||reason.trim().length<10)return;
   if(binding.current.reason!==reason.trim()||binding.current.action!==action)binding.current={key:crypto.randomUUID(),reason:reason.trim(),action};
   const submittedView=viewKey;setBusy(true);setResult('');try{await setMemberAccess({memberId,action,expectedStatus:status,expectedRevision:accessRevision,reason:reason.trim(),requestKey:binding.current.key});if(currentView.current===submittedView){setResult(labels.saved);onChanged();}}catch(error){if(currentView.current===submittedView)setResult(error instanceof Error&&error.message.includes('STATE_CONFLICT')?labels.conflict:labels.failed);}finally{if(currentView.current===submittedView)setBusy(false);}
  }}>
   <label className="block">{labels.reason}<textarea className="mt-2 block w-full rounded-sm border border-line p-2" required minLength={10} maxLength={2000} value={reason} onChange={event=>{setReason(event.target.value);setConfirmed(false);}} /></label>
   <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} className="mt-1" />{labels.confirm}</label>
   <button type="submit" disabled={busy||!confirmed||reason.trim().length<10} className="border border-ink-900 px-4 py-2 disabled:opacity-40">{busy?labels.loading:action==='suspend'?labels.suspend:labels.restore}</button>
  </form>}
  {result&&<p role="status" className="mt-3">{result}</p>}
  <details className="mt-4"><summary>{labels.history}</summary>{history==='loading'?<p className="mt-2">{labels.loading}</p>:history==='error'?<p role="alert" className="mt-2">{labels.readFailed}</p>:events.length?events.map(row=><p key={row.id} className="mt-3 break-words text-xs leading-5">{new Date(row.created_at).toLocaleString(locale,{timeZone:'Asia/Tokyo'})} JST · {row.previous_status} → {row.next_status}<br />{row.reason}</p>):<p className="mt-2">{labels.empty}</p>}</details>
 </section>;
}

export default function MemberAccessControl(props: Parameters<typeof MemberAccessView>[0]) {
 const identity=useStore(state=>state.currentUser?.id);
 return <MemberAccessView key={`${identity}:${props.memberId}:${props.accessRevision}`} {...props} />;
}
