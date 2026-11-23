// Run after publishing the new web flow. Default is read-only configuration review.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { recoveryHtml, recoverySubject } from './build-recovery-email.mjs';
const ref='thookpcnwjbtjoiyzesh';
const token=process.env.SUPABASE_ACCESS_TOKEN || execFileSync('security',['find-generic-password','-s','Supabase CLI','-a','supabase','-w'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const headers={Authorization:`Bearer ${token}`,'Content-Type':'application/json'};
const url=`https://api.supabase.com/v1/projects/${ref}/config/auth`;
async function read(){const r=await fetch(url,{headers});if(!r.ok)throw new Error(`Configuration read failed: ${r.status}`);return r.json();}
const before=await read();
const allow=new Set((before.uri_allow_list||'').split(',').filter(Boolean));
for(const origin of ['https://www.welmes.business','https://welmes.business','http://127.0.0.1:4198','http://localhost:4198']) {
 allow.add(`${origin}/reset-password`);
 if(origin.startsWith('http:'))allow.add(`${origin}/register`);
}
const patch={mailer_subjects_recovery:recoverySubject,mailer_templates_recovery_content:recoveryHtml(),password_min_length:Math.max(8,before.password_min_length||0),security_update_password_require_current_password:true,uri_allow_list:[...allow].join(',')};
const changes=Object.keys(patch).filter(k=>JSON.stringify(before[k])!==JSON.stringify(patch[k]));
if(!process.argv.includes('--apply')) {console.log(JSON.stringify({mode:'review',changedFields:changes,applyAfterWebDeployment:true}));}
else {
 fs.mkdirSync('scripts/.tmp-recovery-check',{recursive:true});
 fs.writeFileSync('scripts/.tmp-recovery-check/before.json',JSON.stringify(Object.fromEntries(Object.keys(patch).map(k=>[k,before[k]])),null,2));
 const r=await fetch(url,{method:'PATCH',headers,body:JSON.stringify(patch)});
 if(!r.ok)throw new Error(`Configuration update failed: ${r.status}`);
 const after=await read();
 for(const [k,v] of Object.entries(patch))if(JSON.stringify(after[k])!==JSON.stringify(v))throw new Error(`Configuration mismatch: ${k}`);
 const unexpected=Object.keys(before).filter(k=>!(k in patch)&&!['mailer_subjects_custom_contents','mailer_templates_custom_contents'].includes(k)&&JSON.stringify(before[k])!==JSON.stringify(after[k]));
 if(unexpected.length)throw new Error(`Unexpected changes: ${unexpected.join(',')}`);
 console.log(JSON.stringify({applied:true,verifiedFields:Object.keys(patch),unexpectedChanges:unexpected}));
}
