import { create } from 'zustand';
import { supabase } from './supabase';
import { useEffect } from 'react';
import type { RefObject } from 'react';
export const buyerSupportEnabled = true;
export const supportLocalPreview = import.meta.env.DEV;
const supportEndpoint = supportLocalPreview ? '/api/local-support' : '/api/support';
export interface InquiryContext { items?: {id:number;label:string;quantity?:number;variant?:string;optionId?:string;unitsPerSet?:number;totalUnits?:number;jan?:string;brand?:string}[]; orderId?:string; country?:string; deadline?:string }
export interface InquiryFile {id:string;name:string;type:string;size:number}
export interface InquiryMessage {id:string;roomId:string;sequence?:number;content:string;role:'admin'|'member';senderName:string;createdAt:string;files:InquiryFile[]}
export interface InquiryRoom {id:string;number:string;name:string;email:string;language:string;topic:string;context:InquiryContext;status:string;createdAt:string;updatedAt:string;lastMessage?:string;unreadAdmin:number;unreadBuyer:number;assignee?:string;assigneeName?:string;firstReplyAt?:string;lastBuyerAt?:string;revision?:number;archivedAt?:string|null;deletedAt?:string|null;deletedBy?:string;deletedReason?:string;deletedDetail?:string;notes?:{id:string;content:string;author:string;createdAt:string}[];quotes?:{id:string;amount:number;currency:string;status:string}[]}
export interface InquirySnapshot {rooms:InquiryRoom[];messages:InquiryMessage[];online:boolean;hasOlder?:boolean;hasNewer?:boolean;total?:number;nextCursor?:string|null;capabilities?:{operations:boolean;canPurge:boolean};staff?:{id:string;name:string}[];audit?:{actor_id:string;action:string;created_at:string}[];deletions?:{id:string;number:string;status:string;pending_files:number;attempts:number;created_at:string}[];outbox?:{id:string;roomId:string;number:string;email:string;kind:string;status:string;link:string;language:string;attempts?:number;availableAt?:string;lastError?:string;sentAt?:string;retryable?:boolean}[];metrics?:{unread?:number;trashed?:number;archived?:number;followupOverdue?:number;awaitingFirstReply?:number;inquiries:number;unassigned:number;overdue:number;quotes:number;firstReplyMedianMinutes?:number|null;firstReplyP90Minutes?:number|null;byLanguage?:Record<string,number>}}
export const useBuyerSupport = create<{open:boolean;context:InquiryContext;show:(context?:InquiryContext)=>void;close:()=>void}>(set=>({open:false,context:{},show:(context={})=>set({open:true,context}),close:()=>set({open:false})}));
export async function supportRequest<T=InquirySnapshot>(query='',body?:Record<string,unknown>):Promise<T> {
  const {data:{session}}=await supabase.auth.getSession();
  const response=await fetch(`${supportEndpoint}${query}`,{method:body?'POST':'GET',credentials:'same-origin',headers:{...(session?.access_token?{Authorization:`Bearer ${session.access_token}`}:{ }),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(!response.ok){const error=await response.json().catch(()=>({error:'unavailable'}));throw Object.assign(new Error(error.error || 'unavailable'),{status:response.status});}
  return response.json();
}
export function mergeSupportMessages(...groups:InquiryMessage[][]) {
  const messages=[...new Map(groups.flat().map(message=>[message.id,message])).values()];
  return messages.every(m=>typeof m.sequence==='number')?messages.sort((a,b)=>a.sequence!-b.sequence!):messages;
}
/** Drain forward pages rather than assuming that the latest 50 overlap our cache. */
export async function refreshSupport(query:string,previous:InquirySnapshot):Promise<InquirySnapshot> {
  const params=new URLSearchParams(query.replace(/^\?/,'')),thread=params.get('thread');
  const known=previous.messages.filter(message=>message.roomId===thread),last=known.at(-1);
  if(last?.sequence!==undefined)params.set('after',last.id);
  let result=await supportRequest('?'+params),messages=mergeSupportMessages(known,result.messages);
  for(let page=0;result.hasNewer && result.messages.length && page<20;page++){
    params.set('after',result.messages.at(-1)!.id);
    result=await supportRequest('?'+params);messages=mergeSupportMessages(messages,result.messages);
  }
  return {...result,hasOlder:last?.sequence!==undefined?previous.hasOlder:result.hasOlder,messages};
}
/** Acknowledge only a rendered, visible end marker, never a background snapshot. */
export function useSupportRead(thread:string|null,messages:InquiryMessage[],end:RefObject<HTMLDivElement|null>,admin=false,disabled=false){
 const last=messages.filter(message=>message.roomId===thread).at(-1);
 useEffect(()=>{
  const marker=end.current;if(!thread||!last?.id||!marker||disabled)return;
  let visible=false,acknowledged=false;
  const acknowledge=()=>{if(!visible||document.visibilityState!=='visible'||acknowledged)return;acknowledged=true;void supportRequest('',{action:'read',roomId:thread,messageId:last.id,...(admin?{role:'admin'}:{})}).catch(()=>{acknowledged=false;});};
  const observer=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);acknowledge();});observer.observe(marker);
  document.addEventListener('visibilitychange',acknowledge);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',acknowledge);};
 },[thread,last?.id,end,admin,disabled]);
}
export async function uploadInquiryFile(file:File):Promise<{id:string;name:string}> {
  if(!supportLocalPreview){
    const signed=await supportRequest<{id:string;name:string;path:string;token:string}>('',{action:'upload_prepare',size:file.size,name:file.name,type:file.type});
    const uploaded=await supabase.storage.from('buyer-support').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});
    if(uploaded.error){await supportRequest('',{action:'discard',id:signed.id}).catch(()=>{});throw new Error('upload');}
    return supportRequest('',{action:'upload_complete',id:signed.id});
  }
  const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('upload'));reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(file);});
  return supportRequest('',{action:'upload',bytes:data,type:file.type,name:file.name});
}
export async function downloadInquiryFile(file:InquiryFile,admin=false,trash=false) {
  const {data:{session}}=await supabase.auth.getSession();
  const response=await fetch(`${supportEndpoint}?file=${encodeURIComponent(file.id)}${admin?'&admin=1':''}${trash?'&trash=1':''}`,{headers:session?{Authorization:`Bearer ${session.access_token}`}:{}});
  if(!response.ok)throw new Error('download');
  const download=supportLocalPreview?response:await fetch((await response.json()).url);
  if(!download.ok)throw new Error('download');
  const url=URL.createObjectURL(await download.blob()),link=document.createElement('a');link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
