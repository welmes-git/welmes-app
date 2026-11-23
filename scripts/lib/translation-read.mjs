import { loadLocalEnv } from './product-name-providers.mjs';
import { createClient } from '@supabase/supabase-js';

export async function adminTranslationClient() {
  const env = loadLocalEnv();
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init = {}) => fetch(input, {
      ...init, signal: init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000),
    }) },
  });
  const { error } = await sb.auth.signInWithPassword({ email: env.WELMES_ADMIN_EMAIL, password: env.WELMES_ADMIN_PASSWORD });
  if (error) throw new Error(`admin login failed: ${error.message}`);
  return sb;
}

export async function translationOverview(sb, language = 'fil', limit = 25) {
  const { data, error } = await sb.rpc('admin_translation_overview', { p_language: language, p_limit: limit });
  if (error) throw new Error(error.message); // Never fall back to downloading the entire catalogue.
  return data;
}

/** Detailed validation needs original source, but never other languages. */
export async function languageRows(sb, language = 'fil') {
  if (!/^[a-zA-Z][a-zA-Z0-9-]{0,15}$/.test(language)) throw new Error('invalid language');
  const rows = [];
  for (let after = 0;;) {
    const { data, error } = await sb.from('products_admin')
      .select(`id,name,description,status,local_name:name_i18n->>${language},local_description:description_i18n->${language}`)
      .gt('id', after).order('id').limit(1000);
    if (error || !data) throw new Error(error?.message || 'No translation rows');
    rows.push(...data.map(({ local_name, local_description, ...row }) => ({
      ...row, name_i18n: { [language]: local_name }, description_i18n: { [language]: local_description },
    })));
    if (data.length < 1000) break;
    after = Number(data.at(-1).id);
  }
  return rows;
}

export const DESCRIPTION_TARGET_COLUMNS = 'id,status,name,brand,name_i18n,description,description_i18n_status,description_i18n_manual_locked,sd_product_id';

/** Read only eligible sources, in original ascending-id order; stop when caller has enough ready products. */
export async function* descriptionTargets(sb, { ids = null, pageSize = 100 } = {}) {
  const sorted = ids === null ? null : [...new Set(ids.map(Number))].sort((a, b) => a - b);
  if (sorted?.some(id => !Number.isSafeInteger(id) || id <= 0)) throw new Error('invalid product ids');
  const groups = sorted === null ? [null] : Array.from({ length: Math.ceil(sorted.length / 200) }, (_, i) => sorted.slice(i * 200, i * 200 + 200));
  for (const group of groups) {
    let after = 0;
    for (;;) {
      let query = sb.from('products_admin').select(DESCRIPTION_TARGET_COLUMNS)
        .or('description_i18n_status.is.null,description_i18n_status.in.(pending,failed)')
        .or('description_i18n_manual_locked.is.null,description_i18n_manual_locked.eq.false')
        .gt('id', after).order('id').limit(pageSize);
      if (group) query = query.in('id', group);
      const { data, error } = await query;
      if (error || !data) throw new Error(error?.message || 'No description targets');
      for (const row of data) yield row;
      if (data.length < pageSize) break;
      after = Number(data.at(-1).id);
    }
  }
}
