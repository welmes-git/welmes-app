import { useAdminLanguage } from "../../context/AdminLanguageContext";
export default function AdminLanguageSelect() {
  const { a, language, setLanguage } = useAdminLanguage();
  return (
    <label className="text-xs">
      <span className="sr-only">{a("관리자 언어")}</span>
      <select
        aria-label={a("관리자 언어")}
        value={language}
        onChange={(event) =>
          setLanguage(event.target.value === "ja" ? "ja" : event.target.value === "en" ? "en" : "ko")
        }
        className="border border-line rounded-sm bg-white px-2 py-2 text-xs"
      >
        <option value="ko">한국어</option>
        <option value="ja">日本語</option>
        <option value="en">English</option>
      </select>
    </label>
  );
}
