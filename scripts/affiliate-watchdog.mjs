// Independent heartbeat check. GitHub secret configuration is explicit.
const ref='zkzxrpfmoskwhitkaudu';
const target=process.env.WELMES_AFFILIATE_WORKER_URL;
if(target!==`https://${ref}.supabase.co/functions/v1/affiliate-worker`)throw Error('WATCHDOG_TARGET_REJECTED');
if(!process.env.WELMES_AFFILIATE_WORKER_SECRET || !process.env.WELMES_STAGING_ANON_KEY)throw Error('WATCHDOG_CONFIGURATION_REQUIRED');
const response=await fetch(target,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${process.env.WELMES_STAGING_ANON_KEY}`,'x-worker-secret':process.env.WELMES_AFFILIATE_WORKER_SECRET},
 body:JSON.stringify({mode:'health'}),redirect:'error',signal:AbortSignal.timeout(15000)});
const state=await response.json().catch(()=>({}));
if(!response.ok || state.healthy!==true)throw Error('AFFILIATE_HEARTBEAT_UNHEALTHY');
console.log(JSON.stringify({healthy:true,observed_at:state.observed_at,last_success_at:state.last_success_at}));
