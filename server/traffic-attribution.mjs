// Canonical attribution rules shared by the browser and serverless collector.
/** Privacy-safe attribution: no full referrer, query string, click ID or persistent visitor ID. */
export const TRAFFIC_CHANNELS = [
    "organic_search",
    "paid_search",
    "paid_social",
    "social",
    "email",
    "ai_referral",
    "referral",
    "campaign",
    "direct_unknown",
];
export const TRAFFIC_EVENTS = [
    "page_view",
    "product_gate",
    "registration_started",
    "application_submitted",
    "inquiry_submitted",
];
const ownHosts = ["welmes.business", "www.welmes.business"];
const domain = (host, root) => host === root || host.endsWith("." + root);
export function safeTag(value) {
    if (typeof value !== "string")
        return "";
    const text = value.trim().normalize("NFC").toLowerCase().slice(0, 100);
    // Tags are campaign labels, never personal identifiers or URLs.
    return /^[\p{L}\p{N}_ .-]+$/u.test(text) && !/\d{7,}|(?:\d{1,3}\.){3}\d{1,3}/u.test(text)
        ? text
        : "";
}
export function safePage(value) {
    if (typeof value !== "string" || value.length > 400)
        return null;
    const path = value.split(/[?#]/)[0];
    if (!/^\/[a-zA-Z0-9/_-]*$/.test(path))
        return null;
    const normalized = path.replace(/^\/(en|ja|ko|zh-TW|zh|vi|th|id|fil|es|fr|de|ru)(?=\/|$)/, "") || "/";
    if (/^\/(admin|api|reset-password|account|checkout|order-print|pending|wishlist|partners\/(apply|dashboard|products|links|earnings|analytics|payouts|resources))(\/|$)/.test(normalized))
        return null;
    // Detail slugs may carry raw names: retain a stable product ID, not arbitrary user text.
    if (/^\/products\/\d+(\/|$)/.test(normalized))
        return normalized.match(/^\/products\/\d+/)[0];
    if (/^\/brands\/smily-method\/products\/\d+$/.test(normalized))
        return normalized;
    if(/^\/wholesale(?:\/(?:skincare|haircare|makeup|bodycare|fragrance|beauty-tools|oral-care|health-food))?$/.test(normalized))
        return normalized;
    if (normalized === "/" ||
        [
            "/products",
            "/brands",
            "/buying-guide",
            "/about",
            "/register",
            "/login",
            "/support",
            "/terms",
            "/privacy",
        ].includes(normalized) ||
        /^\/brands\/[a-z0-9-]+$/.test(normalized))
        return normalized;
    return null;
}
export function referrerHost(value) {
    if (typeof value !== "string")
        return "";
    try {
        const u = new URL(value);
        return ["https:", "http:"].includes(u.protocol) &&
            /^[a-z0-9.-]+$/.test(u.hostname) && /[a-z]/i.test(u.hostname)
            ? u.hostname.toLowerCase().slice(0, 255)
            : "";
    }
    catch {
        return "";
    }
}
export function attribution(query, referrer) {
    const q = new URLSearchParams(query), host = referrerHost(referrer);
    const external = ownHosts.some((h) => domain(host, h)) ? "" : host;
    const source = safeTag(q.get("utm_source")), medium = safeTag(q.get("utm_medium")), campaign = safeTag(q.get("utm_campaign"));
    const click_signal = q.has("gclid")
        ? "google"
        : q.has("msclkid")
            ? "bing"
            : "";
    const base = {
        source,
        medium,
        campaign,
        referrer_host: external,
        evidence: "tagged",
        click_signal,
    };
    if (q.has("gclid") || q.has("msclkid"))
        return {
            ...base,
            channel: "paid_search",
            source: source || (q.has("gclid") ? "google" : "bing"),
            medium: medium || "cpc",
        };
    if (source || medium || campaign) {
        const social = /^(paid_social|paid-social|social_paid)$/.test(medium);
        const channel = social
            ? "paid_social"
            : /^(cpc|ppc|paidsearch|paid_search|sem)$/.test(medium)
                ? "paid_search"
                : /^(email|e-mail|newsletter)$/.test(medium)
                    ? "email"
                    : /^(social|social-media|social_media)$/.test(medium)
                        ? "social"
                        : medium === "organic"
                            ? "organic_search"
                            : "campaign";
        return { ...base, channel, source: source || "unknown" };
    }
    const ai = [
        "chatgpt.com",
        "chat.openai.com",
        "perplexity.ai",
        "claude.ai",
        "gemini.google.com",
        "copilot.microsoft.com",
        "poe.com",
        "you.com",
        "deepseek.com",
        "grok.com",
    ];
    if (ai.some((h) => domain(external, h)))
        return {
            ...base,
            channel: "ai_referral",
            source: external,
            evidence: "referrer",
        };
    const search = [
        "google.com",
        "google.co.jp",
        "google.co.kr",
        "google.co.uk",
        "google.com.hk",
        "google.com.tw",
        "google.com.vn",
        "google.co.th",
        "google.co.id",
        "google.de",
        "google.fr",
        "google.es",
        "google.ca",
        "google.com.au",
        "google.ru",
        "google.it",
        "google.nl",
        "google.co.in",
        "google.com.br",
        "google.com.sg",
        "google.com.my",
        "google.com.tr",
        "google.co.nz",
        "bing.com",
        "search.yahoo.com",
        "search.yahoo.co.jp",
        "search.naver.com",
        "m.search.naver.com",
        "search.daum.net",
        "duckduckgo.com",
        "baidu.com",
        "yandex.com",
        "yandex.ru",
        "ecosia.org",
        "search.brave.com",
    ];
    if (search.some((h) => domain(external, h)))
        return {
            ...base,
            channel: "organic_search",
            source: external,
            evidence: "referrer",
        };
    const social = [
        "facebook.com",
        "instagram.com",
        "linkedin.com",
        "lnkd.in",
        "t.co",
        "twitter.com",
        "x.com",
        "pinterest.com",
        "youtube.com",
        "tiktok.com",
        "reddit.com",
        "threads.net",
        "threads.com",
        "weibo.com",
    ];
    if (social.some((h) => domain(external, h)))
        return {
            ...base,
            channel: "social",
            source: external,
            evidence: "referrer",
        };
    if (external)
        return {
            ...base,
            channel: "referral",
            source: external,
            evidence: "referrer",
        };
    return {
        ...base,
        channel: "direct_unknown",
        source: "unknown",
        evidence: "unknown",
    };
}
export function parseTrafficEvent(input) {
    if (!input || typeof input !== "object")
        return null;
    const b = input;
    const page = safePage(b.page);
    if (!page ||
        typeof b.session_id !== "string" ||
        typeof b.event_id !== "string" ||
        ![b.session_id, b.event_id].every((v) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)))
        return null;
    if (!TRAFFIC_EVENTS.includes(b.event))
        return null;
    const src = b.attribution;
    if (!src ||
        !TRAFFIC_CHANNELS.includes(src.channel) ||
        !["tagged", "referrer", "unknown"].includes(String(src.evidence)))
        return null;
    if (!["", "google", "bing"].includes(String(src.click_signal ?? "")))
        return null;
    const attr = {
        click_signal: (src.click_signal || ""),
        channel: src.channel,
        source: src.evidence === "referrer" ? referrerHost("https://" + String(src.source || "")) : safeTag(src.source) || "unknown",
        medium: safeTag(src.medium),
        campaign: safeTag(src.campaign),
        referrer_host: referrerHost("https://" + String(src.referrer_host || "")),
        evidence: src.evidence,
    };
    // Host may be empty; reject URL-shaped input instead of retaining its path.
    if (src.referrer_host && !/^[a-z0-9.-]+$/.test(String(src.referrer_host)))
        return null;
    const params = new URLSearchParams();
    if (attr.evidence === "tagged") {
        if (attr.source !== "unknown")
            params.set("utm_source", attr.source);
        if (attr.medium)
            params.set("utm_medium", attr.medium);
        if (attr.campaign)
            params.set("utm_campaign", attr.campaign);
        if (attr.click_signal)
            params.set(attr.click_signal === "google" ? "gclid" : "msclkid", "present");
    }
    const canonical = attribution(params.toString(), attr.referrer_host ? "https://" + attr.referrer_host : "");
    if (canonical.channel !== attr.channel ||
        canonical.evidence !== attr.evidence ||
        canonical.source !== attr.source ||
        canonical.medium !== attr.medium ||
        canonical.campaign !== attr.campaign)
        return null;
    return {
        session_id: b.session_id,
        event_id: b.event_id,
        event: b.event,
        page,
        language: /^(en|ja|ko|zh-TW|zh|vi|th|id|fil|es|fr|de|ru)$/.test(String(b.language))
            ? String(b.language)
            : "en",
        device: ["mobile", "tablet", "desktop"].includes(String(b.device))
            ? String(b.device)
            : "unknown",
        attribution: attr,
    };
}
export function excludedAgent(ua) {
    return /bot\b|crawler|spider|headless|lighthouse|pagespeed|facebookexternalhit|preview|curl\/|wget\//i.test(ua);
}
