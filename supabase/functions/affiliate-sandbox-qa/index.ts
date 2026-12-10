// Temporary QA endpoint: deploy ONLY to the hardcoded isolated staging project.
// It never writes payment state; signed provider webhooks remain authoritative.
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const origin='https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app';
const stage='https://zkzxrpfmoskwhitkaudu.supabase.co';
Deno.serve(async request=>{
 const cors={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,apikey,content-type','access-control-allow-methods':'POST,OPTIONS','vary':'Origin'};
 const json=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
 if(request.method==='OPTIONS')return new Response('',{headers:cors});
 if(Deno.env.get('SUPABASE_URL')!==stage||Deno.env.get('PAYPAL_ENV')!=='sandbox')return json({code:'SANDBOX_ONLY'},403);
 if(request.method!=='POST'||request.headers.get('origin')!==origin)return json({code:'ORIGIN_REJECTED'},403);
 const token=request.headers.get('authorization')||'';
 const userClient=createClient(stage,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:token}},auth:{persistSession:false}});
 const user=await userClient.auth.getUser();const admin=await userClient.rpc('is_admin');
 if(user.error||!user.data.user||admin.error||admin.data!==true)return json({code:'ADMIN_REQUIRED'},403);
 try{
  const input=await request.json();
  if(!/^ORD-[A-Za-z0-9-]+$/.test(input.order_id)||![3000,7000,10000].includes(input.amount))return json({code:'INVALID_QA_REFUND'},400);
  const {data:order,error}=await userClient.from('orders').select('id,created_at,po_number,payment_reference,payment_status,payment_provider,paid_amount,paid_currency,refunded_amount').eq('id',input.order_id).single();
  if(error)return json({code:'QA_ORDER_READ_FAILED'},503);
  if(error||!order||order.po_number!=='SANDBOX-FINAL-DEPLOY-20261209'||order.payment_provider!=='paypal'||order.paid_currency!=='JPY'||Number(order.paid_amount)!==10000||!order.payment_reference
    ||Date.now()-Date.parse(order.created_at)>86400000||Number(order.refunded_amount)+input.amount>10000)return json({code:'QA_ORDER_REJECTED'},409);
  const oauth=await fetch('https://api-m.sandbox.paypal.com/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+btoa(Deno.env.get('PAYPAL_CLIENT_ID')+':'+Deno.env.get('PAYPAL_CLIENT_SECRET')),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',redirect:'error'});
  const access=await oauth.json();if(!oauth.ok||!access.access_token)return json({code:'SANDBOX_AUTH_FAILED'},503);
  const response=await fetch(`https://api-m.sandbox.paypal.com/v2/payments/captures/${encodeURIComponent(order.payment_reference)}/refund`,{
   method:'POST',headers:{Authorization:'Bearer '+access.access_token,'content-type':'application/json','PayPal-Request-Id':`qa-${order.id}-${input.amount}`},
   body:JSON.stringify({amount:{value:String(input.amount),currency_code:'JPY'},note_to_payer:'Isolated WELMES Sandbox QA; no actual money'}),redirect:'error'});
  const result=await response.json();
  return json({sandbox:true,order_id:order.id,http:response.status,refund_id:result.id??null,status:result.status??null,
    provider_amount:result.amount??null,requested_amount:{value:String(input.amount),currency_code:'JPY'},code:result.name??null},response.ok?200:409);
 }catch{return json({code:'QA_PROVIDER_REQUEST_FAILED'},503);}
});
