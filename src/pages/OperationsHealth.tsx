import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useStore} from '../store/useStore';
import {useAdminLanguage} from '../context/AdminLanguageContext';
import {fetchOperationsHealth,operationsMetricLabels,operationsSections} from '../lib/operationsHealth';
import type {OperationsHealthSnapshot,OperationsMetric} from '../lib/operationsHealth';

export default function OperationsHealth() {
  const {a,locale} = useAdminLanguage();
  const {currentUser,isAuthenticated,isAdmin,authLoading} = useStore();
  const identity = currentUser?.id;
  const ownerRef = useRef(identity);
  const requestRef = useRef(0);
  const mountedRef = useRef(false);
  useEffect(()=>{ownerRef.current=identity;},[identity]);
  const [state,setState] = useState<{owner?:string;snapshot:OperationsHealthSnapshot}|null>(null);
  const [loading,setLoading] = useState(false),[error,setError] = useState(false);
  const permitted = isAuthenticated && isAdmin && !!currentUser;
  const snapshot = state?.owner === identity ? state?.snapshot : null;
  const refresh = useCallback(async()=>{
    const request = ++requestRef.current;
    if (!permitted) {setState(null);setLoading(false);setError(false);return;}
    setLoading(true);setError(false);
    try {
      const result = await fetchOperationsHealth();
      if (mountedRef.current && request === requestRef.current && ownerRef.current === identity) setState({owner:identity,snapshot:result});
    } catch {
      if (mountedRef.current && request === requestRef.current && ownerRef.current === identity) {setState(null);setError(true);}
    } finally {
      if (mountedRef.current && request === requestRef.current && ownerRef.current === identity) setLoading(false);
    }
  },[identity,permitted]);
  useEffect(()=>{const requests=requestRef;mountedRef.current=true;const timer=window.setTimeout(()=>void refresh(),0);return()=>{window.clearTimeout(timer);mountedRef.current=false;++requests.current;};},[refresh]);
  if (authLoading) return <p className="p-8" role="status">{a('계정 확인 중…')}</p>;
  if (!permitted) return <section className="mx-auto max-w-3xl p-8"><h1 className="text-2xl">{a('운영 확인')}</h1><p className="mt-4">{a('관리자 계정으로 로그인해야 합니다.')}</p><Link className="mt-4 inline-block underline" to="/login">{a('로그인')}</Link></section>;
  const metricValue = (name:string,value:OperationsMetric) => {
    if (value === null) return a('해당 기록 없음 또는 시각 확인 불가');
    if (Array.isArray(value)) return <ul className="space-y-2">{value.map((row,index)=><li key={`${row.currency}:${index}`} className="break-words">{row.currency} · {row.fetchedAt ? new Date(row.fetchedAt).toLocaleString(locale,{timeZone:'Asia/Tokyo'})+' JST' : a('시각 확인 불가')} · {row.ageSeconds == null ? '—' : `${row.ageSeconds.toLocaleString(locale)}${a('초')}`}</li>)}</ul>;
    return `${value.toLocaleString(locale)}${name.endsWith('Seconds')?a('초'):a('건')}${value<0?a(' (미래 시각)'):''}`;
  };
  return <section className="mx-auto w-full max-w-6xl p-4 py-8 sm:p-8">
    <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-2xl">{a('운영 확인')}</h1><div className="flex gap-4 text-sm"><Link className="underline" to="/admin">{a('관리자 홈')}</Link><button className="border border-line px-4 py-2 disabled:opacity-50" disabled={loading} onClick={()=>void refresh()}>{a('새로고침')}</button></div></div>
    <p className="mt-4 max-w-4xl text-sm leading-6 text-ink-500">{a('DB에 저장된 작업 상태의 읽기 전용 집계입니다. 제공자·메일·스케줄러의 실제 가동 여부와 담당자 대응은 별도로 확인해야 합니다. 조회만으로 작업을 재시도하거나 보류를 해제하지 않습니다.')}</p>
    <p className="mt-2 text-xs text-ink-500">{a('5분·8회·23시간·72시간 표시는 기존 worker와 주문 코드의 조건입니다. 새로운 SLA나 정상 판정 기준이 아닙니다.')}</p>
    {loading && <p className="mt-6 text-sm" role="status">{a('작업 기록 조회 중…')}</p>}
    {error && <div role="alert" className="mt-6 border border-amber-500 p-4 text-sm"><p>{a('운영 기록을 불러오지 못했습니다. 연결·관리자 권한·적용된 DB 버전을 확인한 후 다시 조회하세요.')}</p><button className="mt-3 underline" onClick={()=>void refresh()}>{a('다시 조회')}</button></div>}
    {snapshot && <><p className="my-5 text-xs text-ink-500">{a('조회 시각:')} {new Date(snapshot.observedAt).toLocaleString(locale,{timeZone:'Asia/Tokyo'})} JST</p>
      <div className="grid gap-4 lg:grid-cols-2">{operationsSections.map(section=>{
        const data = snapshot.sections[section.key];
        return <article key={section.key} data-operations-section={section.key} className="min-w-0 border border-line bg-white p-4 sm:p-5"><div className="flex flex-wrap justify-between gap-3"><h2 className="font-medium">{a(section.title)}</h2>{section.href && <Link className="text-xs underline" to={section.href}>{a('관련 업무 열기')}</Link>}</div>
          {data.availability === 'unavailable' ? <div className="mt-4 text-sm" role="status"><p>{a('이 자료는 현재 DB에서 확인할 수 없습니다.')}</p><p className="mt-2 break-words text-xs text-ink-500">{data.reason === 'RELATION_UNAVAILABLE'?a('필요한 데이터 원본 없음'):a('필요한 필드 없음')}{data.missingFields?.length ? `: ${data.missingFields.join(', ')}` : ''}</p></div>
            : <dl className="mt-4 space-y-3 text-sm">{Object.entries(data.metrics).map(([name,value])=><div key={name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 border-t border-line pt-3"><dt className="break-words text-ink-500">{a(section.key==='procurement'&&name==='receivedCount'?'입고 완료':operationsMetricLabels[name])}</dt><dd className="break-words text-right tabular-nums">{metricValue(name,value)}</dd></div>)}</dl>}
        </article>;
      })}</div>
      <p className="mt-6 text-xs leading-5 text-ink-500">{a('메일의 발송 처리·웹훅 결과 저장은 실제 수신자 도달이나 제공자 대사를 보장하지 않습니다. 분쟁 건수와 분쟁이 기록된 주문 수는 집계 단위가 다릅니다.')}</p>
    </>}
  </section>;
}
