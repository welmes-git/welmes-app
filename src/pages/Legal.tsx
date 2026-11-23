import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { localePath } from '../lib/localeRouting';
import terms from '../content/legal/terms-ko.md?raw';
import privacy from '../content/legal/privacy-ko.md?raw';

function clean(text: string) { return text.replaceAll('**', ''); }
export default function Legal({ kind }: { kind: 'terms' | 'privacy' }) {
  const { t, i18n } = useTranslation();
  if (i18n.language === 'fil') return <main lang="fil" className="mx-auto max-w-4xl px-4 sm:px-8 py-10 text-ink-900">
    <nav className="flex gap-5 mb-8 text-sm underline"><Link to={localePath('/terms','fil')}>{t('footer.terms')}</Link><Link to={localePath('/privacy','fil')}>{t('footer.privacy')}</Link></nav>
    <h1 className="font-serif text-3xl sm:text-4xl">{kind === 'terms' ? 'Mga Tuntunin ng Paggamit' : 'Patakaran sa Privacy'}</h1>
    <section className="mt-6 border border-line bg-[#FAFAF8] p-5 text-sm leading-7">
      <p className="font-medium">Inihahanda pa ang opisyal na salin sa Filipino.</p>
      <p className="mt-2">Ang kasalukuyang dokumento ay draft na nasa Korean at may mga impormasyong hindi pa pinal. Huwag ituring ang draft bilang pinal na legal na dokumento. Makipag-ugnayan sa WELMES kung kailangan mo ng kumpirmasyon tungkol sa mga tuntunin o paggamit ng iyong personal na impormasyon.</p>
      <div className="mt-4 flex flex-wrap gap-4 underline"><Link to={localePath('/support','fil')}>Makipag-ugnayan sa suporta</Link></div>
    </section>
  </main>;
  const source = kind === 'terms' ? terms : privacy;
  const sections = source.split('\n\n').filter(Boolean);
  return <main className="mx-auto max-w-4xl px-4 sm:px-8 py-10 text-ink-900">
    <nav className="flex gap-5 mb-8 text-sm underline"><Link to="/terms">{t('footer.terms')}</Link><Link to="/privacy">{t('footer.privacy')}</Link></nav>
    <p className="mb-6 border border-line bg-sand p-4 text-sm leading-7">한국어 검토용 초안입니다. 미확정 항목은 본문에 표시되어 있으며, 확정 후 갱신됩니다. / Korean draft · 日本語版・English version・中文版本は準備中です。</p>
    <article lang="ko" className="space-y-5 text-sm leading-8 break-words">
      {sections.map((block, index) => {
        if (block.startsWith('# ')) return <h1 key={index} className="font-serif text-3xl sm:text-4xl leading-normal">{block.slice(2)}</h1>;
        if (block.startsWith('## ')) return <h2 key={index} id={`section-${index}`} className="pt-6 text-xl font-medium">{block.slice(3)}</h2>;
        if (block.startsWith('|')) {
          const rows = block.split('\n').map(line => line.split('|').slice(1, -1).map(cell => clean(cell.trim())));
          return <div key={index} className="overflow-x-auto"><table className="w-full min-w-[600px] border-collapse text-xs leading-6"><thead><tr>{rows[0].map((cell, n) => <th key={n} className="border border-line bg-sand p-3 text-left">{cell}</th>)}</tr></thead><tbody>{rows.slice(2).map((row, n) => <tr key={n}>{row.map((cell, c) => <td key={c} className="border border-line p-3 align-top">{cell}</td>)}</tr>)}</tbody></table></div>;
        }
        return <p key={index} className="whitespace-pre-line">{clean(block)}</p>;
      })}
    </article>
  </main>;
}
