import http from 'node:http';
import { createServer } from 'vite';
import { randomUUID } from 'node:crypto';
import { lifetimeDatabase, lifetimeIds } from './lifetime-affiliate-database.mjs';
import { handleAffiliateClickRequest } from '../../server/affiliate-click.mjs';
import { handleAffiliateSignupRequest } from '../../server/affiliate-signup.mjs';
import orderHandler from '../../api/affiliate-order.ts';
import ssrHandler from '../../api/ssr.ts';

// Supabase Auth delivery is simulated; every commerce/referral RPC and RLS read
// runs the checked-in SQL. This server is loopback-only and never sends mail.
export async function lifetimeBrowserServer() {
 if(process.env.WELMES_TEST_MODE!=='1')throw Error('SAFE_TEST_RUNNER_REQUIRED');
 const f=await lifetimeDatabase();const {db,as}=f;
 const base='http://127.0.0.1:4295',api='http://127.0.0.1:4296';
 const old={};const values={SUPABASE_URL:api,VITE_SUPABASE_URL:api,SUPABASE_ANON_KEY:'fixture-anon',VITE_SUPABASE_ANON_KEY:'fixture-anon',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',AFFILIATE_COOKIE_SECRET:'Synthetic-lifetime-browser-cookie-secret-only',VITE_PAYPAL_CLIENT_ID:'',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'};
 for(const [k,v] of Object.entries(values)){old[k]=process.env[k];process.env[k]=v;}
 let pending=Promise.resolve();const run=work=>{const p=pending.then(work);pending=p.catch(()=>{});return p;};
 const users=new Map();let suppressedMail=0;
 const tokens=new Map();
 const tokenFor=uid=>{if(!tokens.has(uid))tokens.set(uid,`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.fixture`);return tokens.get(uid);};
 const userFor=async uid=>{
  await db.exec('reset role');const row=(await db.query('select * from auth.users where id=$1',[uid])).rows[0];
  return row?{id:row.id,email:row.email,user_metadata:row.raw_user_meta_data||{},email_confirmed_at:row.email_confirmed_at,aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'}}:null;
 };
 for(const uid of Object.values(lifetimeIds))if(!users.has(uid))users.set(uid,await userFor(uid));
 const identity=header=>{const token=(header||'').replace(/^Bearer /i,'');for(const uid of users.keys())if(token===tokenFor(uid))return uid;return null;};
 const session=async uid=>({access_token:tokenFor(uid),refresh_token:'fixture-refresh',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user:await userFor(uid)});
 const respond=(res,status,value)=>{res.writeHead(status,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'authorization,apikey,content-type,x-client-info,prefer,range','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','cache-control':'no-store'});res.end(JSON.stringify(value));};
 const server=http.createServer(async(req,res)=>{
  if(req.method==='OPTIONS')return respond(res,200,{});
  const chunks=[];for await(const part of req)chunks.push(part);const raw=Buffer.concat(chunks).toString();let body={};try{if(raw)body=JSON.parse(raw);}catch{return respond(res,400,{});}
  const url=new URL(req.url,api);const uid=identity(req.headers.authorization);
  try{
   const result=await run(async()=>{
    if(url.pathname==='/auth/v1/signup'){
     const id=randomUUID();await db.exec('reset role');await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[id,body.email,JSON.stringify(body.data||{})]);
     const user=await userFor(id);users.set(id,user);return user;
    }
    if(url.pathname==='/auth/v1/user')return uid?userFor(uid):null;
    if(url.pathname.startsWith('/auth/'))return {};
    if(url.pathname.startsWith('/functions/')){suppressedMail++;return {suppressed:true};}
    const role=req.headers.authorization==='Bearer fixture-service'?'service_role':uid?'authenticated':'anon';
    await as(uid,role);
    if(url.pathname.startsWith('/rest/v1/rpc/')){
     const name=url.pathname.split('/').at(-1);if(!/^[a-z_]+$/.test(name))throw Error('RPC_NOT_ALLOWED');
     const keys=Object.keys(body);if(keys.some(k=>!/^p_[a-z_]+$/.test(k)))throw Error('INVALID_RPC_ARGUMENT');
     const args=Object.values(body).map(v=>typeof v==='object'&&v!==null&&!Array.isArray(v)?JSON.stringify(v):typeof v==='string'&&/^\\x[a-f0-9]+$/.test(v)?Buffer.from(v.slice(2),'hex'):v);
     return (await db.query(`select public.${name}(${keys.map((k,i)=>k+'=> $'+(i+1)).join(',')}) result`,args)).rows[0].result;
    }
    const table=url.pathname.split('/').at(-1);
    if(!['members','orders','order_items','affiliate_accounts','affiliate_applications','affiliate_links','cart_items','notifications','member_wishlist','products'].includes(table))return [];
    const conditions=[];const args=[];
    for(const [k,v] of url.searchParams){if(['select','order','limit','offset'].includes(k))continue;if(!/^[a-z_]+$/.test(k)||!v.startsWith('eq.'))continue;args.push(v.slice(3));conditions.push(`${k}=$${args.length}`);}
    const where=conditions.length?' where '+conditions.join(' and '):'';
    if(req.method==='DELETE'&&table==='cart_items'){await db.query('delete from public.cart_items'+where,args);return [];}
    const rows=(await db.query('select * from public.'+table+where+' limit 100',args)).rows;
    if(table==='orders')for(const row of rows)row.order_items=(await db.query('select * from public.order_items where order_id=$1',[row.id])).rows;
    return req.headers.accept?.includes('vnd.pgrst.object')?(rows[0]||null):rows;
   });respond(res,200,result);
  }catch(e){respond(res,400,{code:e.code||'TEST_SQL_ERROR',message:e.message,details:e.where||''});}
 });await new Promise(resolve=>server.listen(4296,'127.0.0.1',resolve));
 const handlers={'/api/affiliate-click':handleAffiliateClickRequest,'/api/affiliate-signup':handleAffiliateSignupRequest,'/api/affiliate-order':orderHandler};
 const vite=await createServer({root:process.cwd(),define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(api),'import.meta.env.VITE_SUPABASE_ANON_KEY':JSON.stringify('fixture-anon')},server:{host:'127.0.0.1',port:4295,strictPort:true},plugins:[{name:'lifetime-test-api',enforce:'pre',configureServer(v){v.middlewares.use(async(req,res,next)=>{
  const url=new URL(req.url,base);const handler=handlers[url.pathname]||(/^\/r\/[A-Za-z0-9_-]+$/.test(url.pathname)?ssrHandler:null);
  if(!handler){if(url.pathname.startsWith('/api/'))return respond(res,200,{enabled:false});return next();}
  try{const chunks=[];for await(const c of req)chunks.push(c);const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});const response=await handler(request);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());}
  catch(e){res.writeHead(500);res.end(e.message);}
 });}}]});await vite.listen();
 return {f,base,api,run,tokenFor,session,users,
  async confirm(email){return run(async()=>{await db.exec('reset role');const uid=(await db.query('select id from auth.users where email=$1',[email])).rows[0].id;await db.query('update auth.users set email_confirmed_at=now() where id=$1',[uid]);users.set(uid,await userFor(uid));return uid;});},
  async close(){await vite.close();await new Promise(r=>server.close(r));await db.close();for(const k of Object.keys(values)){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}},
  get suppressedMail(){return suppressedMail;},
 };
}
