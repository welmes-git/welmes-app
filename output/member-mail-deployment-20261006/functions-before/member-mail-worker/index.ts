import { renderInformationRequest } from '../_shared/member-information-mail.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const workerSecret = Deno.env.get('MEMBER_MAIL_WORKER_SECRET') || serviceKey
const site = (Deno.env.get('SITE_URL') || 'https://welmes.business').replace(/\/+$/, '')
const adminEmail = Deno.env.get('ADMIN_EMAIL') || 'admin@welmes.kr'
const fromEmail = Deno.env.get('FROM_EMAIL') || 'WELMES <onboarding@resend.dev>'
const supportEmail = Deno.env.get('SUPPORT_EMAIL') || 'welmes0001@gmail.com'
const resendKey = Deno.env.get('RESEND_API_KEY')!
function escape(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}
interface Mail { id: string; event: string; audience: string; attempts: number; payload: { email: string; companyName: string; reason?: string; language?: string; requestItems?: string[]; note?: string }; }
function render(mail: Mail) {
  if (mail.event === 'changes_requested' && mail.audience === 'member' && mail.payload.requestItems) {
    const { subject, html } = renderInformationRequest(mail.payload)
    return { to: mail.payload.email, subject, html }
  }
  const company = escape(mail.payload.companyName)
  const texts: Record<string, [string, string, string]> = {
    submitted: ['Your WELMES business application has been received', 'We received your business application. We will notify you after reviewing your documents.', '/pending'],
    approved: ['Your WELMES business account has been approved', 'Your account has been approved. You can now view wholesale prices and place orders.', '/products'],
    rejected: ['Update on your WELMES business application', 'Your application was not approved. Please contact our support team for help.', '/support'],
    changes_requested: ['Please update your WELMES business application', 'Please correct the information or documents listed below and submit your application again.', '/register'],
  }
  const admin = mail.audience === 'admin'
  const [subject, body, path] = admin ? [`[New Application] ${mail.payload.companyName}`, 'A business application is ready for review.', '/admin'] : texts[mail.event]
  return { to: admin ? adminEmail : mail.payload.email, subject,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:32px"><h1>WELMES Business</h1><p>${company}</p><p>${escape(body)}</p>${mail.payload.reason ? `<p style="white-space:pre-wrap;border-left:3px solid #ddd;padding:12px">${escape(mail.payload.reason)}</p>` : ''}<p><a href="${escape(site + path)}">${admin ? 'Review application' : 'Open your account'}</a></p><p>Questions? <a href="mailto:${escape(supportEmail)}">${escape(supportEmail)}</a></p></div>` }
}
Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!workerSecret || req.headers.get('Authorization') !== `Bearer ${workerSecret}`) return new Response('Unauthorized', { status: 401 })
  const sb = createClient(supabaseUrl, serviceKey)
  const { data, error } = await sb.rpc('claim_member_mail', { p_limit: 10 })
  if (error) return Response.json({ error: error.message }, { status: 500 })
  const outcomes = await Promise.all(((data || []) as Mail[]).map(async mail => {
    try {
      const message = render(mail)
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `welmes-member-mail-${mail.id}` },
        body: JSON.stringify({ from: fromEmail, reply_to: supportEmail, ...message }), signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) throw new Error(`Delivery provider HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`)
      const { error: updateError } = await sb.from('member_mail_outbox').update({ status: 'sent', sent_at: new Date().toISOString(), locked_at: null, last_error: null }).eq('id', mail.id).eq('status', 'processing').eq('attempts', mail.attempts)
      if (updateError) throw updateError
      return { id: mail.id, sent: true }
    } catch (error) {
      const delay = Math.min(3600, 30 * 2 ** mail.attempts)
      const { error: updateError } = await sb.from('member_mail_outbox').update({ status: 'failed', last_error: String(error).slice(0, 1000), locked_at: null, available_at: new Date(Date.now() + delay * 1000).toISOString() }).eq('id', mail.id).eq('status', 'processing').eq('attempts', mail.attempts)
      return { id: mail.id, sent: false, ...(updateError ? { persistenceError: updateError.message } : {}) }
    }
  }))
  return Response.json({ claimed: outcomes.length, outcomes })
})
