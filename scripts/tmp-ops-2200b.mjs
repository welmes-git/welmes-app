import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const runs=[['17:10','2026-11-27T08:10:05Z','2026-11-27T08:15:00Z',[],[],68],['18:10','2026-11-27T09:10:05Z','2026-11-27T09:15:00Z',[],[],53],['19:10','2026-11-27T10:10:05Z','2026-11-27T10:15:00Z',[3252],[3223,3256],87],['20:10','2026-11-27T11:10:05Z','2026-11-27T11:15:00Z',[3282,3294],[],99],['21:10','2026-11-27T12:10:05Z','2026-11-27T12:15:00Z',[3322],[3328],97],['22:10','2026-11-27T13:10:04Z','2026-11-27T13:16:00Z',[3353,3363,3367],[],79]];
for(const [n,s,e,errs,warns,puDeclared] of runs){
  const {data:sel}=await db.from('products_admin').select('id,set_options').not('sd_product_id','is',null).gte('sd_last_checked_at',s).lte('sd_last_checked_at',e);
  const optSum=sel.reduce((a,x)=>a+(x.set_options||[]).length,0);
  const errSet=new Set(errs);
  const errOpt=sel.filter(x=>errSet.has(x.id)).reduce((a,x)=>a+(x.set_options||[]).length,0);
  console.log(n,'selected='+sel.length,'optSum='+optSum,'errOpt='+errOpt,'predictedPU='+(optSum-errOpt),'declaredPU='+puDeclared,'diff='+(optSum-errOpt-puDeclared));
}
