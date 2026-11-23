import i18n from '../i18n';
import {prepareTraditionalChinese} from './traditionalChinese';
import {
  isPublicLanguagePath,
  localePath,
  localeRoute,
  saveLanguagePreference,
} from './localeRouting';
export async function changeSiteLanguage(language: string) {
  saveLanguagePreference(language);
  const route = localeRoute(window.location.pathname);
  if (isPublicLanguagePath(route.path)) {
    const next =
      localePath(route.path, language) +
      window.location.search +
      window.location.hash;
    if (
      next !==
      window.location.pathname + window.location.search + window.location.hash
    )
      window.location.assign(next);
  } else {
    if (language === 'zh-TW') await prepareTraditionalChinese();
    await i18n.changeLanguage(language);
  } // Keep unsaved forms and auth callback tokens intact.
}
