import {useEffect, useState, type FormEvent} from 'react';
import {supabase} from '../../lib/supabase';
import {BUSINESS_COUNTRIES} from '../../config/businessCountryCodes';

type Policy={id:string;kind:string;country:string;version:string;types?:string[]};
type Partner={id:string;partner_type:string;country_code:string;contact_name:string;business_name:string|null;version:string|null;accepted_at:string|null;blockers:string[]};
type Status={released:boolean;checks:{confirmed:boolean;refs:Record<string,string>;recorded_at:string}|null;missing:string[];products:number;lifetime:number;hold:number|null;policies:Policy[];partners:Partner[]};
type Props={partnerOnly?:boolean;settings:Record<string,unknown>;refresh:()=>Promise<void>;navigate:(view:'applications'|'products'|'policies'|'clearances'|'settlements')=>void};
const names:Record<string,string>={
 evidence:'외부 계약·개인정보·지급 실행 증빙',lifetime_referral:'평생 1% 정책',return_hold:'반품 보류기간',catalog:'추천 대상 상품',
 partner:'약관 동의 및 지급 요건을 충족한 파트너 1명 이상',country:'국가·유형 정책',clearance:'독립 세무·지급 프로필 심사',
 offer:'유상 계약서 등록',consent:'파트너 전자 동의',international:'해외 지급 허용',privacy:'개인정보',tax:'세무',
 settlement:'월말 정산',disclosure:'광고 표시',individual:'일반 회원·개인',creator:'크리에이터',business:'사업자',
 supabase:'Supabase 계약·DPA',resend:'Resend 계약·DPA',payment:'기한 내 지급 담당·일정 및 예외 처리',
};
const labels=(keys:string[])=>keys.map(x=>names[x]||x).join(' · ');
const field='block w-full min-w-0 border border-line-strong p-2 mt-1 bg-white';
const box='grid gap-4 border border-line p-4 sm:grid-cols-2';
const button='min-h-10 border border-line-strong px-4 disabled:opacity-40';
const refs=['supabase','resend','privacy','payment'];
const group=['country','privacy','disclosure','tax','settlement','return_hold','lifetime_referral'];
const actions={program_public:true,lifetime_acquisition_enabled:true,attribution_enabled:true,direct_commission_enabled:true,indirect_commission_enabled:false,campaigns_enabled:false};
const stop={lifetime_acquisition_enabled:false,invitation_links_enabled:false,link_creation_enabled:false,direct_commission_enabled:false,attribution_enabled:false};
function formData(e:FormEvent<HTMLFormElement>){e.preventDefault();return new FormData(e.currentTarget);}
function Reason(){return <label>권한·변경 사유<input name="reason" required minLength={3} maxLength={900} className={field}/></label>;}

export function AffiliateLaunch({settings,refresh,navigate,partnerOnly}:Props){
 const [status,setStatus]=useState<Status>();
 const [issue,setIssue]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [revision,setRevision]=useState(0);
 const [kind,setKind]=useState('country');
 const [selected,setSelected]=useState('');
 const [invites,setInvites]=useState(Boolean(settings.invitation_links_enabled || !settings.lifetime_acquisition_enabled));
 const [products,setProducts]=useState(Boolean(settings.link_creation_enabled || !settings.lifetime_acquisition_enabled));
 const [international,setInternational]=useState(Boolean(settings.international_payouts_enabled));
 const [payout,setPayout]=useState(Boolean(settings.payout_requests_enabled));
 useEffect(()=>{
  let live=true;
  void supabase.rpc('admin_affiliate_launch_status',{p_international:international}).then(({data,error})=>{
   if(!live)return;
   if(error || !Array.isArray(data?.partners)){setIssue('활성화 조건 조회 실패 · 새로고침하세요.');setStatus(undefined);}
   else setStatus(data as Status);
  });
  return ()=>{live=false;};
 },[revision,international,settings]);
 async function save(name:string,args:Record<string,unknown>,success:string){
  if(busy)return;
  setBusy(true);setIssue('');setNotice('');
  try{
   const {error}=await supabase.rpc(name as never,args as never);
   if(error){
    setIssue(error.code==='23505'?'이미 사용한 버전입니다. 다른 버전을 입력하세요.':error.message.includes('AFFILIATE_NOT_READY')?'조건이 변경되었습니다. 목록을 갱신하세요.':'저장 실패 · 권한, 입력 내용 및 승인 조건을 확인하세요.');
    return;
   }
   setNotice(success);setRevision(n=>n+1);await refresh();
  } finally {setBusy(false);}
 }
 function authorize(e:FormEvent<HTMLFormElement>){
  const f=formData(e);const types=f.getAll('type');
  if(kind==='country'&&!types.length){setIssue('파트너 유형을 선택하세요.');return;}
  const decision=kind==='country'?{partner_types:types,payout_currency:'JPY'}:
   kind==='lifetime_referral'?{rate_bps:100,duration:'lifetime',referral_model:'first_valid_touch',priority:'product_first',terms_version:'lifetime-1'}:
   kind==='settlement'?{basis:'confirmed_before_month_end',currency:'JPY',timezone:'Asia/Tokyo',target_day:15,deadline_exception:true}:
   kind==='return_hold'?{days:Number(f.get('days'))}:{};
  if(!window.confirm(labels([kind])+' · 새 운영 정책을 지금 적용합니까? 국가 정책 교체 시 해당 파트너 지급 심사를 갱신해야 합니다.'))return;
  void save('admin_authorize_affiliate_operating_policy',{p_kind:kind,p_country:f.get('country')||'',p_version:'OPERATOR-'+String(f.get('version')).trim(),
   p_effective_at:new Date().toISOString(),p_expires_at:null,p_evidence:f.get('evidence'),p_decision:decision,p_reason:f.get('reason')},'운영 정책을 기록했습니다.');
 }
 const chosen=status?.partners.find(p=>p.id===selected);
 const missing=status?[...status.missing,...(products&&!status.products?['상품 링크 대상 상품']:[]),...(!products&&!invites?['초대 또는 상품 링크 선택']:[])]:[];
 const active=Boolean(settings.lifetime_acquisition_enabled);
 const agreement=status&&(
   <details open={partnerOnly}><summary className="cursor-pointer font-semibold"> 파트너별 계약 원문 및 전자 동의</summary>
    <p>승인 후 계약 원문을 등록하세요. 파트너 본인의 전자 동의와 독립 지급 심사가 모두 필요합니다. 새 버전 등록 시 재동의 전까지 신규 수익 활동이 중지됩니다.</p>
    {!status.partners.length?<p>승인 파트너가 없습니다.</p>:<form className={box} key={selected} onSubmit={e=>{
     const f=formData(e);
     if(chosen&&window.confirm((chosen.business_name||chosen.contact_name)+' · 이 계약 원문을 파트너에게 공개합니까?'))
      void save('admin_issue_affiliate_offer',{p_partner:selected,p_version:f.get('version'),p_terms:f.get('terms')},'계약 원문을 등록했습니다. 파트너 동의가 필요합니다.');
    }}>
     <label>승인 파트너<select required className={field} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">선택</option>{status.partners.map(p=><option key={p.id} value={p.id}>{p.country_code} · {p.business_name||p.contact_name} · {p.id}</option>)}</select></label>
     <label>계약 버전<input className={field} required name="version" maxLength={80}/></label>
     <label className="sm:col-span-2">회사에서 확정한 유상 제휴 계약 전문<textarea className={field} required name="terms" rows={10} minLength={30} maxLength={100000}/></label>
     <button className={button} disabled={!chosen||busy}>계약 원문 등록</button>
    </form>}
    {chosen&&<p>{chosen.version} · {chosen.accepted_at?new Date(chosen.accepted_at).toLocaleDateString():'동의 대기'} · {labels(chosen.blockers)}</p>}
   </details>
 );
 if(partnerOnly)return <section className="grid gap-3 border border-line p-4 text-sm">
  <div className="flex gap-4"><button className="underline" onClick={()=>navigate('applications')}>신청 심사</button>
   <button className="underline" onClick={()=>navigate('clearances')}>지급 프로필 심사 →</button></div>
  {issue&&<p role="alert">{issue}</p>}{notice&&<p role="status">{notice}</p>}
  {agreement}
 </section>;
 return <section lang="ko" className="space-y-4 text-sm leading-6">
  <div className="flex flex-wrap items-center gap-3">
   <h3 className="font-semibold text-lg">Lifetime Affiliate · {active?'신규 추천 활성':settings.launch_armed?'자동 활성화 예약':'신규 추천 중지'}</h3>
   <button className={button} onClick={()=>{setIssue('');setRevision(n=>n+1);void refresh();}}>조건 새로고침</button>
  </div>
  <div className="flex flex-wrap gap-4">{([['applications','신청 심사'],['products','대상 상품'],['policies','정책 기록·정지'],['clearances','지급 프로필 심사'],['settlements','월별·예외 정산']] as const).map(([key,text])=><button key={key} className="underline" onClick={()=>navigate(key)}>{text}</button>)}</div>
  {issue&&<p role="alert" className="border border-red-300 p-3">{issue}</p>}
  {notice&&<p role="status" className="border border-green-300 p-3">{notice}</p>}
  {status&&<>
   <div className="border border-line p-4">
    <p className="font-semibold">{settings.launch_armed&&missing.length===1&&missing[0]==='partner'?'운영 준비 완료 · 첫 계약 동의와 지급 심사 대기':missing.length?'활성화에 필요한 항목 · '+labels(missing):'선택한 조건으로 활성화 가능'}</p>
    <p>평생 추천 상품 {status.lifetime}종 · 상품 링크 {status.products}종 · 반품 보류 {status.hold??'미설정'}일 · 최소 지급 ¥{String(settings.minimum_payout_minor)}</p>
    <p>지급 요청 {settings.payout_requests_enabled?'ON':'OFF'} · 해외 지급 {settings.international_payouts_enabled?'ON':'OFF'} · 초대 {settings.invitation_links_enabled?'ON':'OFF'} · 상품 링크 {settings.link_creation_enabled?'ON':'OFF'}</p>
    <p>현재 유효한 정책 · {status.policies.map(p=>[labels([p.kind]),p.country,p.types?.join('/'),p.version].filter(Boolean).join(' ')).join(' · ')||'없음'}</p>
    {!!group.filter(k=>!status.policies.some(p=>p.kind===k)).length&&<p>미등록 정책 · {labels(group.filter(k=>!status.policies.some(p=>p.kind===k)))}</p>}
    {status.partners.map(p=><p className="break-words border-t border-line py-2" key={p.id}>{p.business_name||p.contact_name} · {p.country_code} · {labels([p.partner_type])} · {p.id}<br/>{p.version} {p.accepted_at&&new Date(p.accepted_at).toLocaleString()} · {labels(p.blockers)||'참여 조건 충족'}</p>)}
   </div>
   <details><summary className="cursor-pointer font-semibold">운영 증빙 · {status.checks?.confirmed?'확인 기록 있음':'미확인'}</summary>
    <p>실제 완료된 증빙의 내부 참조만 입력하세요. 비밀키, 세무·계좌 원문은 입력하지 마세요. 미전환 신청은 90일, 미귀속 가입 슬롯은 30일 후 자동 정리됩니다.</p>
    <button disabled={busy} className={button} onClick={()=>{
     const why=window.prompt('기한이 지난 미전환 신청과 미귀속 가입 슬롯만 삭제합니다. 기존 추천·동의·회계 기록은 유지됩니다. 실행 사유를 입력하세요.');
     if(why&&window.confirm('보존 만료 데이터 정리를 지금 실행합니까?'))void save('admin_affiliate_retention',{p_reason:why},'기한 만료분 정리 완료 · 처리 건수는 감사 기록에서 확인하세요.');
    }}>보존 만료분 정리</button>
    {status.checks?.recorded_at&&<p className="break-words">{new Date(status.checks.recorded_at).toLocaleString()} · {refs.map(k=>status.checks?.refs[k]).join(' · ')}</p>}
    <form className={box} onSubmit={e=>{
      const f=formData(e);
      void save('admin_record_affiliate_checks',{p_refs:Object.fromEntries(refs.map(k=>[k,f.get(k)])),p_confirmed:true,p_reason:f.get('reason')},'운영 증빙을 기록했습니다.');
    }}>{refs.map(k=><label key={k}>{names[k]}<input required minLength={3} maxLength={500} className={field} name={k} key={status.checks?.recorded_at} defaultValue={status.checks?.refs?.[k]||''}/></label>)}<Reason/>
     <label><input type="checkbox" required/> 계약, 개인정보 국외 처리·보존·삭제 및 기한 내 지급 체계를 실제 확인했습니다.</label>
     <button className={button} disabled={busy}>증빙 기록</button>
    </form>
    {status.checks?.confirmed&&<button className={button} disabled={busy} onClick={()=>{const why=window.prompt('확인 철회 및 신규 수익 활동 중지 사유');if(why)void save('admin_record_affiliate_checks',{p_refs:{},p_confirmed:false,p_reason:why},'확인을 철회하고 신규 수익 활동을 중지했습니다.');}}>확인 철회 및 중지</button>}
   </details>
   <details><summary className="cursor-pointer font-semibold">국가·유형 및 운영 정책 설정</summary>
    <p>실제로 결정한 정책을 항목별로 등록하세요. 국가별 유형은 선택한 전체 목록으로 교체됩니다. 정산은 JPY · JST 월말 · 익월 15일 예정이며 더 빠른 지급기한을 우선합니다.</p>
    <form className={box} onSubmit={authorize}>
     <label>정책 종류<select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{group.map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>
     {kind==='country'&&<><label>국가<select className={field} name="country" required defaultValue=""><option value="">선택</option>{BUSINESS_COUNTRIES.filter(c=>c!=='OTHER').map(c=><option key={c}>{c}</option>)}</select></label>
      <div className="flex flex-wrap gap-3">{['individual','creator','business'].map(k=><label key={k}><input name="type" type="checkbox" value={k}/> {names[k]}</label>)}</div></>}
     {kind==='return_hold'&&<label>배송 완료 후 보류 일수<input className={field} type="number" name="days" min={1} max={180} required defaultValue={30}/></label>}
     <label>버전 · OPERATOR-<input name="version" className={field} maxLength={70} required/></label>
     <label>정책·증빙 참조<input name="evidence" className={field} minLength={3} maxLength={1000} required/></label><Reason/>
     <button disabled={busy} className={button}>새 운영 정책 적용</button>
    </form>
    <form className={box} onSubmit={e=>{const f=formData(e);void save('admin_affiliate_minimum',{p_minimum:Number(f.get('minimum')),p_reason:f.get('reason')},'최소 지급액을 변경했습니다.');}}>
     <label>최소 지급액 JPY<input className={field} required type="number" name="minimum" min={1} max={100000000} defaultValue={Number(settings.minimum_payout_minor)}/></label><Reason/>
     <button className={button} disabled={busy}>최소 지급액 저장</button>
    </form>
   </details>
   {agreement}
   <details><summary className="cursor-pointer font-semibold">FIRST PAYOUT GATE · {status.released?'별도 승인 기록 있음':'차단'}</summary>
    <p>최초 지급을 위한 별도 승인 이후에만 기록하세요. 은행 송금은 실행되지 않으며 정산 배치 독립 승인은 그대로 유지됩니다.</p>
    <form className={box} onSubmit={e=>{
      const f=formData(e);
      if(!window.confirm('회사 별도 승인에 따라 첫 지급 차단을 해제합니까?'))return;
      void save('admin_affiliate_first_payout',{p_release:true,p_reason:f.get('reason'),p_checks:Object.fromEntries(['monthly','simulation','refund','reconciliation','approval'].map(k=>[k,f.get(k)]))},'별도 지급 승인을 기록했습니다.');
    }}>
     {Object.entries({monthly:'정상 월별 정산',simulation:'가상 지급',refund:'지급 후 환불',reconciliation:'원장 대사',approval:'별도 지급 승인'}).map(([key,label])=><label key={key}>{label} 증빙 참조<input className={field} name={key} minLength={3} maxLength={500} required/></label>)}
     <Reason/><button disabled={busy||status.released} className={button}>별도 승인 기록 및 지급 차단 해제</button>
    </form>
    {status.released&&<button disabled={busy} className={button} onClick={()=>{const reason=window.prompt('지급 다시 차단 사유');if(reason)void save('admin_affiliate_first_payout',{p_release:false,p_checks:{},p_reason:reason},'지급을 다시 차단했습니다.');}}>지급 다시 차단</button>}
   </details>
   <form className={box} onSubmit={e=>{
    const f=formData(e);
    if(!window.confirm('신규 추천과 평생 1% 적립을 활성화합니까? 최초 적용 후 기존 귀속과 확정 요율은 되돌릴 수 없습니다.'))return;
    void save('admin_set_affiliate_flags',{p_flags:{...actions,invitation_links_enabled:invites,link_creation_enabled:products,international_payouts_enabled:international,payout_requests_enabled:payout},p_reason:f.get('reason')},'수익형 설정을 적용했습니다.');
   }}>
    <h4 className="sm:col-span-2 font-semibold">신규 영구 추천 및 평생 1% 적립</h4>
    <label><input type="checkbox" checked={invites} onChange={e=>setInvites(e.target.checked)}/> 개인 초대 링크</label>
    <label><input type="checkbox" checked={products} onChange={e=>setProducts(e.target.checked)}/> 상품 링크</label>
    <label><input type="checkbox" checked={international} onChange={e=>{setStatus(undefined);setInternational(e.target.checked);}}/> 승인 국가 해외 지급 허용</label>
    <label><input type="checkbox" checked={payout} onChange={e=>setPayout(e.target.checked)}/> 지급 요청 접수</label>
    <p className="sm:col-span-2">위 선택은 적용 전까지 초안입니다. 송금은 실행되지 않습니다. 첫 지급은 별도 검증 및 승인이 필요합니다. 신규 활동을 중지해도 기존 추천 관계와 지급 의무는 유지됩니다.</p>
    <Reason/><button className="min-h-11 bg-ink-900 px-4 text-white disabled:opacity-40" disabled={busy||!!missing.length}>{active?'수익형 설정 변경':'평생 1% 정식 활성화'}</button>
   </form>
  </>}
  {active&&<button className={button} disabled={busy} onClick={()=>{const why=window.prompt('신규 수익 활동 중지 사유');if(why)void save('admin_set_affiliate_flags',{p_flags:stop,p_reason:why},'신규 활동을 중지했습니다.');}}>신규 수익 활동 중지</button>}
 </section>;
}

type Item={product_id:number;title:string;category:string;stock:number;margin:number|null;reason:string;qualified:boolean;product_link:boolean;lifetime:boolean;rule_id:number|null};
type Catalog={total:number;matched:number;counts:Record<string,number>;categories:string[];rows:Item[]};
const filters:Record<string,string>={new:'미설정 후보',qualified:'기준 통과',enabled:'기존 적용',all:'전체',candidate:'검토 후보',inactive:'판매 중지',stock:'재고 없음',supply:'공급 제한',unknown_cost:'원가·세트 확인 필요',margin:'마진 부족',review:'규제·광고 개별 검토'};
const scopes:Record<string,string>={both:'상품 링크 + 평생 추천',lifetime:'평생 추천 전용',product:'상품 링크 전용',off:'양쪽 제외'};
export function AffiliateCatalog({refresh}:{refresh:()=>Promise<void>}){
 const [query,setQuery]=useState({p_filter:'new',p_category:'',p_margin:5,p_stock:1,p_offset:0});
 const [result,setResult]=useState<Catalog>();
 const [selected,setSelected]=useState<number[]>([]);
 const [scope,setScope]=useState('lifetime');
 const [note,setNote]=useState('');
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  let live=true;
  void supabase.rpc('admin_affiliate_catalog',query).then(({error,data})=>{
   if(!live)return;
   setLoading(false);
   if(error||!Array.isArray(data?.rows)){setNote('상품 평가 조회 실패 · 다시 조회하세요.');setResult(undefined);}
   else setResult(data as Catalog);
  });
  return ()=>{live=false;};
 },[query]);
 function reload(next:typeof query){setSelected([]);setLoading(true);setQuery(next);}
 const items=loading?[]:result?.rows||[];
 const ids=items.filter(i=>scope==='off'?(i.product_link||i.lifetime):i.qualified).map(i=>i.product_id);
 async function apply(e:FormEvent<HTMLFormElement>){
  const f=formData(e);
  const selection=items.filter(i=>selected.includes(i.product_id)&&ids.includes(i.product_id)).map(({product_id,rule_id})=>({product_id,rule_id}));
  if(!selection.length||busy||!window.confirm(selection.length+'종 · '+scopes[scope]+' · 향후 주문에 적용합니까?'))return;
  setBusy(true);
  try{
   const {data,error}=await supabase.rpc('admin_apply_affiliate_catalog',{p_selection:selection,p_margin:query.p_margin,p_stock:query.p_stock,p_scope:scope,p_reason:f.get('reason')});
   setNote(error?'미적용 · 상품 상태, 이전 규칙 또는 조건이 달라졌습니다. 다시 확인하세요.':String(data)+'종에 적용했습니다.');
   reload({...query,p_offset:0});await refresh();
  }finally{setBusy(false);}
 }
 return <section lang="ko" className="space-y-4 text-sm">
  <h3 className="font-semibold">전체 상품 평가 · 1%</h3>
  <p>판매 상태, 재고, 공급 가능 여부와 모든 세트의 1% 차감 후 최저 상품 마진을 확인합니다. 품목·표시 문구 분류는 검토 보조용입니다. 공급사 광고 허용과 판매 국가 제한은 직접 확인하세요. 개별 검토 대상은 아래 수동 편집기를 이용하세요.</p>
  {result&&<p>총 {result.total}종 · {Object.entries(result.counts||{}).map(([k,n])=>filters[k]+' '+n).join(' · ')}</p>}
  <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={e=>{
   const f=formData(e);setNote('');reload({p_category:String(f.get('category')),p_filter:String(f.get('filter')),p_stock:Number(f.get('stock')),p_margin:Number(f.get('margin')),p_offset:0});
  }}>
   <label>분류<select name="category" className={field}><option value="">전체</option>{result?.categories.map(c=><option key={c}>{c}</option>)}</select></label>
   <label>대상<select name="filter" className={field}>{Object.entries(filters).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label>최소 재고<input name="stock" required className={field} type="number" min={1} defaultValue={1}/></label>
   <label>최소 마진 %<input name="margin" required className={field} type="number" min={0} max={99} step={0.01} defaultValue={5}/></label>
   <button className={button} disabled={loading||busy}>조건 조회</button>
  </form>
  {note&&<p role="status">{note}</p>}
  {loading?<p>평가 중…</p>:result&&<>
   <p>조회 결과 {result.matched}종 · {filters[query.p_filter]} · 재고 ≥ {query.p_stock} · 마진 ≥ {query.p_margin}% · {query.p_category||'전체 분류'}</p>
   <form className={box} onSubmit={apply}>
    <label>적용 범위<select className={field} value={scope} onChange={e=>{setScope(e.target.value);setSelected([]);}}>{Object.entries(scopes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <Reason/>
    <label><input type="checkbox" checked={!!ids.length&&selected.length===ids.length} onChange={e=>setSelected(e.target.checked?ids:[])}/> 이 페이지 적용 가능 항목 전체 선택 ({ids.length})</label>
    <button disabled={busy||!selected.length} className={button}>선택 {selected.length}종 일괄 적용</button>
    <div className="sm:col-span-2 max-h-96 overflow-auto divide-y divide-line">{items.map(i=><label key={i.product_id} className="flex gap-3 py-3">
     <input type="checkbox" disabled={!ids.includes(i.product_id)} checked={selected.includes(i.product_id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,i.product_id]:prev.filter(id=>id!==i.product_id))}/>
     <span>#{i.product_id} · {i.title}<br/>{filters[i.reason]} · 재고 {i.stock} · {i.margin??'—'}% · 상품 {i.product_link?'ON':'OFF'} · 평생 {i.lifetime?'ON':'OFF'}</span>
    </label>)}</div>
   </form>
   <div className="flex items-center gap-4"><button disabled={busy||query.p_offset===0} className={button} onClick={()=>reload({...query,p_offset:query.p_offset-100})}>이전</button>{1+query.p_offset/100} / {Math.max(1,Math.ceil(result.matched/100))}
    <button disabled={busy||query.p_offset+100>=result.matched} className={button} onClick={()=>reload({...query,p_offset:query.p_offset+100})}>다음</button></div>
  </>}
  <h3 className="font-semibold">개별 검토 완료 상품 · 수동 등록은 양쪽에 동일 적용</h3>
 </section>;
}
