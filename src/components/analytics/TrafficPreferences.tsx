import { useEffect, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useStore } from "../../store/useStore";
import {
  analyticsChoice,
  chooseAnalytics,
  trackTraffic,
} from "../../lib/trafficClient";
import { safePage } from "../../lib/traffic";
const enabled = import.meta.env.VITE_TRAFFIC_ANALYTICS_ENABLED === "1";
export default function TrafficPreferences() {
  const location = useLocation();
  const { t } = useTranslation();
  const isAdmin = useStore((s) => s.isAdmin),
    authLoading = useStore((s) => s.authLoading);
  const [choice, setChoice] = useState<string | null>(null),
    [ready, setReady] = useState(false),
    [languagePrompt, setLanguagePrompt] = useState(false),
    [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    queueMicrotask(() => {
      if (alive) {
        setChoice(analyticsChoice());
        setReady(true);
      }
    });
    const changed = () => setChoice(analyticsChoice());
    const show = () => setOpen(true);
    window.addEventListener("welmes-analytics-choice", changed);
    window.addEventListener("welmes-analytics-settings", show);
    return () => {
      alive = false;
      window.removeEventListener("welmes-analytics-choice", changed);
      window.removeEventListener("welmes-analytics-settings", show);
    };
  }, []);
  useEffect(() => {
    if (!enabled || !ready || isAdmin || choice !== null) return;
    const update = () =>
      setLanguagePrompt(
        Boolean(document.querySelector("[data-welmes-language-suggestion]")),
      );
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    queueMicrotask(update);
    return () => observer.disconnect();
  }, [ready, isAdmin, choice]);
  useEffect(() => {
    if (!enabled || !ready || isAdmin || authLoading || choice !== "allow")
      return;
    void trackTraffic("page_view");
    if (location.pathname === "/register")
      void trackTraffic("registration_started");
  }, [location.pathname, location.search, choice, isAdmin, authLoading, ready]);
  if (
    !enabled ||
    !ready ||
    authLoading ||
    (!open && languagePrompt) ||
    isAdmin ||
    !safePage(location.pathname) ||
    (!open && choice !== null)
  )
    return null;
  const select = (v: "allow" | "deny") => {
    chooseAnalytics(v);
    setOpen(false);
  };
  const privacySignal =
    typeof navigator !== "undefined" &&
    (navigator.doNotTrack === "1" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl);
  return (
    <aside
      aria-label={t("analytics.title")}
      className={`mx-auto max-w-3xl rounded-md border border-line bg-[#FAFAF8] p-5 shadow-lg ${location.pathname === "/register"
        ? "order-last my-4 w-[calc(100%-2rem)]"
        : "traffic-preferences fixed inset-x-4 bottom-4 z-[60]"}`}
    >
      <h2 className="text-sm font-semibold">{t("analytics.title")}</h2>
      <p className="mt-2 text-xs leading-5 text-ink-500">
        {t("analytics.description")}
      </p>
      {privacySignal && <p className="mt-2 text-xs">{t("analytics.signal")}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-sm border border-ink-900 px-4 py-2 text-xs"
          onClick={() => select("deny")}
        >
          {t("analytics.reject")}
        </button>
        <button
          type="button"
          disabled={Boolean(privacySignal)}
          className="rounded-sm border border-ink-900 bg-ink-900 px-4 py-2 text-xs text-white disabled:opacity-40"
          onClick={() => select("allow")}
        >
          {t("analytics.accept")}
        </button>
        <Link to="/privacy" className="text-xs underline">
          {t("footer.privacy")}
        </Link>
      </div>
    </aside>
  );
}
