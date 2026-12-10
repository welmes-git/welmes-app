import WhatsAppIcon from '../WhatsAppIcon';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, X, Send, Paperclip, Loader2, Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../../store/useStore';
import { localeRoute } from '../../lib/localeRouting';
import { supportCopy, olderMessages, supportRemovalNotice } from '../../content/supportCopy';
import { buyerSupportEnabled, supportLocalPreview, supportRequest, uploadInquiryFile, downloadInquiryFile, useBuyerSupport, refreshSupport, mergeSupportMessages, useSupportRead } from '../../lib/buyerSupport';
import type { InquiryContext, InquiryMessage, InquirySnapshot } from '../../lib/buyerSupport';
import { inquiryProduct } from '../../lib/catalogGrowth';
import { trackTraffic } from '../../lib/trafficClient';
import { wholesaleEnquiryDraft } from '../../content/wholesaleBuyerIntent';
const inquiryGone=(error:unknown)=>[404,410].includes((error as {status?:number})?.status || 0);
const topicKeys=['quote','stock','shipping','order','membership','other'] as const;
interface Draft {message:string;email:string;name:string;topic:string;context:InquiryContext}
const emptyDraft:Draft={message:'',email:'',name:'',topic:'other',context:{}};
const readDraft=(key:string):Draft=>{try{return {...emptyDraft,...JSON.parse(localStorage.getItem(key)||'{}')};}catch{return emptyDraft;}};

export function SupportConversation({embedded=false}:{embedded?:boolean}) {
  const location=useLocation();
  const {i18n}=useTranslation(),copy=supportCopy[i18n.language] || supportCopy.en;
  const currentUser=useStore(s=>s.currentUser),context=useBuyerSupport(s=>s.context);
  const storageKey=`welmes-support-draft:${currentUser?.authId || currentUser?.id || 'guest'}`;
  const [draft,setDraft]=useState<Draft>(()=>{
    let saved = readDraft(storageKey);
    const message = wholesaleEnquiryDraft(location.search, saved.message);
    if (message) saved = { ...saved, message, topic: 'quote' };
    if (currentUser) {
      try {
        const value = sessionStorage.getItem('welmes-support-login-draft');
        if (value) saved = { ...emptyDraft, ...JSON.parse(value) };
      } catch { /* Continue with the account draft. */ }
    }
    return context.items?.length || context.orderId ? { ...saved, context } : saved;
  });
  useEffect(()=>{if(currentUser){try{sessionStorage.removeItem('welmes-support-login-draft');}catch{/* Storage is optional. */}}},[currentUser]);
  const [snapshot,setSnapshot]=useState<InquirySnapshot>({rooms:[],messages:[],online:false});
  const snapshotRef=useRef(snapshot);
  useEffect(()=>{snapshotRef.current=snapshot;},[snapshot]);
  const [thread,setThread]=useState<string|null>(context.items?.length || context.orderId?'':null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[success,setSuccess]=useState(false),[sending,setSending]=useState(false);
  const [historyScope,setHistoryScope]=useState<string|null|undefined>(undefined),[olderLoading,setOlderLoading]=useState(false);
  const historyDone=historyScope===thread;
  const [files,setFiles]=useState<{file:File;id?:string}[]>([]);
  const inputRef=useRef<HTMLTextAreaElement>(null),fileRef=useRef<HTMLInputElement>(null),endRef=useRef<HTMLDivElement>(null);
  useSupportRead(thread,snapshot.messages,endRef);
  const keyRef=useRef(crypto.randomUUID()),resumeRef=useRef(false),sendingRef=useRef(false),lastPayload=useRef('');
  const retryStorageKey=`${storageKey}:submission`;
  const load=useCallback(async()=>{
    let data:InquirySnapshot;try{data=await refreshSupport(thread?`?thread=${encodeURIComponent(thread)}`:'',snapshotRef.current);}catch(error){if(inquiryGone(error)){setSnapshot({rooms:[],messages:[],online:false});setThread('');setLoading(false);setError(supportRemovalNotice[i18n.language] || supportRemovalNotice.en);return;}throw error;}
    setSnapshot(prev=>({...data,messages:mergeSupportMessages(prev.messages.filter(m=>m.roomId===thread),data.messages)}));setError(previous=>previous===copy.connection?'':previous);setLoading(false);
    if(thread===null)setThread(data.rooms[0]?.id || '');
  },[thread,copy.connection,i18n.language]);
  useEffect(()=>{
    let active=true;
    const update=async()=>{try{const data=await refreshSupport(thread?`?thread=${encodeURIComponent(thread)}`:'',snapshotRef.current);if(active){setSnapshot(prev=>({...data,messages:mergeSupportMessages(prev.messages.filter(m=>m.roomId===thread),data.messages)}));setLoading(false);setError(previous=>previous===copy.connection?'':previous);if(thread===null)setThread(data.rooms[0]?.id || '');}}catch(error){if(active){setLoading(false);if(inquiryGone(error)){setSnapshot({rooms:[],messages:[],online:false});setThread('');setError(supportRemovalNotice[i18n.language] || supportRemovalNotice.en);}else setError(copy.connection);}}};
    void update();const timer=setInterval(()=>{if(document.visibilityState==='visible')void update();},5000);
    return()=>{active=false;clearInterval(timer);};
  },[thread,copy.connection,i18n.language]);
  useEffect(()=>{
    if(!context.items?.length && !context.orderId)return;
    const timer=window.setTimeout(()=>{setDraft(prev=>({...prev,context}));setThread('');},0);
    return()=>window.clearTimeout(timer);
  },[context]);
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(draft));}catch{/* The in-memory draft remains usable. */}},[draft,storageKey]);
  useEffect(()=>{
    const token=new URLSearchParams(window.location.hash.slice(1)).get('resume') || new URLSearchParams(window.location.search).get('resume');if(!token || resumeRef.current)return;resumeRef.current=true;
    void supportRequest<{id:string}>('',{action:'resume',token}).then(data=>{setThread(data.id);const url=new URL(window.location.href);url.searchParams.delete('resume');url.hash='';window.history.replaceState({},'',url);}).catch(()=>setError(copy.error));
  },[copy.error]);
  // Scroll only for a first load or while the buyer is already near the latest message.
  useEffect(()=>{const node=endRef.current?.parentElement;if(node && (node.scrollHeight-node.scrollTop-node.clientHeight<160 || !snapshot.messages.length))endRef.current?.scrollIntoView({block:'nearest'});},[snapshot.messages.length]);
  async function older(){if(!thread || olderLoading)return;setOlderLoading(true);try{const data=await supportRequest(`?thread=${encodeURIComponent(thread)}&before=${encodeURIComponent(snapshot.messages[0]?.id || '')}`);setSnapshot(prev=>({...prev,messages:mergeSupportMessages(data.messages,prev.messages)}));if(!data.hasOlder)setHistoryScope(thread);}catch{setError(copy.connection);}finally{setOlderLoading(false);}}
  const room=snapshot.rooms.find(item=>item.id===thread);
  const patch=(value:Partial<Draft>)=>{setDraft(prev=>({...prev,...value}));setSuccess(false);};
  async function send(e?:React.FormEvent) {
    e?.preventDefault();if(sendingRef.current || !draft.message.trim())return;sendingRef.current=true;setSending(true);setError('');setSuccess(false);
    try {
      const uploaded=[];
      for(let index=0;index<files.length;index++){const item=files[index];const file=item.id?{id:item.id}:await uploadInquiryFile(item.file);uploaded.push(file.id);setFiles(prev=>prev.map((entry,i)=>i===index?{...entry,id:file.id}:entry));}
      const signature=JSON.stringify({thread,message:draft.message,email:draft.email,name:draft.name,topic:draft.topic,context:draft.context,files:uploaded});
      if(lastPayload.current && lastPayload.current!==signature)keyRef.current=crypto.randomUUID();lastPayload.current=signature;
      try{const saved=JSON.parse(localStorage.getItem(retryStorageKey)||'null');keyRef.current=saved?.signature===signature && typeof saved.key==='string'?saved.key:crypto.randomUUID();localStorage.setItem(retryStorageKey,JSON.stringify({signature,key:keyRef.current}));}catch{/* Keep the in-memory key when storage is unavailable. */}
      const result=await supportRequest<{roomId:string;message:InquiryMessage;analyticsReceipt?:string}>('',{action:'send',roomId:thread || undefined,key:keyRef.current,content:draft.message,email:draft.email,name:draft.name,language:i18n.language,topic:draft.topic,context:draft.context,files:uploaded});
      if(result.analyticsReceipt)void trackTraffic('inquiry_submitted',{page:'/support',receipt:result.analyticsReceipt});
      setThread(result.roomId);setSnapshot(prev=>({...prev,messages:prev.messages.some(m=>m.id===result.message.id)?prev.messages:[...prev.messages,result.message]}));
      setDraft(prev=>({...prev,message:'',context:{}}));setFiles([]);try{localStorage.setItem(storageKey,JSON.stringify({...draft,message:'',context:{}}));localStorage.removeItem(retryStorageKey);}catch{/* Storage is optional. */}keyRef.current=crypto.randomUUID();setSuccess(true);
      if(new URLSearchParams(window.location.search).has('product')){const url=new URL(window.location.href);url.searchParams.delete('product');url.searchParams.delete('name');window.history.replaceState(window.history.state,'',url);}
      if(thread===result.roomId)await load().catch(()=>{});inputRef.current?.focus();
    }catch{setError(copy.error);}finally{sendingRef.current=false;setSending(false);}
  }
  function addFiles(list:FileList|null) {
    if(!list)return;
    const added=[...list];
    if(files.length+added.length>5 || added.some(file=>file.size>10*1024*1024 || !['image/jpeg','image/png','application/pdf'].includes(file.type))){setError(copy.attachmentRule);return;}
    setFiles(prev=>[...prev,...added.map(file=>({file}))]);if(fileRef.current)fileRef.current.value='';
  }
  function select(id:string){if(sendingRef.current)return;try{localStorage.removeItem(retryStorageKey);}catch{/* Storage is optional. */}lastPayload.current='';setLoading(true);setSnapshot(prev=>({...prev,messages:[],hasOlder:false}));setThread(id);setSuccess(false);setError('');keyRef.current=crypto.randomUUID();}
  return <div className={`flex min-h-0 flex-1 flex-col bg-[#FAFAF8] ${embedded?'h-[85dvh] min-h-[640px] border border-line rounded-sm overflow-hidden':''}`}>
    <div className="border-b border-line px-5 py-4 bg-white">
      <div className="flex gap-2 items-center text-sm"><span className={`h-2 w-2 rounded-full ${snapshot.online?'bg-green-600':'bg-ink-300'}`} />{snapshot.online?copy.online:copy.offline}</div>
      <p className="mt-1 text-xs text-ink-500">{copy.availability}</p>
    </div>
    <div className="flex items-center gap-2 px-5 py-3 border-b border-line">
      <select aria-label={copy.history} value={thread || ''} disabled={sending} onChange={e=>select(e.target.value)} className="min-w-0 flex-1 border border-line rounded-sm bg-white h-10 px-2 text-sm">
        <option value="">{copy.newThread}</option>{snapshot.rooms.map(item=><option key={item.id} value={item.id}>{item.number} · {copy[item.topic as typeof topicKeys[number]] || copy.other}{item.unreadBuyer?' •':''}</option>)}
      </select>
      <button type="button" disabled={sending} aria-label={copy.newThread} className="p-2 border border-line rounded-sm" onClick={()=>{select('');patch({context:{}});}}><Plus size={18}/></button>
    </div>
    <div className={`flex-1 min-h-[80px] overflow-y-auto p-5 space-y-4 ${!room && !snapshot.messages.length && !loading ? 'hidden' : ''}`} aria-live="polite" aria-relevant="additions" aria-label={copy.history}>
      {snapshot.hasOlder && !historyDone && <button type="button" disabled={olderLoading} onClick={()=>void older()} className="block mx-auto underline text-xs">{olderLoading?copy.loading:olderMessages[i18n.language] || olderMessages.en}</button>}
      {loading?<p role="status" className="text-sm text-ink-500">{copy.loading}</p>:!snapshot.messages.length?<div className="py-10"><h3 className="font-serif text-2xl">{copy.empty}</h3><p className="mt-3 text-sm text-ink-500">{copy.intro}</p></div>:snapshot.messages.map(message=><div key={message.id} className={`flex ${message.role==='member'?'justify-end':'justify-start'}`}>
        <div className={`max-w-[90%] rounded-sm px-4 py-3 text-sm ${message.role==='member'?'bg-ink-900 text-white':'border border-line bg-white text-ink-900'}`}>
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
          {message.files.map(file=><button key={file.id} type="button" className="block mt-2 underline text-left break-all" onClick={()=>void downloadInquiryFile(file).catch(()=>setError(copy.error))}>{copy.download}: {file.name}</button>)}
          <p className="mt-2 text-[11px] opacity-60">{new Date(message.createdAt).toLocaleString(i18n.language,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</p>
        </div>
      </div>)}<div ref={endRef}/>
    </div>
    <form onSubmit={send} className={`bg-white border-t border-line px-5 py-4 space-y-3 overflow-y-auto ${!room && !snapshot.messages.length ? 'flex-1 min-h-0' : 'shrink-0 max-h-[45dvh]'}`}>
      {room?<p className="text-xs text-ink-500">{copy.ref}: {room.number}{room.status==='resolved'?` · ${copy.reopen}`:''}</p>:<>
        <fieldset><legend className="text-xs text-ink-500 mb-2">{copy.topic}</legend><div className="flex flex-wrap gap-2">{topicKeys.map(topic=><button key={topic} type="button" disabled={sending} aria-pressed={draft.topic===topic} onClick={()=>patch({topic})} className={`border rounded-sm px-3 py-2 text-xs ${draft.topic===topic?'bg-ink-900 text-white border-ink-900':'border-line'}`}>{copy[topic]}</button>)}</div></fieldset>
        {draft.context.items?.length || draft.context.orderId?<div className="bg-[#FAFAF8] border border-line rounded-sm px-3 py-2 text-xs"><div className="flex justify-between gap-2"><span>{copy.attached}</span><button type="button" disabled={sending} onClick={()=>patch({context:{}})} className="underline">{copy.remove}</button></div>{draft.context.items?.map((item,index)=><p key={`${item.id}-${index}`} className="mt-1 flex gap-2 break-words"><button type="button" disabled={sending} aria-label={`${copy.remove}: ${item.label}`} onClick={()=>patch({context:{...draft.context,items:draft.context.items?.filter((_,i)=>i!==index)}})} className="shrink-0 underline">×</button><span>{item.label}{item.brand?` · ${item.brand}`:''} · #{item.id}{item.quantity?` × ${item.quantity}`:''}{item.variant?` · ${item.variant}`:''}{item.optionId && item.totalUnits ? ` · ${item.optionId} · ${item.quantity} × ${item.unitsPerSet} = ${item.totalUnits}` : ''}{item.jan?` · JAN ${item.jan}`:''}</span></p>)}{draft.context.orderId && <p>{draft.context.orderId}</p>}</div>:null}
        {draft.topic==='quote' || draft.topic==='shipping'?<div className="grid grid-cols-2 gap-2"><label className="text-xs">{copy.country}<input disabled={sending} maxLength={100} value={draft.context.country || ''} onChange={e=>patch({context:{...draft.context,country:e.target.value}})} className="block w-full mt-1 rounded-sm border border-line h-9 px-2"/></label><label className="text-xs">{copy.deadline}<input disabled={sending} type="date" value={draft.context.deadline || ''} onChange={e=>patch({context:{...draft.context,deadline:e.target.value}})} className="block w-full min-w-0 mt-1 rounded-sm border border-line h-9 px-2"/></label></div>:null}
        {!currentUser?<><label className="block text-xs">{copy.email}<input type="email" autoComplete="email" required maxLength={254} disabled={sending} value={draft.email} onChange={e=>patch({email:e.target.value})} className="block w-full mt-1 h-10 rounded-sm border border-line px-3"/></label><p className="text-[11px] text-ink-500">{copy.emailUse}</p><details><summary className="text-xs cursor-pointer">{copy.name}</summary><input aria-label={copy.name} disabled={sending} autoComplete="organization" maxLength={100} value={draft.name} onChange={e=>patch({name:e.target.value})} className="mt-2 w-full h-9 border border-line rounded-sm px-3"/></details><Link to={`/login?returnTo=${encodeURIComponent('/support'+location.hash)}`} onClick={()=>{try{sessionStorage.setItem('welmes-support-login-draft',JSON.stringify(draft));}catch{/* The regular draft remains. */}useBuyerSupport.getState().close();}} className="block text-xs underline">{copy.login}</Link></>:<p className="text-xs text-ink-500">{currentUser.companyName || currentUser.email}</p>}
      </>}
      <label className="block text-xs">{copy.message}<textarea aria-label={copy.message} ref={inputRef} required maxLength={6000} disabled={sending} rows={3} value={draft.message} onChange={e=>patch({message:e.target.value})} placeholder={copy.placeholder} className="mt-1 block w-full resize-y rounded-sm border border-line p-3 text-sm focus:border-ink-900 focus:outline-none"/></label>
      {files.map((item,index)=><div key={index} className="flex text-xs gap-2"><span className="min-w-0 flex-1 truncate">{item.file.name}</span><button disabled={sending} type="button" className="underline" onClick={()=>{if(item.id)void supportRequest('',{action:'discard',id:item.id}).catch(()=>{});setFiles(prev=>prev.filter((_,i)=>i!==index));}}>{copy.remove}</button></div>)}
      <div className="flex items-center gap-3"><input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,application/pdf" className="sr-only" aria-label={copy.files} disabled={sending} onChange={e=>addFiles(e.target.files)}/><button disabled={sending} type="button" onClick={()=>fileRef.current?.click()} aria-label={copy.files} className="border border-line rounded-sm p-3"><Paperclip size={17}/></button><button type="submit" disabled={loading || sending || !draft.message.trim()} className="flex-1 bg-ink-900 text-white rounded-sm px-4 py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50">{sending?<Loader2 size={16} className="animate-spin"/>:<Send size={16}/>} {sending?copy.sending:copy.send}</button></div>
      {error && <div role="alert" className="text-xs text-red-700 flex items-start gap-2"><span className="flex-1">{error}</span><button type="button" disabled={sending} onClick={()=>{if(error===copy.error && draft.message.trim())void send();else void load().catch(()=>setError(copy.connection));}} className="underline flex items-center gap-1"><RefreshCw size={12}/>{copy.retry}</button></div>}
      {success && <p role="status" className="text-xs text-green-700">{copy.saved}</p>}
      <p className="text-[10px] text-ink-500">{copy.attachmentRule}</p>
    </form>
  </div>;
}

export default function BuyerSupportWidget() {
  const {i18n}=useTranslation(),copy=supportCopy[i18n.language] || supportCopy.en;
  const location=useLocation(),{open,show,close}=useBuyerSupport();const currentUser=useStore(s=>s.currentUser);
  const dialogRef=useRef<HTMLDivElement>(null),launcherRef=useRef<HTMLButtonElement>(null);
  const route=localeRoute(location.pathname).path;
  const eligible=buyerSupportEnabled && !route.startsWith('/admin') && !route.startsWith('/partners') && route!=='/support' && !route.startsWith('/reset-password') && !route.startsWith('/order/');
  const showModal=open && eligible;
  const [compactLauncher, setCompactLauncher] = useState(false);
  const launcherAvailable = eligible && !open && route !== '/checkout';
  const collapseLauncher = useCallback(() => {
    setCompactLauncher(true);
    try { sessionStorage.setItem('welmes-support-introduced', '1'); } catch { /* Storage is optional. */ }
  }, []);
  useEffect(() => {
    if (!launcherAvailable) return;
    const mobile = window.matchMedia('(max-width: 639px)');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (!mobile.matches) return;
      try {
        if (sessionStorage.getItem('welmes-support-introduced')) {
          queueMicrotask(() => setCompactLauncher(true));
          return;
        }
      } catch { /* Continue without session storage. */ }
      timer = setTimeout(collapseLauncher, 5000);
    };
    schedule();
    mobile.addEventListener('change', schedule);
    return () => { clearTimeout(timer); mobile.removeEventListener('change', schedule); };
  }, [launcherAvailable, collapseLauncher]);
  useEffect(()=>{
    if(!showModal)return;const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    dialogRef.current?.focus();
    const keyboard=(event:KeyboardEvent)=>{if(event.key==='Escape'){close();return;}if(event.key!=='Tab')return;const elements=[...dialogRef.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],summary,[tabindex="0"]')].filter(el=>el.getClientRects().length);const first=elements[0],last=elements.at(-1);if(event.shiftKey && (document.activeElement===first || document.activeElement===dialogRef.current)){event.preventDefault();last?.focus();}else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}};
    document.addEventListener('keydown',keyboard);return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',keyboard);if(previous?.isConnected && previous!==document.body)previous.focus();else document.querySelector<HTMLElement>('[data-support-launcher]')?.focus();};
  },[showModal,close]);
  if(!eligible)return null;
  return <>
    {!open && route!=='/checkout' && <button data-support-launcher ref={launcherRef} type="button" onClick={()=>{ if(window.matchMedia("(max-width: 639px)").matches)collapseLauncher(); show(); }} className={`support-launcher ${compactLauncher ? "support-launcher--compact" : ""} fixed z-40 rounded-sm border border-line bg-white shadow-lg px-4 py-3 flex items-center gap-2 text-sm text-ink-900`} aria-label={copy.launcher} aria-haspopup="dialog"><MessageCircle size={18} className="shrink-0" aria-hidden="true"/><span className="support-launcher-label" aria-hidden="true">{copy.launcher}</span></button>}
    {open && <div className="fixed inset-0 z-[100] bg-black/20 flex justify-end" onClick={event=>{if(event.target===event.currentTarget)close();}}><div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="buyer-support-title" tabIndex={-1} className="w-full sm:max-w-[460px] h-[100dvh] bg-[#FAFAF8] flex flex-col outline-none pb-[env(safe-area-inset-bottom)]">
      <header className="bg-[#FAFAF8] px-5 py-5 border-b border-line flex gap-3 items-center"><div className="flex-1"><p className="text-[10px] tracking-[.2em] text-ink-500">WELMES / BUSINESS</p><h2 id="buyer-support-title" className="mt-1 text-xl font-serif">{copy.title}</h2></div><button type="button" onClick={close} aria-label={copy.close} className="p-2"><X size={20}/></button></header>
      {supportLocalPreview && <p className="text-[10px] text-ink-500 px-5 py-2 border-b border-line">{copy.localNotice}</p>}<SupportConversation key={currentUser?.authId || currentUser?.id || 'guest'}/>
    </div></div>}
  </>;
}
export function BuyerSupportPage() {
  const {t,i18n}=useTranslation(),copy=supportCopy[i18n.language] || supportCopy.en;
  const location=useLocation(),currentUser=useStore(s=>s.currentUser);
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id !== 'faq' && !/^faq-(membership|orders|returns|payment|products)$/.test(id)) return;
    const target = document.getElementById(id);
    if (target instanceof HTMLDetailsElement) {
      target.open = true;
      target.querySelector('summary')?.focus({ preventScroll: true });
    } else target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }, [location.hash]);
  useEffect(()=>{const product=inquiryProduct(location.search);if(product)useBuyerSupport.setState({context:{items:[{id:product.id,label:product.name}]}});},[location.search]);
  return <div className="page-container py-10"><p className="text-xs tracking-[.2em] text-ink-500">WELMES / BUSINESS</p><h1 className="mt-3 font-serif text-3xl">{copy.start}</h1><p className="mt-4 text-sm text-ink-500">{copy.intro}</p><div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_300px] gap-8"><SupportConversation key={currentUser?.authId || currentUser?.id || 'guest'} embedded/><aside className="space-y-5"><div className="border border-line rounded-sm p-5 bg-[#FAFAF8]"><h2 className="font-serif text-xl">WELMES</h2><a href="tel:+817023010090" className="block mt-4 underline text-sm">+81 70-2301-0090</a><div className="mt-4"><a href="https://wa.me/817023010090" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 min-h-11 px-4 border border-line rounded-sm text-sm hover:bg-sunken transition-colors"><WhatsAppIcon className="shrink-0" />{t('support.whatsapp')}</a></div><a href="mailto:welmes0001@gmail.com" className="block mt-3 underline text-sm break-all">welmes0001@gmail.com</a></div><section id="faq" tabIndex={-1} aria-labelledby="faq-title" className="border border-line p-5 rounded-sm scroll-mt-28"><h2 id="faq-title" className="font-serif text-xl">{copy.faq}</h2>{['membership','orders','returns','payment','products'].map(category=><details id={`faq-${category}`} key={category} className="mt-4 text-sm scroll-mt-28"><summary className="cursor-pointer">{t(`support.faqCategories.${category}`)}</summary>{(t(`support.faqs.${category}`,{returnObjects:true}) as {q:string;a:string}[]).map((item,index)=><div key={index} className="mt-3 text-xs"><p className="font-medium">{item.q}</p><p className="mt-2 text-ink-500 leading-5">{item.a}</p></div>)}</details>)}</section>{supportLocalPreview && <p className="text-xs text-ink-500">{copy.localNotice}</p>}</aside></div></div>;
}
