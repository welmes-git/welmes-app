import {createClient} from 'https://esm.sh/@supabase/supabase-js@2'
import {supportCopy,supportReplyNotice} from './copy.ts'
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const secret=Deno.env.get('MEMBER_MAIL_WORKER_SECRET')||key
const site=(Deno.env.get('SITE_URL')||'https://www.welmes.business').replace(/\/+$/,'')
const from=Deno.env.get('FROM_EMAIL')!,adminEmail=Deno.env.get('ADMIN_EMAIL')!,replyTo=Deno.env.get('SUPPORT_EMAIL')||'welmes0001@gmail.com'
const resend=Deno.env.get('RESEND_API_KEY')!
const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
interface Mail{id:string;room_id:string;kind:string;attempts:number;payload:{email:string;number:string;language:string;link:string}}
export function renderSupportMail(mail:Mail){
 const p=mail.payload,copy=supportCopy[p.language]||supportCopy.en,staff=mail.kind==='staff'
 const title=staff?`[WELMES inquiry] ${p.number}`:mail.kind==='reply'?(supportReplyNotice[p.language]||supportReplyNotice.en):copy.saved
 const label=staff?'Open buyer support inbox':copy.history
 const link=site+(staff?'/admin?tab=support':p.link)
 return {to:staff?adminEmail:p.email,subject:`${title} · ${p.number}`,html:`<!doctype html><html lang="${escape(staff?'en':p.language)}"><body style="margin:0;background:#FAFAF8;color:#171717;font-family:Arial,sans-serif"><table role="presentation" style="width:100%;max-width:600px;margin:0 auto;padding:40px 24px"><tr><td><p style="font-family:Georgia,serif;font-size:28px;letter-spacing:8px;margin:0 0 32px">WELMES</p><div style="background:#fff;border:1px solid #e5e5e5;padding:32px"><h1 style="font-size:22px;line-height:1.5;margin:0 0 16px">${escape(title)}</h1><p style="font-size:14px;line-height:1.8">${escape(staff?p.email:copy.ref)} · ${escape(p.number)}</p><p style="margin:28px 0"><a href="${escape(link)}" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;padding:14px 24px;border-radius:2px;font-size:14px">${escape(label)}</a></p><p style="font-size:12px;color:#666;line-height:1.8">${escape(staff?'A buyer inquiry is waiting for your response.':copy.availability)}</p></div><p style="font-size:12px;color:#666;margin-top:24px"><a style="color:#666" href="mailto:${escape(replyTo)}">${escape(replyTo)}</a><br>+81 70-2301-0090</p></td></tr></table></body></html>`}
}
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response('Method not allowed',{status:405})
 if(!secret||req.headers.get('Authorization')!==`Bearer ${secret}`)return new Response('Unauthorized',{status:401})
 if(!resend||!from||!adminEmail)return Response.json({error:'Mail configuration unavailable'},{status:503})
 const sb=createClient(url,key),claimed=await sb.rpc('claim_buyer_support_mail',{p_limit:10})
 if(claimed.error)return Response.json({error:'Queue unavailable'},{status:503})
 const outcomes=await Promise.all(((claimed.data||[]) as Mail[]).map(async mail=>{
  try{
   const message=renderSupportMail(mail)
   const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resend}`,'Content-Type':'application/json','Idempotency-Key':`welmes-support-${mail.id}`},body:JSON.stringify({from,reply_to:replyTo,...message}),signal:AbortSignal.timeout(15000)})
   if(!r.ok)throw new Error(`Provider HTTP ${r.status}`)
   const result=await sb.from('buyer_support_mail').update({status:'sent',sent_at:new Date().toISOString(),locked_at:null,last_error:null}).eq('id',mail.id).eq('status','processing').eq('attempts',mail.attempts)
   if(result.error)throw new Error('Delivery persistence failed')
   return {id:mail.id,sent:true}
  }catch(error){
   const result=await sb.from('buyer_support_mail').update({status:'failed',locked_at:null,last_error:String(error).slice(0,300),available_at:new Date(Date.now()+Math.min(3600,30*2**mail.attempts)*1000).toISOString()}).eq('id',mail.id).eq('status','processing').eq('attempts',mail.attempts)
   return {id:mail.id,sent:false,persisted:!result.error}
  }
 }))
 // Remove expired unattached uploads, never conversation attachments. Bounded cleanup avoids long cron runs.
 const expired=await sb.rpc('expire_buyer_support_files')
 if(expired.data?.length){const ids=expired.data.map((f:{id:string})=>f.id);const removed=await sb.storage.from('buyer-support').remove(ids);if(!removed.error)await sb.from('buyer_support_files').delete().in('id',ids).eq('expired',true).is('room_id',null)}
 await sb.from('buyer_support_continuations').delete().lt('expires',new Date().toISOString())
 await sb.from('buyer_support_rate').delete().lt('expires',new Date(Date.now()-86400000).toISOString())
 return Response.json({claimed:outcomes.length,outcomes})
})
