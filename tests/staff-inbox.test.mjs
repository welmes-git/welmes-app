import test from 'node:test';
import assert from 'node:assert/strict';
import { cutoff, staffBuyerEvent } from '../scripts/lib/staff-inbox.mjs';

const before = '2026-11-24T11:00:00Z';
const after = '2026-11-24T11:03:00Z';
test('assignment, unread status, and a message exactly at cutoff do not reopen old cases', () => {
  assert.equal(staffBuyerEvent({ createdAt: before, updatedAt: after, unreadAdmin: 1, lastBuyerAt: cutoff }), null);
});
test('a new buyer reply reopens only the relevant conversation', () => {
  assert.equal(staffBuyerEvent({ createdAt: before, lastBuyerAt: after }), Date.parse(after));
});
test('a new inquiry qualifies and a resolved one stays outside the working queue', () => {
  assert.equal(staffBuyerEvent({ createdAt: after }), Date.parse(after));
  assert.equal(staffBuyerEvent({ createdAt: after, status: 'resolved' }), null);
});
