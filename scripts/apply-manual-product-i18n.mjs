#!/usr/bin/env node
/** Apply translations written directly by a human/assistant; this script never calls a translation API. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadLocalEnv } from './lib/product-name-providers.mjs';
import { checkNameGuards } from './lib/product-name-i18n.mjs';
import { buildTranslationSource, validateTranslations } from './lib/product-description-i18n.mjs';
import { parseStoredDescription } from './lib/sd-core.mjs';

const KANA = /[\u3040-\u30ff]/;
const MANUAL_LANGS = ['fil', 'vi', 'th', 'id'];

async function main() {
  const [file] = process.argv.slice(2);
  if (!file || !fs.existsSync(file)) throw new Error('Usage: node scripts/apply-manual-product-i18n.mjs <translations.json>');
  const translations = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const env = loadLocalEnv();
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
  const { error: authError } = await sb.auth.signInWithPassword({ email: env.WELMES_ADMIN_EMAIL, password: env.WELMES_ADMIN_PASSWORD });
  if (authError) throw new Error(`Admin login failed: ${authError.message}`);
  const ids = [...new Set([...Object.keys(translations.names || {}), ...Object.keys(translations.descriptions || {})].map(Number).filter(Number.isSafeInteger))];
  const summary = { nameLocales: 0, descriptionLocales: 0, rejected: [], skippedLocked: 0, writeErrors: 0 };
  for (const id of ids) {
    const { data: p, error } = await sb.from('products_admin').select('id,name,name_i18n,name_i18n_status,name_i18n_manual_locked,description,description_i18n,description_i18n_status,description_i18n_manual_locked').eq('id', id).maybeSingle();
    if (error) throw new Error(`#${id} read failed: ${error.message}`);
    if (!p) { summary.rejected.push(`#${id}: not found`); continue; }
    if (p.name_i18n_manual_locked || p.name_i18n_status === 'human_locked' || p.description_i18n_manual_locked || p.description_i18n_status === 'human_locked') { summary.skippedLocked++; continue; }

    const nameAdd = {};
    for (const lang of MANUAL_LANGS) {
      const value = String(translations.names?.[id]?.[lang] || '').trim();
      if (!value || (p.name_i18n || {})[lang]) continue;
      const violations = checkNameGuards(p.name || '', value, lang);
      if (violations.length || KANA.test(value)) { summary.rejected.push(`#${id} name ${lang}: ${[...violations, ...(KANA.test(value) ? ['kana_remaining'] : [])].join(',')}`); continue; }
      nameAdd[lang] = value;
    }
    if (Object.keys(nameAdd).length) {
      const { error: writeError } = await sb.from('products_admin').update({ name_i18n: { ...(p.name_i18n || {}), ...nameAdd } })
        .eq('id', id).eq('name_i18n_manual_locked', false).neq('name_i18n_status', 'human_locked');
      if (writeError) { summary.writeErrors++; summary.rejected.push(`#${id} name write: ${writeError.message}`); }
      else summary.nameLocales += Object.keys(nameAdd).length;
    }

    const incoming = translations.descriptions?.[id];
    if (!incoming || !String(p.description || '').trim()) continue;
    const existing = p.description_i18n || {};
    // A Filipino block may already contain the shipping sentence only. Validate
    // the submitted full translation, then fill missing sections without
    // replacing any previously reviewed/localized section.
    const targetLangs = MANUAL_LANGS.filter((lang) => incoming[lang]);
    if (!targetLangs.length) continue;
    const source = buildTranslationSource(parseStoredDescription(p.description), targetLangs);
    const { i18n, violations } = validateTranslations(source, incoming);
    const descAdd = {};
    for (const lang of targetLangs) {
      const block = i18n[lang];
      const allText = block ? [block.overview, block.usage, block.size, block.spec, block.shipping, ...(block.extras || []).flatMap((x) => [x.label, x.value])].filter(Boolean).join('\n') : '';
      if (!block || KANA.test(allText)) { summary.rejected.push(`#${id} description ${lang}: ${JSON.stringify(violations[lang] || ['kana_remaining'])}`); continue; }
      const prior = existing[lang] || {};
      const merged = { ...prior };
      for (const [key, value] of Object.entries(block)) {
        const priorValue = prior[key];
        const priorExists = Array.isArray(priorValue) ? priorValue.length > 0 : typeof priorValue === 'string' && !!priorValue.trim();
        if (!priorExists) merged[key] = value;
      }
      if (JSON.stringify(merged) !== JSON.stringify(prior)) descAdd[lang] = merged;
    }
    if (Object.keys(descAdd).length) {
      const { error: writeError } = await sb.from('products_admin').update({ description_i18n: { ...existing, ...descAdd } })
        .eq('id', id).eq('description_i18n_manual_locked', false).neq('description_i18n_status', 'human_locked');
      if (writeError) { summary.writeErrors++; summary.rejected.push(`#${id} description write: ${writeError.message}`); }
      else summary.descriptionLocales += Object.keys(descAdd).length;
    }
  }
  console.log(JSON.stringify(summary, null, 2));
  if (summary.writeErrors) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch((error) => { console.error(error.stack || error.message); process.exitCode = 1; });
