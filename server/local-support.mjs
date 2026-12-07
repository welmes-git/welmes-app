import { inquiryPack } from './inquiry-pack.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const hash = value => createHash('sha256').update(value).digest('hex');
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const fault = (status, code) => Object.assign(new Error(code), { status });
const languages = ['en','ja','ko','zh','zh-TW','es','fr','de','vi','th','id','fil','ru'];
const topics = ['quote','stock','shipping','order','membership','other'];
const statuses = ['unassigned','welmes','buyer','resolved'];
const now = () => new Date().toISOString();

/** Local-only durable inbox. Never mount this middleware on a public/production server. */
export function createLocalSupport({ root, env = {}, resolveActor } = {}) {
  const dir = path.resolve(root || process.cwd(), '.local-support');
  const dbFile = path.join(dir, 'inbox.json');
  const limits = new Map();
  let queue = Promise.resolve();
  const authenticate = resolveActor || (async req => {
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    if (!token) return null;
    const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) throw fault(503, 'unavailable');
    const client = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
    const {data,error} = await client.auth.getUser(token);
    if (error || !data.user) throw fault(401, 'unauthorized');
    const member = await client.from('members').select('id,company_name,is_admin').eq('auth_id', data.user.id).maybeSingle();
    if (member.error) throw fault(503, 'unavailable');
    return { id:data.user.id, memberId:member.data?.id, email:data.user.email || '', verified:!!data.user.email_confirmed_at, name:member.data?.company_name || data.user.email, admin:!!member.data?.is_admin, client };
  });
  const transaction = work => {
    const promise = queue.then(async () => {
      await fs.mkdir(dir, { recursive:true, mode:0o700 });
      let data;
      try { data=JSON.parse(await fs.readFile(dbFile,'utf8')); }
      catch(e) { if(e.code!=='ENOENT')throw e; data={rooms:[],messages:[],files:[],outbox:[],events:[],audit:[],presence:{}}; }
      data.nextSequence ||= Math.max(0,...data.messages.map(m=>m.sequence || 0))+1;
      for(const message of data.messages)if(!message.sequence)message.sequence=data.nextSequence++;
      for(const room of data.rooms){
        room.revision ??= 1;
        for(const [role,key,unread] of [['member','readAdminSeq','unreadAdmin'],['admin','readBuyerSeq','unreadBuyer']]){
          const incoming=data.messages.filter(m=>m.roomId===room.id && m.role===role).sort((a,b)=>b.sequence-a.sequence);
          room[key] ??= incoming[room[unread] || 0]?.sequence || 0;
          room[unread]=incoming.filter(m=>m.sequence>room[key]).length;
        }
      }
      const result = await work(data);
      const temp=dbFile+'.tmp'; await fs.writeFile(temp,JSON.stringify(data),{mode:0o600}); await fs.rename(temp,dbFile);
      // Commit access revocation before touching bytes. Persist cleanup intent across crashes.
      const pending=data.fileDeletes || [], remaining=[];
      for(const id of pending){try{await fs.unlink(path.join(dir,id));}catch(error){if(error.code!=='ENOENT')remaining.push(id);}}
      if(pending.length!==remaining.length){data.fileDeletes=remaining;await fs.writeFile(temp,JSON.stringify(data),{mode:0o600});await fs.rename(temp,dbFile);}
      for(const job of data.deletions || [])if(!(data.fileDeletes || []).some(id=>job.files.includes(id))){job.status='complete';job.pending_files=0;}
      if(data.deletions?.length){await fs.writeFile(temp,JSON.stringify(data),{mode:0o600});await fs.rename(temp,dbFile);}
      return result;
    });
    queue=promise.catch(()=>{}); return promise;
  };
  function rate(key, max, windowMs=60000) {
    const stamp=Date.now(), entry=limits.get(key) || {count:0,until:stamp+windowMs};
    if(entry.until<=stamp){entry.count=0;entry.until=stamp+windowMs;}
    if(++entry.count>max)throw fault(429,'rate_limit');limits.set(key,entry);
    if(limits.size>2000)for(const [k,v]of limits)if(v.until<stamp)limits.delete(k);
  }
  const owned=(room,actor,guest)=>room.memberId ? !!actor && room.memberId===actor.id : room.guest===guest;
  const fileOwned=(file,actor,guest)=>file.memberId ? actor?.id===file.memberId : file.guest===guest;
  const roomSummary=(room,admin)=>admin?{...room,guest:undefined,continuation:undefined}:Object.fromEntries(Object.entries(room).filter(([key])=>['id','number','name','email','language','topic','context','status','createdAt','updatedAt','lastMessage','unreadBuyer','firstReplyAt'].includes(key)));
  function notification(data,room,kind) {
    const secret=randomBytes(32).toString('hex');
    room.continuation={hash:hash(secret),expires:Date.now()+7*86400000};
    data.outbox.push({id:randomUUID(),roomId:room.id,number:room.number,email:room.email,kind,createdAt:now(),status:'preview',link:`/support#resume=${secret}`,language:room.language});
    data.outbox=data.outbox.slice(-500);
  }
  const response=(res,status,value)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','private, no-store');res.end(JSON.stringify(value));};
  return async (req,res,next) => {
    const url=new URL(req.url || '/',`http://${req.headers.host || 'localhost'}`);
    if(url.pathname!=='/api/local-support')return next?.();
    try {
      if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket?.remoteAddress))throw fault(403,'local_only');
      if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw fault(403,'local_only');
      if(req.method!=='GET' && req.headers.origin!==url.origin)throw fault(403,'origin');
      let cookie=req.headers.cookie?.match(/(?:^|;\s*)welmes_support_local=([a-f0-9]{64})(?:;|$)/)?.[1];
      if(!cookie){cookie=randomBytes(32).toString('hex');res.setHeader('Set-Cookie',`welmes_support_local=${cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000`);}
      const guest=hash(cookie),actor=await authenticate(req);
      if(req.method==='GET') {
        const result=await transaction(async data=>{
          if(actor?.verified)for(const room of data.rooms)if(!room.memberId && room.guest===guest && room.email.toLowerCase()===actor.email.toLowerCase())room.memberId=actor.id;
          const admin=url.searchParams.get('admin')==='1';
          if(admin && !actor?.admin)throw fault(403,'forbidden');
        if(actor?.admin){data.staff ||= {};data.staff[actor.id]=actor.name;data.purgeAdmin ||= actor.id;}
          const view=url.searchParams.get('view') || (url.searchParams.get('trash')==='1'?'trash':'active'),trash=view==='trash';if(view!=='active' && !admin)throw fault(403,'forbidden');
          const active=data.rooms.filter(room=>!room.deletedAt);
          const filter=url.searchParams.get('filter') || 'all',search=(url.searchParams.get('search') || '').trim().toLowerCase(),sort=url.searchParams.get('sort') || 'recent';
          const sortAt=room=>sort==='oldest'?(room.lastBuyerAt || room.createdAt):room.updatedAt;
          const ordered=data.rooms.filter(room=>(admin?(trash?!!room.deletedAt:!room.deletedAt && (view==='archive'?!!room.archivedAt:!room.archivedAt)):!room.deletedAt && owned(room,actor,guest)))
            .filter(room=>!admin || ((filter==='all' || filter==='mine' && room.assignee===actor.id || filter==='unassigned' && !room.assignee && room.status!=='resolved' || filter==='unread' && room.unreadAdmin>0 || filter==='overdue' && ['unassigned','welmes'].includes(room.status) && Date.now()-Date.parse(room.lastBuyerAt || room.createdAt)>86400000 || room.status===filter) && `${room.name} ${room.email} ${room.number}`.toLowerCase().includes(search)))
            .sort((a,b)=>(sort==='oldest'?1:-1)*sortAt(a).localeCompare(sortAt(b)) || (sort==='oldest'?1:-1)*a.id.localeCompare(b.id));
          const cursor=url.searchParams.get('cursor'),offset=cursor?ordered.findIndex(r=>r.id===cursor)+1:0,limit=Math.min(100,Math.max(1,Number(url.searchParams.get('limit')||50)));
          const rooms=ordered.slice(offset,offset+limit),nextCursor=offset+limit<ordered.length?rooms.at(-1)?.id:null;
          const id=url.searchParams.get('thread'),room=id?data.rooms.find(room=>room.id===id):null;
          if(id && (!room || !admin && !owned(room,actor,guest)))throw fault(404,'not_found');
          if(room?.deletedAt && !(admin && trash))throw fault(410,'deleted');
          if(room && admin && !room.deletedAt && trash)throw fault(409,'view_changed');
          if(url.searchParams.get('file')) {
            const file=data.files.find(f=>f.id===url.searchParams.get('file'));
            const fileRoom=data.rooms.find(r=>r.id===file?.roomId);
            if(!file || !(admin || (fileRoom?owned(fileRoom,actor,guest):file.memberId?actor?.id===file.memberId:file.guest===guest)))throw fault(404,'not_found');
            if(fileRoom?.deletedAt && !(admin && trash))throw fault(410,'deleted');
            return {file,bytes:await fs.readFile(path.join(dir,file.id))};
          }
          const online=Object.values(data.presence).some(p=>p.accepting && Date.now()-p.heartbeat<75000);
          if(room && !rooms.some(item=>item.id===room.id))rooms.push(room);
          const all=room?data.messages.filter(m=>m.roomId===room.id):[];
          const before=url.searchParams.get('before'),after=url.searchParams.get('after');const end=before?all.findIndex(m=>m.id===before):all.length,start=after?all.findIndex(m=>m.id===after)+1:Math.max(0,end-50);if(end<0 || after && start===0)throw fault(400,'invalid');
          const messages=all.slice(start,after?start+50:end).map(({owner,key,...message})=>message);
          const delays=active.filter(r=>r.firstReplyAt).map(r=>Math.max(0,Date.parse(r.firstReplyAt)-Date.parse(r.createdAt))).sort((a,b)=>a-b);
          return {rooms:rooms.map(room=>roomSummary(room,admin)),messages,hasOlder:!after && end>50,hasNewer:!!after && start+50<all.length,online,total:ordered.length,nextCursor,
            ...(admin?{capabilities:{operations:true,canPurge:actor.id===data.purgeAdmin || !data.purgeAdmin},staff:Object.entries(data.staff || {}).map(([id,name])=>({id,name})),deletions:(data.deletions || []).map(({files,...job})=>job),outbox:data.outbox.slice(-30).map(({link,...item})=>({...item,link})),audit:data.audit.filter(event=>event.roomId===room?.id).slice(-50).map(event=>({actor_id:event.actorId || event.actor,action:({trashed:'trash',restored:'restore'})[event.action] || event.action,created_at:event.createdAt})),metrics:{unread:active.filter(room=>room.status!=='resolved' && room.unreadAdmin>0).length,trashed:data.rooms.length-active.length,inquiries:active.length,unassigned:active.filter(r=>r.status==='unassigned').length,overdue:active.filter(r=>r.status!=='resolved' && !r.firstReplyAt && Date.now()-Date.parse(r.createdAt)>86400000).length,archived:active.filter(r=>r.archivedAt).length,followupOverdue:active.filter(r=>r.firstReplyAt && ['unassigned','welmes'].includes(r.status) && Date.now()-Date.parse(r.lastBuyerAt || r.createdAt)>86400000).length,awaitingFirstReply:active.filter(r=>!r.firstReplyAt).length,quotes:active.reduce((n,r)=>n+(r.quotes?.length||0),0),firstReplyMedianMinutes:delays.length?Math.round(delays[Math.floor((delays.length-1)*0.5)]/60000):null,firstReplyP90Minutes:delays.length?Math.round(delays[Math.ceil((delays.length-1)*0.9)]/60000):null,byLanguage:Object.fromEntries(languages.map(language=>[language,active.filter(r=>r.language===language).length]))}}:{})};
        });
        if(result.bytes){res.setHeader('Content-Type',result.file.type);res.setHeader('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(result.file.name)}`);res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','private, no-store');res.end(result.bytes);return;}
        return response(res,200,result);
      }
      if(req.method!=='POST')throw fault(405,'method');
      const max=15*1024*1024;let size=0,chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>max)throw fault(413,'too_large');chunks.push(chunk);}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{throw fault(400,'invalid');}
      rate(actor?.id || guest,20);
      const result=await transaction(async data=>{
        if(body.action==='resume') {
          const room=data.rooms.find(r=>!r.deletedAt && r.continuation?.hash===hash(text(body.token,64)) && r.continuation.expires>Date.now());
          if(!room)throw fault(404,'expired');if(room.memberId && room.memberId!==actor?.id)throw fault(401,'unauthorized');room.guest=guest;room.continuation=null;return {id:room.id};
        }
        if(body.action==='discard') {const file=data.files.find(f=>f.id===body.id && !f.roomId && (f.memberId?actor?.id===f.memberId:f.guest===guest));if(!file)throw fault(404,'not_found');data.fileDeletes=[...new Set([...(data.fileDeletes || []),file.id])];data.files=data.files.filter(f=>f.id!==file.id);return {ok:true};}
        if(body.action==='upload') {
          const bytes=Buffer.from(text(body.bytes,14*1024*1024),'base64'),type=text(body.type,50);
          if(!bytes.length || bytes.length>10*1024*1024)throw fault(413,'too_large');
          const allowed=type==='image/png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || type==='image/jpeg' && bytes[0]===255 && bytes[1]===216 && bytes[2]===255 || type==='application/pdf' && bytes.subarray(0,5).toString()==='%PDF-';
          if(!allowed)throw fault(415,'file_type');
          const duplicate=data.files.find(f=>fileOwned(f,actor,guest) && !f.roomId && f.hash===hash(bytes) && f.name===text(body.name,120));if(duplicate)return {id:duplicate.id,name:duplicate.name};
          if(data.files.filter(f=>fileOwned(f,actor,guest) && !f.roomId).length>=5)throw fault(400,'file_limit');
          const file={id:randomUUID(),hash:hash(bytes),name:text(body.name,120).replace(/[\\/\r\n]/g,'_'),type,size:bytes.length,guest,memberId:actor?.id,createdAt:now()};
          await fs.writeFile(path.join(dir,file.id),bytes,{mode:0o600});data.files.push(file);return {id:file.id,name:file.name};
        }
        const admin=['manage','presence','note','quote','trash','restore','purge','archive','unarchive','mail_retry'].includes(body.action) || body.role==='admin';
        if(admin && !actor?.admin)throw fault(403,'forbidden');
        if(actor?.admin){data.staff ||= {};data.staff[actor.id]=actor.name;data.purgeAdmin ||= actor.id;}
        const actionKey=body.requestKey?`${actor?.id}:${body.requestKey}`:null,actionHash=hash(JSON.stringify(body));
        if(actionKey && data.actions?.[actionKey]){if(data.actions[actionKey].hash!==actionHash)throw fault(409,'idempotency_conflict');return data.actions[actionKey].result;}

        if(body.action==='presence'){data.presence[actor.id]={accepting:body.accepting===true,heartbeat:Date.now()};return {ok:true};}
        let room=body.roomId?data.rooms.find(r=>r.id===body.roomId):null;
        if(body.action==='purge' && !room && data.audit.some(entry=>entry.roomId===body.roomId && entry.action==='purged'))return {ok:true};
        if(body.roomId && (!room || !admin && !owned(room,actor,guest)))throw fault(404,'not_found');
        if(body.expectedRevision!==undefined && room && room.revision!==body.expectedRevision)throw fault(409,'state_conflict');
        if(body.action==='read'){
          if(!room)throw fault(404,'not_found');if(room.deletedAt)throw fault(410,'deleted');
          const message=data.messages.find(m=>m.roomId===room.id && m.id===body.messageId);if(!message)throw fault(400,'invalid');
          const field=admin?'readAdminSeq':'readBuyerSeq';room[field]=Math.max(room[field] || 0,message.sequence);
          const unread=admin?'unreadAdmin':'unreadBuyer';room[unread]=data.messages.filter(m=>m.roomId===room.id && m.role===(admin?'member':'admin') && m.sequence>room[field]).length;return {ok:true};
        }
        if(['archive','unarchive','trash','restore','purge'].includes(body.action)) {
          if(!room)throw fault(404,'not_found');
          if(body.action==='archive' || body.action==='unarchive'){
            if(room.deletedAt || body.action==='archive' && room.status!=='resolved')throw fault(409,'state_conflict');
            if(body.action==='archive')room.archivedAt=now();else delete room.archivedAt;
            data.audit.push({id:randomUUID(),roomId:room.id,actorId:actor.id,action:body.action,createdAt:now()});
          }else if(body.action==='trash'){
            if(room.deletedAt)return {ok:true};
            if(!['spam','test','duplicate','other'].includes(body.reason))throw fault(400,'invalid');
            room.deletedAt=now();room.deletedBy=actor.name;room.deletedById=actor.id;room.deletedReason=body.reason;room.deletedDetail=text(body.detail,200);
            room.continuation=null;
            for(const mail of data.outbox)if(mail.roomId===room.id && ['preview','pending','failed'].includes(mail.status)){mail.status='cancelled';mail.link='';}
            data.audit.push({id:randomUUID(),roomId:room.id,number:room.number,actorId:actor.id,action:'trashed',reason:body.reason,createdAt:now()});
          }else if(body.action==='restore'){
            if(!room.deletedAt)return {ok:true};
            delete room.deletedAt;delete room.deletedBy;delete room.deletedById;delete room.deletedReason;delete room.deletedDetail;
            data.audit.push({id:randomUUID(),roomId:room.id,number:room.number,actorId:actor.id,action:'restored',createdAt:now()});
          }else{
            if(actor.id!==data.purgeAdmin)throw fault(403,'forbidden');
            if(!room.deletedAt)throw fault(409,'trash_required');
            if(body.confirmation!==room.number)throw fault(400,'confirmation');
            const messageIds=data.messages.filter(m=>m.roomId===room.id).map(m=>m.id);
            data.tombstones ||= [];data.tombstones.push(...(data.aliases || []).filter(a=>messageIds.includes(a.messageId)).map(a=>({owner:a.owner,key:a.key})));
            data.aliases=(data.aliases || []).filter(a=>!messageIds.includes(a.messageId));data.initialSubmissions=(data.initialSubmissions || []).filter(a=>!messageIds.includes(a.messageId));
            data.tombstones.push(...data.messages.filter(m=>m.roomId===room.id).map(m=>({owner:hash(m.owner),key:m.key})));
            const removed=data.files.filter(file=>file.roomId===room.id);
            data.deletions ||= [];data.deletions.push({id:randomUUID(),number:room.number,status:'pending',pending_files:removed.length,attempts:0,created_at:now(),files:removed.map(f=>f.id)});
            data.fileDeletes=[...new Set([...(data.fileDeletes || []),...removed.map(file=>file.id)])];
            data.files=data.files.filter(file=>file.roomId!==room.id);data.messages=data.messages.filter(message=>message.roomId!==room.id);
            data.outbox=data.outbox.filter(mail=>mail.roomId!==room.id);data.events=data.events.filter(event=>event.roomId!==room.id);data.rooms=data.rooms.filter(item=>item.id!==room.id);
            data.audit=data.audit.filter(entry=>entry.roomId!==room.id);
            data.audit.push({id:randomUUID(),roomId:room.id,number:room.number,actorId:actor.id,action:'purged',createdAt:now()});
          }
          room.revision++;
          if(actionKey){data.actions ||= {};data.actions[actionKey]={hash:actionHash,result:{ok:true}};}
          return {ok:true};
        }
        if(room?.deletedAt)throw fault(410,'deleted');
        if(room?.archivedAt && (['manage','note','quote'].includes(body.action) || body.action==='send' && admin))throw fault(409,'state_conflict');
        if(body.action==='manage') {
          if(!room || body.status && !statuses.includes(body.status))throw fault(400,'invalid');
          if(body.status){room.status=body.status;if(body.status==='unassigned'){delete room.assignee;delete room.assigneeName;}}
          if(body.assign || 'assignee' in body){const target=body.assign?actor.id:body.assignee;if(target && !data.staff?.[target])throw fault(400,'invalid');room.assignee=target || undefined;room.assigneeName=data.staff?.[target];}
          if(['unassigned','welmes'].includes(room.status))room.status=room.assignee?'welmes':'unassigned';
          room.revision++;if(room.status!=='resolved')delete room.archivedAt;
          if(actionKey){data.actions ||= {};data.actions[actionKey]={hash:actionHash,result:{ok:true}};}

          data.audit.push({id:randomUUID(),roomId:room.id,actor:actor.name,action:body.assign?'assigned':body.status,createdAt:now()});return {ok:true};
        }
        if(body.action==='note'){if(!room || !text(body.content,2000))throw fault(400,'invalid');room.notes??=[];room.notes.push({id:randomUUID(),content:text(body.content,2000),author:actor.name,createdAt:now()});room.revision++;if(actionKey){data.actions ||= {};data.actions[actionKey]={hash:actionHash,result:{ok:true}};}return {ok:true};}
        if(body.action==='quote') {
          if(!room || !Number.isFinite(body.amount) || body.amount<=0 || !['JPY','USD','EUR'].includes(body.currency))throw fault(400,'invalid');
          room.quotes??=[];room.quotes.push({id:randomUUID(),amount:body.amount,currency:body.currency,status:'draft',createdAt:now(),author:actor.name});room.revision++;if(actionKey){data.actions ||= {};data.actions[actionKey]={hash:actionHash,result:{ok:true}};}return {ok:true};
        }
        if(body.action!=='send' || !text(body.content,6000) || !/^[a-zA-Z0-9-]{20,80}$/.test(body.key || ''))throw fault(400,'invalid');
        const owner=admin?actor.id:actor?.id || guest;
        if(data.tombstones?.some(t=>t.owner===hash(owner) && t.key===body.key))throw fault(404,'not_found');
        const initialSignature=hash(JSON.stringify({content:text(body.content,6000),email:actor?.email || text(body.email,254),name:actor?.name || text(body.name,100),language:body.language || 'en',topic:body.topic || 'other',context:body.context || {},files:body.files || []}));
        const alias=data.aliases?.find(a=>a.owner===hash(owner) && a.key===body.key);
        const existing=data.messages.find(m=>m.key===body.key && m.owner===owner || m.id===alias?.messageId);
        if(existing){const previous=data.rooms.find(r=>r.id===existing.roomId);if(!previous || !admin && !owned(previous,actor,guest))throw fault(404,'not_found');if(previous.deletedAt)throw fault(410,'deleted');if(body.content!==existing.content || body.roomId && body.roomId!==existing.roomId || !body.roomId && data.initialSubmissions?.some(entry=>entry.messageId===existing.id && entry.signature!==initialSignature))throw fault(409,'idempotency_conflict');return {roomId:existing.roomId,message:existing};}
        const newInquiry=!room;
        if(newInquiry && !admin){
          const prior=data.initialSubmissions?.find(entry=>entry.owner===hash(owner) && entry.signature===initialSignature && Date.now()-Date.parse(entry.createdAt)<600000);
          const oldMessage=data.messages.find(m=>m.id===prior?.messageId),oldRoom=data.rooms.find(r=>r.id===oldMessage?.roomId);
          if(oldMessage && oldRoom && !oldRoom.deletedAt && owned(oldRoom,actor,guest)){data.aliases ||= [];data.aliases.push({owner:hash(owner),key:body.key,messageId:oldMessage.id});return {roomId:oldRoom.id,message:oldMessage};}
        }
        if(!room) {
          if(admin)throw fault(400,'invalid');rate(req.socket?.remoteAddress || 'local',8,3600000);
          const email=actor?.email || text(body.email,254);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw fault(400,'email');
          const raw=body.context || {}, items=Array.isArray(raw.items)?raw.items.slice(0,50).filter(item=>Number.isSafeInteger(item.id) && (item.id>0 || item.id<0 && /^\d{8,14}$/.test(item.jan || ''))).map(item=>({id:item.id,label:text(item.label,200),quantity:Number.isFinite(item.quantity) && item.quantity>0?Math.min(1000000,Math.floor(item.quantity)):undefined,brand:text(item.brand,120),variant:text(item.variant,120),...inquiryPack(item),jan:/^\d{8,14}$/.test(item.jan || '')?item.jan:undefined})):[];
          let orderId=null;if(raw.orderId){if(!actor)throw fault(403,'forbidden');const check=await actor.client.from('orders').select('id').eq('id',raw.orderId).maybeSingle();if(check.error || !check.data)throw fault(403,'forbidden');orderId=check.data.id;}
          room={id:randomUUID(),number:`W-${String(data.nextNumber || Math.max(0,...data.rooms.map(r=>Number(r.number.slice(2)) || 0),...data.audit.map(a=>Number(a.number?.slice(2)) || 0))+1).padStart(5,'0')}`,guest,memberId:actor?.id,email,name:actor?.name || text(body.name,100) || email,language:languages.includes(body.language)?body.language:'en',topic:topics.includes(body.topic)?body.topic:'other',context:{items,orderId,country:text(raw.country,100),deadline:text(raw.deadline,100)},status:'unassigned',createdAt:now(),updatedAt:now(),unreadAdmin:0,unreadBuyer:0};data.nextNumber=Number(room.number.slice(2))+1;data.rooms.push(room);notification(data,room,'receipt');
          data.events.push({type:'inquiry_saved',roomId:room.id,language:room.language,topic:room.topic,createdAt:now()});
        }
        const ids=Array.isArray(body.files)?[...new Set(body.files)].slice(0,5):[];
        const files=ids.map(id=>data.files.find(f=>f.id===id && fileOwned(f,actor,guest) && (!f.roomId || f.roomId===room.id)));
        if(files.some(f=>!f))throw fault(400,'file_owner');
        for(const file of files)file.roomId=room.id;
        const message={id:randomUUID(),sequence:data.nextSequence++,roomId:room.id,key:body.key,owner,content:text(body.content,6000),role:admin?'admin':'member',senderName:admin?actor.name:room.name,createdAt:now(),files:files.map(({id,name,type,size})=>({id,name,type,size}))};data.messages.push(message);
        if(newInquiry && !admin){data.initialSubmissions ||= [];data.initialSubmissions.push({owner:hash(owner),signature:initialSignature,messageId:message.id,createdAt:message.createdAt});}
        room.revision=(room.revision || 0)+1;delete room.archivedAt;
        room.updatedAt=message.createdAt;room.lastMessage=message.content;
        if(admin){room.unreadBuyer++;room.status='buyer';room.firstReplyAt??=message.createdAt;notification(data,room,'reply');}
        else{room.lastBuyerAt=message.createdAt;room.unreadAdmin++;room.status=room.assignee?'welmes':'unassigned';}
        return {roomId:room.id,message};
      });
      return response(res,200,result);
    }catch(error){return response(res,error.status || 500,{error:error.status?error.message:'unavailable'});}
  };
}
