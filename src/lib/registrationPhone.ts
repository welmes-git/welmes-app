import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
export { getCountryCallingCode };
export type { CountryCode };
export const PHONE_COUNTRIES = getCountries();
export function phoneCountry(value: string): CountryCode {
  return PHONE_COUNTRIES.includes(value as CountryCode) ? value as CountryCode : 'JP';
}
export function splitPhone(value: string, fallback: CountryCode) {
  const parsed = parsePhoneNumberFromString(value, { defaultCountry: fallback, extract: false });
  return parsed ? { country: parsed.country || fallback, number: parsed.formatNational() } : { country: fallback, number: value };
}
export function internationalPhone(value: string, country: CountryCode): string | null {
  if (!/^[+0-9 ()-]+$/.test(value)) return null;
  const parsed = parsePhoneNumberFromString(value, { defaultCountry: country, extract: false });
  if (!parsed || !parsed.isPossible() || parsed.ext || parsed.countryCallingCode !== getCountryCallingCode(country)) return null;
  return parsed.number;
}
export function phoneForDraft(value: string, country: CountryCode): string {
  if (!value.trim()) return '';
  return internationalPhone(value, country) || (value.trim().startsWith('+') ? value.trim() : `+${getCountryCallingCode(country)} ${value.trim()}`);
}
