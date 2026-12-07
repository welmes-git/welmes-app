import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';
import { parseStoredDescription } from '../scripts/lib/sd-core.mjs';
import { buildTranslationSource, validateTranslations } from '../scripts/lib/product-description-i18n.mjs';

const env = loadLocalEnv();
const { createClient } = await import('@supabase/supabase-js');
const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
const { error: authError } = await sb.auth.signInWithPassword({ email: env.WELMES_ADMIN_EMAIL, password: env.WELMES_ADMIN_PASSWORD });
if (authError) throw authError;

const rows = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await sb.from('products_admin').select('id,description,description_i18n,description_i18n_manual_locked,description_i18n_status').order('id').range(from, from + 999);
  if (error) throw error;
  rows.push(...data);
  if (data.length < 1000) break;
}

const targets = [];
for (const product of rows) {
  const currentFilipino = product.description_i18n?.fil;
  const source = parseStoredDescription(product.description || '');
  if (!currentFilipino?.overview || !source.length || product.description_i18n_manual_locked || product.description_i18n_status === 'human_locked') continue;
  const sourceSections = buildTranslationSource(source, ['fil']);
  const checked = validateTranslations(sourceSections, { fil: currentFilipino });
  if (checked.status !== 'review_required' || JSON.stringify(checked.violations.fil || []) !== '["shipping:length_out_of_bounds"]') continue;

  const sourceShipping = source.find((section) => section.key === 'shipping')?.value || '';
  const businessDays = sourceShipping.match(/\d+/)?.[0] || '5';
  const next = { ...product.description_i18n, fil: { ...currentFilipino, shipping: `Sa loob ng ${businessDays} araw ng trabaho.` } };
  const validated = validateTranslations(sourceSections, { fil: next.fil });
  if (validated.status === 'review_required' && (validated.violations.fil || []).length) {
    throw new Error(`#${product.id}: replacement shipping text failed validation: ${JSON.stringify(validated.violations.fil)}`);
  }
  targets.push({ product, next });
}

let updated = 0;
const failed = [];
for (const { product, next } of targets) {
  const { error } = await sb.from('products_admin').update({ description_i18n: next }).eq('id', product.id).eq('description_i18n_manual_locked', false);
  if (error) failed.push({ id: product.id, error: error.message });
  else updated++;
}
console.log(JSON.stringify({ targets: targets.length, updated, failed }));
if (failed.length) process.exitCode = 1;
