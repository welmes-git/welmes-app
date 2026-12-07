import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export function signAffiliateToken(token, secret) {
  if (!secret || !/^[A-Za-z0-9_-]{40,64}$/.test(token)) throw new Error('AFFILIATE_COOKIE_NOT_CONFIGURED');
  const signature = createHmac('sha256', secret).update(token).digest('base64url');
  return `${token}.${signature}`;
}

export function verifyAffiliateCookie(value, secret) {
  if (!secret || typeof value !== 'string') return null;
  const separator = value.lastIndexOf('.');
  if (separator < 1) return null;
  const token = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token) || !/^[A-Za-z0-9_-]{40,64}$/.test(signature)) return null;
  const expected = createHmac('sha256', secret).update(token).digest();
  const supplied = Buffer.from(signature, 'base64url');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return createHash('sha256').update(token).digest('hex');
}

export function affiliateCookieValue(headers, secret) {
  const cookieHeader = headers.get('cookie') || '';
  const value = cookieHeader.split(';').map(part => part.trim()).find(part => part.startsWith('welmes-affiliate='))?.slice('welmes-affiliate='.length);
  return verifyAffiliateCookie(value,secret) ? value.slice(0,value.lastIndexOf('.')) : null;
}

export function affiliateCookieToken(headers, secret) {
  const token=affiliateCookieValue(headers,secret);
  return token ? createHash('sha256').update(token).digest('hex') : null;
}
