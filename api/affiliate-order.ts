import { createClient } from '@supabase/supabase-js';
import { affiliateCookieToken } from '../server/affiliate-cookie.mjs';
import { parseOrderRequest } from '../server/payments.mjs';

const env = (...keys: string[]) => keys.map(key => process.env[key]).find(Boolean) || '';
type Json = Record<string, unknown>;

function json(body: Json, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

function bearer(request: Request) {
  const value = request.headers.get('authorization') || '';
  return value.toLowerCase().startsWith('bearer ') ? value.slice(7).trim() : '';
}

async function handle(request: Request) {
  if (request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ code: 'ORIGIN_REJECTED' }, 403);
  const token = bearer(request);
  if (!token) return json({ code: 'NOT_AUTHENTICATED' }, 401);
  const raw = await request.text();
  if (raw.length > 128 * 1024) return json({ code: 'PAYLOAD_TOO_LARGE' }, 413);
  let body: Json;
  try { body = JSON.parse(raw) as Json; } catch { return json({ code: 'INVALID_BODY' }, 400); }
  let payload;
  try { payload = parseOrderRequest(body); } catch (error) { return json({ code: (error as Error).message }, 400); }
  const url = env('SUPABASE_URL','VITE_SUPABASE_URL');
  const anon = env('SUPABASE_ANON_KEY','VITE_SUPABASE_ANON_KEY');
  if (!url || !anon) return json({ code: 'ORDER_SERVICE_UNAVAILABLE' }, 503);
  const client = createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
  const { data: identity, error: identityError } = await client.auth.getUser();
  if (identityError || !identity.user) return json({ code: 'NOT_AUTHENTICATED' }, 401);

  const cookieHash = affiliateCookieToken(request.headers,env('AFFILIATE_COOKIE_SECRET'));
  const rpcName = cookieHash ? 'place_order_with_affiliate' : 'place_order';
  const arguments_: Record<string, unknown> = {
    p_items: payload.items,
    p_shipping: body.shipping,
    p_payment_method: body.paymentMethod,
    p_po_number: typeof body.poNumber === 'string' ? body.poNumber.slice(0,120) : null,
    p_notes: typeof body.notes === 'string' ? body.notes.slice(0,1000) : null,
    p_charge_currency: typeof body.chargeCurrency === 'string' ? body.chargeCurrency : null,
    p_fx_rate: null,
    p_idempotency_key: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : null,
  };
  if (cookieHash) arguments_.p_session_token_hash = cookieHash;
  const { data, error } = await client.rpc(rpcName,arguments_);
  if (error) return json({ code: error.message }, 400);
  return json({ order: data });
}

type NodeRequest = { url?: string; method?: string; headers: Record<string,string|string[]|undefined>; body?: unknown };
type NodeResponse = { statusCode:number; setHeader:(name:string,value:string)=>void; end:(body?:string)=>void };

export default async function handler(input: Request | NodeRequest, response?: NodeResponse): Promise<Response | void> {
  const request = input instanceof Request ? input : (() => {
    const headers = new Headers();
    for (const [key,value] of Object.entries(input.headers || {})) {
      if (typeof value === 'string') headers.set(key,value);
      else if (Array.isArray(value) && value[0]) headers.set(key,value[0]);
    }
    const method = (input.method || 'GET').toUpperCase();
    const host = headers.get('x-forwarded-host') || headers.get('host') || 'localhost';
    const protocol = headers.get('x-forwarded-proto') || 'https';
    const body = typeof input.body === 'string' ? input.body : input.body == null ? undefined : JSON.stringify(input.body);
    return new Request(`${protocol}://${host}${input.url || '/'}`,{method,headers,body:['GET','HEAD'].includes(method)?undefined:body});
  })();
  const result = await handle(request);
  if (!response) return result;
  response.statusCode = result.status;
  result.headers.forEach((value,key)=>response.setHeader(key,value));
  response.end(await result.text());
}
