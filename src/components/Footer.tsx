import WhatsAppIcon from './WhatsAppIcon';
import { company } from '../content/company';
import {openAnalyticsChoices} from '../lib/trafficClient';
import { Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store/useStore';
import { buyingGuide } from '../content/buyingGuide';
import { getWholesalePage } from '../lib/wholesale';
import { localePath } from '../lib/localeRouting';

export default function Footer() {
  const isApproved = useStore(state => state.currentUser?.status === 'approved');
  const { t, i18n } = useTranslation();
  const guide = buyingGuide[i18n.language as keyof typeof buyingGuide] || buyingGuide.en;
  const wholesale = getWholesalePage('/wholesale', i18n.language)!;

  return (
    <footer className="bg-ink-900 text-white/60 mt-auto">
      <div className="page-container py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <h4 className="text-white font-bold text-[14px] mb-4">{t('footer.support')}</h4>
            <a href={`tel:${company.telephone.replaceAll('-', '')}`} className="block text-white text-[18px] mb-3 hover:underline">{company.displayTelephone}</a>
            <a href="https://wa.me/817023010090" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-11 text-[12px] underline hover:text-white mb-2"><WhatsAppIcon className="shrink-0" />{t('support.whatsapp')}</a><br />
            <a href={localePath('/support', i18n.language)} className="text-[12px] underline hover:text-white">{t('footer.support')}</a>
          </div>

          <div>
            <h4 className="text-white font-bold text-[14px] mb-4">{t('footer.company')}</h4>
            <p className="text-[12px] leading-relaxed mb-3">{company.legalName}{company.representatives.map(name => <span className="block" key={name}>{name}</span>)}</p>
            <div className="flex items-center gap-2">
              <Mail size={14} />
              <a href={`mailto:${company.email}`} className="text-[12px] hover:text-white">{company.email}</a>
            </div>
          </div>

          <div>
            <h4 className="text-white font-bold text-[14px] mb-4">{t('footer.quickLinks')}</h4>
            <ul className="space-y-2">
              {[
                { label: t('footer.about'), to: '/about' },
                { label: wholesale.copy.nav, to: '/wholesale' },
                { label: guide.title, to: '/buying-guide' },
                { label: t('footer.terms'), to: '/terms' },
                { label: t('footer.privacy'), to: '/privacy' },
                { label: t('footer.faq'), to: '/support#faq' },
                { label: t('footer.shippingInfo'), to: '/support#faq-orders' },
                { label: t('footer.returnsExchanges'), to: '/support#faq-returns' },
              ].map(({ label, to }) => (
                <li key={label}>
                  <a href={localePath(to, i18n.language)} className="text-[12px] hover:text-white transition-colors">{label}</a>
                </li>
              ))}
            {import.meta.env.VITE_TRAFFIC_ANALYTICS_ENABLED === '1' && <li><button type="button" onClick={openAnalyticsChoices} className="text-[12px] hover:text-white underline">{t('analytics.settings')}</button></li>}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold text-[14px] mb-4">{t('footer.wholesaleInfo')}</h4>
            <p className="text-[12px] leading-relaxed mb-3">{t('footer.tagline')}</p>
            <a href={localePath('/wholesale', i18n.language)} className="mb-4 block text-[12px] leading-5 underline hover:text-white">{wholesale.title}</a>
            {!isApproved && <a href={localePath('/register', i18n.language)} className="inline-flex h-9 items-center bg-white text-ink-900 text-[12px] font-bold px-4 rounded-md hover:bg-sunken transition-colors">
              {t('auth.registerTitle')}
            </a>}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="page-container py-5">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-[11px] text-white/50">
              {company.legalName} · {company.brand}
            </p>
            <p className="text-[11px] text-white/50">
              Copyright WELMES Co., Ltd. {t('footer.rights')}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
