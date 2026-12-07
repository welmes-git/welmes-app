import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';
const e=loadLocalEnv(); const {createClient}=await import('@supabase/supabase-js'); const s=createClient(e.VITE_SUPABASE_URL,e.VITE_SUPABASE_ANON_KEY);
console.log('auth_start'); const a=await s.auth.signInWithPassword({email:e.WELMES_ADMIN_EMAIL,password:e.WELMES_ADMIN_PASSWORD}); console.log('auth_done',Boolean(a.data?.user),a.error?.message||'');
console.log('query_start'); const q=await s.from('products_admin').select('id,name,description').eq('id',1609).maybeSingle(); console.log('query_done',Boolean(q.data),q.error?.message||''); if(q.data) console.log(JSON.stringify({id:q.data.id,name:q.data.name,descriptionLength:q.data.description?.length}));
