import { create } from 'zustand';
const KEY = 'welmes-password-recovery';
interface Recovery { userId: string; expiresAt: number }
function stored(): Recovery | null {
  try { return typeof window === 'undefined' ? null : JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; }
}
// Read callback errors before the auth client removes tokens from the URL.
export const recoveryCallbackError = typeof window !== 'undefined' && /(?:#|&|\?)error(?:_code)?=/.test(window.location.href);
export const usePasswordRecovery = create<{ recovery: Recovery | null }>(() => ({ recovery: stored() }));
export function markRecovery(userId: string, expiresAt: number) {
  const recovery = { userId, expiresAt };
  try { sessionStorage.setItem(KEY, JSON.stringify(recovery)); } catch { /* In-memory state still works. */ }
  usePasswordRecovery.setState({ recovery });
}
export function clearRecovery() {
  try { sessionStorage.removeItem(KEY); } catch { /* Storage can be disabled. */ }
  usePasswordRecovery.setState({ recovery: null });
}
