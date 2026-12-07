import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const hours=3600000;
export function recoveryEvidence(record, now=Date.now()) {
  const issues=[];
  function recent(key,windowHours){
    const date=Date.parse(record[key]);
    if(!Number.isFinite(date)||date>now||now-date>windowHours*hours)issues.push(key);
  }
  if(record.kind!=='transactional-db')issues.push('transactional-db evidence required');
  for(const key of ['owner','deputy','backupReference','drillReference'])
    if(typeof record[key]!=='string'||!record[key].trim())issues.push(key);
  recent('lastSuccessfulBackup',24);recent('dailyStatusChecked',24);recent('weeklyReview',7*24);recent('isolatedRestore',31*24);
  if(!(Date.parse(record.retainedUntil)>now))issues.push('retention');
  if(record.latestAttempt!=='succeeded')issues.push('latest backup attempt');
  for(const key of ['orders','payments','shipments','refunds','supplierAllocations','storageObjects','roleChecks','outboundDisabled'])
    if(record.reconciled?.[key]!==true)issues.push(key);
  for(const dimension of ['RPO','RTO']){
    const target=record['target'+dimension+'Minutes'],observed=record['measured'+dimension+'Minutes'];
    if(!Number.isFinite(target)||target<=0||!Number.isFinite(observed)||observed<0||observed>target)issues.push(dimension);
  }
  return {status:issues.length?'review required':'recorded checks current',issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(process.argv.length!==3)throw Error('Usage: node scripts/check-recovery-evidence.mjs <private evidence JSON>');
  const result=recoveryEvidence(JSON.parse(await readFile(process.argv[2],'utf8')));
  console.log(JSON.stringify(result,null,2));if(result.issues.length)process.exitCode=1;
}
