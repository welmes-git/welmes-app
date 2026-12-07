import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const since=new Date(Date.now()-86400000).toISOString();
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',since).order('id').range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
const pu=all.filter(x=>x.change_type==='price_up');
const ten=pu.filter(x=>x.new_value.source/x.old_value.source>=1.10);
const base=1/0.95; // 1.052632
console.log('base',base.toFixed(6),'10%+ rows',ten.length);
const ns=[];
ten.forEach(x=>{const r=x.new_value.source/x.old_value.source; ns.push(Math.log(r)/Math.log(base));});
ns.sort((a,b)=>a-b);
console.log('n=ln(r)/ln(1/0.95):',ns.map(v=>v.toFixed(2)).join(' '));
const near=ns.filter(v=>Math.abs(v-Math.round(v))<0.12).length;
console.log('within 0.12 of integer:',near,'/',ns.length,(near/ns.length*100).toFixed(0)+'%');
// with median base
const med=1.053476; const ns2=ten.map(x=>Math.log(x.new_value.source/x.old_value.source)/Math.log(med));
console.log('with median base 1.053476:',ns2.map(v=>v.toFixed(2)).join(' '));
console.log('within 0.12:',ns2.filter(v=>Math.abs(v-Math.round(v))<0.12).length,'/',ns2.length);
// control: 5% band rows -> n should be ~1
const lo=pu.filter(x=>{const r=x.new_value.source/x.old_value.source;return r<1.07;});
const ns3=lo.map(x=>Math.log(x.new_value.source/x.old_value.source)/Math.log(base));
console.log('control <7% rows',lo.length,'n mean',(ns3.reduce((a,b)=>a+b,0)/ns3.length).toFixed(3),'n range',Math.min(...ns3).toFixed(3),Math.max(...ns3).toFixed(3));
