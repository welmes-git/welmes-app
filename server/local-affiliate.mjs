import { handleAffiliateSignupRequest } from './affiliate-signup.mjs';

// Vite adapter for the same signup API used by Vercel. It does not load remote
// credentials or switch environments; signed referrals require explicit env.
export function localAffiliateSignup(req, res, next) {
  if (req.url?.split('?')[0] !== '/api/affiliate-signup') return next();
  void (async () => {
    const chunks = []; let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024) { res.writeHead(413); res.end(); return; }
      chunks.push(chunk);
    }
    const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, ...(!['GET','HEAD'].includes(req.method) ? { body: Buffer.concat(chunks) } : {}) });
    const response = await handleAffiliateSignupRequest(request);
    res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text());
  })().catch(() => { res.writeHead(503); res.end(); });
}
