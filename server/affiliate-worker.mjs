// Shared by the Vercel route and Supabase Edge worker; no runtime-specific API.
export async function runAffiliateWorker(rpc, { source = 'manual', now = Date.now, maxDurationMs = 90000 } = {}) {
  const invoke = async (name, args = {}) => {
    const { data, error } = await rpc(name, args);
    if (error) throw new Error(name === 'begin_affiliate_worker' ? 'WORKER_LEASE_UNAVAILABLE' : 'WORKER_RPC_FAILED');
    return data;
  };
  const runId = await invoke('begin_affiliate_worker', { p_source: source });
  if (!runId) return { skipped: true, reason: 'WORKER_ALREADY_RUNNING', claimed: 0, processed: 0, deferred: 0 };
  const started = now();
  let claimed = 0, processed = 0, deferred = 0, errorCode = null;
  try {
    for (let batch = 0; batch < 10 && now() - started < maxDurationMs; batch++) {
      const events = await invoke('claim_affiliate_outbox', { p_limit: 25 });
      if (!Array.isArray(events)) throw new Error('WORKER_RESPONSE_INVALID');
      claimed += events.length;
      const outcomes = await Promise.all(events.map(async event => {
        try { return Boolean((await invoke('finish_affiliate_outbox', { p_id: event.id }))?.ok); }
        catch { return false; }
      }));
      processed += outcomes.filter(Boolean).length;
      deferred += outcomes.filter(ok => !ok).length;
      if (events.length < 25) break;
    }
  } catch { errorCode = 'WORKER_PROCESSING_FAILED'; }
  await invoke('finish_affiliate_worker', { p_run_id: runId, p_claimed: claimed, p_processed: processed, p_deferred: deferred, p_error_code: errorCode });
  const health = await invoke('evaluate_affiliate_alerts');
  return { run_id: runId, claimed, processed, deferred, ok: errorCode === null, health };
}

export async function deliverAffiliateAlerts(rpc, { apiKey, from, to, fetchImpl = fetch } = {}) {
  // Recipient must be explicitly configured, never inferred from customer data.
  if (!apiKey || !from || !to) return { configured: false, sent: 0, received: 0 };
  const { data, error } = await rpc('claim_affiliate_alert_deliveries', {});
  if (error || !Array.isArray(data)) throw new Error('ALERT_CLAIM_FAILED');
  let sent = 0;
  for (const delivery of data) {
    let reference = null, failure = null;
    try {
      const response = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `affiliate-alert-${delivery.id}` },
        body: JSON.stringify({ from, to: [to], subject: `[WELMES operations] ${delivery.kind}: ${delivery.alert_key}`,
          text: `Operational alert ${delivery.id}\nState: ${delivery.kind}\nSignal: ${delivery.alert_key}\nInspect the authenticated administrator operations screen. This alert contains no partner or payment details.` }),
        signal: AbortSignal.timeout(15000), redirect: 'error',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || typeof payload.id !== 'string') throw new Error('ALERT_PROVIDER_REJECTED');
      reference = payload.id;
    } catch { failure = 'ALERT_DELIVERY_FAILED'; }
    const recorded = await rpc('finish_affiliate_alert_delivery', { p_id: delivery.id, p_attempt: delivery.attempt, p_reference: reference, p_error: failure });
    if (recorded.error) throw new Error('ALERT_RECEIPT_PERSISTENCE_FAILED');
    if (reference) sent++;
  }
  return { configured: true, sent, received: 0 }; // Inbox receipt is separately acknowledged.
}
