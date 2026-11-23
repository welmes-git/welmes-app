import {crawlFile} from '../server/crawl-files.mjs';
export function serveCrawl(request:Request,env:Record<string,string|undefined>=process.env){
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 const url=new URL(request.url),route=url.searchParams.get('path')||url.pathname;
 const result=crawlFile(route,env.PUBLIC_SITE_URL||env.VITE_PUBLIC_SITE_URL||'https://www.welmes.business')||new Response(null,{status:404});
 return request.method==='HEAD'?new Response(null,{status:result.status,headers:result.headers}):result;
}
type Req={method?:string;url?:string;headers:Record<string,string|string[]|undefined>};
type Res={statusCode:number;setHeader:(k:string,v:string)=>void;end:(body?:Uint8Array)=>void};
export default async function handler(req:Request|Req,res?:Res){
 if(req instanceof Request)return serveCrawl(req);
 const response=serveCrawl(new Request(new URL(req.url||'/api/crawl','https://www.welmes.business'),{method:req.method}));
 if(res){res.statusCode=response.status;response.headers.forEach((v,k)=>res.setHeader(k,v));res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));}return response;
}
