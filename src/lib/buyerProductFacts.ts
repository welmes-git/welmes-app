import type { Product } from '../store/useStore';
export interface BuyerProductFact { id:number; nameEn:string; jan:string; brand:string; category:string; pack:string; caseUnits:number; path:string }
/** Fail closed on changed product identity or source case quantities. No price or stock cache. */
export function matchingBuyerFact(product: Pick<Product,'id'|'nameEn'|'jan'|'status'|'nameEnStatus'|'description'>, facts: BuyerProductFact[]) {
  const fact=facts.find(item=>item.id===product.id && item.jan===product.jan && item.nameEn===product.nameEn);
  if (!fact || product.status!=='active' || !['auto_approved','human_approved'].includes(product.nameEnStatus || '')) return null;
  const units=Number(product.description.normalize('NFKC').match(/ケース入数\s*[:：]\s*(\d+)/)?.[1]);
  return units===fact.caseUnits?fact:null;
}
