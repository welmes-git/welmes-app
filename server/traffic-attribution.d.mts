/** Privacy-safe attribution: no full referrer, query string, click ID or persistent visitor ID. */
export declare const TRAFFIC_CHANNELS: readonly ["organic_search", "paid_search", "paid_social", "social", "email", "ai_referral", "referral", "campaign", "direct_unknown"];
export type TrafficChannel = (typeof TRAFFIC_CHANNELS)[number];
export declare const TRAFFIC_EVENTS: readonly ["page_view", "product_gate", "registration_started", "application_submitted", "inquiry_submitted"];
export type TrafficEvent = (typeof TRAFFIC_EVENTS)[number];
export type Attribution = {
    channel: TrafficChannel;
    source: string;
    medium: string;
    campaign: string;
    referrer_host: string;
    evidence: "tagged" | "referrer" | "unknown";
    click_signal: "google" | "bing" | "";
};
export declare function safeTag(value: unknown): string;
export declare function safePage(value: unknown): string | null;
export declare function referrerHost(value: unknown): string;
export declare function attribution(query: string, referrer: string): Attribution;
export declare function parseTrafficEvent(input: unknown): {
    session_id: string;
    event_id: string;
    event: TrafficEvent;
    page: string;
    language: string;
    device: string;
    attribution: Attribution;
};
export declare function excludedAgent(ua: string): boolean;
