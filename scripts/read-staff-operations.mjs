import { fileURLToPath } from 'node:url';
import { cutoff, staffBuyerEvent } from './lib/staff-inbox.mjs';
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
let support = { availability: 'unavailable', cutoff };
try {
  const headers = { Authorization: `Bearer ${auth.data.session.access_token}` };
  const url = new URL('https://www.welmes.business/api/support?admin=1&view=active&limit=100&sort=recent');
  const seen = new Set();
  const rooms = new Map();
  while (true) {
    const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('support unavailable');
    const page = await response.json();
    if (!Array.isArray(page.rooms)) throw new Error('invalid inbox response');
    for (const room of page.rooms) {
      const eventAt = staffBuyerEvent(room);
      if (eventAt === null) continue;
      rooms.set(room.id, { id: room.id, number: room.number, language: room.language, status: room.status,
        eventAt: new Date(eventAt).toISOString(), unassigned: !room.assignee, unread: room.unreadAdmin > 0,
        pending: ['unassigned','welmes'].includes(room.status), first: !room.firstReplyAt });
    }
    if (!page.nextCursor || (page.rooms.length && page.rooms.every(r => Date.parse(r.updatedAt) <= Date.parse(cutoff)))) break;
    if (seen.has(page.nextCursor)) throw new Error('repeated inbox cursor');
    seen.add(page.nextCursor);
    url.searchParams.set('cursor', page.nextCursor);
  }
  const eligible = [...rooms.values()];
  const overdue = eligible.filter(r => r.pending && Date.now() - Date.parse(r.eventAt) > 86400000);
  support = { availability: 'observed', cutoff, inquiries: eligible.length,
    unassigned: eligible.filter(r => r.unassigned).length, unread: eligible.filter(r => r.unread).length,
    overdue: overdue.filter(r => r.first).length, followupOverdue: overdue.filter(r => !r.first).length,
    awaitingFirstReply: eligible.filter(r => r.first).length };
  if (process.argv.includes('--inbox')) {
    const requested = process.argv.find(arg => arg.startsWith('--room='))?.slice(7);
    let messages = [];
    if (requested && rooms.has(requested)) {
      url.search = new URLSearchParams({ admin: '1', view: 'active', thread: requested, limit: '50' });
      const detail = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (!detail.ok) throw new Error('thread unavailable');
      const payload = await detail.json();
      if (!Array.isArray(payload.messages)) throw new Error('invalid thread');
      messages = payload.messages.filter(m => m.roomId === requested && m.role === 'member' && Date.parse(m.createdAt) > Date.parse(cutoff))
        .map(m => ({ id: m.id, createdAt: m.createdAt, content: m.content }));
    }
    console.log(JSON.stringify({ cutoff, eligible, messages }));
    process.exit(0);
  }
} catch {
  if (process.argv.includes('--inbox')) throw new Error('전환 이후 문의 조회 실패');
}
console.log(JSON.stringify({
  observedAt: data.observedAt, scope: data.scope, sections, support,
  supplier: supplier.error ? { availability: 'unavailable' } : {
    registered: supplier.count, oldestAttempt: supplier.data[0]?.sd_last_checked_at ?? null,
  },
}));
