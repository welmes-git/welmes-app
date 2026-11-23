import { brandNames } from '../config/brandNames.ts';
export const normalizeBrandName = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
const names = new Map(Object.entries(brandNames).map(([original, display]) => [normalizeBrandName(original), display]));
export function brandDisplayName(name: string, locale = 'en'): string {
  return locale.toLowerCase().split(/[-_]/)[0] === 'ja' ? name : names.get(normalizeBrandName(name)) || name;
}
export function brandSearchNames(name: string): string[] {
  return [...new Set([name, brandDisplayName(name, 'en')])];
}
export function brandSearchMatches(name: string, query: string): boolean {
  return brandSearchNames(name).some(label => normalizeBrandName(label).includes(normalizeBrandName(query)));
}
