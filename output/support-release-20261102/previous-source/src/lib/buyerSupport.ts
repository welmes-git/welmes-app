import { create } from 'zustand';
import { supabase } from './supabase';
export const buyerSupportEnabled = true;
export const supportLocalPreview = import.meta.env.DEV;
const supportEndpoint = supportLocalPreview ? '/api/local-support' : '/api/support';
export interface InquiryContext { items?: {id:number;label:string;quantity?:number;variant?:string;jan?:string;brand?:string}[]; orderId?:string; country?:string; deadline?:string }
export interface InquiryFile {id:string;name:string;type:string;size:number}
export interface InquiryMessage {id:string;roomId:string;content:string;role:'admin'|'member';senderName:string;createdAt:string;files:InquiryFile[]}
export interface InquiryRoom {id:string;number:string;name:string;email:string;language:string;topic:string;context:InquiryContext;status:string;createdAt:string;updatedAt:string;lastMessage?:string;unreadAdmin:number;unreadBuyer:number;assignee?:string;assigneeName?:string;firstReplyAt?:string;deletedAt?:string;deletedBy?:string;deletedReason?:string;deletedDetail?:string;notes?:{id:string;content:string;author:string;createdAt:string}[];quotes?:{id:string;amount:number;currency:string;status:string}[]}
export interface InquirySnapshot {rooms:InquiryRoom[];messages:InquiryMessage[];online:boolean;hasOlder?:boolean;outbox?:{id:string;roomId:string;number:string;email:string;kind:string;status:string;link:string;language:string}[];metrics?:{unread?:number;trashed?:number;inquiries:number;unassigned:number;overdue:number;quotes:number;firstReplyMedianMinutes?:number|null;firstReplyP90Minutes?:number|null;byLanguage?:Record<string,number>}}
export const useBuyerSupport = create<{open:boolean;context:InquiryContext;show:(context?:InquiryContext)=>void;close:()=>void}>(set=>({open:false,context:{},show:(context={})=>set({open:true,context}),close:()=>set({open:false})}));
export async function supportRequest<T=InquirySnapshot>(query='',body?:Record<string,unknown>):Promise<T> {
  const {data:{session}}=await supabase.auth.getSession();
  const response=await fetch(`${supportEndpoint}${query}`,{method:body?'POST':'GET',credentials:'same-origin',headers:{...(session?.access_token?{Authorization:`Bearer ${session.access_token}`}:{ }),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(!response.ok){const error=await response.json().catch(()=>({error:'unavailable'}));throw Object.assign(new Error(error.error || 'unavailable'),{status:response.status});}
  return response.json();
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
