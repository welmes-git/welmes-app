import { inquiryPack } from './inquiry-pack.mjs';
import {createClient} from '@supabase/supabase-js';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {issueInquiryReceipt,inquiryConversion} from './inquiry-conversion.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const fault=(status,code)=>Object.assign(new Error(code),{status});
const langs=['en','ja','ko','zh','zh-TW','es','fr','de','vi','th','id','fil','ru'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validAttachment(bytes,type){return type==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255||type==='application/pdf'&&bytes.subarray(0,5).toString()==='%PDF-';}
export async function buyerSupport(req,env=process.env,{db:injectedDb,userClient:injectedUserClient}={}){
 let cookieHeader;
 const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store',...(cookieHeader?{'Set-Cookie':cookieHeader}:{})}});
 try{
  if(!['GET','POST'].includes(req.method))throw fault(405,'method');
  const origins=(env.SUPPORT_ALLOWED_ORIGINS||'https://www.welmes.business,https://welmes.business').split(',');
  // No dynamic Host trust: only configured first-party origins may mutate cookie-backed state.
  if(req.method==='POST'&&!origins.includes(req.headers.get('origin')))throw fault(403,'origin');
  if(req.headers.get('sec-fetch-site')==='cross-site')throw fault(403,'origin');
  const sbUrl=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;
  if(!sbUrl||!key)throw fault(503,'unavailable');
  const db=injectedDb||createClient(sbUrl,key,{auth:{persistSession:false,autoRefreshToken:false}});
  let cookie=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-welmes_support=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!cookie){cookie=randomBytes(32).toString('hex');cookieHeader=`__Host-welmes_support=${cookie}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000`;}
  const guest=hash(cookie),authorization=req.headers.get('authorization');let actor={};let userClient;
  if(authorization){
   if(!authorization.startsWith('Bearer '))throw fault(401,'unauthorized');
   const {data,error}=await db.auth.getUser(authorization.slice(7));if(error||!data.user)throw fault(401,'unauthorized');
   const member=await db.from('members').select('id,company_name,is_admin').eq('auth_id',data.user.id).maybeSingle();if(member.error)throw fault(503,'unavailable');
   actor={id:data.user.id,email:data.user.email||'',verified:!!data.user.email_confirmed_at,name:member.data?.company_name||data.user.email,admin:!!member.data?.is_admin};
   userClient=injectedUserClient||createClient(sbUrl,env.VITE_SUPABASE_ANON_KEY||env.SUPABASE_ANON_KEY||key,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  }
  const rpc=async body=>{const {data,error}=await db.rpc('buyer_support_api',{p_actor:actor,p_guest:guest,p_body:body});if(error){const code=['forbidden','unauthorized','not_found','expired','deleted','state_conflict','idempotency_conflict','trash_required','dispatch_inflight','retry_unsafe','confirmation','invalid','file_limit','file_owner'].find(c=>error.message===c);throw fault(code==='forbidden'?403:code==='unauthorized'?401:code==='not_found'||code==='expired'?404:code==='deleted'?410:['state_conflict','idempotency_conflict','trash_required','dispatch_inflight','retry_unsafe'].includes(code)?409:code?400:503,code||'unavailable');}return data;};
  const limit=async(key,max,seconds)=>{const result=await db.rpc('buyer_support_limit',{p_key:key,p_max:max,p_seconds:seconds});if(result.error)throw fault(503,'unavailable');if(!result.data)throw fault(429,'rate_limit');};
  const url=new URL(req.url);
  await limit('read:'+guest,120,60);
  if(req.method==='GET'){
   const admin=url.searchParams.get('admin')==='1';if(admin&&!actor.admin)throw fault(403,'forbidden');
   if(url.searchParams.has('file')){
    const id=url.searchParams.get('file');if(!uuid.test(id))throw fault(400,'invalid');
    const file=await rpc({action:'file',id,admin,trash:url.searchParams.get('view')==='trash'||url.searchParams.get('trash')==='1'});
    const signed=await db.storage.from('buyer-support').createSignedUrl(file.id,60,{download:file.name});if(signed.error)throw fault(503,'unavailable');
    return json({url:signed.data.signedUrl});
   }
   const thread=url.searchParams.get('thread'),before=url.searchParams.get('before'),after=url.searchParams.get('after'),cursor=url.searchParams.get('cursor');
   if([thread,before,after,cursor].some(id=>id&&!uuid.test(id))||before&&after)throw fault(400,'invalid');
   const view=url.searchParams.get('view')||(url.searchParams.get('trash')==='1'?'trash':'active');if(view!=='active'&&!admin)throw fault(403,'forbidden');
   const limit=Number(url.searchParams.get('limit')||50);if(!Number.isInteger(limit)||limit<1||limit>100)throw fault(400,'invalid');
   return json(await rpc({action:'snapshot',roomId:thread,before,after,cursor,admin,view,limit,filter:url.searchParams.get('filter')||'all',search:url.searchParams.get('search')||'',sort:url.searchParams.get('sort')||'recent'}));
  }
  if(Number(req.headers.get('content-length')||0)>65536)throw fault(413,'too_large');
  const raw=await req.text();if(Buffer.byteLength(raw)>65536)throw fault(413,'too_large');
  let body;try{body=JSON.parse(raw);}catch{throw fault(400,'invalid');}if(!body||typeof body!=='object'||Array.isArray(body))throw fault(400,'invalid');
  await limit('write:'+(actor.id||guest),30,60);
  // Vercel overwrites this header with the originating client IP; never trust arbitrary X-Forwarded-For chains.
  const ip=req.headers.get('x-vercel-forwarded-for')||'unknown';
  await limit('ip-write:'+hash(ip),120,60);
  if(body.roomId&&!uuid.test(body.roomId))throw fault(400,'invalid');
  if(body.action==='resume'){if(!/^[a-f0-9]{64}$/.test(body.token||''))throw fault(400,'invalid');return json(await rpc({action:'resume',tokenHash:hash(body.token)}));}
  if(['upload_prepare','upload_complete','discard'].includes(body.action)){
   const bucket=db.storage.from('buyer-support');
   if(body.action==='upload_prepare'){
    if(!Number.isSafeInteger(body.size)||body.size<1||body.size>10485760)throw fault(413,'too_large');
    if(!['image/jpeg','image/png','application/pdf'].includes(body.type))throw fault(415,'file_type');
    await limit('upload:'+hash(ip),50,3600);
    const id=randomUUID(),file={id,name:text(body.name,120).replace(/[\\/\r\n]/g,'_')||'attachment',type:body.type,size:body.size};
    await rpc({action:'upload_prepare',id,file});
    const signed=await bucket.createSignedUploadUrl(id,{upsert:false});if(signed.error)throw fault(503,'unavailable');
    return json({...file,token:signed.data.token,path:signed.data.path});
   }
   if(!uuid.test(body.id||''))throw fault(400,'invalid');
   // File ownership is checked before fetching bytes; complete only after magic/type/size verification.
   if(body.action==='discard'){await rpc({action:'discard',id:body.id});await bucket.remove([body.id]);return json({ok:true});}
   // Pending-file read permits verification but does not mark it ready prematurely.
   const file=await rpc({action:'file_pending',id:body.id});
   const download=await bucket.download(file.id);if(download.error)throw fault(400,'upload');
   const bytes=Buffer.from(await download.data.arrayBuffer());
   if(bytes.length!==file.size||!validAttachment(bytes,file.type)){await rpc({action:'discard',id:file.id});await bucket.remove([file.id]);throw fault(415,'file_type');}
   await rpc({action:'upload_complete',id:file.id});return json({id:file.id,name:file.name});
  }
  if(['manage','presence','note','quote','archive','unarchive','trash','restore','purge','mail_retry'].includes(body.action)||body.role==='admin'){if(!actor.admin)throw fault(403,'forbidden');}
  if(body.requestKey&&!uuid.test(body.requestKey)||body.messageId&&!uuid.test(body.messageId)||body.mailId&&!uuid.test(body.mailId)||body.assignee&&!uuid.test(body.assignee))throw fault(400,'invalid');
  if(body.expectedRevision!==undefined&&(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0))throw fault(400,'invalid');
  if(body.action==='note'){body.content=text(body.content,2000);if(!body.content)throw fault(400,'invalid');}
  if(body.action==='quote'&&(!Number.isFinite(body.amount)||body.amount<=0||body.amount>1e12||!['JPY','USD','EUR'].includes(body.currency)))throw fault(400,'invalid');
  if(body.action==='send'){
   body.content=text(body.content,6000);if(!body.content||!/^[a-zA-Z0-9-]{20,80}$/.test(body.key||''))throw fault(400,'invalid');
   if(!body.roomId){
    await limit('new:'+hash(ip),12,3600);
    body.email=actor.email||text(body.email,254);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))throw fault(400,'email');
    body.name=actor.name||text(body.name,100)||body.email;body.language=langs.includes(body.language)?body.language:'en';body.topic=['quote','stock','shipping','order','membership','other'].includes(body.topic)?body.topic:'other';
    const context=body.context&&typeof body.context==='object'?body.context:{};
    let orderId=null;if(context.orderId){if(!actor.id||typeof context.orderId!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(context.orderId))throw fault(403,'forbidden');const check=await userClient.from('orders').select('id').eq('id',context.orderId).maybeSingle();if(check.error||!check.data)throw fault(403,'forbidden');orderId=check.data.id;}
    body.context={orderId,country:text(context.country,100),deadline:text(context.deadline,100),items:Array.isArray(context.items)?context.items.slice(0,50).filter(i=>i&&Number.isSafeInteger(i.id)&&(i.id>0||i.id<0&&/^\d{8,14}$/.test(i.jan||''))).map(i=>({id:i.id,label:text(i.label,200),brand:text(i.brand,120),variant:text(i.variant,120),...inquiryPack(i),jan:/^\d{8,14}$/.test(i.jan||'')?i.jan:undefined,quantity:Number.isFinite(i.quantity)&&i.quantity>0?Math.min(1000000,Math.floor(i.quantity)):undefined})):[]};
   }
   if(body.files&&!Array.isArray(body.files)||body.files?.length>5||body.files?.some(id=>!uuid.test(id)))throw fault(400,'invalid');
   body.role=body.role==='admin'?'admin':'member';
   const secret=randomBytes(32).toString('hex');body.tokenHash=hash(secret);body.link=`/support#resume=${secret}`;
  }
  const allowed=['send','presence','manage','note','quote','archive','unarchive','trash','restore','purge','read','mail_retry'];if(!allowed.includes(body.action))throw fault(400,'invalid');
  // Never let a caller supply the server-only staff-view switch or continuation hashes.
  delete body.admin;
  const result=await rpc(body);
  let analyticsReceipt=body.action==='send' && !body.roomId && body.role==='member' && !actor.admin
    ? issueInquiryReceipt(result?.roomId,actor.id || guest,key) : undefined;
  if(analyticsReceipt){const registered=await db.rpc('buyer_support_register_conversion',{p_room:result.roomId,p_key:inquiryConversion(analyticsReceipt,actor.id||guest,key)});if(registered.error||registered.data===false)analyticsReceipt=undefined;}
  return json(analyticsReceipt?{...result,analyticsReceipt}:result);
 }catch(error){return json({error:error.status?error.message:'unavailable'},error.status||500);}
}
