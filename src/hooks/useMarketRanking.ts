import { useCachedQuery } from './useCatalog';
import { supabase } from '../lib/supabase';
import { parseRankingSnapshot, type RankingQuery } from '../lib/marketRanking';

export function useMarketRanking(query: RankingQuery, valid: boolean) {
  return useCachedQuery(valid ? `ranking|public|anon|${JSON.stringify(query)}` : null, async () => {
    const { data, error } = await supabase.rpc('market_ranking_page', {
      p_country: query.country, p_days: query.days, p_category: query.category,
      p_page: query.page, p_search: query.search, p_brands: query.brands,
    }).abortSignal(AbortSignal.timeout(8000));
    if (error) throw new Error('RANKING_UNAVAILABLE');
    return parseRankingSnapshot(data, query);
  });
}
