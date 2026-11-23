import { brandDisplayName, brandSearchNames } from './brandDisplay.ts';
import { brandProfiles } from '../config/brandProfiles.ts';
export interface BrandEntry { name: string; displayName: string; key: string; count: number; aliases: string[] }
export function hasPublicBrandContent(brand: BrandEntry): boolean {
  const profile = brandProfiles[brandKey(brand.name)];
  return brand.count > 0 || Boolean(profile?.slides?.length || profile?.collections?.length);
}
export function brandKey(name: string) { return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en'); }
const brandGroups = [
  { key: 'ebisu', name: 'エビス', slug: 'エビス', aliases: ['エビス', 'EBISU（エビス）'] },
  { key: 'biore', name: 'ビオレ', slug: 'ビオレ', aliases: ['ビオレ', 'ビオレ(Biore)'] },
] as const;
export function brandIdentityKey(name: string) {
  const normalized = brandKey(name);
  return brandGroups.find(group => group.aliases.some(alias => brandKey(alias) === normalized))?.key || normalized;
}
export function brandEntries(rows: [string, number][], locale = 'en'): BrandEntry[] {
  const entries = new Map<string, BrandEntry>();
  for (const [raw, count] of rows) {
    if (typeof raw !== 'string' || !raw.trim() || /^[-–—]+$/.test(raw.trim()) || !Number.isFinite(count) || count <= 0) continue;
    const key = brandIdentityKey(raw), group = brandGroups.find(item => item.key === key), existing = entries.get(key);
    if (existing) { existing.count += count; if (!existing.aliases.includes(raw)) existing.aliases.push(raw); }
    else {
      const name = group?.name || raw.trim().replace(/\s+/g, ' ');
      entries.set(key, { name, displayName: brandDisplayName(name, locale), key, count, aliases: [raw] });
    }
  }
  for (const [key,profile] of Object.entries(brandProfiles)) {
    if (profile.name && !entries.has(key)) entries.set(key, { name: profile.name, displayName: brandDisplayName(profile.name, locale), key, count: 0, aliases: [profile.name] });
  }
  return [...entries.values()].sort((a,b) => a.displayName.localeCompare(b.displayName, locale));
}
export function brandInitial(name: string): string {
  const first = name.normalize('NFKC').trim()[0]?.toUpperCase() || '#';
  const code = first.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'][Math.floor((code-0xac00)/588)];
  const kanaCode = first.charCodeAt(0);
  const kana = (kanaCode >= 0x30a1 && kanaCode <= 0x30f6 ? String.fromCharCode(kanaCode - 0x60) : first).normalize('NFD')[0];
  const rows: [string,string][] = [['あ','ぁあぃいぅうぇえぉお'],['か','かきくけこ'],['さ','さしすせそ'],['た','たちっつてと'],['な','なにぬねの'],['は','はひふへほ'],['ま','まみむめも'],['や','ゃやゅゆょよ'],['ら','らりるれろ'],['わ','ゎわゐゑをん']];
  const row = rows.find(([,characters]) => characters.includes(kana));
  if (row) return row[0];
  return /^[A-Z]$/.test(first) ? first : /^[ㄱ-ㅎ]$/.test(first) ? first : '#';
}
export function brandMatches(brand: BrandEntry, search: string) {
  const term = brandKey(search);
  return !term || brand.aliases.flatMap(brandSearchNames).some(name => brandKey(name).includes(term) || brandKey([...name].map(brandInitial).join('')).includes(term));
}
export const brandPath = (name: string) => {
  const key = brandIdentityKey(name);
  const group = brandGroups.find(item => item.key === key);
  return `/brands/${encodeURIComponent(brandProfiles[brandKey(name)]?.slug || group?.slug || name)}`;
};
export const brandForPath = (entries: BrandEntry[], pathname: string) => entries.find(brand =>
  brandPath(brand.name) === pathname || brand.aliases.some(alias => `/brands/${encodeURIComponent(alias)}` === pathname),
);
