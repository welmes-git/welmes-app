import { performance } from 'node:perf_hooks';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const output = path.join(root, 'output', 'affiliate-phase-iii', 'local-performance.json');
const db = new PGlite();
const samples = [];

async function timed(label, fn, iterations = 5) {
  for (let i = 0; i < 2; i += 1) await fn();
  const values = [];
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    await fn();
    values.push(performance.now() - start);
  }
  values.sort((a, b) => a - b);
  samples.push({ label, iterations, p50_ms: values[Math.floor(values.length * 0.5)], p95_ms: values[Math.min(values.length - 1, Math.ceil(values.length * 0.95) - 1)] });
}

await db.exec(`create table synthetic_affiliate_events(id bigserial primary key, partner_id integer not null, event_type text not null, amount_minor bigint not null, created_at timestamptz not null default now());
  create index synthetic_affiliate_events_partner_created on synthetic_affiliate_events(partner_id, created_at);
  insert into synthetic_affiliate_events(partner_id,event_type,amount_minor)
  select (g % 1000), case when g % 4=0 then 'click' when g % 4=1 then 'order' when g % 4=2 then 'accrual' else 'confirmation' end, (g % 3000)
  from generate_series(1,100000) g;`);
await timed('synthetic partner report aggregation', async () => {
  await db.query(`select partner_id, count(*)::bigint events, coalesce(sum(amount_minor) filter (where event_type in ('accrual','confirmation')),0)::bigint commission_minor
    from synthetic_affiliate_events where created_at >= now() - interval '90 days' group by partner_id order by commission_minor desc limit 50`);
});
await timed('synthetic ledger partner lookup', async () => {
  await db.query(`select * from synthetic_affiliate_events where partner_id=$1 order by created_at desc limit 100`, [417]);
});
const bundleRows = [];
for (const dir of ['dist/client/assets', 'dist/server/assets']) {
  const absolute = path.join(root, dir);
  for (const name of await fs.readdir(absolute).catch(() => [])) {
    if (name.endsWith('.js')) bundleRows.push({ file: `${dir}/${name}`, bytes: (await fs.stat(path.join(absolute, name))).size });
  }
}
bundleRows.sort((a, b) => b.bytes - a.bytes);
const report = { generated_at: new Date().toISOString(), environment: 'PGlite local only', rows: 100000, partners: 1000, warmup_iterations: 2, measurement_iterations: 5, samples, largest_js_bundles: bundleRows.slice(0, 10), limitations: ['Synthetic SQL and PGlite timings are not PostgreSQL EXPLAIN ANALYZE or hosted API latency.', 'No approved p50/p95 release threshold was available.', 'HTTP, outbox throughput and settlement execution were not measured by this script.'] };
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report));
await db.close();
