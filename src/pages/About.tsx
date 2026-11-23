import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { company } from '../content/company';
import { aboutPrimaryAction } from '../lib/about';
import { useStore } from '../store/useStore';

function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="about-text-link" to={to}>{children}<ArrowUpRight size={16} aria-hidden="true" /></Link>;
}

function AboutActions({ contact = false }: { contact?: boolean }) {
  const { t } = useTranslation();
  const member = useStore(state => state.currentUser);
  const action = aboutPrimaryAction(member);
  return <div className="about-actions">
    <Link className="about-button about-button-primary" to={action.to} data-about-primary>{t(`about.${action.key}`)}</Link>
    {action.to !== '/products' && <Link className="about-button" to="/products">{t('about.explore')}</Link>}
    {contact && <TextLink to="/support">{t('about.contact')}</TextLink>}
  </div>;
}

function AboutHero() {
  const { t } = useTranslation();
  return <header className="about-hero page-container">
    <nav className="about-breadcrumb" aria-label={t('about.label')}>
      <ol><li><Link to="/">WELMES</Link></li><li aria-hidden="true">/</li><li aria-current="page">{t('about.label')}</li></ol>
    </nav>
    <div className="about-hero-grid">
      <div>
        <p className="about-eyebrow">{t('about.label')}</p>
        <h1 className="font-serif">{t('about.heroTitle')}</h1>
        <p className="about-lead">{t('about.heroIntro')}</p>
        <p className="about-operator">{t('about.operatedBy', { company: company.legalName })} <span aria-hidden="true">·</span> {t('about.location')}</p>
        <AboutActions />
        <p className="about-note">{t('about.approvalNote')}</p>
        <p className="about-question">{t('about.question')} <Link to="/support">{t('about.contact')}</Link></p>
      </div>
      <div className="about-origin" aria-hidden="true"><span>WELMES / BUSINESS</span><span>{t('about.location')}</span><span>{t('about.tradeLabel')}</span></div>
    </div>
  </header>;
}

function AboutIntroduction() {
  const { t } = useTranslation();
  return <section className="about-section about-introduction" aria-labelledby="about-introduction-title">
    <div className="about-introduction-copy">
      <p className="about-eyebrow">01 / {t('about.introLabel')}</p>
      <h2 id="about-introduction-title" className="font-serif">{t('about.introTitle')}</h2>
      <p>{t('about.introCompany', { company: company.legalName })}</p>
      <p>{t('about.introBody')}</p>
      <p className="about-category-list">{t('about.categories')}</p>
      <TextLink to="/products">{t('about.catalogue')}</TextLink>
    </div>
    <figure className="about-product">
      <img src="/brands/sun-flore/shampoo-280ml-6.webp" alt={t('about.productAlt')} width={628} height={628} loading="lazy" decoding="async" />
      <figcaption>{t('about.productCaption')}</figcaption>
    </figure>
  </section>;
}

function BusinessCapabilities() {
  const { t } = useTranslation();
  const member = useStore(state => state.currentUser);
  const action = aboutPrimaryAction(member);
  const rows = [
    { key: 'discover', links: <><TextLink to="/products">{t('about.explore')}</TextLink><TextLink to="/brands">{t('about.brands')}</TextLink></> },
    { key: 'buy', links: <TextLink to={action.to}>{t(`about.${action.key}`)}</TextLink> },
    { key: 'discuss', links: <TextLink to="/support">{t('about.contact')}</TextLink> },
  ];
  return <section className="about-section" aria-labelledby="about-capabilities-title">
    <p className="about-eyebrow">02 / {t('about.capabilitiesLabel')}</p>
    <h2 id="about-capabilities-title" className="font-serif about-section-title">{t('about.capabilitiesTitle')}</h2>
    <div className="about-capabilities">{rows.map((row, index) => <div className="about-capability" key={row.key}>
      <span className="about-row-number" aria-hidden="true">0{index + 1}</span>
      <h3>{t(`about.${row.key}Title`)}</h3>
      <div><p>{t(`about.${row.key}Body`)}</p><div className="about-row-links">{row.links}</div></div>
    </div>)}</div>
    <p className="about-note">{t('about.conditions')}</p>
  </section>;
}

function TradingProcess() {
  const { t } = useTranslation();
  return <section className="about-section" aria-labelledby="about-process-title">
    <p className="about-eyebrow">03 / {t('about.processLabel')}</p>
    <h2 id="about-process-title" className="font-serif about-section-title">{t('about.processTitle')}</h2>
    <ol className="about-steps">{[1, 2, 3, 4, 5].map(step => <li key={step}>
      <span className="about-step-number" aria-hidden="true">0{step}</span>
      <div><h3>{t(`about.step${step}Title`)}</h3><p>{t(`about.step${step}Body`)}</p></div>
    </li>)}</ol>
    <div className="about-process-note"><p>{t('about.preAccount')}</p><TextLink to="/buying-guide">{t('about.guide')}</TextLink></div>
  </section>;
}

function CompanyOverview() {
  const { t, i18n } = useTranslation();
  // UTC makes the registry date identical in SSR and browsers in every timezone.
  const date = new Intl.DateTimeFormat(i18n.language === 'en' ? 'en-GB' : i18n.language, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${company.foundingDate}T00:00:00Z`));
  const rows: { key: string; value: ReactNode }[] = [
    { key: 'companyName', value: <span lang="ja" className="font-jp">{company.legalName}</span> },
    { key: 'platform', value: company.brand },
    { key: 'countryLabel', value: t('about.country') },
    { key: 'established', value: <time dateTime={company.foundingDate}>{date}</time> },
    { key: 'office', value: <address lang="ja" className="font-jp">{company.registeredOffice}</address> },
    { key: 'registration', value: company.companyRegistrationNumber },
    { key: 'representatives', value: <>{company.representatives.map((name, index) => <span className={`about-representative${index === 0 ? ' font-jp' : ''}`} key={name} lang={index === 0 ? 'ja' : 'ko'}>{name}</span>)}</> },
    { key: 'activities', value: t('about.businessActivities') },
    { key: 'email', value: <a href={`mailto:${company.email}`}>{company.email}</a> },
    { key: 'telephone', value: <a href={`tel:${company.telephone.replaceAll('-', '')}`}>{company.displayTelephone}</a> },
    { key: 'website', value: <a href={company.website}>www.welmes.business</a> },
  ];
  return <section className="about-section about-company" aria-labelledby="about-company-title">
    <div><p className="about-eyebrow">04 / {t('about.companyLabel')}</p><h2 id="about-company-title" className="font-serif">{t('about.companyTitle')}</h2></div>
    <dl>{rows.map(row => <div className="about-company-row" key={row.key}><dt>{t(`about.${row.key}`)}</dt><dd>{row.value}</dd></div>)}</dl>
  </section>;
}

function AboutVision() {
  const { t } = useTranslation();
  return <section className="about-section about-vision" aria-labelledby="about-vision-title">
    <p className="about-eyebrow">05 / {t('about.visionLabel')}</p>
    <h2 id="about-vision-title" className="font-serif">{t('about.visionTitle')}</h2>
    <p>{t('about.visionBody')}</p>
  </section>;
}

function AboutConversion() {
  const { t } = useTranslation();
  return <section className="about-conversion" aria-labelledby="about-conversion-title">
    <div className="page-container">
      <p className="about-eyebrow">06 / {t('about.finalLabel')}</p>
      <h2 id="about-conversion-title" className="font-serif">{t('about.finalTitle')}</h2>
      <p className="about-conversion-intro">{t('about.finalBody')}</p>
      <AboutActions contact />
      <div className="about-supplier"><h3>{t('about.supplierTitle')}</h3><div><p>{t('about.supplierBody')}</p><TextLink to="/support">{t('about.supplierLink')}</TextLink></div></div>
    </div>
  </section>;
}

export default function About() {
  return <article className="wm-about">
    <AboutHero />
    <div className="page-container"><AboutIntroduction /><BusinessCapabilities /><TradingProcess /><CompanyOverview /><AboutVision /></div>
    <AboutConversion />
  </article>;
}
