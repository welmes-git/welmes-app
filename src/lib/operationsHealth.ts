import { supabase } from './supabase';

export const operationsSections = [
  { key: 'memberMail', title: '회원 메일 작업', href: '/admin?tab=members' },
  { key: 'supportMail', title: '문의 메일 작업', href: '/admin?tab=support' },
  { key: 'webhooks', title: '결제 웹훅 수신 기록', href: '/admin?tab=orders' },
  { key: 'payments', title: '결제 검토·예약', href: '/admin?tab=orders' },
  { key: 'paypalCreation', title: 'PayPal 주문 생성 확인', href: '/admin?tab=orders' },
  { key: 'disputes', title: '제공자 분쟁 기록', href: '/admin?tab=orders' },
  { key: 'fx', title: '저장 환율의 확인 시각', href: null },
  { key: 'rfqs', title: '견적 요청 검토', href: '/admin/quotations' },
  { key: 'quotations', title: '발행 견적의 유효기한', href: '/admin/quotations' },
  { key: 'procurement', title: '공급처 발주·입고', href: '/admin/supply' },
] as const;
export type OperationsSectionKey = typeof operationsSections[number]['key'];
export interface CurrencyObservation { currency: string; fetchedAt: string | null; ageSeconds: number | null }
export type OperationsMetric = number | null | CurrencyObservation[];
export type OperationsSection = { availability: 'observed'; metrics: Record<string, OperationsMetric> }
  | { availability: 'unavailable'; reason: 'RELATION_UNAVAILABLE' | 'SCHEMA_COLUMNS_UNAVAILABLE'; missingFields?: string[] };
export interface OperationsHealthSnapshot {
  observedAt: string;
  readOnly: true;
  scope: 'stored_database_state_only';
  sections: Record<OperationsSectionKey, OperationsSection>;
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value);
const validDate = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
export function parseOperationsHealth(value: unknown): OperationsHealthSnapshot {
  if (!record(value) || value.readOnly !== true || value.scope !== 'stored_database_state_only' || !validDate(value.observedAt) || !record(value.sections)) throw new Error('INVALID_OPERATIONS_HEALTH');
  for (const {key} of operationsSections) {
    const section = value.sections[key];
    if (!record(section)) throw new Error('INVALID_OPERATIONS_HEALTH');
    if (section.availability === 'unavailable') {
      if (!['RELATION_UNAVAILABLE','SCHEMA_COLUMNS_UNAVAILABLE'].includes(String(section.reason))) throw new Error('INVALID_OPERATIONS_HEALTH');
      if (section.reason === 'SCHEMA_COLUMNS_UNAVAILABLE' && (!Array.isArray(section.missingFields) || !section.missingFields.length || section.missingFields.some(v => typeof v !== 'string' || !/^[a-z_]+$/.test(v)))) throw new Error('INVALID_OPERATIONS_HEALTH');
    } else if (section.availability === 'observed' && record(section.metrics)) {
      if (!Object.keys(section.metrics).length) throw new Error('INVALID_OPERATIONS_HEALTH');
      for (const [name, metric] of Object.entries(section.metrics)) {
        if (!(name in operationsMetricLabels)) throw new Error('INVALID_OPERATIONS_HEALTH');
        if (name === 'currencies') {
          if (!Array.isArray(metric) || metric.some(row => !record(row) || typeof row.currency !== 'string' || !/^[A-Z]{3}$|^INVALID_CODE$/.test(row.currency) || (row.fetchedAt !== null && !validDate(row.fetchedAt)) || (row.ageSeconds !== null && !finite(row.ageSeconds)))) throw new Error('INVALID_OPERATIONS_HEALTH');
        } else if (metric === null ? !name.endsWith('Seconds') : (!finite(metric) || !Number.isSafeInteger(metric) || (!name.endsWith('Seconds') && Number(metric)<0))) throw new Error('INVALID_OPERATIONS_HEALTH');
      }
    } else throw new Error('INVALID_OPERATIONS_HEALTH');
  }
  return value as unknown as OperationsHealthSnapshot;
}
export async function fetchOperationsHealth(): Promise<OperationsHealthSnapshot> {
  const {data,error} = await supabase.rpc('admin_operations_health');
  if (error) throw new Error('OPERATIONS_HEALTH_UNAVAILABLE');
  return parseOperationsHealth(data);
}
export const operationsMetricLabels: Record<string,string> = {
  totalCount:'전체 기록',pendingCount:'대기',failedCount:'실패 기록',processingCount:'처리 중',sentCount:'발송 처리됨',
  workerEligibleCount:'현재 worker 조회 조건에 맞는 작업',attemptLimitCount:'시도 횟수 8회 이상인 미발송 작업',
  processingLeasePastWorkerRecoveryCount:'처리 잠금이 기존 worker 복구 기준 5분을 지난 작업',deliveryWindowElapsedCount:'최초 시도 후 기존 전송 창 23시간이 지난 미발송 작업',
  oldestUnsentAgeSeconds:'가장 오래된 미발송 기록의 나이',oldestProcessingLockAgeSeconds:'가장 오래된 처리 잠금의 나이',processingWithoutLockCount:'처리 중이지만 잠금 시각 없음',
  missingCreatedAtCount:'생성 시각 없음',futureCreatedAtCount:'생성 시각이 조회 시각보다 미래',
  receivedCount:'고유 수신 이벤트',incompleteCount:'처리 결과가 없는 수신 이벤트',withOutcomeCount:'처리 결과가 저장된 이벤트',oldestIncompleteAgeSeconds:'가장 오래된 미완료 수신의 나이',missingReceivedAtCount:'수신 시각 없음',futureReceivedAtCount:'수신 시각이 미래',
  reviewRequiredCount:'결제 검토 필요 주문',captureInflightCount:'capture 확인 중인 주문',captureWithoutStartedAtCount:'capture 확인 중이지만 시작 시각 없음',oldestCaptureAgeSeconds:'가장 오래된 capture 확인 시작의 나이',captureStartInFutureCount:'capture 시작 시각이 미래',
  cancelledPaidCount:'취소 상태와 입금 기록이 함께 있는 주문',bankUnpaidPastDueCount:'기록된 송금 기한이 지난 미입금 주문',openDisputeOrderCount:'진행 중 분쟁이 기록된 주문',lostDisputeOrderCount:'패소 분쟁이 기록된 주문',oldestReviewOrderAgeSeconds:'검토가 필요한 가장 오래된 주문의 나이',
  creationInflightCount:'PayPal 생성 확인 중인 주문',creationWithoutStartedAtCount:'생성 확인 중이지만 시작 시각 없음',oldestCreationAgeSeconds:'가장 오래된 생성 확인 시작의 나이',creationStartInFutureCount:'생성 확인 시작 시각이 미래',
  totalDisputeCount:'분쟁 기록',openCount:'진행 중 분쟁',lostCount:'패소 기록',resolvedCount:'종결 결과 검토 대상',wonCount:'승소 기록',oldestOpenProviderUpdateAgeSeconds:'진행 중 분쟁의 가장 오래된 제공자 갱신 시각 나이',missingProviderUpdateCount:'제공자 갱신 시각 없음',futureProviderUpdateCount:'제공자 갱신 시각이 미래',
  currencyCount:'저장 통화 수',olderThanCheckout72HoursCount:'현재 주문 코드의 72시간 기준을 지난 비JPY 환율',oldestObservationAgeSeconds:'가장 오래된 환율 확인의 나이',missingFetchedAtCount:'환율 확인 시각 없음',futureFetchedAtCount:'환율 확인 시각이 미래',currencies:'통화별 확인 시각',
  requestedCount:'요청 접수',underReviewCount:'검토 중',quotedCount:'견적 제시',acceptedCount:'수락',declinedCount:'거절',oldestUnreviewedAgeSeconds:'가장 오래된 접수·검토 요청의 나이',
  draftCount:'초안',issuedCount:'발행',issuedPastExpiryCount:'유효기한이 지난 발행 견적',issuedWithoutExpiryCount:'발행됐지만 유효기한 없음',oldestIssuedExpiryAgeSeconds:'발행 견적의 가장 오래된 유효기한 경과',
  partiallyReceivedCount:'부분 입고',receivedCount_PO:'입고 완료',cancelledCount:'취소',oldestOpenAgeSeconds:'가장 오래된 미완료 발주의 나이',sentWithoutTimestampCount:'발송 상태이지만 발송 시각 없음',
};
