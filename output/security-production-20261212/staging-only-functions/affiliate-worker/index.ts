import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { runAffiliateWorker, deliverAffiliateAlerts } from '../../../server/affiliate-worker.mjs';

Deno.serve(async request => {
  const secret = Deno.env.get('AFFILIATE_WORKER_SECRET');
  if (!secret || request.headers.get('x-worker-secret') !== secret) return Response.json({code:'UNAUTHORIZED'},{status:401});
  const publicKey = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')!)['default'];
  if ((request.headers.get('apikey') || request.headers.get('authorization')?.replace(/^Bearer /i, '')) !== publicKey) return Response.json({code:'UNAUTHORIZED'},{status:401});
  if (request.method !== 'POST') return Response.json({code:'METHOD_NOT_ALLOWED'},{status:405});
  const client=createClient(Deno.env.get('SUPABASE_URL')!,JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!)['default'],{auth:{persistSession:false}});
  const rpc=(name:string,args:Record<string,unknown>={})=>client.rpc(name,args);
  try {
    const input=await request.json();
    if (input.mode==='health') {
      const {data,error}=await rpc('evaluate_affiliate_alerts');
      if(error)throw Error('HEALTH_UNAVAILABLE');
      const stale=!data.last_success_at || Date.now()-Date.parse(data.last_success_at)>15*60000;
      const overdue=data.oldest_due_at && Date.now()-Date.parse(data.oldest_due_at)>15*60000;
      const integrityKeys=['pending_verified_referrals','missing_accruals','duplicate_accruals','refund_net_mismatches','unprocessed_webhooks','failed_payouts','stalled_payouts','paid_ledger_mismatches'];
      const healthy=!stale && !overdue && data.consecutive_failures<3 && data.exhausted_count===0 && data.batch_mismatch_count===0
        && integrityKeys.every(key=>data[key]===0);
      return Response.json({healthy,observed_at:data.observed_at,last_success_at:data.last_success_at}, {status:healthy?200:503});
    }
    if (input.mode && input.mode!=='run' && input.mode!=='monitor') return Response.json({code:'INVALID_MODE'},{status:400});
    const monitoring=input.mode==='monitor'?await rpc('evaluate_affiliate_alerts'):null;
    if(monitoring?.error)throw Error('MONITOR_FAILED');
    const result=monitoring ? {health:monitoring.data} : await runAffiliateWorker(rpc,{source:request.headers.get('x-welmes-scheduler')==='supabase-cron'?'supabase_cron':'manual'});
    const alerts=await deliverAffiliateAlerts(rpc,{apiKey:Deno.env.get('RESEND_API_KEY'),from:Deno.env.get('AFFILIATE_ALERT_FROM'),to:Deno.env.get('AFFILIATE_ALERT_TO')});
    return Response.json({...result,alerts});
  } catch {return Response.json({code:'AFFILIATE_WORKER_FAILED'},{status:503});}
});
