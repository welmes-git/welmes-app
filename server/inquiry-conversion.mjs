import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const mac = (key, payload) => createHmac('sha256', key).update(payload).digest('hex');
const payload = (time, room, identity) => `welmes-inquiry:v1:${time}:${room}:${identity}`;
export function inquiryGuestIdentity(cookieHeader = '') {
  const cookie = cookieHeader.match(/(?:^|;\s*)__Host-welmes_support=([a-f0-9]{64})(?:;|$)/)?.[1];
  return cookie ? createHash('sha256').update(cookie).digest('hex') : null;
}
/** Issued only after the initial inquiry is saved; contains no message or contact data. */
export function issueInquiryReceipt(room, identity, key, now = Date.now()) {
  if (!uuid.test(room || '') || !identity || !key) return undefined;
  return `v1.${now}.${room}.${mac(key, payload(now, room, identity))}`;
}
export function inquiryConversion(receipt, identity, key, now = Date.now()) {
  if (typeof receipt !== 'string' || receipt.length > 180 || !identity || !key) return null;
  const [version, time, room, signature, extra] = receipt.split('.');
  const issued = Number(time);
  if (extra !== undefined || version !== 'v1' || !uuid.test(room || '') || !/^[a-f0-9]{64}$/.test(signature || '') || !Number.isSafeInteger(issued) || issued > now + 30_000 || now - issued > 5 * 60_000) return null;
  const expected = mac(key, payload(time, room, identity));
  if (!timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'))) return null;
  // A lead is a room, not every reply or retry. SQL also enforces uniqueness.
  return mac(key, `buyer-inquiry:${room}`);
}
