import {execFileSync} from 'node:child_process';
export const projectRef='thookpcnwjbtjoiyzesh';
let token;
export async function management(path,options={}) {
 token ||= process.env.SUPABASE_ACCESS_TOKEN || execFileSync('security',['find-generic-password','-s','Supabase CLI','-a','supabase','-w'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const r=await fetch(`https://api.supabase.com/v1/projects/${projectRef}/${path}`,{...options,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...options.headers}});
 if(!r.ok)throw new Error(`Supabase management ${path}: HTTP ${r.status}`);
 const body=await r.text();
 return body?JSON.parse(body):null;
}
export const queryDatabase=query=>management('database/query',{method:'POST',body:JSON.stringify({query})});
