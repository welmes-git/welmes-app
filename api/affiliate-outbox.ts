import { createClient } from '@supabase/supabase-js';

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
    const { data: events, error: claimError } = await supabase.rpc('claim_affiliate_outbox', { p_limit: 25 });
    if (claimError) return json({ code: 'OUTBOX_CLAIM_FAILED' }, 503);

    const outcomes = await Promise.all((events || []).map(async (event: { id: number }) => {
      const { data, error } = await supabase.rpc('finish_affiliate_outbox', { p_id: event.id });
      return error ? { ok: false, code: 'OUTBOX_EVENT_FAILED' } : data as { ok?: boolean; code?: string };
    }));
    const processed = outcomes.filter(outcome => outcome?.ok).length;
    return json({ claimed: outcomes.length, processed, deferred: outcomes.length - processed });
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
