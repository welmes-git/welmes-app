import { adminTranslationClient } from '../scripts/lib/translation-read.mjs';
const sb = await adminTranslationClient();
const { data, error } = await sb.rpc('admin_translation_stats', { p_languages: ['fil','en','zh','ko','vi','th','id'] });
if (error) throw new Error(error.message);
const { samples, ...count } = data;
console.log(JSON.stringify(count, null, 2));
console.log('SAMPLES', JSON.stringify(samples, null, 2));
