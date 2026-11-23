import { attribution, safePage } from "./traffic";
import { supabase } from "./supabase";
import type { Attribution, TrafficEvent } from "./traffic";
const PREF = "welmes-analytics-choice",
  KEY = "welmes-analytics-session";
const pending = new Map<string, Promise<void>>();
let lastPage = "",
  lastPageAt = 0;
const entry =
  typeof window !== "undefined"
    ? attribution(window.location.search, document.referrer)
    : null;
export function analyticsChoice(): string | null {
  try {
    return localStorage.getItem(PREF);
  } catch {
    return null;
  }
}
export function trackingAllowed() {
  return (
    typeof window !== "undefined" &&
    analyticsChoice() === "allow" &&
    navigator.doNotTrack !== "1" &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl
  );
}
export function chooseAnalytics(value: "allow" | "deny") {
  try {
    localStorage.setItem(PREF, value);
    if (value === "deny") sessionStorage.removeItem(KEY);
  } catch {
    /* Fail closed. */
  }
  window.dispatchEvent(new Event("welmes-analytics-choice"));
}
export function openAnalyticsChoices() {
  window.dispatchEvent(new Event("welmes-analytics-settings"));
}
export async function trackTraffic(
  event: TrafficEvent,
  options: { page?: string; token?: string; receipt?: string } = {},
) {
  if (
    import.meta.env.VITE_TRAFFIC_ANALYTICS_ENABLED !== "1" ||
    !trackingAllowed() ||
    document.visibilityState === "hidden" ||
    navigator.webdriver
  )
    return;
  const page = safePage(options.page || location.pathname);
  if (!page) return;
  if (
    ![
      "welmes.business",
      "www.welmes.business",
      "127.0.0.1",
      "localhost",
    ].includes(location.hostname)
  )
    return;
  try {
    const now = Date.now();
    let session: {
      id: string;
      attribution: Attribution;
      last: number;
      created: number;
      unused?: never;
    } | null = null;
    try {
      session = JSON.parse(sessionStorage.getItem(KEY) || "null");
    } catch {
      /* Start clean. */
    }
    if (
      !session ||
      now - session.last > 30 * 60 * 1000 ||
      now - session.created > 24 * 60 * 60 * 1000
    )
      session = {
        id: crypto.randomUUID(),
        attribution: entry || attribution(location.search, document.referrer),
        last: now,
        created: now,
      };
    const fingerprint = session.id + ":" + event + ":" + page;
    if (pending.has(fingerprint)) return pending.get(fingerprint);
    if (
      event === "page_view" &&
      lastPage === location.pathname &&
      now - lastPageAt < 2000
    )
      return;
    if (event === "page_view") {
      lastPage = location.pathname;
      lastPageAt = now;
    }
    session.last = now;
    sessionStorage.setItem(KEY, JSON.stringify(session));
    const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent)
      ? "tablet"
      : /Mobi|iPhone|Android/i.test(navigator.userAgent)
        ? "mobile"
        : "desktop";
    const body = {
      event_id: crypto.randomUUID(),
      session_id: session.id,
      event,
      page,
      language: document.documentElement.lang || "en",
      device,
      attribution: session.attribution,
      ...(event === 'inquiry_submitted' && options.receipt ? { receipt: options.receipt } : {}),
    };
    const token =
      options.token ||
      (await supabase.auth.getSession()).data.session?.access_token;
    if (!trackingAllowed()) return;
    const send = fetch("/api/traffic", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
      keepalive: true,
      signal: AbortSignal.timeout(4000),
    })
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => pending.delete(fingerprint));
    pending.set(fingerprint, send);
    return send;
  } catch {
    /* Measurement must never block navigation, signup or purchase. */
  }
}
