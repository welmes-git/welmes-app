export type AdminLanguage = "ko" | "ja";
export type AdminTranslator = (
  message: string | TemplateStringsArray,
  ...values: unknown[]
) => string;
export function formatAdminTranslation(
  language: AdminLanguage,
  message: string | TemplateStringsArray,
  values: unknown[],
  translations: Record<string, string>,
): string {
  const key =
    typeof message === "string"
      ? message
      : message
          .map(
            (part, index) =>
              part + (index < message.length - 1 ? `{${index}}` : ""),
          )
          .join("");
  const text =
    language === "ja"
      ? Object.prototype.hasOwnProperty.call(translations, key)
        ? translations[key]
        : key
      : key;
  return text.replace(/\{(\d+)\}/g, (match, index) =>
    Number(index) < values.length ? String(values[Number(index)] ?? "") : match,
  );
}
export function resolveAdminLanguage(
  saved: string | null,
  siteLanguage: string,
): AdminLanguage {
  return saved === "ko" || saved === "ja"
    ? saved
    : siteLanguage.toLowerCase().startsWith("ja")
      ? "ja"
      : "ko";
}
