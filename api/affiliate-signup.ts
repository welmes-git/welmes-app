import { handleAffiliateSignupRequest } from '../server/affiliate-signup.mjs';

type NodeRequest = { url?: string; method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown };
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
    const method = (input.method || 'GET').toUpperCase();
    const host = headers.get('x-forwarded-host') || headers.get('host') || 'localhost';
    const protocol = headers.get('x-forwarded-proto') || 'https';
    const payload = typeof input.body === 'string' ? input.body : input.body == null ? undefined : JSON.stringify(input.body);
    request = new Request(`${protocol}://${host}${input.url || '/'}`, { method, headers, body: ['GET','HEAD'].includes(method) ? undefined : payload });
  }
  const result = await handleAffiliateSignupRequest(request);
  if (!response) return result;
  response.statusCode = result.status;
  result.headers.forEach((value, key) => response.setHeader(key, value));
  response.end(await result.text());
}
