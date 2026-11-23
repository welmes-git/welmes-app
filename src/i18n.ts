import i18n from 'i18next';
import type { BackendModule } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LOCALES, isLocale, localeRoute, readLanguagePreference, isPublicLanguagePath } from './lib/localeRouting';
import en from './locales/en/translation.json';

// English stays available offline and when a translated chunk cannot be loaded.
// Each other language has its own chunk; selecting one never downloads the rest.
const translations = {
  ja: () => import('./locales/ja/translation.json'),
  zh: () => import('./locales/zh/translation.json'),
  'zh-TW': () => import('./locales/zh-TW/translation.json'),
  ko: () => import('./locales/ko/translation.json'),
  es: () => import('./locales/es/translation.json'),
  fr: () => import('./locales/fr/translation.json'),
  de: () => import('./locales/de/translation.json'),
  vi: () => import('./locales/vi/translation.json'),
  th: () => import('./locales/th/translation.json'),
  id: () => import('./locales/id/translation.json'),
  fil: () => import('./locales/fil/translation.json'),
  ru: () => import('./locales/ru/translation.json'),
};
const backend: BackendModule = {
  type: 'backend',
  init() {},
  read(language, namespace, done) {
    if (namespace !== 'translation' || !isLocale(language)) {
      done(null, {});
      return;
    }
    if (language === 'en') { done(null, en); return; }
    void translations[language]().then(module => done(null, module.default), error => done(error, false));
  },
};

i18n.on('languageChanged', (language) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
});

export const i18nReady = i18n.use(backend).use(initReactI18next).init({
  resources: { en: { translation: en } },
  partialBundledLanguages: true,
  fallbackLng: 'en',
  lng: typeof window === 'undefined' ? 'en' : localeRoute(window.location.pathname).locale,
  supportedLngs: [...LOCALES],
  interpolation: { escapeValue: false },
});

export function startClientLanguageDetection(): void {
  if (typeof window === 'undefined') return;
  const route = localeRoute(window.location.pathname);
  // Initial loading already attempted the explicit locale; keep its English recovery state on failure.
  if (route.explicit && !i18n.hasResourceBundle(route.locale, 'translation')) return;
  const language = route.explicit
    ? route.locale
    : isPublicLanguagePath(route.path)
      ? 'en'
      : readLanguagePreference() || 'en';
  if (language !== i18n.language) void i18n.changeLanguage(language);
}

export default i18n;
