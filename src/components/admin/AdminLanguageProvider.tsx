import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { AdminLanguageContext } from "../../context/AdminLanguageContext";
import {
  formatAdminTranslation,
  resolveAdminLanguage,
} from "../../lib/adminTranslation";
import type { AdminLanguage } from "../../lib/adminTranslation";
import ja from "../../locales/admin/ja.json";
export default function AdminLanguageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { i18n } = useTranslation();
  const [{ language, explicitSelection }, setSelected] = useState(() => {
    let saved = null;
    try {
      if (typeof window !== "undefined")
        saved = localStorage.getItem("welmes-admin-language");
    } catch {
      /* Browsers may disable storage. */
    }
    return {
      language: resolveAdminLanguage(saved, i18n.language),
      explicitSelection: saved === "ko" || saved === "ja",
    };
  });
  const value = useMemo(
    () => ({
      language,
      locale: language === "ja" ? "ja-JP" : "ko-KR",
      active: true,
      explicitSelection,
      a: (message: string | TemplateStringsArray, ...values: unknown[]) =>
        formatAdminTranslation(language, message, values, ja),
      setLanguage: (next: AdminLanguage) => {
        // An explicit session choice remains authoritative if storage is blocked.
        setSelected({ language: next, explicitSelection: true });
        try {
          localStorage.setItem("welmes-admin-language", next);
        } catch {
          /* Keep the session usable without storage. */
        }
      },
    }),
    [language, explicitSelection],
  );
  return (
    <AdminLanguageContext.Provider value={value}>
      {children}
    </AdminLanguageContext.Provider>
  );
}
