import type { Product } from '../store/useStore';
import { validateApprovalName } from './nameReview.ts';

/** Prepare an editorial proposal; approval still goes through the existing guarded RPC. */
export function buildSeoReviewSeed(product: Product, run?: { candidateName?: string; seoTitle?: string; seoDescription?: string } | null) {
  const names = product.nameEnStatus === 'review_required'
    ? [run?.candidateName, product.nameEn, product.nameI18n?.en]
    : [product.nameEn, product.nameI18n?.en, run?.candidateName];
  const candidate = names.find(value => value && validateApprovalName(value).ok) || product.nameEn || '';
  const valid = validateApprovalName(candidate).ok;
  const choose = (...values: (string | undefined)[]) => values.find(value => value && !/[\u3040-\u30ff\u3400-\u9fff]/u.test(value));
  return {
    candidate,
    fromTranslation: candidate === product.nameI18n?.en && candidate !== product.nameEn,
    seoTitle: choose(product.seoTitle, run?.seoTitle) || (valid ? `${candidate} Wholesale | WELMES`.slice(0, 160) : ''),
    seoDescription: choose(product.seoDescription, run?.seoDescription) || (valid ? `${candidate}. Browse product details with WELMES. Wholesale pricing and order options are available to approved business accounts.`.slice(0, 300) : ''),
  };
}
