import en from './nmn-locales/en.json';
import ko from './nmn-locales/ko.json';
import zh from './nmn-locales/zh.json';
import zhTW from './nmn-locales/zh-TW.json';
import es from './nmn-locales/es.json';
import fr from './nmn-locales/fr.json';
import de from './nmn-locales/de.json';
import vi from './nmn-locales/vi.json';
import th from './nmn-locales/th.json';
import id from './nmn-locales/id.json';
import fil from './nmn-locales/fil.json';
import ru from './nmn-locales/ru.json';
import { nmn60000 } from './nmn60000';
import nmn36000 from './nmn36000.json';
import nmn12000 from './nmn12000.json';

export type NmnCopy = typeof nmn60000 & {
  notices?: { title: string; text: string; link?: string; linkLabel?: string }[];
  blend?: { title: string; intro: string; cards: { title: string; subtitle: string; text: string }[] };
};
export const nmnLocales = { en, ko, zh, 'zh-TW': zhTW, es, fr, de, vi, th, id, fil, ru };
const sources: Record<string, NmnCopy> = { nmn60000, nmn36000, nmn12000 };
const variants = {
  nmn60000: { number: '60000', total: '60,000', per: '250', count: '240', grams: '106.8', weight: '445', dose: '1–2' },
  nmn36000: { number: '36000', total: '36,000', per: '200', count: '180', grams: '56.34', weight: '313', dose: '2–3' },
  nmn12000: { number: '12000', total: '12,000', per: '100.1', count: '120', grams: '43.8', weight: '365', dose: '1–4' },
};

/** Directly authored translations, assembled locally without a translation service. */
export function translatedNmnCopy(supplierId: string, language: string): { copy: NmnCopy; language: string } {
  const source = sources[supplierId];
  if (!source) throw new Error(`Unknown NMN product: ${supplierId}`);
  if (language === 'ja') return { copy: source, language: 'ja' };
  const locale = language in nmnLocales ? language as keyof typeof nmnLocales : 'en';
  const words = nmnLocales[locale];
  const variant = variants[supplierId as keyof typeof variants];
  const values: Record<string, string> = { ...variant, product: `TTF NMN${variant.number}` };
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (token, key: string) => values[key] ?? token);
  const is12000 = supplierId === 'nmn12000';
  const is36000 = supplierId === 'nmn36000';
  const copy: NmnCopy = {
    catchline: is12000 ? words.catch12000 : fill(words.doseCatch),
    overviewTitle: is12000 ? words.title12000 : fill(words.overviewTitle),
    overview: is12000 ? words.overview12000 : is36000 ? words.overview36000 : words.overview60000,
    commitmentsTitle: fill(words.commitmentsTitle),
    commitmentsIntro: words.commitmentsIntro,
    manufacturingTitle: words.manufacturingTitle,
    manufacturing: fill(is36000 ? words.manufacturing36000 : words.manufacturing),
    methodsTitle: words.methodsTitle,
    methods: words.methods,
    ingredientsTitle: words.ingredientsTitle,
    ingredientsIntro: fill(words.ingredientsIntro),
    freeTitle: words.freeTitle,
    free: words.free,
    capsule: words.capsule,
    qualityTitle: words.qualityTitle,
    quality: [
      { title: words.purityTitle, text: fill(words.purity) + (is12000 ? '' : `\n\n${is36000 ? words.high36000 : words.high60000}`) },
      { title: words.gmpTitle, text: fill(words.gmp) },
      { title: words.testTitle, text: words.test },
    ],
    information: [
      { title: words.infoTitles[0], text: `${words.nameLabel}: ${values.product}\n${words.capacityLabel}: ${is36000 ? words.weight36000 : `${variant.grams}g〈${variant.weight}mg × ${variant.count} ${words.capsules}〉`}` },
      { title: words.infoTitles[1], text: is12000 ? words.ingredients12000 : is36000 ? words.ingredients36000 : words.ingredients60000 },
      { title: words.infoTitles[2], text: fill(words.usage) },
      { title: words.infoTitles[3], text: words.timing },
      { title: words.infoTitles[4], text: is12000 ? words.recommend12000 : words.recommend },
    ],
  };
  if (is12000) {
    copy.notices = [{ title: words.amountTitle, text: words.amount12000 }];
    copy.blend = { title: words.blendTitle, intro: words.blendIntro, cards: words.blendCards };
  } else if (is36000) {
    copy.notices = [
      { title: words.increaseTitle, text: words.increase },
      { title: words.warningTitle, text: words.warning, link: nmn36000.notices[1].link, linkLabel: words.linkLabel },
    ];
  }
  return { copy, language: locale };
}
