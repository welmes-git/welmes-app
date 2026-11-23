import { useTranslation } from 'react-i18next';
import { translatedNmnCopy } from '../content/nmnTranslations';

const textClass = 'whitespace-pre-line text-[15px] leading-7 text-ink-700';
const headingClass = 'text-xl sm:text-2xl font-semibold text-ink-900 mb-5';

/** Supplier content for local review; no supplier scripts or checkout markup. */
export default function Nmn60000Description({ supplierId = 'nmn60000' }: { supplierId?: string } = {}) {
  const { i18n } = useTranslation();
  const { copy, language } = translatedNmnCopy(supplierId, i18n.language);
  return <article lang={language} className="mx-auto max-w-5xl space-y-12 sm:space-y-16" data-supplier-description={supplierId}>
    <section className="max-w-3xl mx-auto">
      <p className="font-semibold text-base sm:text-lg mb-5">{copy.catchline}</p>
      <h2 className={headingClass}>{copy.overviewTitle}</h2>
      <p className={textClass}>{copy.overview}</p>
      {copy.notices?.map(notice => <section key={notice.title} className="mt-8">
        <h3 className="font-semibold text-lg mb-3">{notice.title}</h3>
        <p className={textClass}>{notice.link ? <>{notice.text.split(language === 'ja' ? '[こちら]' : '{link}')[0]}<a href={notice.link} target="_blank" rel="noopener noreferrer" className="underline">{notice.linkLabel || '[こちら]'}</a>{notice.text.split(language === 'ja' ? '[こちら]' : '{link}')[1]}</> : notice.text}</p>
      </section>)}
    </section>
    {copy.blend && <section>
      <header className="text-center mb-6">
        <h2 className={headingClass}>{copy.blend.title}</h2>
        <p className={textClass}>{copy.blend.intro}</p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {copy.blend.cards.map(item => <section key={item.title} className="bg-sunken rounded-lg p-6 sm:p-8">
          <h3 className="font-semibold text-lg mb-3">{item.title}</h3>
          <h4 className="font-semibold mb-3">{item.subtitle}</h4>
          <p className={textClass}>{item.text}</p>
        </section>)}
      </div>
    </section>}
    <header className="text-center">
      <h2 className={headingClass}>{copy.commitmentsTitle}</h2>
      <p className={textClass}>{copy.commitmentsIntro}</p>
    </header>
    <section>
      <div className="max-w-3xl mx-auto">
        <h2 className={`${headingClass} border-b border-line pb-5`}>{copy.manufacturingTitle}</h2>
        <p className={textClass}>{copy.manufacturing}</p>
        <h3 className={`${headingClass} mt-8`}>{copy.methodsTitle}</h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
        {copy.methods.map((method, index) => <section key={method.title} className="bg-sunken rounded-lg p-6 sm:p-8 text-center">
          {index === 2 && <span aria-hidden="true" className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#dec800] text-white text-2xl mb-4">✓</span>}
          <h4 className="font-semibold text-lg mb-3">{method.title}</h4>
          <p className="text-sm leading-6 text-ink-700">{method.text}</p>
        </section>)}
      </div>
    </section>
    <section className="max-w-3xl mx-auto">
      <h2 className={`${headingClass} border-b border-line pb-5`}>{copy.ingredientsTitle}</h2>
      <p className={textClass}>{copy.ingredientsIntro}</p>
      <h3 className={`${headingClass} mt-8`}>{copy.freeTitle}</h3>
      <ul className="space-y-2 font-semibold mb-6">{copy.free.map(item => <li key={item}>{item}</li>)}</ul>
      <p className={textClass}>{copy.capsule}</p>
    </section>
    <section className="max-w-3xl mx-auto">
      <h2 className={`${headingClass} border-b border-line pb-5`}>{copy.qualityTitle}</h2>
      <div className="space-y-8">{copy.quality.map(item => <section key={item.title}>
        <h3 className="font-semibold text-lg mb-3">{item.title}</h3>
        <p className={textClass}>{item.text}</p>
      </section>)}</div>
    </section>
    <div className="max-w-3xl mx-auto border-t border-line">
      {copy.information.map(item => <details key={item.title} open className="border-b border-line py-5">
        <summary className="cursor-pointer font-semibold text-base">{item.title}</summary>
        <p className={`${textClass} mt-4`}>{item.text}</p>
      </details>)}
    </div>
  </article>;
}
