import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const requestPath=path.join(root,'docs/audit/REQUEST.md');
const source=await fs.readFile(requestPath,'utf8');
const lines=source.split(/\r?\n/);
const reports={
  '01':['BUSINESS_AUDIT.md','사업 구조·고객·공급처 기반 운영 범위 확인'],
  '02':['PRODUCTION_READINESS.md','운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리'],
  '03':['TECHNICAL_AUDIT.md','아키텍처·페이지·API·DB·환경·관측 공백 목록'],
  '04':['BUSINESS_AUDIT.md','사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트'],
  '05':['B2B_WORKFLOW_AUDIT.md','가입·인증·신청·심사·승인 및 서버 권한 검증'],
  '06':['SECURITY_AUDIT.md','서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증'],
  '07':['PRODUCT_DATA_AUDIT.md','공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN'],
  '08':['B2B_WORKFLOW_AUDIT.md','공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요'],
  '09':['B2B_WORKFLOW_AUDIT.md','기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증'],
  '10':['INTERNATIONAL_TRADE_REVIEW.md','공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도'],
  '11':['SECURITY_AUDIT.md','원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행'],
  '12':['BUSINESS_AUDIT.md','기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분'],
  '13':['UX_UI_AUDIT.md','화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀'],
  '14':['BUSINESS_AUDIT.md','신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인'],
  '15':['UX_UI_AUDIT.md','13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계'],
  '16':['SEO_PERFORMANCE_AUDIT.md','색인/메타/구조화/robots/sitemap·검색 성과 측정 공백'],
  '17':['SEO_PERFORMANCE_AUDIT.md','변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계'],
  '18':['SECURITY_AUDIT.md','로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행'],
  '19':['B2B_WORKFLOW_AUDIT.md','A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분'],
  '20':['BUSINESS_AUDIT.md','퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백'],
  '21':['BUSINESS_AUDIT.md','사업 구조 질문 15개와 검증 가능한 가설/대안'],
  '22':['ISSUE_REGISTER.md','추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태'],
  '23':['IMPLEMENTATION_ROADMAP.md','사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분'],
  '24':['EXECUTIVE_SUMMARY.md','요청된 13종 한국어 보고서 및 증거 파일'],
  '25':['PRODUCTION_READINESS.md','최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음'],
  '26':['CHANGELOG.md','조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건'],
  '27':['EXECUTIVE_SUMMARY.md','요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가'],
};
const entries=[];let section='00',block=[],start=0;
function flush(){if(!block.length)return;const text=block.join('\n');const [report,note]=reports[section]||['EXECUTIVE_SUMMARY.md','지시문 맥락'];entries.push({id:`REQ-${section}-${String(entries.filter(e=>e.section===section).length+1).padStart(3,'0')}`,section,startLine:start,endLine:start+block.length-1,text,classification:section==='01'?'REFERENCE_CONTEXT':section==='02'?'CONSTRAINT_RECORDED':'AUDIT_MAPPED',report,note,completion:'NOT_INFERRED_FROM_COVERAGE'});block=[];}
for(let i=0;i<lines.length;i++){
 const line=lines[i];const heading=line.match(/^(\d{2})\. [A-Z][A-Z /&—,0-9-]+/);
 if(heading){flush();section=heading[1];}
 if(!line.trim()||/^━+$/.test(line)){flush();continue;}
 if((/^\s*-\s|^\d+\.\s|^SCENARIO [A-O]:|^STEP \d+|^[A-Z]\.\s/.test(line))&&block.length)flush();
 if(!block.length)start=i+1;block.push(line);
}flush();
const covered=new Set(entries.flatMap(e=>Array.from({length:e.endLine-e.startLine+1},(_,i)=>e.startLine+i)));
const omitted=lines.flatMap((line,i)=>line.trim()&&!/^━+$/.test(line)&&!covered.has(i+1)?[i+1]:[]);
if(omitted.length)throw Error(`UNMAPPED_SOURCE_LINES:${omitted.join(',')}`);
const evidence={source:'docs/audit/REQUEST.md',sha256:crypto.createHash('sha256').update(source).digest('hex'),blocks:entries.length,nonemptySourceLines:covered.size,unmappedLines:omitted,interpretation:'Coverage records original text and report mapping. It does not assert that each feature is implemented, verified in production, or approved.',entries};
await fs.writeFile(path.join(root,'docs/audit/evidence/requirement-coverage.json'),JSON.stringify(evidence,null,2)+'\n');
const esc=s=>s.replaceAll('|','\\|').replaceAll('\n','<br>');
const md=`# 원문 전체 요구사항 추적표\n\n원문의 모든 비어 있지 않은 문장·목록을 ${entries.length}개 블록으로 보존하고 보고서에 연결했다. 누락 원문 행 ${omitted.length}개. 원문 SHA-256: \`${evidence.sha256}\`. 재생성: \`node scripts/audit-requirements.mjs\`.\n\n**추적률은 구현 완료율이 아니다.** AUDIT_MAPPED는 해당 검토를 기록한 보고서 위치다. 구현·테스트·운영 반영 여부는 연결 보고서와 [이슈 등록부](ISSUE_REGISTER.md), [최종 수용 기준](PRODUCTION_READINESS.md)을 기준으로 한다. 외부 증빙·사업자 결정·실결제·운영 적용은 미완료 상태를 유지한다. 원문 전체는 [REQUEST.md](REQUEST.md), 행별 텍스트와 매핑은 [JSON](evidence/requirement-coverage.json)에 있다.\n\n| ID | 원문 행 | 요구사항/문맥 | 검토 근거 | 구분 |\n|---|---:|---|---|---|\n`+entries.map(e=>`| ${e.id} | ${e.startLine}–${e.endLine} | ${esc(e.text)} | [${e.report}](${e.report}) · ${e.note} | ${e.classification} |`).join('\n')+'\n';
await fs.writeFile(path.join(root,'docs/audit/REQUIREMENT_COVERAGE.md'),md);
console.log(JSON.stringify({blocks:entries.length,nonemptySourceLines:covered.size,unmapped:omitted.length,sha256:evidence.sha256}));
