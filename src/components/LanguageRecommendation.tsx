import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import {
  LOCALES,
  LANGUAGE_NAMES,
  localeRoute,
  localePath,
  preferredLanguage,
  readLanguagePreference,
  isPublicLanguagePath,
  authCallbackEntry,
} from '../lib/localeRouting';
import type { Locale } from '../lib/localeRouting';
import { changeSiteLanguage } from '../lib/changeLanguage';
const PROMPT: Record<Locale, string> = {
  en: 'Choose your preferred language.',
  ja: '表示する言語を選択してください。',
  zh: '请选择您偏好的语言。',
  'zh-TW': '請選擇您偏好的語言。',
  ko: '사용할 언어를 선택해 주세요.',
  es: 'Elige tu idioma preferido.',
  fr: 'Choisissez votre langue.',
  de: 'Wählen Sie Ihre Sprache.',
  vi: 'Chọn ngôn ngữ bạn muốn sử dụng.',
  th: 'เลือกภาษาที่คุณต้องการ',
  id: 'Pilih bahasa yang Anda inginkan.',
  fil: 'Piliin ang wikang gusto mong gamitin.',
  ru: 'Выберите предпочитаемый язык.',
};
export default function LanguageRecommendation() {
  const { pathname } = useLocation();
  const [selected, setSelected] = useState<Locale>('en');
  const [visible, setVisible] = useState(false);
  const [launcherHeight, setLauncherHeight] = useState(0);
  useEffect(() => {
    if (!visible) return;
    const launcher = document.querySelector<HTMLElement>('[data-support-launcher]');
    if (!launcher) { queueMicrotask(() => setLauncherHeight(0)); return; }
    const measure = () => setLauncherHeight(launcher.getBoundingClientRect().height);
    queueMicrotask(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(launcher);
    return () => observer.disconnect();
  }, [visible, pathname]);
  useEffect(() => {
    const route = localeRoute(window.location.pathname);
    if (!isPublicLanguagePath(pathname) || route.explicit || authCallbackEntry)
      return;
    const stored = readLanguagePreference();
    if (stored) {
      if (stored !== 'en')
        window.location.replace(
          localePath(route.path, stored) +
            window.location.search +
            window.location.hash,
        );
      return;
    }
    try {
      if (localStorage.getItem('welmes-language-dismissed')) return;
    } catch {
      /* Optional storage. */
    }
    let alive = true;
    const languages = navigator.languages?.length
      ? navigator.languages
      : [navigator.language];
    const recommended = preferredLanguage(languages);
    queueMicrotask(() => {
      if (alive) {
        setSelected(recommended);
        setVisible(recommended !== 'en');
      }
    });
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    // If the browser is set to English, use the visitor's country for a local-language suggestion.
    if (recommended === 'en') {
      timeout = setTimeout(() => controller.abort(), 1500);
      void fetch('/api/locale', { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (alive && data) {
            const language = preferredLanguage([], data.country);
            setSelected(language);
            setVisible(language !== 'en');
          }
        })
        .catch(() => {})
        .finally(() => clearTimeout(timeout));
    }
    return () => {
      alive = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [pathname]);
  if (!visible) return null;
  return (
    <aside
      data-welmes-language-suggestion
      aria-label="Language suggestion"
      style={{ bottom: launcherHeight ? `calc(var(--support-bottom-gap) + ${launcherHeight + 12}px)` : "var(--support-bottom-gap)" }}
      className="language-recommendation fixed left-4 right-4 z-30 border border-line bg-[#FAFAF8] px-4 py-3 shadow-lg"
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[180px]">
          <p className="text-sm text-ink-700">
            Choose your preferred language.
          </p>
          <p lang={selected} className="text-xs text-ink-500 mt-1">
            {PROMPT[selected]}
          </p>
        </div>
        <label className="sr-only" htmlFor="recommended-language">
          Preferred language
        </label>
        <select
          id="recommended-language"
          value={selected}
          onChange={(e) => setSelected(e.target.value as Locale)}
          className="border border-line bg-white p-2 text-sm"
        >
          {LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {LANGUAGE_NAMES[locale]}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            setVisible(false);
            changeSiteLanguage(selected);
          }}
          className="bg-ink-900 text-white px-5 py-2 text-sm"
        >
          Continue
        </button>
        <button
          aria-label="Dismiss language suggestion"
          onClick={() => {
            setVisible(false);
            try {
              localStorage.setItem('welmes-language-dismissed', '1');
            } catch {
              /* Optional storage. */
            }
          }}
          className="p-2 text-ink-500"
        >
          <X size={18} />
        </button>
      </div>
    </aside>
  );
}
