import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {affiliatePublicHealth} from '../../../server/affiliate-public-health.mjs';

Deno.serve(request => {
  const url = Deno.env.get('SUPABASE_URL')!;
  const client = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});
  return affiliatePublicHealth(request, {
    projectRef: new URL(url).hostname.split('.')[0],
    stagingDrill: Deno.env.get('AFFILIATE_PUBLIC_HEALTH_STAGING_DRILL') === 'true',
    rpc: (name: string) => client.rpc(name),
    authHealth: async () => {
      const response = await fetch(url + '/auth/v1/settings', {
        headers: {apikey: Deno.env.get('SUPABASE_ANON_KEY')!},
        redirect: 'error', signal: AbortSignal.timeout(10_000),
      });
      return response.ok && typeof (await response.json()).disable_signup === 'boolean';
    },
  });
});
