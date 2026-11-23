export const REGISTRATION_VERSION = '2026-10-01';
export const MAX_CERT_BYTES = 5 * 1024 * 1024;
export const CERT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export { BUSINESS_COUNTRIES } from '../config/businessCountryCodes.ts';
import type { BusinessCountry } from '../config/businessCountryCodes.ts';
export type { BusinessCountry } from '../config/businessCountryCodes.ts';
export type ApplicationState = 'draft' | 'submitted' | 'changes_requested';
export interface BusinessApplication {
  companyName: string;
  businessNumber: string;
  representative: string;
  phone: string;
  address: string;
  businessCountry: BusinessCountry;
}
export function validBusinessNumber(country: string, value: string): boolean {
  const compact = value.replace(/[\s-]/g, '').toUpperCase();
  switch (country) {
    case 'KR': return /^\d{10}$/.test(compact);
    case 'JP': return /^\d{13}$/.test(compact);
    case 'CN': return /^[0-9A-Z]{18}$/.test(compact);
    case 'TW': return /^\d{8}$/.test(compact);
    case 'US': return /^\d{9}$/.test(compact);
    default: return /^[\p{L}\p{N}][\p{L}\p{N}\s./-]{2,39}$/u.test(value.trim());
  }
}
export function validPhone(value: string): boolean {
  return /^\+?[0-9 ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
}
export function validateCertificate(file: Pick<File, 'size' | 'type'>): 'size' | 'type' | null {
  if (file.size === 0 || file.size > MAX_CERT_BYTES) return 'size';
  return CERT_TYPES.includes(file.type) ? null : 'type';
}
