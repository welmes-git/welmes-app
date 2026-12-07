import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryEvidence} from '../scripts/check-recovery-evidence.mjs';
test('transactional recovery coverage requires current evidence and reconciled records',()=>{
  const now=Date.parse('2026-12-05T01:00Z'),date='2026-12-05T00:00Z';
  const record={kind:'transactional-db',owner:'fixture',deputy:'alternate',backupReference:'isolated',drillReference:'local',
    lastSuccessfulBackup:date,dailyStatusChecked:date,weeklyReview:date,isolatedRestore:date,latestAttempt:'succeeded',retainedUntil:'2026-12-06',
    measuredRPOMinutes:20,targetRPOMinutes:30,measuredRTOMinutes:40,targetRTOMinutes:90,
    reconciled:Object.fromEntries(['orders','payments','shipments','refunds','supplierAllocations','storageObjects','roleChecks','outboundDisabled'].map(k=>[k,true]))};
  assert.deepEqual(recoveryEvidence(record,now).issues,[]);
  for(const changes of [{kind:'public-catalog'},{lastSuccessfulBackup:'2026-11-30'},{weeklyReview:'2027-01-01'},{latestAttempt:'failed'},
    {measuredRPOMinutes:null},{measuredRTOMinutes:91},{retainedUntil:date},{reconciled:{}}])
    assert.ok(recoveryEvidence({...record,...changes},now).issues.length);
});
