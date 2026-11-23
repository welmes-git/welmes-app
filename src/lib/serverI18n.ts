// Server-only: keep rendering synchronous after import, with an isolated instance per request.
import { createInstance } from 'i18next';
import { LOCALES } from './localeRouting';
import language0 from '../locales/en/translation.json';
import language1 from '../locales/ja/translation.json';
import language2 from '../locales/zh/translation.json';
import language3 from '../locales/zh-TW/translation.json';
import language4 from '../locales/ko/translation.json';
import language5 from '../locales/es/translation.json';
import language6 from '../locales/fr/translation.json';
import language7 from '../locales/de/translation.json';
import language8 from '../locales/vi/translation.json';
import language9 from '../locales/th/translation.json';
import language10 from '../locales/id/translation.json';
import language11 from '../locales/fil/translation.json';
import language12 from '../locales/ru/translation.json';

const resources = {
  'en': { translation: language0 },
  'ja': { translation: language1 },
  'zh': { translation: language2 },
  'zh-TW': { translation: language3 },
  'ko': { translation: language4 },
  'es': { translation: language5 },
  'fr': { translation: language6 },
  'de': { translation: language7 },
  'vi': { translation: language8 },
  'th': { translation: language9 },
  'id': { translation: language10 },
  'fil': { translation: language11 },
  'ru': { translation: language12 },
 };
export function serverI18n(language: string) {
  const instance = createInstance();
  void instance.init({
    resources, lng: language, fallbackLng: 'en', supportedLngs: [...LOCALES],
    initAsync: false, interpolation: { escapeValue: false },
  });
  return instance;
}
