const targets = {
  staging: {projectRef: 'zkzxrpfmoskwhitkaudu', site: 'https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app'},
  production: {projectRef: 'thookpcnwjbtjoiyzesh', site: 'https://www.welmes.business'},
};
function targetFor(env) {
  const environment = env.WELMES_AFFILIATE_WATCHDOG_ENVIRONMENT || 'staging';
  const selected = targets[environment];
  if (!selected) throw new AffiliateWatchdogError('WATCHDOG_ENVIRONMENT_REJECTED');
  return {environment, ...selected, worker: `https://${selected.projectRef}.supabase.co/functions/v1/affiliate-worker`, anonKey: env[environment === 'production' ? 'WELMES_PRODUCTION_ANON_KEY' : 'WELMES_STAGING_ANON_KEY']};
}

export class AffiliateWatchdogError extends Error {
  constructor(code) {
    super(code);
    this.name = 'AffiliateWatchdogError';
    this.code = code;
  }
}

function validTimestamp(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    && Number.isFinite(Date.parse(value));
}

function errorCode(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'WATCHDOG_TIMEOUT';
  return 'WATCHDOG_REQUEST_FAILED';
}

export async function checkAffiliateWatchdog({env = process.env, fetchImpl = fetch, timeoutMs = 15_000, now = Date.now} = {}) {
  const config = targetFor(env);
  const target = env.WELMES_AFFILIATE_WORKER_URL;
  if (target !== config.worker) throw new AffiliateWatchdogError('WATCHDOG_TARGET_REJECTED');
  if (!env.WELMES_AFFILIATE_WORKER_SECRET || !config.anonKey) {
    throw new AffiliateWatchdogError('WATCHDOG_CONFIGURATION_REQUIRED');
  }

  let response;
  try {
    response = await fetchImpl(target, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.anonKey}`,
        'x-worker-secret': env.WELMES_AFFILIATE_WORKER_SECRET,
      },
      body: JSON.stringify({mode: 'health'}),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new AffiliateWatchdogError(errorCode(error));
  }

  if (!response.ok) {
    const status = Number(response.status);
    throw new AffiliateWatchdogError([401, 403].includes(status)
      ? `WATCHDOG_HTTP_${status}`
      : 'WATCHDOG_HTTP_FAILED');
  }

  let state;
  try {
    state = await response.json();
  } catch {
    throw new AffiliateWatchdogError('WATCHDOG_RESPONSE_INVALID');
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)
      || typeof state.healthy !== 'boolean'
      || !validTimestamp(state.observed_at)
      || !validTimestamp(state.last_success_at)) {
    throw new AffiliateWatchdogError('WATCHDOG_RESPONSE_INVALID');
  }
  if (state.healthy !== true) throw new AffiliateWatchdogError('WATCHDOG_UNHEALTHY');
  const observed = Date.parse(state.observed_at);
  const success = Date.parse(state.last_success_at);
  if (observed > now() + 60_000 || observed < now() - 120_000
      || success > observed + 60_000 || success < now() - 15 * 60_000) {
    throw new AffiliateWatchdogError('WATCHDOG_HEARTBEAT_STALE');
  }

  return {healthy: true, observed_at: state.observed_at, last_success_at: state.last_success_at};
}

// These probes run on GitHub, independently of Vercel and the Supabase worker.
// They read configuration/health only and never create accounts or orders.
export async function checkAffiliateSurfaces({env = process.env, fetchImpl = fetch, timeoutMs = 15_000, now = Date.now} = {}) {
  const config = targetFor(env);
  const site = config.site;
  if (env.WELMES_AFFILIATE_SITE_URL !== site) throw new AffiliateWatchdogError('WATCHDOG_SITE_TARGET_REJECTED');
  const probe = async (name, work) => {
    try { await work(); return {name, healthy: true}; }
    catch (error) { return {name, healthy: false, error_code: error instanceof AffiliateWatchdogError ? error.code : errorCode(error)}; }
  };
  return Promise.all([
    probe('worker_and_financial_integrity', () => checkAffiliateWatchdog({env, fetchImpl, timeoutMs, now})),
    probe('website', async () => {
      const response = await fetchImpl(site + '/partners', {redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
        headers: env.WELMES_STAGING_PROTECTION_BYPASS ? {'x-vercel-protection-bypass': env.WELMES_STAGING_PROTECTION_BYPASS} : {}});
      const html = await response.text();
      if (!response.ok || (!html.includes('data-welmes-partners=\"true\"') && !html.includes('Refer Once. Earn for a Lifetime.'))) throw new AffiliateWatchdogError('WATCHDOG_WEBSITE_UNAVAILABLE');
    }),
    probe('auth_configuration', async () => {
      const response = await fetchImpl(`https://${config.projectRef}.supabase.co/auth/v1/settings`, {redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
        headers: {apikey: config.anonKey || ''}});
      if (!response.ok || typeof (await response.json())?.disable_signup !== 'boolean') throw new AffiliateWatchdogError('WATCHDOG_AUTH_UNAVAILABLE');
    }),
  ]);
}

export function nextWatchdogState(previous, checks, {now = Date.now, incidentId = () => crypto.randomUUID()} = {}) {
  const state = structuredClone(previous || {version: 1, failures: 0, successes: 0, incident: null});
  if (state.version !== 1 || !Number.isSafeInteger(state.failures) || state.failures < 0
      || !Number.isSafeInteger(state.successes) || state.successes < 0
      || (state.incident !== null && (typeof state.incident?.id !== 'string' || !validTimestamp(state.incident.opened_at)))) {
    throw new AffiliateWatchdogError('WATCHDOG_STATE_INVALID');
  }
  const expected = ['worker_and_financial_integrity', 'website', 'auth_configuration'];
  const healthy = checks.length === expected.length && expected.every(name => checks.filter(check => check.name === name && check.healthy === true).length === 1);
  state.observed_at = new Date(now()).toISOString();
  state.failures = healthy ? 0 : state.failures + 1;
  state.successes = healthy ? state.successes + 1 : 0;
  state.checks = checks;
  // A new fault after a fully delivered recovery belongs to a new incident.
  if (!healthy && state.incident?.resolved_sent) state.incident = null;
  if (!healthy && state.failures >= 2 && !state.incident) state.incident = {id: incidentId(), opened_at: state.observed_at, opened_sent: false, resolved_sent: false};
  let notification = null;
  if (state.incident && !state.incident.opened_sent) notification = {kind: 'opened', incident_id: state.incident.id, opened_at: state.incident.opened_at};
  else if (healthy && state.successes >= 2 && state.incident) {
    if (!state.incident.resolved_sent) notification = {kind: 'resolved', incident_id: state.incident.id, opened_at: state.incident.opened_at};
    else state.incident = null;
  }
  return {state, healthy, notification};
}

export async function deliverWatchdogNotification(notification, checks, {env = process.env, fetchImpl = fetch} = {}) {
  if (!env.WELMES_WATCHDOG_RESEND_API_KEY) throw new AffiliateWatchdogError('WATCHDOG_ALERT_CONFIGURATION_REQUIRED');
  const response = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
    headers: {authorization: `Bearer ${env.WELMES_WATCHDOG_RESEND_API_KEY}`, 'content-type': 'application/json',
      'idempotency-key': `welmes-watchdog-${notification.incident_id}-${notification.kind}`},
    body: JSON.stringify({from: 'WELMES Operations <alerts@welmes.business>', to: ['welmes0001@gmail.com'],
      subject: `[WELMES ${targetFor(env).environment} watchdog] ${notification.kind}`,
      text: `Independent GitHub watchdog: ${notification.kind}\nIncident: ${notification.incident_id}\nOpened: ${notification.opened_at}\n` + checks.map(check => `${check.name}: ${check.healthy ? 'healthy' : check.error_code}`).join('\n') + '\nSee GitHub Actions → Affiliate staging heartbeat and the Lifetime Affiliate incident runbook. No automatic financial replay or transfer was performed.'}),
  });
  if (!response.ok || typeof (await response.json())?.id !== 'string') throw new AffiliateWatchdogError('WATCHDOG_ALERT_DELIVERY_FAILED');
}
