import type { TrafficChannel } from "./traffic";
export const CHANNEL_LABELS: Record<TrafficChannel, string> = {
  organic_search: "자연 검색",
  paid_search: "검색 광고",
  paid_social: "SNS 광고",
  social: "SNS",
  email: "이메일",
  ai_referral: "AI 추천",
  referral: "외부 사이트",
  campaign: "태그 캠페인",
  direct_unknown: "직접 · 출처 미확인",
};
export type TrafficRow = {
  key: string;
  sessions: number;
  applications?: number;
  organic?: number;
  ai?: number;
  channel?: TrafficChannel;
  source?: string;
  medium?: string;
};
export type SearchRow = {
  label: string;
  clicks: number;
  impressions: number;
  position: number;
};
export type SearchImport = {
  id: number;
  created_at: string;
  start_date: string;
  end_date: string;
  dimension: "page" | "query" | "country" | "device";
  row_count: number;
  rows: SearchRow[];
};
export interface TrafficSnapshot {
  generated_at: string;
  start: string;
  end: string;
  first_seen: string | null;
  coverage_start?: string | null;
  previous_sessions: number;
  summary: {
    sessions: number;
    organic: number;
    ai: number;
    tagged?: number;
    observed?: number;
    unknown: number;
    unknown_country: number;
    pageviews: number;
    applications: number;
    inquiries: number;
  };
  daily: { day: string; sessions: number; organic: number; ai: number }[];
  countries: TrafficRow[];
  channels: TrafficRow[];
  sources: TrafficRow[];
  landings: TrafficRow[];
  languages: TrafficRow[];
  devices: TrafficRow[];
  campaigns: TrafficRow[];
  funnel: { key: string; events: number; sessions: number }[];
  search_imports: SearchImport[];
  journeys?: TrafficRow[];
  last_pages?: TrafficRow[];
  facets?: { countries: string[] };
}
export function percentage(value: number, total: number) {
  return total > 0 ? (100 * value) / total : null;
}
export function searchTotals(rows: SearchRow[]) {
  const clicks = rows.reduce((n, r) => n + r.clicks, 0),
    impressions = rows.reduce((n, r) => n + r.impressions, 0);
  return {
    clicks,
    impressions,
    ctr: percentage(clicks, impressions),
    position: impressions
      ? rows.reduce((n, r) => n + r.position * r.impressions, 0) / impressions
      : null,
  };
}
/** RFC4180 quoting, BOM, CRLF; never infer missing dates or missing metrics. */
export function parseSearchCsv(
  text: string,
  dimension: SearchImport["dimension"],
): SearchRow[] {
  if (text.length > 500000) throw Error("SEARCH_CSV_TOO_LARGE");
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (quoted) {
        quoted = false;
      } else if (field === "") {
        quoted = true;
      } else throw Error("SEARCH_CSV_INVALID");
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw Error("SEARCH_CSV_INVALID");
  row.push(field);
  if (row.some((v) => v.trim())) rows.push(row);
  const headers = rows.shift()?.map((v) => v.trim().toLowerCase()) || [];
  const aliases = {
    label:
      dimension === "page"
        ? [
            "top pages",
            "pages",
            "page",
            "上位のページ",
            "ページ",
            "상위 페이지",
            "페이지",
          ]
        : dimension === "query"
          ? [
              "top queries",
              "queries",
              "query",
              "上位のクエリ",
              "クエリ",
              "인기 검색어",
              "상위 검색어",
              "검색어",
            ]
          : dimension === "country"
            ? ["countries", "country", "国", "국가"]
            : ["devices", "device", "デバイス", "기기"],
    clicks: ["clicks", "クリック数", "클릭수", "클릭 수"],
    impressions: ["impressions", "表示回数", "노출수", "노출 수"],
    position: [
      "position",
      "average position",
      "掲載順位",
      "平均掲載順位",
      "게재순위",
      "평균 게재순위",
      "평균 순위",
    ],
  };
  const col = (key: keyof typeof aliases) =>
    headers.findIndex((h) => aliases[key].includes(h));
  const index = {
    label: col("label"),
    clicks: col("clicks"),
    impressions: col("impressions"),
    position: col("position"),
  };
  if (Object.values(index).some((v) => v < 0))
    throw Error("SEARCH_CSV_HEADERS");
  if (!rows.length || rows.length > 1000) throw Error("SEARCH_CSV_ROWS");
  const seen = new Set<string>();
  return rows.map((r) => {
    const label = r[index.label]?.trim();
    const clicks = Number(r[index.clicks]?.replaceAll(",", "")),
      impressions = Number(r[index.impressions]?.replaceAll(",", "")),
      position = Number(r[index.position]);
    if (
      !label ||
      label.length > 300 ||
      !r[index.clicks]?.trim() ||
      !r[index.impressions]?.trim() ||
      !r[index.position]?.trim() ||
      !Number.isSafeInteger(clicks) ||
      !Number.isSafeInteger(impressions) ||
      clicks < 0 ||
      impressions < clicks ||
      !Number.isFinite(position) ||
      position < 0 ||
      position > 1000
    )
      throw Error("SEARCH_CSV_INVALID");
    if (seen.has(label)) throw Error("SEARCH_CSV_DUPLICATE");
    seen.add(label);
    if (dimension === "page") {
      try {
        const url = new URL(label);
        if (
          url.protocol !== "https:" ||
          !["welmes.business", "www.welmes.business"].includes(url.hostname) ||
          url.search ||
          url.hash ||
          url.username ||
          url.password
        )
          throw Error();
      } catch {
        throw Error("SEARCH_CSV_PROPERTY");
      }
    }
    return { label, clicks, impressions, position };
  });
}
export function trafficInsights(
  data: TrafficSnapshot,
): { title: string; detail: string }[] {
  const s = data.summary,
    insights: { title: string; detail: string }[] = [];
  if (s.sessions < 20)
    return [
      {
        title: "표본을 더 모아 주세요.",
        detail:
          "20세션 미만의 작은 표본입니다. 국가·채널의 우열이나 전환율을 단정하지 마세요.",
      },
    ];
  if (s.unknown / s.sessions >= 0.4)
    insights.push({
      title: "캠페인 출처를 정리하세요.",
      detail:
        "출처 미확인이 40% 이상입니다. 이메일·SNS·광고 링크의 UTM 설정을 점검하세요.",
    });
  if (s.organic >= 20 && s.applications === 0)
    insights.push({
      title: "검색 유입의 가입 경로를 점검하세요.",
      detail:
        "검색 유입은 있지만 사업자 신청 완료가 관측되지 않았습니다. 랜딩 설명·가입 안내·모바일 입력 과정을 확인하세요.",
    });
  if (s.ai >= 10)
    insights.push({
      title: "AI 유입 랜딩의 정보를 보강하세요.",
      detail:
        "AI 경유 방문이 관측됩니다. 공급 조건·회사 정보·사업자 가입 안내를 방문 페이지에서 쉽게 확인하도록 개선하세요.",
    });
  if (s.applications > 0)
    insights.push({
      title: "신청으로 이어지는 경로를 확장하세요.",
      detail:
        "국가·채널·랜딩별 신청 전환율을 함께 확인하고, 충분한 표본이 있는 경로부터 콘텐츠와 영업 활동을 확장하세요.",
    });
  return insights.length
    ? insights
    : [
        {
          title: "기간을 늘려 추이를 확인하세요.",
          detail:
            "동일한 조건에서 여러 기간을 비교하고, 단일 날짜의 변동만으로 광고나 콘텐츠를 판단하지 마세요.",
        },
      ];
}
