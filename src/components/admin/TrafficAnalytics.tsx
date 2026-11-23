import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Download,
  RefreshCw,
  Search,
  Globe2,
  Route,
  Info,
  Upload,
  ShieldCheck,
} from "lucide-react";
import {
  fetchTrafficSnapshot,
  importSearchConsoleReport,
  fetchTrafficCollectionHealth,
} from "../../lib/db";
import { useAdminLanguage } from "../../context/AdminLanguageContext";
import { downloadConsoleCsv, growthPercent } from "../../lib/adminConsole";
import {
  CHANNEL_LABELS,
  parseSearchCsv,
  percentage,
  searchTotals,
  trafficInsights,
} from "../../lib/trafficReporting";
import type {
  TrafficSnapshot,
  TrafficRow,
  SearchImport,
  SearchRow,
} from "../../lib/trafficReporting";
import { LANGUAGE_NAMES } from "../../lib/localeRouting";
import type { Locale } from "../../lib/localeRouting";
import type { TrafficChannel } from "../../lib/traffic";
import SearchConsoleApiPanel from "./SearchConsoleApiPanel";
type Mode = "overview" | "acquisition" | "pages" | "search" | "quality";
const MODES: { id: Mode; label: string }[] = [
  { id: "overview", label: "유입 요약" },
  { id: "acquisition", label: "국가 · 채널 · AI" },
  { id: "pages", label: "랜딩 · 캠페인" },
  { id: "search", label: "검색 성과" },
  { id: "quality", label: "측정 기준 · 한계" },
];
const ERRORS: Record<string, string> = {
  SEARCH_CSV_TOO_LARGE: "CSV 파일은 500KB 이하로 업로드해 주세요.",
  SEARCH_CSV_INVALID: "CSV 값이나 따옴표 형식이 올바르지 않습니다.",
  SEARCH_CSV_HEADERS:
    "Search Console 내보내기의 항목·클릭수·노출수·평균 순위 열이 필요합니다.",
  SEARCH_CSV_ROWS: "CSV는 1~1,000행만 가져올 수 있습니다.",
  SEARCH_CSV_DUPLICATE:
    "동일한 항목이 중복되어 있습니다. 합산하지 않고 업로드를 중지했습니다.",
  SEARCH_CSV_PROPERTY:
    "WELMES HTTPS 주소만 허용합니다. 쿼리 문자열과 인증 정보는 제외해 주세요.",
};
export default function TrafficAnalytics({
  revision = 0,
}: {
  revision?: number;
}) {
  const { a, locale } = useAdminLanguage();
  const [mode, setMode] = useState<Mode>("overview"),
    [days, setDays] = useState(30),
    [country, setCountry] = useState(""),
    [channel, setChannel] = useState(""),
    [language, setLanguage] = useState("");
  const [data, setData] = useState<TrafficSnapshot | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0);
  const [health, setHealth] = useState<
    "checking" | "active" | "off" | "unknown"
  >("checking");
  const [dimension, setDimension] = useState<SearchImport["dimension"]>("page"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [draft, setDraft] = useState<SearchRow[]>([]),
    [importError, setImportError] = useState(""),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState(false),
    [importId, setImportId] = useState<number | null>(null);
  const number = (n: number) => new Intl.NumberFormat(locale).format(n);
  const pct = (n: number | null) =>
    n === null
      ? "—"
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n) +
        "%";
  const date = (d: string) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(d));
  const countryName = (code: string) =>
    code === "ZZ"
      ? a("국가 미확인")
      : new Intl.DisplayNames([locale], { type: "region" }).of(code) || code;
  useEffect(() => {
    let stale = false;
    setLoading(true);
    setError("");
    void fetchTrafficSnapshot(days, country, channel, language)
      .then((result) => {
        if (!stale) setData(result);
      })
      .catch((error) => {
        if (!stale) {
          setData(null);
          setError(
            error.message === "TRAFFIC_NOT_CONNECTED"
              ? "유입 분석 저장소가 아직 연결되지 않았습니다."
              : "유입 분석 데이터를 불러오지 못했습니다.",
          );
        }
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [days, country, channel, language, version, revision]);
  useEffect(() => {
    let stale = false;
    void fetchTrafficCollectionHealth()
      .then((enabled) => {
        if (!stale) setHealth(enabled ? "active" : "off");
      })
      .catch(() => {
        if (!stale) setHealth("unknown");
      });
    return () => {
      stale = true;
    };
  }, [version, revision]);
  const total = data?.summary.sessions || 0;
  const selected =
    data?.search_imports.find((i) => i.id === importId) ||
    data?.search_imports[0];
  const searchStats = useMemo(
    () => searchTotals(selected?.rows || []),
    [selected],
  );
  const displayLabel = (key: string, type: string) =>
    type === "country"
      ? countryName(key)
      : type === "channel"
        ? a(CHANNEL_LABELS[key as TrafficChannel] || key)
        : type === "language"
          ? LANGUAGE_NAMES[key as Locale] || key
          : type === "device"
            ? a(
                (
                  {
                    mobile: "모바일",
                    tablet: "태블릿",
                    desktop: "데스크톱",
                    unknown: "기기 미확인",
                  } as Record<string, string>
                )[key] || key,
              )
            : key === "unknown"
              ? a("출처 미확인")
              : key;
  const table = (
    title: string,
    rows: TrafficRow[],
    type: string,
    conversion = false,
  ) => (
    <section className="console-panel min-w-0">
      <div className="p-5 border-b border-line flex justify-between items-start gap-3">
        <h3 className="font-semibold">{a(title)}</h3>
        <button
          type="button"
          disabled={!rows.length}
          aria-label={a("{0} CSV 다운로드", a(title))}
          className="text-xs underline disabled:opacity-40"
          onClick={() =>
            downloadConsoleCsv(
              "welmes-traffic-" + type + ".csv",
              [
                a(title),
                a("방문 세션"),
                a("점유율"),
                ...(conversion ? [a("사업자 신청 세션")] : []),
              ],
              rows.map((r) => [
                displayLabel(r.key, type),
                r.sessions,
                pct(percentage(r.sessions, total)),
                ...(conversion ? [r.applications || 0] : []),
              ]),
            )
          }
        >
          <Download size={15} />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{a(title)}</caption>
          <thead>
            <tr className="text-xs text-ink-500 bg-[#FAFAF8]">
              <th className="p-4 text-left font-normal">{a("항목")}</th>
              <th className="p-4 text-right font-normal">{a("세션")}</th>
              <th className="p-4 text-right font-normal">
                {conversion ? a("신청 전환율") : a("비중")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr
                  key={
                    r.key +
                    (r.channel || "") +
                    (r.source || "") +
                    (r.medium || "")
                  }
                  className="border-t border-line"
                >
                  <td className="p-4 max-w-[280px] break-words">
                    <span>{displayLabel(r.key, type)}</span>
                    {r.channel && (
                      <span className="block text-[11px] text-ink-500 mt-1">
                        {a(CHANNEL_LABELS[r.channel])}
                      </span>
                    )}
                    {r.source && (
                      <span className="block text-[11px] text-ink-500 mt-1">
                        {r.source} / {r.medium || "—"}
                      </span>
                    )}
                  </td>
                  <td className="p-4 text-right tabular-nums">
                    {number(r.sessions)}
                  </td>
                  <td className="p-4 text-right tabular-nums">
                    {pct(
                      percentage(
                        conversion ? r.applications || 0 : r.sessions,
                        conversion ? r.sessions : total,
                      ),
                    )}
                    {conversion && (
                      <span className="block text-[10px] text-ink-500">
                        {a("신청 {0}세션", number(r.applications || 0))}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="p-6 text-center text-ink-500">
                  {a("이 조건의 수집 데이터가 없습니다.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
  const upload = async (file: File | undefined) => {
    setImportError("");
    setSaved(false);
    setDraft([]);
    if (!file) return;
    if (file.size > 500000) {
      setImportError(ERRORS.SEARCH_CSV_TOO_LARGE);
      return;
    }
    try {
      setDraft(parseSearchCsv(await file.text(), dimension));
    } catch (e) {
      setImportError(ERRORS[(e as Error).message] || ERRORS.SEARCH_CSV_INVALID);
    }
  };
  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSaved(false);
    setImportError("");
    try {
      await importSearchConsoleReport(start, end, dimension, draft);
      setDraft([]);
      setSaved(true);
      setVersion((v) => v + 1);
    } catch {
      setImportError(
        "검색 성과를 저장하지 못했습니다. 날짜·권한·파일을 확인해 주세요.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-widest text-ink-500">
            SEO / GEO INTELLIGENCE
          </p>
          <h1 className="mt-2 text-2xl md:text-3xl font-semibold">
            {a("바이어가 찾아오는 경로를 이해하세요.")}
          </h1>
          <p className="text-sm text-ink-500 mt-3 max-w-3xl">
            {a(
              "관측한 유입과 검증된 사업자 신청을 연결합니다. 검색 노출·AI 추천·출처 미확인을 구분합니다.",
            )}
          </p>
        </div>
        <button
          className="console-button flex gap-2 items-center"
          onClick={() => setVersion((v) => v + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} />
          {a("새로 조회")}
        </button>
      </div>
      <div className="console-panel p-4 flex flex-wrap gap-3 items-center text-xs">
        <span className="inline-flex gap-2 items-center">
          <ShieldCheck size={16} />
          {a(
            health === "active"
              ? "수집 서버 활성"
              : health === "off"
                ? "수집 서버 중지"
                : health === "checking"
                  ? "수집 상태 확인 중"
                  : "수집 서버 상태 확인 필요",
          )}
        </span>
        <span className="text-ink-500">
          {a("동의한 브라우저 방문만 집계 · 관리자 제외 · 일본 시간 기준")}
        </span>
        {data?.first_seen && (
          <span className="ml-auto text-ink-500">
            {a("최초 수집 {0}", date(data.first_seen))}
          </span>
        )}
      </div>
      {import.meta.env.VITE_TRAFFIC_ANALYTICS_ENABLED !== "1" && (
        <p className="text-xs text-ink-500">
          {a(
            "브라우저 방문 수집은 아직 활성화되지 않았습니다. 배포 시 수집 설정을 함께 적용해야 합니다.",
          )}
        </p>
      )}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label={a("유입 분석 화면")}
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            role="tab"
            id={"traffic-tab-" + m.id}
            aria-controls="traffic-analysis-panel"
            aria-selected={mode === m.id}
            onClick={() => setMode(m.id)}
            className={
              "px-4 py-2 rounded-sm border text-sm " +
              (mode === m.id
                ? "border-ink-900 bg-ink-900 text-white"
                : "border-line bg-white")
            }
          >
            {a(m.label)}
          </button>
        ))}
      </div>
      {mode !== "search" && (
        <div className="console-panel p-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="text-xs">
            {a("조회 기간")}
            <select
              aria-label={a("조회 기간")}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="mt-2 block w-full border border-line p-2 rounded-sm bg-white"
            >
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {a("최근 {0}일", n)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            {a("접속 국가")}
            <select
              aria-label={a("접속 국가")}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-2 block w-full border border-line p-2 rounded-sm bg-white"
            >
              <option value="">{a("전체 국가")}</option>
              {Array.from(
                new Set([
                  ...(data?.facets?.countries ||
                    data?.countries.map((r) => r.key) ||
                    []),
                  ...(country ? [country] : []),
                ]),
              )
                .sort()
                .map((code) => (
                  <option key={code} value={code}>
                    {countryName(code)} ({code})
                  </option>
                ))}
            </select>
          </label>
          <label className="text-xs">
            {a("유입 채널")}
            <select
              aria-label={a("유입 채널")}
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="mt-2 block w-full border border-line p-2 rounded-sm bg-white"
            >
              <option value="">{a("전체 채널")}</option>
              {Object.entries(CHANNEL_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {a(label)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            {a("첫 방문 언어")}
            <select
              aria-label={a("첫 방문 언어")}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-2 block w-full border border-line p-2 rounded-sm bg-white"
            >
              <option value="">{a("전체 언어")}</option>
              {Object.entries(LANGUAGE_NAMES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && (
        <div role="alert" className="console-panel p-6">
          <h2 className="font-semibold">{a(error)}</h2>
          <p className="mt-2 text-sm text-ink-500">
            {a(
              "실제 데이터를 확인할 수 없어 숫자를 표시하지 않았습니다. 저장소 연결 후 다시 조회해 주세요.",
            )}
          </p>
          <button
            className="console-button mt-4"
            onClick={() => setVersion((v) => v + 1)}
          >
            {a("다시 조회")}
          </button>
        </div>
      )}
      {loading && (
        <div role="status" className="console-panel p-8">
          {a("실제 유입 데이터를 조회하고 있습니다.")}
        </div>
      )}
      {!loading && !error && data && (
        <div
          id="traffic-analysis-panel"
          role="tabpanel"
          aria-labelledby={"traffic-tab-" + mode}
          className="space-y-6"
        >
          {mode === "overview" && (
            <>
              <section className="console-panel p-5">
                <h2 className="font-semibold">{a("다음 실행 제안")}</h2>
                <div className="grid md:grid-cols-2 gap-4 mt-4">
                  {trafficInsights(data).map((i) => (
                    <div key={i.title}>
                      <h3 className="text-sm font-semibold">{a(i.title)}</h3>
                      <p className="text-xs text-ink-500 leading-5 mt-2">
                        {a(i.detail)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  {
                    icon: Globe2,
                    label: "방문 세션",
                    value: total,
                    note:
                      (data.coverage_start || data.first_seen) &&
                      new Date((data.coverage_start || data.first_seen)!) <=
                        new Date(
                          new Date(data.start).getTime() - days * 86400000,
                        )
                        ? a(
                            "직전 동일 경과 기간 대비 {0}",
                            pct(growthPercent(total, data.previous_sessions)),
                          )
                        : a("비교 기간의 수집 이력이 충분하지 않습니다."),
                  },
                  {
                    icon: Search,
                    label: "자연 검색 세션",
                    value: data.summary.organic,
                    note: a(
                      "전체 유입의 {0}",
                      pct(percentage(data.summary.organic, total)),
                    ),
                  },
                  {
                    icon: Route,
                    label: "AI 추천 세션",
                    value: data.summary.ai,
                    note: a("출처로 확인된 AI 링크 클릭만 집계"),
                  },
                  {
                    icon: ArrowUpRight,
                    label: "사업자 신청 세션",
                    value: data.summary.applications,
                    note: a(
                      "신청 전환율 {0}",
                      pct(percentage(data.summary.applications, total)),
                    ),
                  },
                ].map((m, i) => (
                  <section
                    key={m.label}
                    className={
                      "console-panel p-5 " +
                      (i === 0 ? "!bg-ink-900 text-white" : "")
                    }
                  >
                    <div className="flex justify-between items-center text-xs">
                      <h2>{a(m.label)}</h2>
                      <m.icon size={17} />
                    </div>
                    <p className="text-3xl font-semibold tabular-nums mt-5">
                      {number(m.value)}
                    </p>
                    <p className="text-xs mt-3 opacity-70">{m.note}</p>
                  </section>
                ))}
              </div>
              {!total && (
                <div className="console-panel p-6">
                  <h2 className="font-semibold">
                    {a("아직 이 기간의 방문 데이터가 없습니다.")}
                  </h2>
                  <p className="mt-2 text-sm text-ink-500">
                    {a(
                      "과거 방문 기록을 복원하거나 가상 수치를 채우지 않습니다. 배포·수집 활성화 후 동의한 방문부터 표시됩니다.",
                    )}
                  </p>
                </div>
              )}
              <section className="console-panel p-5">
                <div className="flex flex-wrap gap-3 items-center justify-between">
                  <h2 className="font-semibold">{a("일별 유입 추이")}</h2>
                  <span className="text-xs text-ink-500">
                    {date(data.start)} — {date(data.end)} · JST
                  </span>
                </div>
                <div
                  className="h-64 mt-5"
                  role="img"
                  aria-label={a("일별 방문 세션 차트")}
                >
                  <ResponsiveContainer>
                    <AreaChart data={data.daily}>
                      <CartesianGrid vertical={false} stroke="#eee" />
                      <XAxis
                        dataKey="day"
                        tickFormatter={(v) => String(v).slice(5)}
                        tick={{ fontSize: 10 }}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="sessions"
                        name={a("방문 세션")}
                        stroke="#171717"
                        fill="#171717"
                        fillOpacity={0.12}
                      />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="organic"
                        name={a("자연 검색")}
                        stroke="#7c7c7c"
                        fill="transparent"
                      />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="ai"
                        name={a("AI 추천")}
                        stroke="#b29b70"
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <details className="mt-3 text-xs">
                  <summary className="cursor-pointer underline">
                    {a("표로 확인")}
                  </summary>
                  <div className="overflow-auto">
                    <table className="w-full text-left mt-3">
                      <thead>
                        <tr>
                          <th>{a("날짜")}</th>
                          <th>{a("방문 세션")}</th>
                          <th>{a("자연 검색")}</th>
                          <th>{a("AI 추천")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.daily.map((r) => (
                          <tr key={r.day}>
                            <td>{r.day}</td>
                            <td>{number(r.sessions)}</td>
                            <td>{number(r.organic)}</td>
                            <td>{number(r.ai)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </section>
              <div className="grid xl:grid-cols-2 gap-5">
                {table("국가별 유입", data.countries, "country", true)}
                <section className="console-panel p-5">
                  <h2 className="font-semibold">{a("사업자 전환 지표")}</h2>
                  <p className="mt-2 text-xs text-ink-500">
                    {a(
                      "단계별 고유 세션입니다. 동일 인물 수나 순차 퍼널 완료를 뜻하지 않습니다.",
                    )}
                  </p>
                  {[
                    { label: "방문", value: total },
                    {
                      label: "상품 접근 안내",
                      value:
                        data.funnel.find((f) => f.key === "product_gate")
                          ?.sessions || 0,
                    },
                    {
                      label: "회원가입 시작",
                      value:
                        data.funnel.find(
                          (f) => f.key === "registration_started",
                        )?.sessions || 0,
                    },
                    {
                      label: "사업자 신청 완료",
                      value: data.summary.applications,
                    },
                    { label: "문의 전송 완료", value: data.summary.inquiries },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="mt-5 flex justify-between border-b border-line pb-3 text-sm"
                    >
                      <span>{a(row.label)}</span>
                      <span className="font-semibold">
                        {a("{0}세션", number(row.value))}
                      </span>
                    </div>
                  ))}
                  <Link
                    to="/admin?tab=members"
                    className="mt-5 inline-flex gap-2 text-xs underline"
                  >
                    {a("회원 심사로 이동")}
                    <ArrowUpRight size={13} />
                  </Link>
                </section>
              </div>
            </>
          )}
          {mode === "acquisition" && (
            <>
              <div className="grid xl:grid-cols-2 gap-5">
                {table("국가별 유입", data.countries, "country", true)}
                {table("채널별 유입", data.channels, "channel", true)}
                {table("유입 출처", data.sources, "source")}
                {table("첫 방문 언어별 유입", data.languages, "language")}
                {table("기기별 유입", data.devices, "device")}
                {table(
                  "확인된 AI 추천 출처",
                  data.sources.filter((r) => r.channel === "ai_referral"),
                  "ai",
                )}
              </div>
              <p className="text-xs text-ink-500">
                {a(
                  "AI 서비스에서 언급되었지만 클릭되지 않은 경우는 포함되지 않습니다. Google AI 기능의 클릭을 일반 검색과 임의로 분리하지 않습니다.",
                )}
              </p>
            </>
          )}
          {mode === "pages" && (
            <>
              <div className="grid xl:grid-cols-2 gap-5">
                {table("첫 방문 페이지", data.landings, "landing", true)}
                {table("캠페인별 유입", data.campaigns, "campaign", true)}
                {table("관측된 페이지 이동", data.journeys || [], "journey")}
                {table(
                  "마지막 관측 페이지",
                  data.last_pages || [],
                  "last-page",
                )}
              </div>
              <p className="text-xs text-ink-500">
                {a(
                  "첫 방문 페이지는 동의 후 최초로 수집된 페이지입니다. 페이지 이동은 같은 세션의 연속 페이지뷰이며, 마지막 관측 페이지로 실제 이탈을 확정하지 않습니다.",
                )}
              </p>
              <div className="console-panel p-5 text-sm">
                <h2 className="font-semibold">
                  {a("캠페인 링크를 일관되게 사용하세요.")}
                </h2>
                <p className="mt-2 text-ink-500">
                  {a(
                    "이메일·SNS·광고에 utm_source, utm_medium, utm_campaign을 지정하면 출처 누락을 줄일 수 있습니다. 개인정보를 태그에 넣지 마세요.",
                  )}
                </p>
                <code className="block break-all mt-4 text-xs">
                  https://www.welmes.business/brands/smily-method?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=smily_launch
                </code>
                <p className="mt-3 text-xs text-ink-500">
                  {a(
                    "캠페인·랜딩·출처 표는 상위 50개입니다. 전체 합계와 표의 합이 다를 수 있습니다.",
                  )}
                </p>
              </div>
            </>
          )}
          {mode === "search" && (
            <>
              <div className="console-panel p-5">
                <div className="flex items-center gap-2">
                  <Search size={18} />
                  <h2 className="font-semibold">Google Search Console</h2>
                </div>
                <p className="mt-3 text-sm text-ink-500">
                  {a(
                    "검색 노출과 검색어는 Google 공식 API로 자동 수집합니다. CSV 보고서도 별도로 가져올 수 있습니다.",
                  )}
                </p>
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block text-xs underline"
                >
                  {a("Search Console 열기")}
                </a>
              </div>
              <SearchConsoleApiPanel days={days} />
              <section className="console-panel p-5">
                <h3 className="font-semibold">
                  {a("공식 검색 성과 CSV 가져오기")}
                </h3>
                <p className="text-xs mt-2 text-ink-500">
                  {a(
                    "보고서의 내보내기 기간과 항목을 직접 지정해 주세요. 같은 항목·기간은 교체하며 중복 합산하지 않습니다.",
                  )}
                </p>
                <div className="grid sm:grid-cols-3 gap-3 mt-4">
                  <label className="text-xs">
                    {a("분석 항목")}
                    <select
                      className="block w-full border p-2 mt-2 rounded-sm"
                      value={dimension}
                      onChange={(e) => {
                        setDimension(
                          e.target.value as SearchImport["dimension"],
                        );
                        setDraft([]);
                        setSaved(false);
                        setImportError("");
                      }}
                    >
                      {[
                        ["page", "페이지"],
                        ["query", "검색어"],
                        ["country", "국가"],
                        ["device", "기기"],
                      ].map(([key, label]) => (
                        <option key={key} value={key}>
                          {a(label)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    {a("내보내기 시작일")}
                    <input
                      type="date"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                      className="block w-full border p-2 mt-2 rounded-sm"
                    />
                  </label>
                  <label className="text-xs">
                    {a("내보내기 종료일")}
                    <input
                      type="date"
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                      className="block w-full border p-2 mt-2 rounded-sm"
                    />
                  </label>
                </div>
                <label className="mt-4 inline-flex items-center gap-2 text-sm">
                  <Upload size={15} />
                  {a("CSV 파일 선택")}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="block max-w-full text-xs"
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {draft.length > 0 && (
                  <div className="mt-4 text-xs">
                    <p>
                      {a(
                        "{0}행을 검증했습니다. 저장하기 전까지 적용되지 않습니다.",
                        number(draft.length),
                      )}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {draft.slice(0, 3).map((r) => (
                        <li key={r.label} className="break-all">
                          {r.label} ·{" "}
                          {a(
                            "클릭 {0} / 노출 {1}",
                            number(r.clicks),
                            number(r.impressions),
                          )}
                        </li>
                      ))}
                    </ul>
                    <button
                      disabled={saving || !start || !end || start > end}
                      onClick={() => void save()}
                      className="console-button mt-3"
                    >
                      {a(saving ? "저장 중" : "검증한 검색 성과 저장")}
                    </button>
                  </div>
                )}
                {importError && (
                  <p role="alert" className="mt-3 text-sm">
                    {a(importError)}
                  </p>
                )}
                {saved && (
                  <p role="status" className="mt-3 text-sm">
                    {a("검색 성과를 저장했습니다.")}
                  </p>
                )}
              </section>
              {selected ? (
                <section className="console-panel p-5">
                  <label className="text-xs">
                    {a("가져온 보고서")}
                    <select
                      value={selected.id}
                      onChange={(e) => setImportId(Number(e.target.value))}
                      className="block max-w-full border p-2 mt-2 rounded-sm"
                    >
                      {data.search_imports.map((i) => (
                        <option key={i.id} value={i.id}>
                          {a(
                            {
                              page: "페이지",
                              query: "검색어",
                              country: "국가",
                              device: "기기",
                            }[i.dimension],
                          )}{" "}
                          · {i.start_date} — {i.end_date}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
                    {[
                      { label: "클릭수", value: number(searchStats.clicks) },
                      {
                        label: "노출수",
                        value: number(searchStats.impressions),
                      },
                      { label: "클릭률", value: pct(searchStats.ctr) },
                      {
                        label: "노출 가중 평균 순위",
                        value:
                          searchStats.position === null
                            ? "—"
                            : searchStats.position.toFixed(1),
                      },
                    ].map((s) => (
                      <div key={s.label}>
                        <p className="text-xs text-ink-500">{a(s.label)}</p>
                        <p className="text-2xl font-semibold mt-2">{s.value}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-ink-500">
                    {a(
                      "이 CSV의 행 합계입니다. 익명 검색어·내보내기 제한으로 Search Console 전체 합계와 다를 수 있습니다. 방문 세션과 합산하지 않습니다.",
                    )}
                  </p>
                  <div className="overflow-x-auto mt-5">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left">
                          <th className="p-3">{a("항목")}</th>
                          <th className="p-3">{a("클릭수")}</th>
                          <th className="p-3">{a("노출수")}</th>
                          <th className="p-3">CTR</th>
                          <th className="p-3">{a("평균 순위")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...selected.rows]
                          .sort((x, y) => y.impressions - x.impressions)
                          .slice(0, 100)
                          .map((r) => (
                            <tr key={r.label} className="border-t border-line">
                              <td className="p-3 break-all max-w-[420px]">
                                {r.label}
                              </td>
                              <td className="p-3">{number(r.clicks)}</td>
                              <td className="p-3">{number(r.impressions)}</td>
                              <td className="p-3">
                                {pct(percentage(r.clicks, r.impressions))}
                              </td>
                              <td className="p-3">{r.position.toFixed(1)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-ink-500">
                    {a("노출수 기준 상위 100행을 표시합니다.")}
                  </p>
                </section>
              ) : (
                <div className="console-panel p-6 text-sm">
                  {a("아직 가져온 검색 성과 보고서가 없습니다.")}
                </div>
              )}
            </>
          )}
          {mode === "quality" && (
            <>
              <div className="grid md:grid-cols-3 gap-4">
                {[
                  {
                    label: "출처 미확인 비율",
                    value: pct(percentage(data.summary.unknown, total)),
                  },
                  {
                    label: "국가 미확인 비율",
                    value: pct(percentage(data.summary.unknown_country, total)),
                  },
                  {
                    label: "조회 기간 페이지뷰",
                    value: number(data.summary.pageviews),
                  },
                  {
                    label: "태그 기반 유입",
                    value: number(data.summary.tagged || 0),
                  },
                  {
                    label: "출처 관측 유입",
                    value: number(data.summary.observed || 0),
                  },
                ].map((item) => (
                  <section key={item.label} className="console-panel p-5">
                    <h3 className="text-xs text-ink-500">{a(item.label)}</h3>
                    <p className="mt-3 text-2xl font-semibold">{item.value}</p>
                  </section>
                ))}
              </div>
              <section className="console-panel p-6">
                <h2 className="font-semibold flex gap-2 items-center">
                  <Info size={18} />
                  {a("숫자를 해석하기 전에 확인해 주세요.")}
                </h2>
                <dl className="mt-5 space-y-5">
                  {[
                    [
                      "세션과 사람",
                      "같은 사람이 여러 기기·탭을 사용하면 별도 세션입니다. 30분 비활동 또는 24시간 경과 시 새 세션이며 개인을 식별하지 않습니다.",
                    ],
                    [
                      "국가와 언어",
                      "국가는 서버가 제공하는 IP 기반 국가 코드입니다. VPN·프록시·이동통신망 때문에 실제 위치와 다를 수 있습니다. 첫 방문 언어와 국적을 동일하게 해석하지 않습니다.",
                    ],
                    [
                      "출처와 귀속",
                      "클릭 식별자의 존재, UTM 태그, 외부 출처 순서로 세션 최초 유입을 분류합니다. 태그는 발신자가 지정한 정보이며 플랫폼 결제 증명이 아닙니다. 세션 중 내부 이동은 유입을 덮어쓰지 않습니다.",
                    ],
                    [
                      "직접 · 출처 미확인",
                      "주소 입력·즐겨찾기뿐 아니라 앱·메신저·메일·보안 정책으로 출처가 사라진 방문도 포함합니다. 출처 없는 방문을 모두 직접 방문으로 확정하지 않습니다.",
                    ],
                    [
                      "AI 추천과 GEO",
                      "AI 서비스의 전달된 출처를 관측한 링크 클릭만 포함합니다. AI 답변의 언급량·노출량·인용 점유율은 측정하지 않습니다. AI 크롤러 요청은 사람 방문과 구분해야 합니다.",
                    ],
                    [
                      "검색 성과와 방문",
                      "Search Console 클릭수·노출수는 별도 공식 보고서입니다. 시간대·동의·광고 차단·익명 검색어·수집 지연으로 방문 세션과 같지 않습니다.",
                    ],
                    [
                      "동의와 수집 누락",
                      "분석 동의 전·거부·DNT/GPC·광고 차단·자바스크립트 비활성·네트워크 오류 방문은 집계되지 않을 수 있습니다. 이 보고서는 전체 방문자 전수조사가 아닙니다.",
                    ],
                    [
                      "봇과 관리자",
                      "로그인한 관리자, 미리보기 도메인, 알려진 봇·자동화 신호를 제외합니다. 신호를 숨긴 봇을 완벽하게 식별하는 것은 불가능합니다.",
                    ],
                    [
                      "전환과 매출",
                      "사업자 신청·문의 완료는 서버에서 실제 저장된 기록을 확인합니다. 같은 방문 세션 내 전환이며 이메일 인증 후 다른 기기에서 이어진 가입은 연결되지 않습니다. 주문 매출 귀속은 아직 연결되지 않아 표시하지 않습니다.",
                    ],
                    [
                      "수집 보호 한도",
                      "세션당 분당 60건·총 1,000건, 전체 분당 600건의 보호 한도를 적용합니다. 초과 시 분석 이벤트만 버리며 가입·주문에는 영향을 주지 않습니다.",
                    ],
                    [
                      "기간과 보관",
                      "일본 시간 기준으로 세션 시작일을 집계하고 조회 기간 내 행동만 연결합니다. 오늘은 진행 중입니다. 이전 기간 비교는 동일한 경과 시간이며 방문 원본은 90일, 검색 가져오기는 180일 보관합니다.",
                    ],
                  ].map(([title, text]) => (
                    <div key={title}>
                      <dt className="text-sm font-semibold">{a(title)}</dt>
                      <dd className="text-sm text-ink-500 leading-6 mt-1">
                        {a(text)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </>
          )}
        </div>
      )}
      <p className="text-xs text-ink-500">
        {a(
          "필터는 방문 세션 분석에 적용됩니다. 검색 성과는 가져온 보고서의 기간과 범위를 따릅니다.",
        )}
      </p>
    </div>
  );
}
