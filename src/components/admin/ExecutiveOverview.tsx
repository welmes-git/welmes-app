import {useAdminLanguage} from '../../context/AdminLanguageContext';
import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  ArrowRight,
  Users,
  Package,
  Truck,
  Landmark,
  MessageCircle,
  ClipboardCheck,
  AlertCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { jpy, growthPercent, downloadConsoleCsv } from "../../lib/adminConsole";
import type { AdminSection, ConsoleSnapshot } from "../../lib/adminConsole";
export default function ExecutiveOverview({
  data,
  loading,
  error,
  days,
  onDays,
  onNavigate,
  onRetry,
}: {
  data: ConsoleSnapshot | null;
  loading: boolean;
  error: string;
  days: number;
  onDays: (days: number) => void;
  onNavigate: (tab: AdminSection, filter?: string) => void;
  onRetry: () => void;
}) {
 const {a} = useAdminLanguage();

  const [showDaily, setShowDaily] = useState(false);
  if (error)
    return (
      <div role="alert" className="console-panel p-6">
        <AlertCircle className="mb-3" />
        <h2 className="font-semibold">{a("경영 데이터를 불러오지 못했습니다.")}</h2>
        <p className="text-sm text-ink-500 mt-2">{a("이전 데이터나 0건으로 대체하지 않았습니다. 다시 조회해 주세요.")}</p>
        <button onClick={onRetry} className="console-button mt-4">{a("다시 조회")}</button>
      </div>
    );
  if (!data || loading)
    return (
      <div
        role="status"
        className="console-panel p-8 animate-pulse text-ink-500"
      >{a("경영 데이터를 확인하고 있습니다…")}</div>
    );
  const change = growthPercent(data.paid_total, data.previous_paid_total);
  const tasks = [
    {
      title: a("사업자 심사"),
      count: data.queues.reviews,
      note: a("제출을 완료한 신청서"),
      tab: "members" as const,
      filter: "submitted",
      icon: ClipboardCheck,
    },
    {
      title: a("입금 대조"),
      count: data.queues.wire,
      note: data.queues.overdue_wire
        ? a("기한 경과 {0}건 포함", data.queues.overdue_wire)
        : a("미결제 은행 송금 주문"),
      tab: "payments" as const,
      icon: Landmark,
    },
    {
      title: a("배송 준비"),
      count: data.queues.shipping,
      note: a("결제 완료 · 미발송 주문"),
      tab: "orders" as const,
      filter: "shipping",
      icon: Truck,
    },
    {
      title: a("미확인 문의"),
      count: data.queues.support,
      note: a("읽지 않은 메시지가 있는 대화"),
      tab: "support" as const,
      icon: MessageCircle,
    },
  ];
  const max = Math.max(1, ...data.daily.map((d) => d.total));
  return (
    <div className="space-y-6" aria-busy={loading}>
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-ink-500 tracking-[0.15em]">{a("BUSINESS OVERVIEW")}</p>
          <h2 className="font-serif text-3xl mt-2">{a("매출의 흐름, 운영의 다음 단계.")}</h2>
          <p className="text-sm text-ink-500 mt-2">
            {data.start} — {data.end}{a("· 일본 시간 기준")}</p>
        </div>
        <div
          className="inline-flex border border-line bg-white p-1 rounded-sm self-start"
          role="group"
          aria-label={a("집계 기간")}
        >
          {[7, 30, 90].map((n) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => onDays(n)}
              className={`px-4 py-2 text-sm rounded-sm ${days === n ? "bg-ink-900 text-white" : "text-ink-500"}`}
            >
              {n}{a("일")}</button>
          ))}
        </div>
      </section>
      <section
        className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4"
        aria-label={a("핵심 경영 지표")}
      >
        {[
          {
            label: a("결제 완료 주문액"),
            value: jpy(data.paid_total),
            note:
              change === null
                ? a("이전 기간 결제액이 없어 비교하지 않습니다.")
                : a("직전 동일 기간 대비 {0}{1}%", change >= 0 ? "+" : "", change.toFixed(1)),
            action: () => onNavigate("orders", "paid"),
          },
          {
            label: a("결제 완료 주문"),
            value: a("{0}건", data.paid_orders.toLocaleString()),
            note: a("직전 동일 기간 {0}건", data.previous_paid_orders),
            action: () => onNavigate("orders", "paid"),
          },
          {
            label: a("주문당 평균 금액"),
            value: jpy(data.average_order),
            note: a("선택 기간의 결제 완료 주문 기준"),
            action: () => onNavigate("orders", "paid"),
          },
          {
            label: a("구매한 바이어"),
            value: a("{0}개사", data.buyers.toLocaleString()),
            note: a("선택 기간의 결제 고객 · 중복 제외"),
            action: () => onNavigate("members", "approved"),
          },
        ].map((stat, i) => (
          <button
            key={a(stat.label)}
            onClick={stat.action}
            className={`console-panel p-5 text-left group ${i === 0 ? "!bg-ink-900 text-white !border-ink-900" : ""}`}
          >
            <div
              className={`flex justify-between items-center text-xs ${i === 0 ? "text-white/70" : "text-ink-500"}`}
            >
              <span>{a(stat.label)}</span>
              <ArrowUpRight size={16} />
            </div>
            <p className="text-3xl mt-4 tabular-nums tracking-tight font-medium">
              {stat.value}
            </p>
            <p
              className={`text-xs mt-3 leading-5 ${i === 0 ? "text-white/60" : "text-ink-500"}`}
            >
              {stat.note}
            </p>
          </button>
        ))}
      </section>
      <p className="text-xs text-ink-500 -mt-3">{a("금액은 주문에 기록된 JPY 기준이며 세금·배송비를 포함합니다. 미결제·취소·환불 주문은 제외합니다.")}</p>
      <section className="console-panel">
        <div className="p-5 border-b border-line flex justify-between items-center">
          <div>
            <h3 className="font-serif text-xl">{a("지금 처리할 업무")}</h3>
            <p className="text-xs text-ink-500 mt-1">{a("아래 업무 건수는 기간과 관계없이 현재 상태를 집계합니다.")}</p>
          </div>
          <span className="hidden sm:inline-flex text-xs text-ink-500 items-center gap-1.5">
            <CheckCircle2 size={14} />{a("운영 체크리스트")}</span>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4">
          {tasks.map((task) => (
            <button
              key={a(task.title)}
              onClick={() => onNavigate(task.tab, task.filter)}
              className="p-5 text-left hover:bg-[#FAFAF8] border-b sm:border-r border-line last:border-r-0 group"
            >
              <div className="flex items-center gap-2 text-sm">
                <task.icon size={17} className="text-ink-500" />
                {a(task.title)}
                <ArrowRight size={14} className="ml-auto text-ink-500" />
              </div>
              <p className="text-3xl mt-4 tabular-nums">
                {task.count}
                <span className="text-xs text-ink-500 ml-1">{a("건")}</span>
              </p>
              <p className="text-xs text-ink-500 mt-2">{a(task.note)}</p>
            </button>
          ))}
        </div>
      </section>
      {(data.queues.mail > 0 || data.queues.failed_payments > 0) && (
        <div className="console-panel p-4 flex flex-wrap gap-4 bg-amber-50/40 text-sm">
          {data.queues.mail > 0 && (
            <button className="underline" onClick={() => onNavigate("members")}>{a("신청 메일 발송 실패")}{data.queues.mail}{a("건 확인")}</button>
          )}
          {data.queues.failed_payments > 0 && (
            <button
              className="underline"
              onClick={() => onNavigate("orders", "failed")}
            >{a("결제 실패")}{data.queues.failed_payments}{a("건 확인")}</button>
          )}
        </div>
      )}
      <div className="grid xl:grid-cols-[1.7fr_1fr] gap-6">
        <section className="console-panel p-5 sm:p-6">
          <div className="flex justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl">{a("일별 결제 흐름")}</h3>
              <p className="text-xs text-ink-500 mt-1">{a("결제일 기준 · JPY")}</p>
            </div>
            <button
              className="text-xs underline"
              onClick={() => setShowDaily((v) => !v)}
            >
              {showDaily ? a("차트 보기") : a("표로 보기")}
            </button>
          </div>
          {showDaily ? (
            <div className="overflow-auto max-h-64 mt-5">
              <table className="w-full text-xs">
                <caption className="sr-only">{a("일별 결제 완료 주문액")}</caption>
                <thead>
                  <tr>
                    <th className="text-left">{a("날짜")}</th>
                    <th className="text-right">{a("주문액")}</th>
                    <th className="text-right">{a("주문 수")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((d) => (
                    <tr key={d.day} className="border-t border-line">
                      <td className="py-2">{d.day}</td>
                      <td className="text-right">{jpy(d.total)}</td>
                      <td className="text-right">{d.orders}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6">
              <div className="text-xs text-ink-500 mb-2">
                {jpy(max === 1 ? 0 : max)}
              </div>
              <svg
                role="img"
                aria-label={a("{0}일 결제 완료 주문액 추이. 표로 보기에서 일별 금액을 확인할 수 있습니다.", days)}
                viewBox="0 0 600 160"
                className="w-full h-44"
                preserveAspectRatio="none"
              >
                <line x1="0" y1="155" x2="600" y2="155" stroke="#E8E8E4" />
                <line
                  x1="0"
                  y1="80"
                  x2="600"
                  y2="80"
                  stroke="#E8E8E4"
                  strokeDasharray="3 4"
                />
                {data.daily.map((d, i) => (
                  <rect
                    key={d.day}
                    x={(i * 600) / data.daily.length + 1}
                    y={155 - (d.total / max) * 140}
                    width={Math.max(1, 600 / data.daily.length - 3)}
                    height={Math.max(0.5, (d.total / max) * 140)}
                    fill="#30302C"
                  >
                    <title>
                      {d.day}: {jpy(d.total)} · {d.orders}{a("건")}</title>
                  </rect>
                ))}
              </svg>
              <div className="flex justify-between text-xs text-ink-500 mt-2">
                <span>{data.start}</span>
                <span>{data.end}</span>
              </div>
              {data.paid_orders === 0 && (
                <p className="text-xs text-ink-500 mt-3">{a("선택 기간에 결제 완료 주문이 없습니다.")}</p>
              )}
            </div>
          )}
          <button
            className="text-xs flex items-center gap-2 mt-5 underline"
            onClick={() =>
              downloadConsoleCsv(
                `welmes-daily-${data.start}-${data.end}.csv`,
                [a("일자"), a("결제 완료 주문액 (JPY)"), a("결제 주문 수")],
                data.daily.map((d) => [d.day, d.total, d.orders]),
              )
            }
          >
            <Download size={13} />{a("집계 CSV 다운로드")}</button>
        </section>
        <section className="console-panel p-5 sm:p-6">
          <div className="flex justify-between">
            <h3 className="font-serif text-xl">{a("주요 구매 바이어")}</h3>
            <Users size={18} className="text-ink-500" />
          </div>
          <p className="text-xs text-ink-500 mt-1">{a("선택 기간 결제 주문액 상위 5개사")}</p>
          <div className="mt-4">
            {data.customers.length ? (
              data.customers.map((customer, i) => (
                <button
                  key={customer.id}
                  onClick={() => onNavigate("members", `search:${customer.id}`)}
                  className="flex gap-3 items-center w-full py-4 border-b border-line text-left"
                >
                  <span className="text-xs text-ink-500">0{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate font-medium">
                      {customer.name}
                    </p>
                    <p className="text-xs text-ink-500 mt-1">
                      {customer.orders}{a("건 주문")}</p>
                  </div>
                  <span className="text-sm tabular-nums">
                    {jpy(customer.total)}
                  </span>
                </button>
              ))
            ) : (
              <p className="text-sm text-ink-500 py-8">{a("아직 해당 기간 구매 기록이 없습니다.")}</p>
            )}
          </div>
        </section>
      </div>
      <section className="grid md:grid-cols-2 gap-6">
        <div className="console-panel p-5 sm:p-6">
          <div className="flex justify-between">
            <h3 className="font-serif text-xl">{a("상품 공개 현황")}</h3>
            <Package size={18} />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-5">
            {[
              [a("등록 상품"), data.catalogue.total],
              [a("활성 상품"), data.catalogue.active],
              [a("검색 공개"), data.catalogue.published],
            ].map(([label, n]) => (
              <div key={String(label)}>
                <p className="text-xs text-ink-500">{a(String(label))}</p>
                <p className="text-2xl mt-2">{Number(n).toLocaleString()}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-line pt-4 text-sm flex flex-wrap gap-3">
            <button onClick={() => onNavigate("growth")} className="underline">{a("활성 상품 중 검수 준비")}{data.catalogue.ready_active}{a("개")}</button>
            <button
              onClick={() => onNavigate("growth")}
              className="underline text-ink-500"
            >{a("정보 보완")}{data.catalogue.blocked_active}{a("개")}</button>
          </div>
          <p className="text-xs text-ink-500 mt-3">{a("검색 공개는 사이트의 공개 조건 충족 수이며 실제 검색엔진 등록 수가 아닙니다.")}</p>
        </div>
        <div className="console-panel p-5 sm:p-6">
          <h3 className="font-serif text-xl">{a("바이어와 공급 운영")}</h3>
          <div className="grid grid-cols-2 gap-4 mt-5">
            <button
              onClick={() => onNavigate("members", "approved")}
              className="text-left"
            >
              <p className="text-xs text-ink-500">{a("승인 바이어")}</p>
              <p className="text-2xl mt-2">
                {data.members.approved.toLocaleString()}{a("개사")}</p>
            </button>
            <button
              onClick={() => onNavigate("products", "changed")}
              className="text-left"
            >
              <p className="text-xs text-ink-500">{a("미검수 공급사 변경")}</p>
              <p className="text-2xl mt-2">{data.queues.supplier_changes}{a("건")}</p>
            </button>
          </div>
          <p className="text-xs text-ink-500 mt-4">{a("작성 중")}{data.queues.drafts}{a("건 · 보완 요청")}{data.queues.changes}{a("건은 심사 대기와 구분합니다.")}</p>
          <Link
            to="/admin/supply"
            className="inline-flex items-center gap-2 mt-4 text-sm underline"
          >{a("공급사 · 발주 · 정산 관리")}<ArrowUpRight size={14} />
          </Link>
        </div>
      </section>
    </div>
  );
}
