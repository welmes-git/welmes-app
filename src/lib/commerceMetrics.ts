import {supabase} from './supabase';
export interface CountMetrics { [key:string]:number|null }
export interface CaptureCountryMetric {
 currency:string;country:string;capturedOrders:number;distinctPayers:number;recordedCaptureAmount:string;
 comparableRecordedRefundAmount:string;retainedOnKnownRows:string;unknownRefundStateOrders:number;
 cancelledOrdersWithCapture:number;reviewOrders:number;unresolvedDisputeOrders:number;
}
export interface CommerceMetrics {
 observedAt:string;readOnly:true;scope:'stored_commerce_records_not_accounting_revenue';definitionVersion:'commerce-records-v1';
 period:{from:string;until:string;boundary:'[from,until)';timezone:'UTC';days:number};
 membership:CountMetrics;rfq:CountMetrics;orders:CountMetrics;quality:CountMetrics;
 captureCurrencyCountry:CaptureCountryMetric[];
 refundRecordsByProviderUpdate:{currency:string;records:number;recordedAmount:string}[];
 pendingRefundRecordsAsOfObservation:{currency:string;country:string;pendingRecords:number;recordedRequestedAmount:string}[];
 trafficSample:{availability:'observed';sample:'consented_collector_records_not_all_visitors';pageViewEvents:number;sessionsWithPageView:number;productGateEvents:number;registrationStartEvents:number;applicationSubmittedEvents:number;inquirySubmittedEvents:number}|{availability:'unavailable';reason:string};
 notMeasurable:string[];
}
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const date=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const count=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const decimal=(value:unknown)=>typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value);
const metrics={
 membership:['memberRowsCreated','latestApplicationsSubmitted','currentApprovedOfCreatedCohort','currentSuspendedOfCreatedCohort','currentApprovalShareOfCreatedCohort'],
 rfq:['requestedCohort','currentlyAcceptedOfCohort','linkedOrderRfqOfCohort','linkedOrderShareOfRfqCohort','issuedRevisionsInPeriod','acceptedRevisionsInPeriod'],
 orders:['createdInPeriod','capturedInPeriod','distinctRecordedPayers','firstRecordedPayersInPeriod','repeatRecordedPayersInPeriod','repeatRecordedCaptureOrders','currentlyUnreversedOrders'],
 quality:['memberRowsWithoutCreatedAt','memberRowsCreatedInFuture','ordersWithoutCreatedAt','ordersCreatedInFuture','captureStateWithoutPaidAt','captureStateWithInvalidPaidAt','captureStateWithFuturePaidAt','captureStateWithInvalidAmountOrCurrency','captureChargeDifferenceRecords','completedRefundCurrencyMismatch','capturedOrdersWithoutMember','capturedOrdersWithUnknownCountry','capturedOrdersWithConflictingCountry','completedRefundsWithoutProviderTime','completedRefundsWithFutureProviderTime','invalidCompletedRefundRecords','pendingRefundsWithUnusableCreatedAt','invalidPendingRefundRecords'],
} as const;
export function parseCommerceMetrics(value:unknown):CommerceMetrics {
 if(!record(value)||value.readOnly!==true||value.scope!=='stored_commerce_records_not_accounting_revenue'||value.definitionVersion!=='commerce-records-v1'||!date(value.observedAt)||!record(value.period)||!date(value.period.from)||!date(value.period.until)||value.period.boundary!=='[from,until)'||value.period.timezone!=='UTC'||typeof value.period.days!=='number'||![7,30,90,365].includes(value.period.days))throw Error('INVALID_COMMERCE_METRICS');
 if(Date.parse(String(value.period.until))-Date.parse(String(value.period.from))!==Number(value.period.days)*86_400_000||Date.parse(String(value.period.until))>Date.parse(String(value.observedAt)))throw Error('INVALID_COMMERCE_METRICS');
 for(const [section,keys] of Object.entries(metrics)){
  const data=value[section];if(!record(data))throw Error('INVALID_COMMERCE_METRICS');
  if(Object.keys(data).length!==keys.length)throw Error('INVALID_COMMERCE_METRICS');
  for(const key of keys){const n=data[key];if(key.includes('ShareOf')){if(n!==null&&!(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))throw Error('INVALID_COMMERCE_METRICS');}else if(!count(n))throw Error('INVALID_COMMERCE_METRICS');}
 }
 if(!Array.isArray(value.captureCurrencyCountry)||value.captureCurrencyCountry.some(row=>!record(row)||typeof row.currency!=='string'||!/^[A-Z]{3}$/.test(row.currency)||typeof row.country!=='string'||!(/^[A-Z]{2}$/.test(row.country)||['UNKNOWN','CONFLICT'].includes(row.country))||!['recordedCaptureAmount','comparableRecordedRefundAmount','retainedOnKnownRows'].every(k=>decimal(row[k]))||!['capturedOrders','distinctPayers','unknownRefundStateOrders','cancelledOrdersWithCapture','reviewOrders','unresolvedDisputeOrders'].every(k=>count(row[k]))))throw Error('INVALID_COMMERCE_METRICS');
 if(!Array.isArray(value.refundRecordsByProviderUpdate)||value.refundRecordsByProviderUpdate.some(row=>!record(row)||typeof row.currency!=='string'||!/^[A-Z]{3}$/.test(row.currency)||!count(row.records)||!decimal(row.recordedAmount)))throw Error('INVALID_COMMERCE_METRICS');
 if(!Array.isArray(value.pendingRefundRecordsAsOfObservation)||value.pendingRefundRecordsAsOfObservation.some(row=>!record(row)||typeof row.currency!=='string'||!/^[A-Z]{3}$/.test(row.currency)||typeof row.country!=='string'||!(/^[A-Z]{2}$/.test(row.country)||['UNKNOWN','CONFLICT'].includes(row.country))||!count(row.pendingRecords)||!decimal(row.recordedRequestedAmount)))throw Error('INVALID_COMMERCE_METRICS');
 if(new Set(value.captureCurrencyCountry.map(row=>`${row.currency}:${row.country}`)).size!==value.captureCurrencyCountry.length||new Set(value.refundRecordsByProviderUpdate.map(row=>row.currency)).size!==value.refundRecordsByProviderUpdate.length)throw Error('INVALID_COMMERCE_METRICS');
 if(new Set(value.pendingRefundRecordsAsOfObservation.map(row=>`${row.currency}:${row.country}`)).size!==value.pendingRefundRecordsAsOfObservation.length)throw Error('INVALID_COMMERCE_METRICS');
 if(!record(value.trafficSample))throw Error('INVALID_COMMERCE_METRICS');
 if(value.trafficSample.availability==='observed'){
  if(value.trafficSample.sample!=='consented_collector_records_not_all_visitors'||!['pageViewEvents','sessionsWithPageView','productGateEvents','registrationStartEvents','applicationSubmittedEvents','inquirySubmittedEvents'].every(k=>count((value.trafficSample as Record<string,unknown>)[k])))throw Error('INVALID_COMMERCE_METRICS');
 }else if(value.trafficSample.availability!=='unavailable'||!['TRAFFIC_SOURCE_UNAVAILABLE','TRAFFIC_COLUMNS_UNAVAILABLE'].includes(String(value.trafficSample.reason)))throw Error('INVALID_COMMERCE_METRICS');
 if(!Array.isArray(value.notMeasurable)||value.notMeasurable.length!==Object.keys(unmeasurableLabels).length||new Set(value.notMeasurable).size!==value.notMeasurable.length||value.notMeasurable.some(k=>typeof k!=='string'||!Object.hasOwn(unmeasurableLabels,k)))throw Error('INVALID_COMMERCE_METRICS');
 return value as unknown as CommerceMetrics;
}
export async function fetchCommerceMetrics(days:number):Promise<CommerceMetrics>{
 const {data,error}=await supabase.rpc('admin_commerce_measurement',{p_days:days});if(error)throw Error('COMMERCE_MEASUREMENT_UNAVAILABLE');return parseCommerceMetrics(data);
}
// Preserve exact recorded decimals; no floating-point conversion or FX aggregation.
export function formatRecordedDecimal(currency:string,amount:string):string {const [whole,fraction]=amount.split('.');return `${currency} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')}${fraction===undefined?'':'.'+fraction}`;}
export const metricLabels:Record<string,string>={
 memberRowsCreated:'생성된 회원 행 (관리자 제외)',latestApplicationsSubmitted:'마지막 제출시각이 기간 안인 회원',currentApprovedOfCreatedCohort:'기간 생성 회원 중 현재 승인',currentSuspendedOfCreatedCohort:'기간 생성 회원 중 현재 정지',currentApprovalShareOfCreatedCohort:'기간 생성 회원의 현재 승인 비율',
 requestedCohort:'기간 생성 RFQ',currentlyAcceptedOfCohort:'해당 RFQ 중 현재 수락',linkedOrderRfqOfCohort:'실제 주문으로 연결된 RFQ',linkedOrderShareOfRfqCohort:'기간 RFQ 중 현재 주문 연결 비율',issuedRevisionsInPeriod:'기간 안 발행된 견적 개정',acceptedRevisionsInPeriod:'기간 안 수락된 견적 개정',
 createdInPeriod:'기간 안 생성된 주문',capturedInPeriod:'기간 안 입금시각이 기록된 주문',distinctRecordedPayers:'기간 안 기록상 입금 회원 수',firstRecordedPayersInPeriod:'첫 기록 입금이 기간 안인 회원',repeatRecordedPayersInPeriod:'두 번째 이상 입금 기록이 있는 회원',repeatRecordedCaptureOrders:'두 번째 이상인 입금 기록 주문',currentlyUnreversedOrders:'현재 취소·환불·검토·분쟁 없는 주문',
 memberRowsWithoutCreatedAt:'생성시각 없는 회원',memberRowsCreatedInFuture:'생성시각이 미래인 회원',ordersWithoutCreatedAt:'생성시각 없는 주문',ordersCreatedInFuture:'생성시각이 미래인 주문',captureStateWithoutPaidAt:'입금 상태지만 입금시각 없음',captureStateWithFuturePaidAt:'입금시각이 미래인 주문',captureStateWithInvalidAmountOrCurrency:'입금액·통화 기록 확인 필요',captureChargeDifferenceRecords:'기록된 청구와 입금이 다른 주문',completedRefundCurrencyMismatch:'완료 환불과 입금의 통화 불일치',capturedOrdersWithoutMember:'기간 입금 중 회원 참조 없음',capturedOrdersWithUnknownCountry:'기간 입금 중 국가 확인 불가',capturedOrdersWithConflictingCountry:'기간 입금 중 국가 기록 충돌',completedRefundsWithoutProviderTime:'완료 환불의 제공자 갱신시각 없음',completedRefundsWithFutureProviderTime:'완료 환불의 제공자 시각이 미래',invalidCompletedRefundRecords:'완료 환불의 금액·통화 확인 필요',
 captureStateWithInvalidPaidAt:'유한하지 않은 입금시각',pendingRefundsWithUnusableCreatedAt:'대기 환불의 생성시각 결측·무한·미래',invalidPendingRefundRecords:'대기 환불의 금액·통화 확인 필요',
 pageViewEvents:'동의 수집된 페이지 조회 이벤트',sessionsWithPageView:'동의 표본 내 페이지 조회 세션',productGateEvents:'가격 안내 이벤트',registrationStartEvents:'가입 시작 이벤트',applicationSubmittedEvents:'신청 제출 이벤트',inquirySubmittedEvents:'문의 제출 이벤트',
};
export const unmeasurableLabels:Record<string,string>={qualified_buyer_leads:'적격 바이어 리드: qualification 기준·자료 필요',historical_business_approval_rate:'과거 실제 승인 전환율: 불변 심사시각·분모 필요',visitor_to_order_conversion:'전체 방문→주문 전환: 동의 표본 편향·거래 귀속 자료 필요',accounting_net_revenue:'회계 순매출: 인식·취소·세금·운임·수수료 기준 필요',gross_margin:'총이익·마진: 검증된 원가·물류·수수료·환차 자료 필요',customer_acquisition_cost:'고객 획득비용: 지출·귀속·고객 정의 필요',payment_provider_settlement_balance:'제공자 정산잔액: 실제 제공자·은행 대사 필요',true_repeat_purchase_rate:'실제 재구매율: 구매/이행·환불·코호트 기준 필요'};
