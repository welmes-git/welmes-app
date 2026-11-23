import { createContext, useContext } from "react";
import { formatAdminTranslation } from "../lib/adminTranslation";
import type { AdminLanguage, AdminTranslator } from "../lib/adminTranslation";
const defaultTranslator: AdminTranslator = (message, ...values) =>
  formatAdminTranslation("ko", message, values, {});
export const AdminLanguageContext = createContext<{
  language: AdminLanguage;
  locale: string;
  a: AdminTranslator;
  setLanguage: (language: AdminLanguage) => void;
  active: boolean;
  explicitSelection?: boolean;
}>({
  language: "ko",
  locale: "ko-KR",
  a: defaultTranslator,
  setLanguage: () => {},
  active: false,
  explicitSelection: false,
});
export function useAdminLanguage() {
  return useContext(AdminLanguageContext);
}
