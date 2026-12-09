const stagingProjectRef = 'zkzxrpfmoskwhitkaudu';
const expectedTarget = `https://${stagingProjectRef}.supabase.co/functions/v1/affiliate-worker`;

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

export async function checkAffiliateWatchdog({env = process.env, fetchImpl = fetch, timeoutMs = 15_000} = {}) {
  const target = env.WELMES_AFFILIATE_WORKER_URL;
  if (target !== expectedTarget) throw new AffiliateWatchdogError('WATCHDOG_TARGET_REJECTED');
  if (!env.WELMES_AFFILIATE_WORKER_SECRET || !env.WELMES_STAGING_ANON_KEY) {
    throw new AffiliateWatchdogError('WATCHDOG_CONFIGURATION_REQUIRED');
  }

  let response;
  try {
    response = await fetchImpl(target, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.WELMES_STAGING_ANON_KEY}`,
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

  return {healthy: true, observed_at: state.observed_at, last_success_at: state.last_success_at};
}
