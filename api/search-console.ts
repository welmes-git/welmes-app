import {createClient} from '@supabase/supabase-js';
import {timingSafeEqual} from 'node:crypto';
import {syncSearchConsole,safeSearchError} from '../server/search-console-sync.mjs';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function matches(a:string,b:string){return Boolean(a&&b)&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));}
export async function searchConsole(req:Request,env:NodeJS.ProcessEnv=process.env):Promise<Response>{
 if(!['GET','POST'].includes(req.method))return json({error:'METHOD_NOT_ALLOWED'},405);
 const url=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return json({error:'GSC_STORAGE_FAILED'},503);
 const token=req.headers.get('authorization')?.replace(/^Bearer /,'')||'';
 const requestUrl=new URL(req.url),cron=requestUrl.searchParams.get('cron')==='1';
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 if(cron){if(req.method!=='GET'||!matches(token,env.CRON_SECRET||''))return json({error:'UNAUTHORIZED'},401);}
 else {
  if(!token)return json({error:'UNAUTHORIZED'},401);
  const {data,error}=await db.auth.getUser(token);if(error||!data.user)return json({error:'UNAUTHORIZED'},401);
  const member=await db.from('members').select('is_admin').eq('auth_id',data.user.id).maybeSingle();
  if(member.error)return json({error:'GSC_STORAGE_FAILED'},503);if(!member.data?.is_admin)return json({error:'FORBIDDEN'},403);
  if(req.method==='POST'&&!((env.TRAFFIC_ALLOWED_ORIGINS||'https://www.welmes.business,https://welmes.business').split(',').includes(req.headers.get('origin')||'')))return json({error:'FORBIDDEN'},403);
 }
 const days=Number(requestUrl.searchParams.get('days')||30);if(![7,30,90].includes(days))return json({error:'INVALID_SEARCH_PERIOD'},400);
 const configured=Boolean(env.GSC_SERVICE_ACCOUNT_JSON);
 if(cron||req.method==='POST'){
  if(!configured)return json({error:'GSC_NOT_CONFIGURED'},503);
  try {
   const credentials=JSON.parse(env.GSC_SERVICE_ACCOUNT_JSON!);
   const results=[];for(const period of cron?[7,30,90]:[days]){const result=await syncSearchConsole(db,credentials,period);results.push({days:period,skipped:result.skipped});}
   if(!cron&&results[0].skipped)return json({error:'GSC_SYNC_COOLDOWN'},429);
   if(cron)return json({ok:true,results});
  }catch(error){return json({error:safeSearchError(error)},502);}
 }
 const result=await db.from('search_console_api_reports').select('snapshot,last_attempt,last_success,last_error,locked_until').eq('days',days).maybeSingle();
 if(result.error)return json({error:'GSC_STORAGE_FAILED'},503);
 return json({configured,schedule:'daily',...result.data});
}
type Req={method?:string;headers:Record<string,string|string[]|undefined>;url?:string;body?:unknown};
type Res={status:(n:number)=>Res;setHeader:(k:string,v:string)=>void;end:(body?:string)=>void};
export default async function handler(req:Request|Req,res?:Res){
 if(req instanceof Request)return searchConsole(req);
 const headers=new Headers();for(const [k,v]of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(','):v);
 const response=await searchConsole(new Request(new URL(req.url||'/api/search-console','https://www.welmes.business'),{method:req.method,headers}));
 if(res){res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','private, no-store');res.status(response.status).end(await response.text());}return response;
}
