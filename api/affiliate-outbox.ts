import { createClient } from '@supabase/supabase-js';
import { runAffiliateWorker } from '../server/affiliate-worker.mjs';

const env = (...keys: string[]) => keys.map(key => process.env[key] || '').find(Boolean) || '';

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function handle(request: Request) {
  if (request.method !== 'GET' && request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405);
  const secret = env('CRON_SECRET');
  if (!secret) return json({ code: 'OUTBOX_WORKER_UNAVAILABLE' }, 503);
  if (request.headers.get('authorization') !== `Bearer ${secret}`) return json({ code: 'UNAUTHORIZED' }, 401);

  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const supabaseUrl = env('SUPABASE_URL', 'VITE_SUPABASE_URL');
  if (!serviceKey || !supabaseUrl) return json({ code: 'OUTBOX_WORKER_UNAVAILABLE' }, 503);

  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const result = await runAffiliateWorker((name: string, args: Record<string, unknown>) => supabase.rpc(name,args), { source: 'vercel' });
    return json(result, result.ok === false ? 503 : 200);
  } catch {
    return json({ code: 'OUTBOX_WORKER_FAILED' }, 503);
  }
}

type NodeRequest = { url?: string; method?: string; headers: Record<string, string | string[] | undefined> };
type NodeResponse = { statusCode: number; setHeader: (key: string, value: string) => void; end: (body?: string) => void };

export default async function handler(input: Request | NodeRequest, response?: NodeResponse): Promise<Response | void> {
  let request: Request;
  if (input instanceof Request) request = input;
  else {
    const headers = new Headers();
    for (const [key, value] of Object.entries(input.headers || {})) {
      if (typeof value === 'string') headers.set(key, value);
      else if (Array.isArray(value) && value[0]) headers.set(key, value[0]);
    }
    const host = headers.get('x-forwarded-host') || headers.get('host') || 'localhost';
    const protocol = headers.get('x-forwarded-proto') || 'https';
    request = new Request(`${protocol}://${host}${input.url || '/api/affiliate-outbox'}`, { method: input.method || 'GET', headers });
  }
  const result = await handle(request);
  if (!response) return result;
  response.statusCode = result.status;
  result.headers.forEach((value, key) => response.setHeader(key, value));
  response.end(await result.text());
}
