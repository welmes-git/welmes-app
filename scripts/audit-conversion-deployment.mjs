import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Read-only HTTP smoke checks. Authenticated checkout is verified separately in UI.
const [origin, output, expectedAsset] = process.argv.slice(2);
if (!origin || !output || !/^https:\/\/(?:www\.welmes\.business|welmes-[a-z0-9-]+\.vercel\.app)$/.test(origin)) {
  throw new Error('Usage: node scripts/audit-conversion-deployment.mjs <WELMES origin> <report.json> [expected asset]');
}
const production = origin === 'https://www.welmes.business';
const run = promisify(execFile);
const paths = ['/ko', '/ko/login', '/ko/register', '/ko/checkout', '/ko/support', '/api/catalog?kind=page&limit=1', '/sitemaps/en.xml', '/api/paypal'];
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'welmes-conversion-'));
const results = [];
let cursor = 0;
try {
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (cursor < paths.length) {
      const index = cursor++, resource = paths[index];
      try {
        let status, body;
        if (production) {
          const response = await fetch(origin + resource, { signal: AbortSignal.timeout(30_000) });
          status = response.status; body = await response.text();
        } else {
          const file = path.join(temp, String(index));
          const { stdout } = await run('npx', ['--yes', 'vercel@64.5.0', 'curl', resource, '--deployment', origin, '--', '--silent', '--show-error', '--max-time', '30', '--output', file, '--write-out', '%{http_code}'], { timeout: 60_000, maxBuffer: 200_000 });
          status = Number(stdout.trim().match(/(\d{3})$/)?.[1]);
          body = await fs.readFile(file, 'utf8');
        }
        const check = { path: resource, status, pass: status === (resource === '/api/paypal' ? 405 : 200) };
        if (resource === '/ko') {
          check.asset = body.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1];
          check.pass &&= Boolean(check.asset) && (!expectedAsset || check.asset === expectedAsset);
        }
        if (resource.startsWith('/api/catalog') && status === 200) {
          const data = JSON.parse(body);
          check.total = data.total; check.items = data.items?.length; check.snapshot = Boolean(data.snapshotGeneratedAt);
          check.pass &&= check.total > 0 && check.items === 1 && !check.snapshot;
        }
        if (resource.startsWith('/sitemaps')) {
          check.urls = (body.match(/<loc>/g) || []).length;
          check.pass &&= check.urls > 0 && body.startsWith('<?xml');
        }
        results[index] = check;
      } catch (error) { results[index] = { path: resource, pass: false, error: error.message.split('\n')[0] }; }
    }
  }));
  const report = { checkedAt: new Date().toISOString(), origin, results, pass: results.every(item => item.pass) };
  await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
} finally { await fs.rm(temp, { recursive: true, force: true }); }
