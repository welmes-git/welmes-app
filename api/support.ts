import {buyerSupport} from '../server/buyer-support.mjs';
type Req={method?:string;headers:Record<string,string|string[]|undefined>;url?:string;body?:unknown};
type Res={status:(n:number)=>Res;setHeader:(k:string,v:string)=>void;end:(body?:string)=>void};
export default async function handler(req:Request|Req,res?:Res){
 if(req instanceof Request)return buyerSupport(req);
 const headers=new Headers();for(const [k,v]of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(','):v);
 const response=await buyerSupport(new Request(new URL(req.url||'/api/support','https://www.welmes.business'),{method:req.method,headers,...(req.method==='POST'?{body:typeof req.body==='string'?req.body:JSON.stringify(req.body)}:{})}));
 if(res){response.headers.forEach((value,key)=>res.setHeader(key,value));res.status(response.status).end(await response.text());}return response;
}
