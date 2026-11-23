import type { Product } from '../store/useStore';
import { containsJapanese, slugifyProductName } from './nameReview.ts';
export interface GrowthItem {
  product: Product;
  candidate: string;
  blockers: string[];
  paidUnits: number;
  paidOrders: number;
  score: number;
  published: boolean;
  fingerprint: string;
}
export interface GrowthQueue {
  total: number;
  summary: {
    total: number;
    active: number;
    published: number;
    ready: number;
    blocked: number;
  };
  items: GrowthItem[];
}
export const GROWTH_REASONS: Record<string, string> = {
  english_name: '영문 상품명 검수 필요',
  description_review: '상세 번역 승인 필요',
  english_description: '영문 설명 부족',
  image: '대표 이미지 없음',
  stock: '재고 확인 필요',
  buyer_price: '바이어 가격 미설정',
  set_options: '주문 가능한 세트 없음',
};
export function growthNameValid(name: string) {
  return (
    Boolean(name.trim()) && name.trim().length <= 120 && !containsJapanese(name)
  );
}
export function growthSeed(item: GrowthItem) {
  const name = item.candidate.trim();
  const overview =
    item.product.descriptionI18n?.en?.overview
      ?.replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || '';
  return {
    name,
    title: `${name} Wholesale | WELMES`.slice(0, 160),
    description: overview.slice(0, 300),
    slug: item.product.seoSlug || slugifyProductName(name, item.product.id),
  };
}

export function inquiryProduct(search: string) {
  const params = new URLSearchParams(search);
  const id = Number(params.get('product'));
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const name = (params.get('name') || '')
    .split('').map(char => char.charCodeAt(0) < 32 ? ' ' : char).join('')
    .trim()
    .slice(0, 120);
  return { id, name: name || `#${id}` };
}
