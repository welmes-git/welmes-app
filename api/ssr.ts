// Vercel Function entrypoint for server-rendered product pages, the sitemap and
// robots.txt (see the rewrites in vercel.json).
//
// Two hard-won constraints shape this file.
//
// 1) It must NOT import src/entry-server. Doing so made esbuild bundle
//    react-dom's CJS server build into ESM, whose internal `require('util')`
//    threw "Dynamic require of \"util\" is not supported" while the function was
//    still initializing, so every SSR route answered 500
//    FUNCTION_INVOCATION_FAILED. server/runtime.mjs instead loads the Vite-built
//    SSR bundle from dist/ at runtime (shipped via `includeFiles: "dist/**"`),
//    where react-dom stays a normal external import Node resolves natively.
//
// 2) It must tolerate BOTH invocation styles. Depending on the runtime, Vercel
//    may call a Node-style (req, res) handler or a Web-style (Request) handler.
//    Assuming Web style crashes under Node style, because `req.url` is a path
//    like "/api/ssr?path=/robots.txt" and `new URL(path)` throws — which looks
//    identical to an init failure from the outside. Both are supported below.
//
// Diagnostics belong in server logs; public error bodies must not disclose
// filesystem paths or dependency internals.
import { handleSsrRequest } from '../server/runtime.mjs';
import { handleAffiliateClickRequest } from '../server/affiliate-click.mjs';

type NodeLikeRequest = {
  url?: string;
  method?: string;
  headers: Record<string, string | string[] | undefined>;
};
type NodeLikeResponse = {
  statusCode: number;
  setHeader: (key: string, value: string) => void;
  end: (body?: string | Uint8Array) => void;
};

function isNodeStyle(a: unknown, b: unknown): boolean {
  return Boolean(b && typeof (b as NodeLikeResponse).end === 'function');
}

/** Rebuild the original route: the rewrite delivers it via ?path= or x-vercel-original-url. */
export function resolvePath(rawUrl: string, header: string | null): string {
  const probe = new URL(rawUrl, 'https://placeholder.invalid');
  const original = header || probe.searchParams.get('path') || probe.pathname;
  const route = new URL(original, 'https://placeholder.invalid');
  const existing = new Set(route.searchParams.keys());
  for (const [key,value] of probe.searchParams) {
    if(key !== 'path' && !existing.has(key)) route.searchParams.append(key,value);
  }
  return route.pathname + route.search;
}

function headerValue(headers: NodeLikeRequest['headers'], key: string): string | null {
  const raw = headers[key] ?? headers[key.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? null;
  return typeof raw === 'string' ? raw : null;
}

async function render(origin: string, path: string, method: string): Promise<Response> {
  const affiliatePath = path.match(/^\/r\/([A-Za-z0-9_-]{12,32})\/?$/);
  if (affiliatePath) {
    const lookup = await handleAffiliateClickRequest(new Request(`${origin}/api/affiliate-click?code=${encodeURIComponent(affiliatePath[1])}`));
    if (!lookup.ok) return new Response('Affiliate link is temporarily unavailable.', { status: 503, headers: { 'cache-control': 'no-store' } });
    const decision = await lookup.json() as { valid?: boolean; trackable?: boolean; destination?: string };
    const safeDestination = typeof decision.destination === 'string' && /^(?:\/|\/products(?:\/\d+)?)$/.test(decision.destination) ? decision.destination : '/products';
    if (decision.valid && !decision.trackable) {
      return new Response(null,{status:302,headers:{location:safeDestination,'cache-control':'no-store','referrer-policy':'strict-origin-when-cross-origin'}});
    }
    const body = decision.valid && decision.trackable
      ? `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Continue to WELMES</title></head><body><main><p>WELMES Partners</p><h1>Continue to WELMES?</h1><p>With your permission, WELMES will use a first-party cookie to remember this partner referral for up to 24 hours. If you create a new account, this partner may become your permanent referrer and earn 1% on eligible future purchases. You can continue without affiliate tracking.</p><button type="button" id="allow">Continue with referral</button> <button type="button" id="deny">Continue without tracking</button><p id="status" role="status"></p></main><script>const code=${JSON.stringify(affiliatePath[1])};const destination=${JSON.stringify(safeDestination)};async function go(consent){const status=document.getElementById('status');status.textContent='Opening WELMES…';try{const response=await fetch('/api/affiliate-click',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,consent})});if(!response.ok)throw new Error();const result=await response.json();location.replace(result.valid?result.destination:destination)}catch{location.replace(destination)}}document.getElementById('allow').addEventListener('click',()=>go('granted'));document.getElementById('deny').addEventListener('click',()=>go('denied'));</script></body></html>`
      : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Continue to WELMES</title></head><body><main><p>WELMES Partners</p><h1>This link is no longer active</h1><p>Continue to the WELMES product catalogue.</p><a href="${safeDestination}">Continue to WELMES</a></main></body></html>`;
    return new Response(method === 'HEAD' ? null : body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' } });
  }
  const request = new Request(`${origin}${path}`, { method: method === 'HEAD' ? 'GET' : method });
  const response = await handleSsrRequest(request);
  if (method !== 'HEAD') return response;
  return new Response(null, { status: response.status, headers: response.headers });
}

export default async function handler(a: Request | NodeLikeRequest, b?: NodeLikeResponse): Promise<Response | void> {
  // ── Node-style (req, res) ─────────────────────────────────────────
  if (isNodeStyle(a, b)) {
    const req = a as NodeLikeRequest;
    const res = b as NodeLikeResponse;
    try {
      const method = (req.method || 'GET').toUpperCase();
      if (!['GET', 'HEAD'].includes(method)) {
        res.statusCode = 405;
        res.setHeader('allow', 'GET, HEAD');
        res.end();
        return;
      }
      const host = headerValue(req.headers, 'x-forwarded-host') || headerValue(req.headers, 'host') || 'localhost';
      const proto = headerValue(req.headers, 'x-forwarded-proto') || 'https';
      const origin = `${proto}://${host}`;
      const path = resolvePath(req.url || '/', headerValue(req.headers, 'x-vercel-original-url'));
      const response = await render(origin, path, method);
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
      return;
    } catch (error) {
      console.error('[ssr-request]', error);
      res.statusCode = 500;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.end('Service temporarily unavailable. Please try again.');
      return;
    }
  }

  // ── Web-style (Request) ───────────────────────────────────────────
  const request = a as Request;
  try {
    const method = (request.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD'].includes(method)) {
      return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    const incoming = new URL(request.url);
    const path = resolvePath(request.url, request.headers.get('x-vercel-original-url'));
    return await render(incoming.origin, path, method);
  } catch (error) {
    console.error('[ssr-request]', error);
    return new Response('Service temporarily unavailable. Please try again.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}
