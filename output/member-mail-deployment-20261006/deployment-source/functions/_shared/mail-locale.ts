export const requestLanguages = ['en','ja','zh','zh-TW','ko','es','fr','de','vi','th','id','fil','ru'] as const;
export type RequestLanguage = typeof requestLanguages[number];
export function requestLocale(value: unknown): RequestLanguage {
 const raw=String(value || '').replace('_','-');
 if (/^zh-(tw|hk|hant)/i.test(raw)) return 'zh-TW';
 const lang=raw.toLowerCase().split('-')[0];
 return (requestLanguages as readonly string[]).includes(lang) ? lang as RequestLanguage : 'en';
}
