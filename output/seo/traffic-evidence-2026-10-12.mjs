// Read-only production SEO/traffic evidence. Never writes to production databases.
import { readFile, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { searchAccessToken, SEARCH_PROPERTY } from '../../server/search-console.mjs';

process.loadEnvFile('.env');
process.loadEnvFile('.env.local');
const clientDate = '2026-10-12';
const origin = 'https://www.welmes.business';
const report = { clientDate, inspectedAt: new Date().toISOString(), scope: 'read-only', search: {}, traffic: {}, publication: {}, indexInspections: [] };
const safeFailure = (error) => ({ error: /^[A-Z_]+$/.test(error?.message || '') ? error.message : 'READ_FAILED' });
async function pool(items, run, concurrency = 4) {
  const results = new Array(items.length); let cursor = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { results[index] = await run(items[index]); } catch (error) { results[index] = { input: items[index], ...safeFailure(error) }; }
    }
  }));
  return results;
}

const credentials = JSON.parse(await readFile('/Users/kimmingyu/.config/welmes/gsc/credentials.json', 'utf8'));
const token = await searchAccessToken(credentials);
const gheaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
async function google(url, body) {
  const response = await fetch(url, { headers: gheaders, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(25000) });
  const data = await response.json();
  if (!response.ok) return { httpStatus: response.status, error: data.error?.status || 'GOOGLE_READ_FAILED' };
  return data;
}
const analyticsEndpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SEARCH_PROPERTY)}/searchAnalytics/query`;
const finalEnd = '2026-10-09';
const tasks = [7, 28, 90].flatMap(days => {
  const startDate = new Date(finalEnd + 'T00:00:00Z'); startDate.setUTCDate(startDate.getUTCDate() - days + 1);
  return [null, 'date', 'page', 'query', 'country', 'device'].map(dimension => ({ days, dimension, startDate: startDate.toISOString().slice(0, 10), endDate: finalEnd }));
});
const gscPromise = (async () => {
  report.search.property = SEARCH_PROPERTY;
  report.search.periodTimeZone = 'America/Los_Angeles';
  report.search.requestedFinalEnd = finalEnd;
  report.search.periods = await pool(tasks, async task => ({ ...task, ...await google(analyticsEndpoint, { startDate: task.startDate, endDate: task.endDate, type: 'web', dataState: 'final', ...(task.dimension ? { dimensions: [task.dimension] } : {}), rowLimit: 1000, startRow: 0 }) }));
  const [recent, sitemaps, sites] = await Promise.all([
    google(analyticsEndpoint, { startDate: '2026-10-01', endDate: clientDate, type: 'web', dataState: 'all', dimensions: ['date'], rowLimit: 1000 }),
    google(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SEARCH_PROPERTY)}/sitemaps`),
    google('https://www.googleapis.com/webmasters/v3/sites'),
  ]);
  report.search.recentIncludingFreshData = recent;
  report.search.sitemaps = sitemaps;
  report.search.propertyAccess = sites.siteEntry?.filter(site => site.siteUrl === SEARCH_PROPERTY) || sites;
  const locales = ['en', 'ja', 'zh', 'ko', 'es', 'fr', 'de', 'vi', 'th', 'id', 'ru'];
  const urls = locales.flatMap(locale => ['/', '/brands', '/brands/smily-method', '/buying-guide'].map(path => origin + (locale === 'en' ? path : `/${locale}${path === '/' ? '' : path}`)));
  report.indexInspections = await pool(urls, async inspectionUrl => ({ url: inspectionUrl, ...await google('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl, siteUrl: SEARCH_PROPERTY, languageCode: 'en-US' }) }));
})();

const dbPromise = (async () => {
  const db = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
  if (error || !data.session) { report.traffic = { error: 'ADMIN_LOGIN_FAILED' }; return; }
  const adminToken = data.session.access_token;
  report.traffic.periods = await pool([7, 30, 90], async days => {
    const result = await db.rpc('admin_traffic_snapshot', { p_days: days, p_country: '', p_channel: '', p_language: '' });
    return { days, ...(result.error ? { error: 'TRAFFIC_SNAPSHOT_READ_FAILED' } : { snapshot: result.data }) };
  }, 3);
  report.traffic.requested28DaysUnsupportedByExistingRpc = true;
  const apiRead = async path => {
    const response = await fetch(origin + path, { headers: { Authorization: `Bearer ${adminToken}` }, signal: AbortSignal.timeout(25000) });
    let responseData; try { responseData = await response.json(); } catch { responseData = { error: 'INVALID_API_RESPONSE' }; }
    return { httpStatus: response.status, data: responseData };
  };
  const [trafficStatus, searchSnapshots] = await Promise.all([
    apiRead('/api/traffic'),
    pool([7, 30, 90], async days => ({ days, ...await apiRead(`/api/search-console?days=${days}`) }), 3),
  ]);
  report.traffic.collectionStatus = trafficStatus;
  report.search.storedSnapshots = searchSnapshots;
  const countProduct = async filters => {
    let query = db.from('products_public').select('id', { count: 'exact', head: true });
    for (const [column, operator, ...values] of filters) query = query[operator](column, ...values);
    const result = await query;
    return result.error ? { error: 'PUBLICATION_COUNT_READ_FAILED' } : result.count;
  };
  const counts = await Promise.all([
    countProduct([]),
    countProduct([['status', 'eq', 'active']]),
    countProduct([['status', 'eq', 'active'], ['name_en_status', 'in', ['auto_approved', 'human_approved']], ['seo_slug', 'not', 'is', null]]),
    ...['pending', 'review_required', 'auto_approved', 'human_approved'].map(status => countProduct([['status', 'eq', 'active'], ['name_en_status', 'eq', status]])),
  ]);
  report.publication = Object.fromEntries(['totalProducts', 'activeProducts', 'activeApprovedNameWithSlug', 'activeNamePending', 'activeNameReviewRequired', 'activeNameAutoApproved', 'activeNameHumanApproved'].map((key, index) => [key, counts[index]]));
})();
await Promise.allSettled([gscPromise, dbPromise]).then(results => results.forEach((result, index) => { if (result.status === 'rejected') report[index === 0 ? 'searchReadFailure' : 'dbReadFailure'] = safeFailure(result.reason); }));
await writeFile(new URL('./traffic-evidence-initial-2026-10-12.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ inspectedAt: report.inspectedAt, searchPeriods: report.search.periods?.map(row => ({ days: row.days, dimension: row.dimension, rowCount: row.rows?.length || 0, error: row.error || null })), sitemapState: report.search.sitemaps, inspectionState: report.indexInspections.reduce((a, row) => { const key = row.inspectionResult?.indexStatusResult?.coverageState || row.error || 'unknown'; a[key] = (a[key] || 0) + 1; return a; }, {}), trafficPeriods: report.traffic.periods?.map(row => ({ days: row.days, summary: row.snapshot?.summary, firstSeen: row.snapshot?.first_seen, error: row.error })), collectionStatus: report.traffic.collectionStatus, publication: report.publication, searchReadFailure: report.searchReadFailure, dbReadFailure: report.dbReadFailure }));
