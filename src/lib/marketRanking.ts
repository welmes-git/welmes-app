import { z } from 'zod';
import { BUSINESS_COUNTRIES } from '../config/businessCountryCodes';

// Configured launch markets, independent of site locales and shipping eligibility.
export const RANKING_MARKETS = ['JP','KR','TW','SG','PH','MY','TH','VN','ID','US','AU','KH','PK','RO','GB'] as const;
export const RANKING_PAGE_SIZE = 24;
export interface RankingQuery { country: string; days: number; category: string; page: number; search: string; brands: string[] }
export function readRankingQuery(params: URLSearchParams): { query: RankingQuery; valid: boolean } {
  const country = params.get('country') || 'GLOBAL';
  const days = Number(params.get('days') || 30);
  const page = Number(params.get('page') || 1);
  const category = params.get('category') || '';
  const search = params.get('search') || '';
  const brands = params.getAll('brand');
  const valid = (country === 'GLOBAL' || RANKING_MARKETS.some(code => code === country)) && [7,30].includes(days)
    && Number.isSafeInteger(page) && page > 0 && page <= 10000 && category.length <= 100 && search.length <= 200 && brands.length <= 30 && brands.every(brand => brand.length <= 150)
    && ['country','days','page','category','search'].every(key => params.getAll(key).length <= 1);
  return { query: { country, days, page, category, search, brands }, valid };
}
const safeInt = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const countryCode = z.string().refine(value => (BUSINESS_COUNTRIES as readonly string[]).includes(value) && value !== 'OTHER');
const snapshotSchema = z.object({
  status: z.enum(['ready','insufficient','unavailable','stale']), country: z.string(), days: z.union([z.literal(7),z.literal(30)]),
  page: safeInt.min(1), pageSize: z.literal(RANKING_PAGE_SIZE), total: safeInt,
  items: z.array(z.object({ id: safeInt.min(1), rank: safeInt.min(1) }).strict()).max(RANKING_PAGE_SIZE),
  generatedAt: z.iso.datetime({ offset: true }).nullable(), until: z.iso.datetime({ offset: true }).nullable(),
  version: z.literal('paid-buyer-reach-v1'), countries: z.array(countryCode).max(250), categories: z.array(z.string().min(1).max(100)).max(500),
}).strict();
export type RankingSnapshot = z.infer<typeof snapshotSchema>;
export function parseRankingSnapshot(value: unknown, query: RankingQuery): RankingSnapshot {
  const result = snapshotSchema.safeParse(value);
  if (!result.success) throw new Error('INVALID_RANKING_RESPONSE');
  const data = result.data;
  if (data.country !== query.country || data.days !== query.days || data.page !== query.page
    || new Set(data.items.map(item => item.id)).size !== data.items.length
    || new Set(data.countries).size !== data.countries.length || new Set(data.categories).size !== data.categories.length
    || data.items.some((item,index) => index > 0 && (item.rank < data.items[index-1].rank || (item.rank === data.items[index-1].rank && item.id <= data.items[index-1].id)))
    || (data.status !== 'ready' && (data.total !== 0 || data.items.length !== 0))
    || (data.status !== 'unavailable' && (!data.generatedAt || !data.until))
    || data.items.length !== Math.min(RANKING_PAGE_SIZE, Math.max(0,data.total-(data.page-1)*RANKING_PAGE_SIZE))
    || data.items.some(item => item.rank > data.total)
    || (data.generatedAt && data.until && Date.parse(data.until)>Date.parse(data.generatedAt))) throw new Error('INVALID_RANKING_RESPONSE');
  return data;
}
export function marketName(code: string, language: string): string {
  try { return new Intl.DisplayNames([language], { type: 'region' }).of(code) || code; } catch { return code; }
}
export function marketFlag(code: string): string {
  return /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map(char => 127397 + char.charCodeAt(0))) : '🌐';
}
