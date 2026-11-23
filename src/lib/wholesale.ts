import { buyingGuide } from '../content/buyingGuide.ts';
import { wholesaleCategoryCopy, wholesaleCopy } from '../content/wholesale.ts';
import type { WholesaleCategorySlug, WholesaleLocale } from '../content/wholesale.ts';
import { wholesaleBuyerIntent } from '../content/wholesaleBuyerIntent.ts';
import {expandedWholesaleCopy} from '../content/wholesaleExpanded.ts';
import type {WholesaleCategoryCopy} from '../content/wholesale.ts';

export const WHOLESALE_LOCALES = ['en', 'ja', 'zh', 'zh-TW', 'ko', 'es', 'fr', 'de', 'vi', 'th', 'id', 'fil', 'ru'] as const;
export const WHOLESALE_CATEGORIES = [
  { slug: 'skincare', category: 'Skincare', menuKey: 'skincare', image: '/categories/skincare.jpg' },
  { slug: 'haircare', category: 'Hair Care', menuKey: 'hairCare', image: '/categories/hairCare.jpg' },
  { slug: 'makeup', category: 'Makeup', menuKey: 'makeup', image: '/categories/makeup.jpg' },
  { slug: 'bodycare', category: 'Body Care', menuKey: 'bodyCare', image: '/categories/bodyCare.jpg' },
  { slug: 'fragrance', category: 'Fragrance', menuKey: 'fragrance', image: '/categories/fragrance.jpg' },
  { slug: 'beauty-tools', category: 'Beauty Tools', menuKey: 'beautyTools', image: '/categories/beautyTools.jpg' },
  { slug: 'oral-care', category: 'Oral Care', menuKey: 'oralCare', image: '/categories/oralCare.jpg' },
  { slug: 'health-food', category: 'Health Food', menuKey: 'healthFood', image: '/categories/healthFood.jpg' },
] as const satisfies readonly { slug: WholesaleCategorySlug; category: string; menuKey: string; image: string }[];

export function wholesalePaths() {
  return ['/wholesale', ...WHOLESALE_CATEGORIES.map(category => `/wholesale/${category.slug}`)];
}

export function wholesaleCategoryPath(menuKey: string) {
  const category = WHOLESALE_CATEGORIES.find(item => item.menuKey === menuKey);
  return category ? `/wholesale/${category.slug}` : null;
}

export function getWholesalePage(pathname: string, locale = 'en') {
  if (!wholesalePaths().includes(pathname)) return null;
  const language: WholesaleLocale = WHOLESALE_LOCALES.includes(locale as WholesaleLocale) ? locale as WholesaleLocale : 'en';
  const copy = wholesaleCopy[language];
  const guide = buyingGuide[language as keyof typeof buyingGuide] || buyingGuide.en;
  const category = WHOLESALE_CATEGORIES.find(item => pathname === `/wholesale/${item.slug}`) || null;
  const categoryCopies={...wholesaleCategoryCopy,...expandedWholesaleCopy} as Record<WholesaleCategorySlug,Record<WholesaleLocale,WholesaleCategoryCopy>>;
  const details = category ? categoryCopies[category.slug][language] : null;
  const intent = language === 'en' ? wholesaleBuyerIntent(category?.slug) : null;
  const title = intent?.title || details?.[0] || copy.hubTitle;
  const intro = intent?.intro || details?.[1] || copy.hubIntro;
  return {
    path: pathname,
    locale: language,
    category,
    title,
    description: intent?.description || intro,
    seoTitle: intent?.metaTitle || title,
    intent,
    intro,
    copy,
    checklist: details?.[2] || [],
    faq: [...(details ? [details[3]] : []), guide.faq[0], guide.faq[2], guide.faq[3], ...(intent?.faq || [])],
    register: guide.action,
    guideTitle: guide.title,
    catalogPath: category ? `/products?category=${encodeURIComponent(category.category)}` : '/products',
  };
}
