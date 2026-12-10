import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from '../components/Logo';
import { Eye, EyeOff } from 'lucide-react';
import * as db from '../lib/db';
import { useStore } from '../store/useStore';
import { MIN_PASSWORD_LENGTH, authErrorKey, validEmail } from '../lib/authFlow';
import { clearRecovery, recoveryCallbackError, usePasswordRecovery } from '../lib/passwordRecovery';

function ResetPasswordForm() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { showToast, logout } = useStore();
  const recovery = usePasswordRecovery(state => state.recovery);
  const [state, setState] = useState<'checking' | 'valid' | 'invalid' | 'complete'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [email, setEmail] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState('');
  const [sent, setSent] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: { session }, error } = await db.getSession();
        const valid = !recoveryCallbackError && !error && session && recovery && recovery.userId === session.user.id && recovery.expiresAt > Date.now() / 1000;
        if (!valid) { if (active) setState('invalid'); return; }
        const { data, error: userError } = await db.supabase.auth.getUser();
        if (active) setState(!userError && data.user?.id === recovery.userId ? 'valid' : 'invalid');
      } catch { if (active) setState('invalid'); }
    })();
    return () => { active = false; };
  }, [recovery]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy.current || state !== 'valid') return;
    if (password.length < MIN_PASSWORD_LENGTH) { setErrorKey('auth.passwordTooShort'); return; }
    if (password !== confirm) { setErrorKey('auth.passwordMismatch'); return; }
    busy.current = true; setSaving(true); setErrorKey('');
    try {
      const { data: { session }, error: sessionError } = await db.getSession();
      if (sessionError || !session || session.user.id !== recovery?.userId || recovery.expiresAt <= Date.now() / 1000) { setState('invalid'); return; }
      const { error } = await db.updatePassword(password);
      if (error) { setErrorKey(authErrorKey(error)); return; }
      setPassword(''); setConfirm(''); setState('complete');
      if (await logout('global')) {
        clearRecovery();
        showToast(t('auth.resetSuccess'), 'success');
        navigate('/login', { replace: true });
      } else { setErrorKey('authFlow.passwordSavedLogoutFailed'); }
    } catch (error) { setErrorKey(authErrorKey(error)); }
    finally { busy.current = false; setSaving(false); }
  };

  const requestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy.current || sent) return;
    if (!validEmail(email)) { setErrorKey('authFlow.invalidEmail'); return; }
    busy.current = true; setSaving(true); setErrorKey('');
    try {
      const { error } = await db.sendPasswordReset(email.trim());
      if (error) setErrorKey(authErrorKey(error));
      else setSent(true);
    } catch (error) { setErrorKey(authErrorKey(error)); }
    finally { busy.current = false; setSaving(false); }
  };
  const inputClass = 'w-full h-11 px-3 border border-line-control rounded-sm bg-white text-sm focus:outline-none focus:border-ink-900';
  return <div className="bg-sunken px-4 py-12 flex justify-center">
    <section className="w-full max-w-[560px] bg-white border border-line">
      <div className="bg-[#f6efe2] border-b border-line px-6 py-9 flex justify-center"><Link to="/" aria-label="WELMES"><Logo size="auth" /></Link></div>
      <div className="px-6 py-9 sm:px-10">
        <h1 className="font-serif text-[26px] leading-9 text-ink-900">{t('auth.resetTitle')}</h1>
        <p className="text-sm text-ink-500 leading-6 mt-4 mb-6">{t(state === 'invalid' ? 'authFlow.invalidLink' : state === 'checking' ? 'authFlow.checking' : state === 'complete' ? 'auth.resetSuccess' : 'auth.resetDesc')}</p>
        {state === 'valid' && <form onSubmit={submit} className="space-y-5">
          <div><label htmlFor="reset-password" className="block text-sm mb-2">{t('account.newPassword')}</label><div className="relative">
            <input id="reset-password" type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} value={password} onChange={e => setPassword(e.target.value)} className={`${inputClass} pr-11`} />
            <button type="button" aria-label={t(show ? 'signup.hidePassword' : 'signup.showPassword')} onClick={() => setShow(!show)} className="absolute right-3 top-3">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div></div>
          <div><label htmlFor="reset-confirm" className="block text-sm mb-2">{t('account.confirmNewPassword')}</label><input id="reset-confirm" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} value={confirm} onChange={e => setConfirm(e.target.value)} className={inputClass} /></div>
          <p className="text-xs text-ink-500">{t('account.passwordHint')}</p>
          <button disabled={saving} type="submit" className="w-full py-4 bg-ink-900 text-white rounded-sm disabled:opacity-50">{t(saving ? 'account.updating' : 'auth.resetSubmit')}</button>
        </form>}
        {state === 'invalid' && <form onSubmit={requestLink} className="space-y-4">
          <label htmlFor="recovery-email" className="block text-sm">{t('signin.emailLabel')}</label>
          <input id="recovery-email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
          <button type="submit" disabled={saving || sent} className="w-full py-4 bg-ink-900 text-white rounded-sm disabled:opacity-50">{t(saving ? 'common.loading' : 'authFlow.requestLink')}</button>
          {sent && <p role="status" className="text-sm leading-6">{t('authFlow.resetSent')}</p>}
        </form>}
        {state === 'complete' && <button type="button" disabled={saving} className="w-full py-4 bg-ink-900 text-white rounded-sm" onClick={async () => {
          if (busy.current) return;
          busy.current = true; setSaving(true);
          try { if (await logout('global')) { clearRecovery(); navigate('/login', { replace: true }); } }
          finally { busy.current = false; setSaving(false); }
        }}>{t('common.logout')}</button>}
        {errorKey && <p role="alert" className="text-sm text-red-700 mt-4">{t(errorKey)}</p>}
        <Link to="/login" className="block text-sm text-center underline mt-8">{t('common.login')}</Link>
      </div>
      <div className="border-t border-line bg-[#fafafa] px-6 py-6 text-center text-xs text-ink-500"><Link to="/support" className="underline">{t('footer.support')}</Link><p className="mt-2">Welmes株式会社 · WELMES</p></div>
    </section>
  </div>;
}

export default function ResetPassword() {
  const recovery = usePasswordRecovery(state => state.recovery);
  return <ResetPasswordForm key={`${recovery?.userId}:${recovery?.expiresAt}`} />;
}
