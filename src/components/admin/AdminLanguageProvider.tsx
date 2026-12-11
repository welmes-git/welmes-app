import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { AdminLanguageContext } from "../../context/AdminLanguageContext";
import {
  formatAdminTranslation,
  resolveAdminLanguage,
} from "../../lib/adminTranslation";
import type { AdminLanguage } from "../../lib/adminTranslation";
import ja from "../../locales/admin/ja.json";
import en from "../../locales/admin/en.json";
import { useStore } from '../../store/useStore';
import { adminLanguageStorageKey } from '../../lib/adminTranslation';
export default function AdminLanguageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { i18n } = useTranslation();
  const operatorId = useStore(state => state.currentUser?.authId || state.currentUser?.id);
  return <OperatorLanguage key={`${operatorId || 'guest'}:${i18n.language}`} operatorId={operatorId} siteLanguage={i18n.language}>{children}</OperatorLanguage>;
}

function OperatorLanguage({operatorId,siteLanguage,children}:{operatorId:string|undefined;siteLanguage:string;children:React.ReactNode}) {
  const storageKey=adminLanguageStorageKey(operatorId);
  const [{ language, explicitSelection }, setSelected] = useState(() => {
    let saved = null;
    try {
      if (typeof window !== "undefined")
        saved = localStorage.getItem(storageKey);
    } catch {
      /* Browsers may disable storage. */
    }
    return {
      language: resolveAdminLanguage(saved, siteLanguage),
      explicitSelection: saved === "ko" || saved === "ja" || saved === "en",
    };
  });
  const value = useMemo(
    () => ({
      language,
      locale: language === "ja" ? "ja-JP" : language === "en" ? "en-US" : "ko-KR",
      active: true,
      explicitSelection,
      a: (message: string | TemplateStringsArray, ...values: unknown[]) =>
        formatAdminTranslation(language, message, values, language === 'en' ? en : ja),
      setLanguage: (next: AdminLanguage) => {
        // An explicit session choice remains authoritative if storage is blocked.
        setSelected({ language: next, explicitSelection: true });
        try {
          localStorage.setItem(storageKey, next);
        } catch {
          /* Keep the session usable without storage. */
        }
      },
    }),
    [language, explicitSelection, storageKey],
  );
  return (
    <AdminLanguageContext.Provider value={value}>
      {children}
    </AdminLanguageContext.Provider>
  );
}
