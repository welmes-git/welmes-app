import { adminTranslationClient, translationOverview } from './scripts/lib/translation-read.mjs';
const result = await translationOverview(await adminTranslationClient());
console.log('ACTIVE_MISSING_OVERVIEW', result.missingOverview, 'TOTAL_ACTIVE_WITH_DESC', result.totalActiveWithDescription);
console.log(JSON.stringify(result.samples, null, 2));
