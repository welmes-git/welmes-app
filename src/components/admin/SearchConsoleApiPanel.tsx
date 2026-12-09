import {useEffect,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {supabase} from '../../lib/supabase';
import {useAdminLanguage} from '../../context/AdminLanguageContext';
type Metric={clicks:number;impressions:number;position:number};
type Snapshot={start:string;end:string;totals:Metric|null;daily:(Metric&{date:string})[];reports:Record<string,{rows:(Metric&{label:string})[];limited:boolean}>};
type Status={configured:boolean;last_success?:string;last_attempt?:string;last_error?:string;snapshot?:Snapshot};
const errors:Record<string,string>={GSC_NOT_CONFIGURED:'서버 인증 설정이 필요합니다.',GSC_ACCESS_DENIED:'Search Console 접근 권한을 확인해 주세요.',GSC_AUTH_FAILED:'서버 인증 키를 확인해 주세요.',GSC_RATE_LIMIT:'Google 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.',GSC_SYNC_COOLDOWN:'갱신은 10분 간격으로 가능합니다. 잠시 후 다시 시도해 주세요.'};
export default function SearchConsoleApiPanel({days}:{days:number}){
 const {a,locale}=useAdminLanguage();const [period,setPeriod]=useState(days);const [status,setStatus]=useState<Status|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[dimension,setDimension]=useState('page');
 async function request(method='GET'){
  const {data}=await supabase.auth.getSession();
  const r=await fetch('/api/search-console?days='+period,{method,headers:{Authorization:'Bearer '+(data.session?.access_token||'')},signal:AbortSignal.timeout(method==='POST'?60000:10000)});
  const result=await r.json();if(!r.ok)throw Error(result.error||'GSC_SYNC_FAILED');return result as Status;
 }
 useEffect(()=>{let stale=false;const timer=window.setTimeout(()=>{setLoading(true);setStatus(null);setError('');void request().then(r=>{if(!stale)setStatus(r);}).catch(()=>{if(!stale)setError('검색 성과 연결 상태를 불러오지 못했습니다.');}).finally(()=>{if(!stale)setLoading(false);});},0);return()=>{window.clearTimeout(timer);stale=true;}; // Request captures the selected reporting period.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[period]);
 const sync=async()=>{setBusy(true);setError('');try{setStatus(await request('POST'));}catch(e){setError(errors[(e as Error).message]||'검색 성과 갱신에 실패했습니다. 마지막 성공 데이터를 유지합니다.');}finally{setBusy(false);}};
 const num=(n:number)=>new Intl.NumberFormat(locale).format(n),report=status?.snapshot,rows=report?.reports[dimension]?.rows||[];
 return <section className="console-panel p-5 space-y-4">
  <label className="text-xs">{a("조회 기간")}<select aria-label={a("검색 성과 조회 기간")} value={period} onChange={e=>setPeriod(Number(e.target.value))} disabled={busy} className="border rounded-lg p-2 ml-3">{[7,30,90].map(n=><option key={n} value={n}>{a("최근 {0}일",n)}</option>)}</select></label>
  <div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold">{a('Search Console 자동 연결')}</h3><p className="text-xs mt-2 text-ink-500">{a('매일 자동 갱신합니다. Google 확정 데이터를 사용하며 최근 3일은 제외합니다.')}</p></div><button type="button" className="console-button flex items-center gap-2" onClick={()=>void sync()} disabled={busy||loading||!status?.configured}><RefreshCw size={14} className={busy?'animate-spin':''}/>{a(busy?'갱신 중…':'지금 갱신')}</button></div>
  {loading?<p className="text-sm">{a('연결 확인 중…')}</p>:<p className="text-xs text-ink-500">{a(status?.configured?'서버 연결 설정 완료':'서버 인증 설정이 필요합니다.')}{status?.last_success&&<> · {a('마지막 성공')}: {new Date(status.last_success).toLocaleString(locale,{timeZone:'Asia/Tokyo'})} JST</>}</p>}
  {(error||status?.last_error)&&<p role="alert" className="text-sm text-red-700">{a(error||errors[status?.last_error||'']||'검색 성과 갱신에 실패했습니다. 마지막 성공 데이터를 유지합니다.')}</p>}
  {!loading&&!report&&!error&&<p className="text-sm text-ink-500">{a('아직 수집된 보고서가 없습니다. 지금 갱신을 실행해 주세요.')}</p>}
  {report&&<>
   <p className="text-xs text-ink-500">{report.start} — {report.end} · {a('Google 검색 기준 · 태평양 시간')} · sc-domain:welmes.business</p>
   {!report.totals?<p className="rounded-xl bg-[#FAFAF8] p-4 text-sm">{a('이 기간에 Google이 제공한 검색 실적이 아직 없습니다. 수집 오류나 방문자 0명을 의미하지 않습니다.')}</p>:<>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['클릭수',num(report.totals.clicks)],['노출수',num(report.totals.impressions)],['클릭률',report.totals.impressions?((report.totals.clicks/report.totals.impressions)*100).toFixed(1)+'%':'—'],['평균 순위',report.totals.position.toFixed(1)]].map(([label,value])=><div key={label} className="rounded-xl border border-ink-100 p-4"><p className="text-xs text-ink-500">{a(label)}</p><p className="text-xl mt-2 font-semibold">{value}</p></div>)}</div>
    <div className="h-48"><ResponsiveContainer width="100%" height="100%"><AreaChart data={report.daily}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tick={{fontSize:10}}/><YAxis tick={{fontSize:10}} allowDecimals={false}/><Tooltip/><Area dataKey="clicks" name={a('클릭수')} stroke="#273c32" fill="#e7ece8"/></AreaChart></ResponsiveContainer></div>
   </>}
   <label className="text-xs">{a('분석 항목')}<select value={dimension} onChange={e=>setDimension(e.target.value)} className="border rounded-lg p-2 ml-3">{[['page','페이지'],['query','검색어'],['country','국가'],['device','기기']].map(([v,l])=><option value={v} key={v}>{a(l)}</option>)}</select></label>
   <p className="text-xs text-ink-500">{a('항목별 상위 1,000행입니다. 익명 검색어와 Google 제공 범위 때문에 표 합계는 전체 합계와 다를 수 있습니다. 방문 로그·CSV와 합산하지 않습니다.')}{report.reports[dimension]?.limited&&<> {a('표시 한도에 도달했습니다.')}</>}</p>
   <div className="max-h-96 overflow-auto"><table className="w-full text-xs"><thead><tr className="text-left border-b"><th className="py-2">{a('항목')}</th><th>{a('클릭수')}</th><th>{a('노출수')}</th><th>{a('평균 순위')}</th></tr></thead><tbody>{rows.map(r=><tr key={r.label} className="border-b border-ink-100"><td className="py-2 max-w-64 break-all">{r.label}</td><td>{num(r.clicks)}</td><td>{num(r.impressions)}</td><td>{r.position.toFixed(1)}</td></tr>)}</tbody></table>{!rows.length&&<p className="py-3 text-ink-500">{a('이 항목의 데이터가 없습니다.')}</p>}</div>
  </>}
 </section>;
}
