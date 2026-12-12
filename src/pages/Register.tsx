import { affiliateIntakeCopy } from '../content/affiliateIntake';
import {localePath} from '../lib/localeRouting';
import { MIN_PASSWORD_LENGTH } from '../lib/authFlow';
import { useState, useRef, useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { useTranslation } from 'react-i18next';
import Logo from '../components/Logo';
import GoogleSignIn from '../components/GoogleSignIn';
import * as db from '../lib/db';
import { BUSINESS_COUNTRIES, validBusinessNumber, validateCertificate, type BusinessCountry } from '../lib/memberRegistration';
import { PHONE_COUNTRIES, getCountryCallingCode, phoneCountry, splitPhone, internationalPhone, phoneForDraft, type CountryCode } from '../lib/registrationPhone';
import { Eye, EyeOff, Check, Upload, FileText, X, ChevronLeft } from 'lucide-react';

const DRAFT_KEY = 'welmes-registration-draft';
function readDraft(): Record<string, string> {
  try {
    const data = typeof window !== 'undefined' ? JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}') : {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([, value]) => typeof value === 'string')) as Record<string, string>;
  } catch { return {}; }
}

/** Account → business → verification → done. Progress mirrors Faire's 4px bar. */
type Step = 1 | 2 | 3 | 4;
const PROGRESS: Record<Step, number> = { 1: 15, 2: 50, 3: 85, 4: 100 };

// Faire Slate form field: 14/20 label, 40px field, 1px #dadada, 4px radius, 16px padding
const labelCls = 'text-[14px] leading-5 text-ink-700';
const fieldCls =
  'h-10 w-full rounded-sm border border-line-control bg-white px-4 text-[14px] text-ink-700 focus:border-ink-700 focus:outline-none';

/**
 * Faire retailer sign-up ("/welcome/r/personal"): full-screen page with a compact centred logo,
 * a 4px progress bar, then a single-column step — 24px/32px padding on mobile, 720px wide with
 * 120px/64px padding on desktop — serif 30/38 title, 14/20 subtitle, fields, full-width 48px Next.
 * Next stays disabled until the step is valid, so errors never need a toast.
 */
function RegistrationForm() {
  const { registerMember, showToast, currentUser, isAuthenticated, initAuth } = useStore();
  const [draft] = useState(() => {
    const saved = readDraft();
    if (!currentUser) return saved;
    const own = saved.email === currentUser.email ? saved : {};
    return { ...own, email: currentUser.email, representative: currentUser.representative || own.representative || '',
      companyName: currentUser.companyName || own.companyName || '', businessNumber: currentUser.businessNumber || own.businessNumber || '',
      phone: currentUser.phone || own.phone || '', phoneCountry: currentUser.businessCountry || own.phoneCountry || 'JP',
      address: currentUser.address || own.address || '', businessCountry: currentUser.businessCountry || 'OTHER', waitingForEmail: 'false' };
  });
  const [waitingForEmail, setWaitingForEmail] = useState(draft.waitingForEmail === 'true');
  const [resendAt, setResendAt] = useState(0);
  const { t,i18n } = useTranslation();
  const location = useLocation();
  const partner = new URLSearchParams(location.search).get('partner') === '1';
  const intake = affiliateIntakeCopy(i18n.language);
  const loginPath = partner ? '/login?returnTo=%2Fpartners%2Fapply' : '/login';
  const [step, setStep] = useState<Step>(currentUser ? currentUser.applicationState === 'submitted' || currentUser.status === 'approved' ? 4 : 2 : 1);
  const [showPassword, setShowPassword] = useState(false);

  // Prefilled from the product sign-up modal (router state)
  const [email, setEmail] = useState((location.state as { email?: string } | null)?.email ?? draft.email ?? '');
  const [representative, setRepresentative] = useState(draft.representative ?? '');
  const [password, setPassword] = useState('');
  const [agreeMarketing, setAgreeMarketing] = useState(false);
  const [companyName, setCompanyName] = useState(draft.companyName ?? '');
  const [businessNumber, setBusinessNumber] = useState(draft.businessNumber ?? '');
  const [initialPhone] = useState(() => splitPhone(draft.phone || '', phoneCountry(draft.phoneCountry || draft.businessCountry || 'JP')));
  const [phone, setPhone] = useState(initialPhone.number);
  const [phoneRegion, setPhoneRegion] = useState<CountryCode>(initialPhone.country);
  const [address, setAddress] = useState(draft.address ?? '');
  const [businessCountry, setBusinessCountry] = useState<BusinessCountry>((draft.businessCountry as BusinessCountry) || 'OTHER');
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ email, representative, companyName, businessNumber, phone: phoneForDraft(phone, phoneRegion), phoneCountry: phoneRegion, address, businessCountry, waitingForEmail: String(waitingForEmail) })); } catch { /* Storage may be unavailable. */ }
  }, [email, representative, companyName, businessNumber, phone, phoneRegion, address, businessCountry, waitingForEmail]);

  const fields = { companyName, businessNumber, representative, phone: phoneForDraft(phone, phoneRegion), address, businessCountry };
  const stepValid = {
    1: /\S+@\S+\.\S+/.test(email) && representative.trim() !== '' && (isAuthenticated || password.length >= MIN_PASSWORD_LENGTH),
    2: companyName.trim() !== '' && representative.trim() !== '' && validBusinessNumber(businessCountry, businessNumber) && internationalPhone(phone, phoneRegion) !== null,
    3: (!!certificateFile || !!currentUser?.certificatePath) && agreeTerms && agreePrivacy,
    4: true,
  }[step];

  const saveDraft = async () => {
    const result = await db.saveBusinessApplication(fields);
    if (result.error) { showToast(t(`signup.errors.${result.error.message}`, { defaultValue: result.error.message }), 'error'); return false; }
    if (result.member) useStore.setState({ currentUser: result.member });
    return true;
  };

  const handleCertPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    const invalid = validateCertificate(file);
    if (invalid) {
      showToast(t(invalid === 'size' ? 'auth.certTooLarge' : 'signup.certInvalidType'), 'error');
      return;
    }
    setCertificateFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stepValid || submitting) return;
    setSubmitting(true);
    try {
      if (step === 1) {
        if (!isAuthenticated) {
          const { data, error } = await db.signUp(email.trim(), password, fields);
          if (error) { showToast(error.message, 'error'); return; }
          setPassword('');
          if (!data.session) { setWaitingForEmail(true); return; }
          await initAuth();
        }
        setStep(2);
        return;
      }
      if (step === 2) {
        if (await saveDraft()) { setStep(3); window.scrollTo(0, 0); }
        return;
      }
      const result = await registerMember({ email, password: '', ...fields, certificateFile, agreeTerms, agreePrivacy, agreeMarketing });
      if (result.error) { showToast(t(`signup.errors.${result.error}`, { defaultValue: result.error }), 'error'); return; }
      sessionStorage.removeItem(DRAFT_KEY);
    } finally { setSubmitting(false); }
    setStep(4);
    window.scrollTo(0, 0);
  };

  const titles: Record<Step, [string, string]> = {
    1: [t('signup.step1Title'), t('signup.step1Subtitle')],
    2: [t('signup.step2Title'), t('signup.step2Subtitle')],
    3: [t('signup.step3Title'), t('signup.step3Subtitle')],
    4: [t('signup.doneTitle'), `${t('auth.registerSuccess')} ${t('auth.pendingNote')}`],
  };

  if (currentUser?.isAdmin) return <Navigate to="/admin" replace />;
  if (partner && currentUser && ['pending','approved'].includes(currentUser.status)) return <Navigate to="/partners/apply" replace />;
  if (currentUser?.status === 'approved') return <Navigate to="/account" replace />;
  if (currentUser?.status === 'rejected'||currentUser?.status === 'suspended') return <Navigate to="/pending" replace />;

  return (
    <div className="flex min-h-screen flex-col bg-white tracking-[0.15px]">
      <header className="grid w-full grid-cols-3 items-center">
        <span className="pl-4 md:pl-6">
          {step > 1 && step < 4 && (
            <button
              type="button"
              onClick={() => setStep((step - 1) as Step)}
              className="flex items-center gap-1 text-[14px] leading-5 text-ink-700 hover:text-ink-900"
            >
              <ChevronLeft size={16} strokeWidth={1.5} />
              {t('common.back')}
            </button>
          )}
        </span>
        <div className="flex justify-center py-4">
          <Link to="/" aria-label="WELMES Business" className="flex">
            <Logo />
          </Link>
        </div>
        <span />
      </header>
      <div className="relative h-1 w-full bg-sunken">
        <progress className="sr-only" aria-label={t('signup.progress')} max={100} value={PROGRESS[step]} />
        <div className="h-full bg-ink-700 transition-[width] duration-1000 ease-in-out" style={{ width: `${PROGRESS[step]}%` }} />
      </div>

      {waitingForEmail && !isAuthenticated ? (
        <div className="m-auto flex w-full max-w-lg flex-col gap-4 px-6 py-12">
          <h1 className="font-serif text-3xl">{t('signup.verifyEmailTitle')}</h1>
          {partner && <p lang={intake.language}>{intake.signupHelp}</p>}
          <p>{t('signup.verifyEmailDesc', { email })}</p>
          <button type="button" disabled={submitting} className="h-12 rounded-sm bg-ink-700 text-white" onClick={async () => {
            if (Date.now() < resendAt) { showToast(t('signup.resendWait'), 'info'); return; }
            setSubmitting(true);
            try { const { error } = await db.resendSignupEmail(email.trim()); if (error) showToast(error.message, 'error'); else { setResendAt(Date.now() + 60000); showToast(t('signup.emailResent'), 'success'); } } finally { setSubmitting(false); }
          }}>{t('signup.resendEmail')}</button>
          <Link to={loginPath} className="underline">{t('signup.verifiedSignIn')}</Link>
        </div>
      ) : <form onSubmit={handleSubmit} noValidate>
        <div key={step} className="signup-slide m-auto flex w-full flex-col gap-8 px-6 py-8 md:max-w-[720px] md:px-[120px] md:py-16">
          <div className="flex flex-col gap-3">
            <h1 className="font-serif text-[30px] font-normal leading-[38px] tracking-normal text-ink-700">{titles[step][0]}</h1>
            <p className="text-[14px] leading-5 text-ink-700">{titles[step][1]}</p>
          </div>

          {partner && step === 1 && <p className="text-sm leading-6" lang={intake.language}>{intake.signupHelp}</p>}
          {step === 2 && <Link to="/partners/apply" className="text-sm underline">WELMES Partners · {intake.continueApplication}</Link>}
          {currentUser?.reviewReason && step < 4 && <div role="status" className="rounded-sm border border-amber-300 bg-amber-50 p-4"><strong>{t('signup.changesRequested')}</strong><p>{currentUser.reviewReason}</p></div>}
          {step === 1 && (
            <>
              {!isAuthenticated && <GoogleSignIn returnTo={partner ? "/partners/apply" : null} />}
              <div className="flex flex-col">
                <label htmlFor="signup-name" className={labelCls}>{t('auth.representative')}</label>
                <input id="signup-name" autoComplete="name" value={representative} onChange={(e) => setRepresentative(e.target.value)} className={fieldCls} />
              </div>
              <div className="flex flex-col">
                <label htmlFor="signup-email" className={labelCls}>{t('signupModal.email')}</label>
                <input id="signup-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldCls} />
              </div>
              <div className="flex flex-col">
                <label htmlFor="signup-password" className={labelCls}>{t('auth.password')}</label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${fieldCls} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={t(showPassword ? 'signup.hidePassword' : 'signup.showPassword')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500"
                  >
                    {showPassword ? <EyeOff size={20} strokeWidth={1.25} /> : <Eye size={20} strokeWidth={1.25} />}
                  </button>
                </div>
                <p className="mt-1 text-[12px] leading-4 text-ink-700">{t('signup.passwordHint')}</p>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex flex-col">
                <label htmlFor="signup-country" className={labelCls}>{t('signup.businessCountry')}</label>
                <select id="signup-country" className={fieldCls} value={businessCountry} onChange={e => {
                  setBusinessCountry(e.target.value as BusinessCountry);
                  if (!phone.trim() && e.target.value !== 'OTHER') setPhoneRegion(phoneCountry(e.target.value));
                }}>
                  {BUSINESS_COUNTRIES.map(country => <option key={country} value={country}>{country === 'OTHER' ? t('signup.otherCountry') : new Intl.DisplayNames([t('signup.countryLocale')], { type: 'region' }).of(country)}</option>)}
                </select>
              </div>
              <div className="flex flex-col">
                <label htmlFor="signup-representative" className={labelCls}>{t('auth.representative')}</label>
                <input id="signup-representative" autoComplete="name" value={representative} onChange={e => setRepresentative(e.target.value)} className={fieldCls} />
              </div>
              <div className="flex flex-col">
                <label htmlFor="signup-company" className={labelCls}>{t('auth.companyName')}</label>
                <input id="signup-company" autoComplete="organization" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={fieldCls} />
              </div>
              <div className="flex flex-col gap-8 lg:flex-row lg:gap-4">
                <div className="flex w-full flex-col">
                  <label htmlFor="signup-bizno" className={labelCls}>{t('auth.businessNumber')}</label>
                  <input id="signup-bizno" value={businessNumber} onChange={(e) => setBusinessNumber(e.target.value)} className={fieldCls} aria-describedby="business-number-hint" />
                  <p id="business-number-hint" className="mt-1 text-xs text-ink-500">{t(`signup.businessNumberHint.${businessCountry}`, { defaultValue: t('signup.businessNumberHint.OTHER') })}</p>
                  {businessNumber && !validBusinessNumber(businessCountry, businessNumber) && <p className="text-xs text-red-600">{t('signup.invalidBusinessNumber')}</p>}
                </div>
                <div className="flex w-full flex-col">
                  <label htmlFor="signup-phone" className={labelCls}>{t('auth.phone')}</label>
                  <div className="flex gap-2">
                    <select id="signup-phone-country" aria-label={t('signup.phoneCountry')} autoComplete="tel-country-code" value={phoneRegion} onChange={e => setPhoneRegion(e.target.value as CountryCode)} className={`${fieldCls} !w-[45%] min-w-0`}>
                      {PHONE_COUNTRIES.map(country => <option key={country} value={country}>{new Intl.DisplayNames([t('signup.countryLocale')], { type: 'region' }).of(country)} (+{getCountryCallingCode(country)})</option>)}
                    </select>
                    <input id="signup-phone" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} onChange={e => {
                      const value = e.target.value;
                      if (value.trim().startsWith('+')) {
                        const pasted = splitPhone(value, phoneRegion);
                        setPhoneRegion(pasted.country); setPhone(pasted.number);
                      } else setPhone(value);
                    }} className={`${fieldCls} min-w-0 flex-1`} aria-describedby="phone-hint" />
                  </div>
                  <p id="phone-hint" className="mt-1 text-xs text-ink-500">{t('signup.phoneCountryHint')}</p>
                  {phone && !internationalPhone(phone, phoneRegion) && <p className="text-xs text-red-600">{t('signup.invalidPhone')}</p>}
                </div>
              </div>
              <div className="flex flex-col">
                <label htmlFor="signup-address" className={labelCls}>
                  {t('auth.address')} <span className="text-ink-500">({t('common.optional')})</span>
                </label>
                <input id="signup-address" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} className={fieldCls} />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="flex flex-col">
                <span className={labelCls}>{t('auth.certLabel')}</span>
                <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="hidden" onChange={handleCertPick} />
                {currentUser?.certificatePath && !certificateFile && <p className="my-2 text-sm text-green-700">{t('signup.certificateSaved')}</p>}
                {certificateFile ? (
                  <div className="flex w-full items-center gap-3 rounded-sm border border-ink-700 px-4 py-3">
                    <FileText size={20} strokeWidth={1.25} className="shrink-0 text-ink-700" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] leading-5 text-ink-700">{certificateFile.name}</p>
                      <p className="text-[12px] leading-4 tabular-nums text-ink-500">{(certificateFile.size / 1024).toFixed(0)} KB</p>
                    </div>
                    <button type="button" onClick={() => setCertificateFile(null)} aria-label={t('common.close')} className="shrink-0 text-ink-500 hover:text-ink-900">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-line-control transition-colors hover:border-ink-700"
                  >
                    <Upload size={20} strokeWidth={1.25} className="text-ink-700" />
                    <span className="text-[14px] leading-5 text-ink-700">{t('auth.certUpload')}</span>
                    <span className="text-[12px] leading-4 text-ink-500">{t('auth.certHint')}</span>
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-4">
                <label className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" checked={agreeMarketing} onChange={e => setAgreeMarketing(e.target.checked)} className="mt-0.5 size-4" />{t('signup.marketing')}</label>
                <label className="flex cursor-pointer items-start gap-2 text-[14px] leading-5 text-ink-700">
                  <input type="checkbox" checked={agreeTerms} onChange={(e) => setAgreeTerms(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink-700" />
                  <span>{t('signup.agreeTerms')} <a href={localePath('/terms',i18n.language)} target="_blank" rel="noopener noreferrer" className="underline">{t('footer.terms')} ↗</a></span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-[14px] leading-5 text-ink-700">
                  <input type="checkbox" checked={agreePrivacy} onChange={(e) => setAgreePrivacy(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink-700" />
                  <span>{t('signup.agreePrivacy')} <a href={localePath('/privacy',i18n.language)} target="_blank" rel="noopener noreferrer" className="underline">{t('footer.privacy')} ↗</a></span>
                </label>
              </div>
            </>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-2 rounded-sm bg-sunken p-4 text-[14px] leading-5 text-ink-700">
              <p className="flex items-center gap-2">
                <Check size={16} className="text-signal-ok" />
                {t('signup.company')}: {companyName}
              </p>
              <p className="pl-6">{t('signup.businessNo')}: {businessNumber}</p>
              <p className="pl-6">{t('signup.status')}: {t(`status.${currentUser?.status || 'pending'}`)}</p>
            </div>
          )}

          {step > 1 && step < 4 && <button type="button" className="text-sm underline" disabled={submitting} onClick={async () => { setSubmitting(true); try { if (await saveDraft()) showToast(t('signup.draftSaved'), 'success'); } finally { setSubmitting(false); } }}>{t('signup.saveDraft')}</button>}
          <div className="flex flex-col gap-6 lg:pt-2">
            {step < 4 ? (
              <button
                type="submit"
                disabled={!stepValid || submitting}
                className="h-12 w-full rounded-sm bg-ink-700 px-5 text-[14px] leading-5 text-white transition-colors hover:bg-ink-900 disabled:cursor-not-allowed disabled:bg-line-control disabled:text-white"
              >
                {submitting ? t('common.loading') : step === 3 ? t('auth.registerButton') : t('common.next')}
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                {/* Browsing works while pending (prices stay locked), so don't dead-end the new member */}
                <Link to="/products" className="flex h-12 w-full items-center justify-center rounded-sm bg-ink-700 px-5 text-[14px] leading-5 text-white hover:bg-ink-900">
                  {t('auth.browseWhileWaiting')}
                </Link>
                <Link to="/pending" className="flex h-12 w-full items-center justify-center rounded-sm border border-line-control px-5 text-[14px] leading-5 text-ink-700 hover:border-ink-700">
                  {t('auth.checkApplicationStatus')}
                </Link>
              </div>
            )}
            {step === 1 && (
              <p className="text-center text-[12px] leading-4 text-ink-700">
                {t('auth.alreadyHaveAccount')}{' '}
                <Link to={loginPath} className="underline underline-offset-[0.25em]">{t('common.login')}</Link>
              </p>
            )}
          </div>
        </div>
      </form>}
    </div>
  );
}

export default function Register() {
  const authId = useStore(state => state.currentUser?.authId);
  return <RegistrationForm key={authId ?? "guest"} />;
}
