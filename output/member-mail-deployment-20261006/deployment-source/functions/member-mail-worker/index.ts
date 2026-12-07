import { renderMemberLifecycle, type MemberEvent } from '../_shared/member-lifecycle-mail.ts'
import { renderInformationRequest } from '../_shared/member-information-mail.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const workerSecret = Deno.env.get('MEMBER_MAIL_WORKER_SECRET')
const site = (Deno.env.get('SITE_URL') || 'https://welmes.business').replace(/\/+$/, '')
const adminEmail = Deno.env.get('ADMIN_EMAIL') || 'admin@welmes.kr'
const fromEmail = Deno.env.get('FROM_EMAIL')
const supportEmail = Deno.env.get('SUPPORT_EMAIL') || 'welmes0001@gmail.com'
const resendKey = Deno.env.get('RESEND_API_KEY')!
interface Mail { id: string; event: string; audience: string; attempts: number; rendered_message?: Record<string, unknown>; payload: { email: string; companyName: string; reason?: string; language?: string; requestItems?: string[]; note?: string }; }
function render(mail: Mail) {
  if (mail.event === 'changes_requested' && mail.audience === 'member' && mail.payload.requestItems) {
    const { subject, html, text } = renderInformationRequest(mail.payload, site, supportEmail)
    return { to: mail.payload.email, subject, html, text }
  }
  const message = renderMemberLifecycle(mail.payload, mail.event as MemberEvent, site, supportEmail, mail.audience === 'admin')
  return {to: mail.audience === 'admin' ? adminEmail : mail.payload.email, ...message}
}
Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!workerSecret || req.headers.get('Authorization') !== `Bearer ${workerSecret}`) return new Response('Unauthorized', { status: 401 })
  if (!fromEmail || !resendKey || !supabaseUrl || !serviceKey || fromEmail.includes('onboarding@resend.dev')) return Response.json({ error: 'Mail configuration incomplete' }, { status: 503 })
  let mode: unknown
  try { mode = (await req.json()).mode } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }) }
  if (mode === 'health') return Response.json({ configured: true, mode: 'health' })
  if (mode != null) return Response.json({error:'Unsupported mode'}, {status:400})
  const sb = createClient(supabaseUrl, serviceKey)
  const { data, error } = await sb.rpc('claim_member_mail', { p_limit: 10 })
  if (error) return Response.json({ error: error.message }, { status: 500 })
  const deliver = async (mail: Mail) => {
    let providerId: string | undefined
    let terminal = false
    try {
      // Freeze the exact request before contacting the provider. Configuration or
      // template changes must not alter the message behind an idempotency key.
      const message = mail.rendered_message || { from: fromEmail, reply_to: supportEmail, ...render(mail) }
      if (!mail.rendered_message) {
        const { data: saved, error: saveError } = await sb.from('member_mail_outbox')
          .update({ rendered_message: message }).eq('id', mail.id).eq('status', 'processing').eq('attempts', mail.attempts).select('id')
        if (saveError || saved?.length !== 1) throw new Error('Mail lease or envelope persistence failed')
      }
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `welmes-member-mail-${mail.id}` },
        body: JSON.stringify(message), signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}))
        terminal = [400,401,403,404,422].includes(response.status) || errorBody.name === 'invalid_idempotent_request'
        throw new Error(`Delivery provider HTTP ${response.status}${terminal ? ' (manual action required)' : ''}`)
      }
      const receipt = await response.json()
      providerId = receipt.id
      if (!receipt.id) throw new Error('Delivery provider response missing message ID')
      const { data: updated, error: updateError } = await sb.from('member_mail_outbox').update({ provider_message_id: receipt.id, status: 'sent', sent_at: new Date().toISOString(), locked_at: null, last_error: null }).eq('id', mail.id).eq('status', 'processing').eq('attempts', mail.attempts).select('id')
      if (updateError || updated?.length !== 1) throw new Error('Provider accepted mail; receipt persistence failed')
      return { id: mail.id, sent: true }
    } catch (error) {
      const delay = Math.min(3600, 30 * 2 ** mail.attempts)
      const { error: updateError } = await sb.from('member_mail_outbox').update({ ...(providerId ? {provider_message_id: providerId} : {}), ...(terminal ? {attempts:8} : {}), status: 'failed', last_error: String(error).slice(0, 1000), locked_at: null, available_at: new Date(Date.now() + delay * 1000).toISOString() }).eq('id', mail.id).eq('status', 'processing').eq('attempts', mail.attempts)
      return { id: mail.id, sent: false, ...(updateError ? { persistenceError: updateError.message } : {}) }
    }
  }
  const outcomes = []
  for (const mail of (data || []) as Mail[]) {
    // Smooth batches instead of exceeding the provider's per-second quota.
    if (outcomes.length) await new Promise(resolve => setTimeout(resolve, 600))
    outcomes.push(await deliver(mail))
  }
  return Response.json({ claimed: outcomes.length, outcomes })
})
