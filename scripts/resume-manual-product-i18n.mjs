#!/usr/bin/env node
/** Refresh the persisted VI/TH/ID product translation checkpoint from Supabase. */
import fs from 'node:fs';
import { loadLocalEnv } from './lib/product-name-providers.mjs';
import { createClient } from '@supabase/supabase-js';
import { fetchAllRows } from '../src/lib/fetchAllRows.ts';

const DIR = 'scripts/.i18n/vi-th-id-resume';
const STATE = `${DIR}/progress.json`;
const env = loadLocalEnv();
const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
const { error: authError } = await sb.auth.signInWithPassword({ email: env.WELMES_ADMIN_EMAIL, password: env.WELMES_ADMIN_PASSWORD });
if (authError) throw new Error(`Admin login failed: ${authError.message}`);

const saved = JSON.parse(fs.readFileSync(STATE, 'utf8'));
const result = await fetchAllRows((from, to) => sb.from('products_admin')
  .select('id,name_i18n,name_i18n_manual_locked,description,description_i18n,description_i18n_manual_locked')
  .order('id').range(from, to), { pageSize: 100 });
if (result.error) throw new Error(result.error.message);

const langs = saved.languages;
const byId = new Map(result.data.map((product) => [Number(product.id), product]));
const isComplete = (id) => {
  const product = byId.get(Number(id));
  if (!product) return false;
  const nameComplete = product.name_i18n_manual_locked || langs.every((lang) => String(product.name_i18n?.[lang] || '').trim());
  const descriptionComplete = !String(product.description || '').trim()
    || product.description_i18n_manual_locked
    || langs.every((lang) => product.description_i18n?.[lang]);
  return nameComplete && descriptionComplete;
};

for (const batch of saved.batches) {
  batch.doneIds = batch.ids.filter(isComplete);
  batch.done = batch.doneIds.length;
}
saved.completedProducts = saved.batches.reduce((count, batch) => count + batch.done, 0);
saved.remainingProducts = saved.batches.reduce((count, batch) => count + batch.count - batch.done, 0);
saved.updatedAt = new Date().toISOString();
fs.writeFileSync(STATE, `${JSON.stringify(saved, null, 2)}\n`);

const next = saved.batches.find((batch) => batch.done < batch.count);
console.log(JSON.stringify({
  completedProducts: saved.completedProducts,
  remainingProducts: saved.remainingProducts,
  batchCount: saved.batches.length,
  nextBatch: next ? { file: next.file, remainingIds: next.ids.filter((id) => !isComplete(id)) } : null,
}, null, 2));
