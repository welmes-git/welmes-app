import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { completeGoogleSignIn } from '../lib/googleAuth';
import { useStore, type Member } from '../store/useStore';

async function waitForAuthenticatedProfile() {
  const current = useStore.getState().currentUser;
  if (current) return current;
  return new Promise<Member>((resolve, reject) => {
    let unsubscribe = () => {};
    const timeout = window.setTimeout(() => { unsubscribe(); reject(new Error('PROFILE_UNAVAILABLE')); }, 10000);
    unsubscribe = useStore.subscribe(state => {
      if (!state.currentUser) return;
      window.clearTimeout(timeout);
      unsubscribe();
      resolve(state.currentUser);
    });
    const afterSubscribe = useStore.getState().currentUser;
    if (afterSubscribe) {
      window.clearTimeout(timeout);
      unsubscribe();
      resolve(afterSubscribe);
    }
  });
}

export default function AuthCallback() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [error, setError] = useState(false);
  const [errorCode, setErrorCode] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const destination = await completeGoogleSignIn();
        const member = await waitForAuthenticatedProfile();
        if (!live) return;
        if (member.isAdmin) navigate('/admin', { replace: true });
        else if (member.status === 'pending' && member.applicationState !== 'submitted') navigate('/register', { replace: true });
        else if (member.status !== 'approved') navigate('/pending', { replace: true });
        else navigate(destination, { replace: true });
      } catch (cause) {
        if (live) {
          setError(true);
          setErrorCode(cause instanceof Error && /^[A-Z0-9_]{1,64}$/.test(cause.message) ? cause.message : 'AUTH_CALLBACK_FAILED');
        }
      }
    })();
    return () => { live = false; };
  }, [navigate, retry]);
  return <main className="mx-auto max-w-lg space-y-5 px-6 py-16" data-auth-callback-error={error ? errorCode : undefined}>
    <h1 className="font-serif text-3xl">{t('authFlow.googleTitle')}</h1>
    {error ? <><p role="alert">{t('authFlow.googleFailed')}</p>
      <button type="button" onClick={() => { setError(false); setRetry(value => value + 1); }} className="min-h-12 rounded-sm border border-line px-5">{t('authFlow.googleRetry')}</button>
      <Link to="/login" className="block underline">{t('signin.signIn')}</Link></> : <p role="status">{t('common.loading')}</p>}
  </main>;
}
