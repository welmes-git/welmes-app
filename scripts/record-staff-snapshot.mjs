import { execFile } from 'node:child_process';
import { mkdir, open, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import path from 'node:path';

const exec = promisify(execFile);
const app = fileURLToPath(new URL('../', import.meta.url));
const output = path.resolve(app, '../output/business/Orca-직원실/reports/snapshots');
const now = new Date();
const jst = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');

async function readSummary(args) {
  try {
    const { stdout } = await exec(process.execPath, ['scripts/read-staff-operations.mjs', ...args], { cwd: app, timeout: 60000 });
    return JSON.parse(stdout);
  } catch {
    return null;
  }
}
async function readMonitor() {
  const log = await open(path.join(app, 'scripts/.sd-monitor.log'), 'r');
  try {
    const { size } = await log.stat();
    const buffer = Buffer.alloc(Math.min(size, 128 * 1024));
    const { bytesRead } = await log.read(buffer, 0, buffer.length, size - buffer.length);
    const tail = buffer.subarray(0, bytesRead).toString('utf8');
    const latest = tail.split(/🚀 (?=\d{4}-\d{2}-\d{2}T)/).at(-1);
    const started = latest.match(/^(\S+) 슈퍼딜리버리 상품 모니터링 시작/m)?.[1];
    if (!started) return ['실행 시작 시각 미확인'];
    const summary = latest.match(/📊 변동 체크 완료: ([^\n]+)/)?.[1] ?? '완료 기록 없음';
    const partial = [...latest.matchAll(/⚠ \[(\d+)\] 일부 옵션 품절 — ([S\d, ]+)\./g)]
      .map(match => `${match[1]} / ${match[2]}`);
    return [`최근 시작 (UTC) ${started}`, `처리 결과 ${summary}`, `이번 실행의 일부 옵션 품절 경고 ${partial.join(', ') || '기록 없음'}`];
  } finally {
    await log.close();
  }
}
const [operations, supply, monitor] = await Promise.all([
  readSummary([]), readSummary(['--supply']), readMonitor().catch(() => ['감시 로그 조회 실패']),
]);
const inbox = operations?.support;
const available = inbox?.availability === 'observed';
const lines = [
  `# WELMES 시간당 운영 집계 · 運営集計\n\n${jst} JST`,
  '## 바이어 문의 · 問い合わせ',
  available ? `전환 이후 신규·바이어 회신이 있는 미해결 문의 ${inbox.inquiries}건 · 미배정 ${inbox.unassigned}건 · 미읽은 미해결 문의 ${inbox.unread}건\n\n24시간 초과 첫 답변 지연 ${inbox.overdue}건 · 24시간 초과 후속 지연 ${inbox.followupOverdue}건 · 대상 중 첫 답변 미기록 ${inbox.awaitingFirstReply}건. 지표에는 같은 문의가 포함될 수 있다.\n\n切替後の新規・新着返信のみ。未割当 ${inbox.unassigned}件、初回返信が24時間超過 ${inbox.overdue}件、後続返信が24時間超過 ${inbox.followupOverdue}件。各集計には重複があります。` : '문의함 조회 미확인 / 取得未確認',
  '## 거래 · 取引',
  `은행송금 기한 경과 미결제 / 銀行振込期限超過 ${operations?.sections?.payments?.bankUnpaidPastDueCount ?? '미확인'} · 결제 검토 필요 / 要確認 ${operations?.sections?.payments?.reviewRequiredCount ?? '미확인'} · 진행 분쟁 / 未解決の異議申立て ${operations?.sections?.disputes?.openCount ?? '미확인'}`,
  '## 공급 · 仕入先',
  ...monitor,
  `SD 연결 상품 ${operations?.supplier?.registered ?? '미확인'} · 최근 24시간 DB 변동 이력 ${supply?.total ?? '미확인'}건. 단위는 변동 이력 행이다.`,
  '출처는 WELMES 관리자 문의함·운영 DB 읽기 집계 및 로컬 공급 감시 로그다.',
];
await mkdir(output, { recursive: true });
const target = path.join(output, jst.slice(0, 13).replace(' ', '-') + '.md');
const temporary = target + '.' + process.pid + '.tmp';
await writeFile(temporary, lines.join('\n\n') + '\n', { mode: 0o600 });
await rename(temporary, target);
console.log(target);
if (!available || !supply || !operations || monitor[0] === '감시 로그 조회 실패') process.exitCode = 1;
