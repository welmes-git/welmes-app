export const LOCALES = [
  'en',
  'ja',
  'zh',
  'zh-TW',
  'ko',
  'es',
  'fr',
  'de',
  'vi',
  'th',
  'id',
  'fil',
  'ru',
] as const;
export type Locale = (typeof LOCALES)[number];
export const LANGUAGE_NAMES: Record<Locale, string> = {
  en: 'English',
  ja: '日本語',
  zh: '简体中文',
  'zh-TW': '繁體中文（台灣）',
  ko: '한국어',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  vi: 'Tiếng Việt',
  th: 'ไทย',
  id: 'Bahasa Indonesia',
  fil: 'Filipino',
  ru: 'Русский',
};
export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}
export function localeRoute(pathname: string) {
  const first = pathname.split('/')[1];
  const explicit = isLocale(first);
  const locale: Locale = explicit ? first : 'en';
  const path = explicit ? pathname.slice(first.length + 1) || '/' : pathname;
  return {
    locale,
    path,
    explicit,
    basename: explicit && locale !== 'en' ? `/${locale}` : '/',
  };
}
export function localePath(pathname: string, locale: string) {
  const path = localeRoute(pathname).path;
  return locale === 'en'
    ? path
    : `/${isLocale(locale) ? locale : 'en'}${path === '/' ? '' : path}`;
}
export function isPublicLanguagePath(pathname: string) {
  return (
    pathname === '/' ||
    pathname === '/products' ||
    pathname === '/buying-guide' ||
    pathname === '/about' ||
    pathname === '/wholesale' ||
    /^\/wholesale\/[^/]+$/.test(pathname) ||
    pathname === '/brands' ||
    /^\/products\/\d+(?:\/[^/]+)?$/.test(pathname) ||
    /^\/brands\/[^/]+$/.test(pathname)
  );
}
export function preferredLanguage(
  languages: readonly string[],
  country = '',
): Locale {
  for (const language of languages) {
    const normalized = language.toLowerCase();
    if (normalized === 'zh-tw' || normalized === 'zh-hant' || normalized.startsWith('zh-hant-')) return 'zh-TW';
    const base = normalized.split('-')[0];
    if (isLocale(base)) return base;
  }
  const countries: Record<string, Locale> = {
    JP: 'ja',
    KR: 'ko',
    CN: 'zh',
    TW: 'zh-TW',
    HK: 'zh',
    VN: 'vi',
    TH: 'th',
    ID: 'id',
    PH: 'fil',
    FR: 'fr',
    DE: 'de',
    ES: 'es',
    RU: 'ru',
    MX: 'es',
  };
  return countries[country.toUpperCase()] || 'en';
}
export function readLanguagePreference(): Locale | null {
  try {
    const stored = localStorage.getItem('welmes-lang');
    return stored && isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}
export function saveLanguagePreference(locale: string) {
  if (!isLocale(locale)) return;
  try {
    localStorage.setItem('welmes-lang', locale);
    localStorage.setItem('welmes-language-dismissed', '1');
  } catch {
    /* Storage is optional. */
  }
}

export const authCallbackEntry =
  typeof window !== 'undefined' &&
  /[?&#](?:code|access_token|refresh_token|token_hash|error|type)=/.test(
    window.location.search + window.location.hash,
  );
