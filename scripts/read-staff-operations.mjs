import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('WELMES 운영 집계 로그인 실패');
if (process.argv.includes('--supply')) {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const changes = await db.from('sd_product_changes')
    .select('product_id,change_type,created_at,old_value,new_value', { count: 'exact' })
    .gte('created_at', since).order('created_at', { ascending: false }).limit(100);
  if (changes.error) throw new Error('공급 변동 조회 실패');
  const ids = [...new Set(changes.data.map(row => row.product_id))];
  const current = ids.length ? await db.from('products_admin')
    .select('id,status,stock,sd_last_checked_at').in('id', ids) : { data: [] };
  if (current.error) throw new Error('공급 변동 상품 대조 실패');
  console.log(JSON.stringify({ since, total: changes.count, latest: changes.data, current: current.data }));
  process.exit(0);
}
const { data, error } = await db.rpc('admin_operations_health');
if (error || data?.readOnly !== true || data.scope !== 'stored_database_state_only') {
  throw new Error('WELMES 운영 집계 조회 실패');
}
const sections = {};
for (const [key, section] of Object.entries(data.sections)) {
  sections[key] = section.availability === 'observed'
    ? Object.fromEntries(Object.entries(section.metrics).filter(([, value]) => value === null || Number.isFinite(value)))
    : { availability: 'unavailable' };
}
const supplier = await db.from('products_admin').select('sd_last_checked_at', { count: 'exact' })
  .not('sd_product_id', 'is', null).order('sd_last_checked_at', { ascending: true, nullsFirst: true }).limit(1);
let support = { availability: 'unavailable' };
try {
  const response = await fetch('https://www.welmes.business/api/support?admin=1&view=active&limit=1', {
    headers: { Authorization: `Bearer ${auth.data.session.access_token}` },
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (response.ok) {
    const { metrics } = await response.json();
    const keys = ['inquiries', 'unassigned', 'unread', 'overdue', 'followupOverdue', 'awaitingFirstReply'];
    if (keys.every(key => Number.isSafeInteger(metrics?.[key]) && metrics[key] >= 0)) {
      support = { availability: 'observed', ...Object.fromEntries(keys.map(key => [key, metrics[key]])) };
    }
  }
} catch {
  // Other independently observed sections remain usable when the inbox is offline.
}
console.log(JSON.stringify({
  observedAt: data.observedAt, scope: data.scope, sections, support,
  supplier: supplier.error ? { availability: 'unavailable' } : {
    registered: supplier.count, oldestAttempt: supplier.data[0]?.sd_last_checked_at ?? null,
  },
}));
