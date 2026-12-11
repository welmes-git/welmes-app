// Public boolean-only projection for an independent availability monitor.
// No worker action, ledger write, identity, count or credential is returned.
export async function affiliatePublicHealth(request, {rpc, authHealth, now = Date.now, projectRef, stagingDrill = false}) {
  const headers = {'cache-control': 'no-store', 'x-content-type-options': 'nosniff'};
  if (request.method !== 'GET') return Response.json({healthy: false}, {status: 405, headers: {...headers, allow: 'GET'}});
  // Operator-controlled synthetic verdict only; never affect Production or work.
  if (stagingDrill === true && projectRef === 'zkzxrpfmoskwhitkaudu') {
    return Response.json({healthy: false}, {status: 503, headers});
  }
  try {
    const [worker, integrity, auth] = await Promise.all([
      rpc('affiliate_worker_health'), rpc('affiliate_integrity_health'), authHealth(),
    ]);
    const h = worker.data;
    const keys = ['pending_verified_referrals', 'missing_accruals', 'duplicate_accruals',
      'refund_net_mismatches', 'unprocessed_webhooks', 'failed_payouts', 'stalled_payouts', 'paid_ledger_mismatches'];
    const timestamp = Date.parse(h?.last_success_at);
    const healthy = !worker.error && !integrity.error && auth === true && Number.isFinite(timestamp)
      && timestamp <= now() + 60_000 && timestamp >= now() - 15 * 60_000
      && h.consecutive_failures < 3 && h.exhausted_count === 0 && h.batch_mismatch_count === 0
      && (h.oldest_due_at === null || Date.parse(h.oldest_due_at) >= now() - 15 * 60_000)
      && keys.every(key => integrity.data?.[key] === 0);
    return Response.json({healthy}, {status: healthy ? 200 : 503, headers});
  } catch {
    return Response.json({healthy: false}, {status: 503, headers});
  }
}
