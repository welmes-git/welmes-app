import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { googleSignInEnabled, startGoogleSignIn } from '../lib/googleAuth';

export default function GoogleSignIn({ returnTo }: { returnTo?: string | null }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!googleSignInEnabled) return null;
  return <div className="space-y-3">
    <button type="button" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-sm border border-line-control bg-white px-5 text-sm text-ink-700 disabled:opacity-50"
      onClick={async () => {
        setBusy(true); setFailed(false);
        try { await startGoogleSignIn(returnTo || null); }
        catch { setFailed(true); setBusy(false); }
      }}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.482h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.258h2.909c1.702-1.567 2.683-3.875 2.683-6.615Z"/><path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.909-2.258c-.806.54-1.837.86-3.047.86-2.344 0-4.328-1.583-5.036-3.71H.957v2.332A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.964 10.712A5.41 5.41 0 0 1 3.682 9c0-.594.102-1.17.282-1.712V4.956H.957A9 9 0 0 0 0 9c0 1.452.347 2.827.957 4.044l3.007-2.332Z"/><path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.346l2.582-2.582C13.463.892 11.426 0 9 0A9 9 0 0 0 .957 4.956l3.007 2.332C4.672 5.163 6.656 3.58 9 3.58Z"/></svg>
      {busy ? t('common.loading') : t('authFlow.googleContinue')}
    </button>
    {failed && <p role="alert" className="text-sm text-red-700">{t('authFlow.googleFailed')}</p>}
  </div>;
}
