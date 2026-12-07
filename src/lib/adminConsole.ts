export const ADMIN_SECTIONS = [
  {
    id: "dashboard",
    label: "경영 요약",
    group: "경영",
    description: "결제 성과와 지금 처리할 업무를 확인하세요.",
  },
  {
    id: "orders",
    label: "주문 · 배송",
    group: "운영",
    description: "결제 상태를 확인하고 주문과 배송을 관리하세요.",
  },
  {
    id: "payments",
    label: "입금 확인",
    group: "운영",
    description: "은행 송금 내역과 주문 금액을 대조하세요.",
  },
  {
    id: "affiliates",
    label: "제휴 · 정산",
    group: "운영",
    description: "제휴 파트너, 상품 정책, 금융 검토와 수동 지급을 관리하세요.",
  },
  {
    id: "members",
    label: "바이어 · 회원 심사",
    group: "운영",
    description: "사업자 신청서를 검수하고 바이어 정보를 확인하세요.",
  },
  {
    id: "support",
    label: "고객 문의",
    group: "운영",
    description: "미확인 문의를 먼저 확인하고 응대하세요.",
  },
  {
    id: "products",
    label: "상품 · 재고",
    group: "성장",
    description: "상품 정보, 재고와 공급사 변경 사항을 관리하세요.",
  },
  {
    id: "growth",
    label: "매출 성장 · SEO",
    group: "성장",
    description: "공급과 콘텐츠를 검수하고 상품을 검색에 공개하세요.",
  },
  { id: "traffic", label: "유입 분석 · SEO/GEO", group: "성장", description: "국가·채널·검색·AI 유입과 사업자 신청을 분석하세요." },
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number]["id"];
export function adminSection(value: string | null): AdminSection {
  return ADMIN_SECTIONS.some((item) => item.id === value)
    ? (value as AdminSection)
    : "dashboard";
}
export const ORDER_LABELS: Record<string, string> = {
  pending: "주문 접수",
  processing: "배송 준비",
  shipped: "배송 중",
  completed: "완료",
  cancelled: "취소",
};
export const PAYMENT_LABELS: Record<string, string> = {
  paid: "결제 완료",
  unpaid: "미결제",
  failed: "결제 실패",
  refunded: "환불",
  unknown: "확인 필요",
};
export const MEMBER_LABELS: Record<string, string> = {
  all: "전체",
  pending: "승인 대기 전체",
  submitted: "심사 대기",
  draft: "작성 중",
  changes_requested: "보완 요청",
  approved: "승인",
  rejected: "반려",
  suspended: "거래 권한 정지",
};
export const jpy = (n: number) =>
  new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(n);
export function growthPercent(current: number, previous: number) {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}
/** Spreadsheet exports must not execute formulas supplied through customer fields. */
export function consoleCsv(headers: string[], rows: unknown[][]) {
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/u.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return (
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")
  );
}
export function downloadConsoleCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
) {
  const url = URL.createObjectURL(
    new Blob([consoleCsv(headers, rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export interface ConsoleSnapshot {
  generated_at: string;
  days: number;
  start: string;
  end: string;
  paid_total: number;
  previous_paid_total: number;
  paid_orders: number;
  previous_paid_orders: number;
  buyers: number;
  average_order: number;
  daily: { day: string; total: number; orders: number }[];
  customers: { id: string; name: string; total: number; orders: number }[];
  queues: {
    reviews: number;
    drafts: number;
    changes: number;
    wire: number;
    overdue_wire: number;
    shipping: number;
    support: number;
    failed_payments: number;
    mail: number;
    supplier_changes: number;
  };
  catalogue: {
    total: number;
    active: number;
    published: number;
    ready_active: number;
    blocked_active: number;
  };
  members: { total: number; approved: number; rejected: number };
}
