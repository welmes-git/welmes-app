import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { parseTrafficEvent, excludedAgent } from "../server/traffic-attribution.mjs";
import { inquiryConversion, inquiryGuestIdentity } from '../server/inquiry-conversion.mjs';
const reply = (status: number) =>
  new Response(null, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function collectTraffic(
  req: Request,
  env: NodeJS.ProcessEnv = process.env,
  { db: injectedDb }: { db?: SupabaseClient } = {},
): Promise<Response> {
  if (req.method === "GET") {
    const key = env.SUPABASE_SERVICE_ROLE_KEY,
      url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    if (!url || !key) return reply(503);
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!token) return reply(401);
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return reply(401);
    const member = await db
      .from("members")
      .select("is_admin")
      .eq("auth_id", data.user.id)
      .maybeSingle();
    if (member.error) return reply(503);
    if (!member.data?.is_admin) return reply(403);
    const storage = await db
      .from("traffic_metadata")
      .select("first_seen,last_seen")
      .eq("id", true)
      .maybeSingle();
    if (storage.error) return reply(503);
    return Response.json(
      {
        last_seen: storage.data?.last_seen || null,
        enabled: env.TRAFFIC_ANALYTICS_ENABLED === "1",
        retention_days: 90,
        events_per_minute: 600,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (req.method !== "POST") return reply(405);
  if (env.TRAFFIC_ANALYTICS_ENABLED !== "1") return reply(503);
  const origin = req.headers.get("origin");
  const allowed = (
    env.TRAFFIC_ALLOWED_ORIGINS ||
    "https://www.welmes.business,https://welmes.business"
  ).split(",");
  if (!origin || !allowed.includes(origin)) return reply(403);
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    excludedAgent(req.headers.get("user-agent") || "") ||
    req.headers.get("dnt") === "1" ||
    req.headers.get("sec-gpc") === "1"
  )
    return reply(204);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply(415);
  if (Number(req.headers.get("content-length") || 0) > 4096) return reply(413);
  let text: string;
  try {
    text = await req.text();
  } catch {
    return reply(400);
  }
  if (new TextEncoder().encode(text).length > 4096) return reply(413);
  let event;
  let input;
  try {
    input = JSON.parse(text);
    event = parseTrafficEvent(input);
  } catch {
    return reply(400);
  }
  if (!event) return reply(400);
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL,
    key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return reply(503);
  const db = injectedDb || createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let conversion: string | null = null;
  let identity = inquiryGuestIdentity(req.headers.get('cookie') || '');
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (token) {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return reply(401);
    identity = data.user.id;
    const member = await db
      .from("members")
      .select("id,is_admin,application_state,application_revision,submitted_at")
      .eq("auth_id", data.user.id)
      .maybeSingle();
    if (member.error) return reply(503);
    if (member.data?.is_admin) return reply(204);
    if (event.event === "application_submitted") {
      if (
        !member.data ||
        !member.data.submitted_at ||
        !Number.isFinite(new Date(member.data.submitted_at).getTime()) ||
        member.data.application_state !== "submitted" ||
        Date.now() - new Date(member.data.submitted_at).getTime() >
          5 * 60 * 1000
      )
        return reply(403);
      conversion = createHmac("sha256", key)
        .update(
          "application:" +
            data.user.id +
            ":" +
            member.data.application_revision,
        )
        .digest("hex");
    }
    if (event.event === "inquiry_submitted" && !input.receipt) {
      const result = await db
        .from("support_messages")
        .select("id")
        .eq("sender_id", member.data?.id || data.user.id)
        .eq("role", "member")
        .gte("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString())
        .order("created_at", { ascending: false })
        .limit(1);
      if (result.error) return reply(503);
      if (!result.data?.length) return reply(403);
      conversion = createHmac("sha256", key)
        .update("inquiry:" + String(result.data[0].id))
        .digest("hex");
    }
  } else if (
    event.event === 'application_submitted' || event.event === 'inquiry_submitted' && !input.receipt
  )
    return reply(401);
  if (event.event === 'inquiry_submitted' && input.receipt) {
    conversion = inquiryConversion(input.receipt, identity, key);
    if (!conversion) return reply(403);
  }
  const rawCountry = req.headers.get("x-vercel-ip-country");
  const country =
    rawCountry && /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "ZZ";
  const { error } = await db.rpc("record_traffic_event", {
    p_event: event,
    p_country: country,
    p_conversion: conversion,
  });
  return reply(
    error ? (error.message.includes("TRAFFIC_RATE_LIMIT") ? 429 : 503) : 204,
  );
}
type Req = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};
type Res = {
  status: (n: number) => Res;
  setHeader: (key: string, value: string) => void;
  end: () => void;
};
export default async function handler(req: Request | Req, res?: Res) {
  if (req instanceof Request) return collectTraffic(req);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers))
    if (value) headers.set(key, Array.isArray(value) ? value.join(",") : value);
  const response = await collectTraffic(
    new Request("https://www.welmes.business/api/traffic", {
      method: req.method,
      headers,
      ...(req.method === "POST"
        ? {
            body:
              typeof req.body === "string"
                ? req.body
                : JSON.stringify(req.body),
          }
        : {}),
    }),
  );
  if (res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(response.status).end();
  }
  return response;
}
