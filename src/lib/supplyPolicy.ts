import type { CartItem, Product } from '../store/useStore';

export type SupplyStatus = 'stock' | 'order' | 'request' | 'temporary' | 'out' | 'discontinued';
export interface SupplyChoice { status: SupplyStatus; limit: number; skuLimit?:number; validUntil?: string | null }
export type SupplyChoices = Record<string, SupplyChoice>;

export function currentChoice(product:Product, key:string): SupplyChoice | undefined {
  const choice=product.supplyChoices?.[key] ?? product.supplyChoices?.[''];
  if (choice?.validUntil && Date.parse(choice.validUntil)<=Date.now() && ['stock','order'].includes(choice.status)) return {status:'request',limit:0};
  const pack = product.setOptions?.find(option => option.id === key)?.unitsPerSet;
  if (choice?.status === 'order' && pack && pack > Math.min(choice.limit,choice.skuLimit ?? choice.limit)) return { ...choice,status:'request',limit:0 };
  return choice;
}

export function supplyStatus(product: Product): SupplyStatus {
  if (product.tags?.includes('quote-only')) return 'request';
  const options = product.setOptions?.length ? product.setOptions.map(o => o.id) : Object.keys(product.supplyChoices || {});
  const statuses = options.map(id => currentChoice(product,id)?.status);
  if (statuses.length && statuses.every(s => s === statuses[0]) && statuses[0]) return statuses[0];
  if (statuses.some(s => s === 'stock' || s === 'order')) return 'order';
  if (statuses.some(Boolean)) return 'request';
  if (product.supplyStatus) return product.supplyStatus;
  return product.publicOnly || product.snapshotGeneratedAt || (product.legacyOrderLimit ?? product.stock ?? 0) <= 0 ? 'request' : 'order';
}

/** SKU-level default pools combine variants. Explicit option balances are independent. */
export function exceedsSupply(lines: CartItem[], product: Product): boolean {
  const totals = new Map<string, number>();
  for (const line of lines) {
    if (line.product.id !== product.id) continue;
    const option = line.setOption?.id || '';
    const key = product.supplyChoices?.[option] ? option : '';
    const units = line.quantity * (line.setOption?.unitsPerSet ?? 1);
    const total = (totals.get(key) ?? 0) + units;
    const limit = currentChoice(product,key)?.limit ?? product.legacyOrderLimit ?? product.stock;
    if (!Number.isSafeInteger(units) || units < 1 || !Number.isSafeInteger(total) || limit == null || !Number.isSafeInteger(limit) || total > limit) return true;
    totals.set(key, total);
  }
  const skuLimit=product.supplyChoices?.['']?.skuLimit;
  return skuLimit!==undefined && [...totals.values()].reduce((sum,n)=>sum+n,0)>skuLimit;
}
