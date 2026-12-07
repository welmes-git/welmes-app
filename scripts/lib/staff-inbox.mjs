// The owners manually reviewed the inbox through this point.
export const cutoff = '2026-11-24T11:02:43Z';
export function staffBuyerEvent(room) {
  const at = Math.max(Date.parse(room.createdAt) || 0, Date.parse(room.lastBuyerAt) || 0);
  return room.status !== 'resolved' && at > Date.parse(cutoff) ? at : null;
}
