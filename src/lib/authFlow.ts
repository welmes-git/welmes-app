import {localeRoute} from './localeRouting.ts';
export const MIN_PASSWORD_LENGTH = 8;
export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
export function safeReturnTo(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || (value.includes('\\') || Array.from(value).some(char => char.charCodeAt(0) < 32))) return null;
  const url = new URL(value, 'https://welmes.invalid');
  const path=localeRoute(url.pathname).path;
  if (url.origin !== 'https://welmes.invalid' || /^\/(login|register|reset-password|auth\/callback)(\/|$)/.test(path)) return null;
  return path + url.search + url.hash;
}
export function authErrorKey(error: unknown): string {
  const e = error as { code?: string; status?: number; message?: string } | null;
  if (e?.code === 'email_not_confirmed') return 'authFlow.unconfirmed';
  if (e?.code === 'invalid_credentials') return 'auth.loginFailed';
  if (e?.status === 429 || e?.code === 'over_request_rate_limit' || e?.code === 'over_email_send_rate_limit') return 'authFlow.rateLimited';
  if (e?.code === 'same_password') return 'authFlow.samePassword';
  if (e?.code === 'weak_password') return 'authFlow.weakPassword';
  if (e?.code === 'session_not_found' || e?.code === 'otp_expired') return 'authFlow.invalidLink';
  return 'authFlow.tryAgain';
}
