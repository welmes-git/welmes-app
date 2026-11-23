import type { CartItem, Product } from '../store/useStore';

export type ReorderIssue = { productId: number; reason: 'unavailable' | 'pack_changed' | 'quantity' | 'stock' };

/** Past order snapshots identify what to request; only today's catalogue supplies sale terms. */
export function prepareReorder(previous: CartItem[], products: Product[], existing: CartItem[] = []): { items: CartItem[]; issues: ReorderIssue[] } {
  const current = new Map(products.map(product => [product.id, product]));
  const issues: ReorderIssue[] = [];
  const selected = new Map<string, CartItem>();
  for (const line of previous) {
    const product = current.get(line.product.id);
    if (!product || product.status !== 'active' || product.publicOnly || product.snapshotGeneratedAt) {
      issues.push({ productId: line.product.id, reason: 'unavailable' }); continue;
    }
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
      issues.push({ productId: product.id, reason: 'quantity' }); continue;
    }
    const option = line.setOption ? product.setOptions?.find(option => option.id === line.setOption!.id) : undefined;
    // Never silently replace a discontinued pack or change its units, even if the id was reused.
    if ((line.setOption && (!option || option.unitsPerSet !== line.setOption.unitsPerSet)) || (!line.setOption && product.setOptions?.length)) {
      issues.push({ productId: product.id, reason: 'pack_changed' }); continue;
    }
    const units = option?.unitsPerSet ?? 1;
    const price = option?.wholesalePrice ?? product.wholesalePrice;
    if (!Number.isSafeInteger(units) || units <= 0 || !Number.isFinite(price) || price <= 0) {
      issues.push({ productId: product.id, reason: 'unavailable' }); continue;
    }
    const key = JSON.stringify([product.id, option?.id ?? null]);
    const prior = selected.get(key);
    selected.set(key, { product, quantity: (prior?.quantity || 0) + line.quantity, ...(option ? { setOption: option } : {}) });
  }
  const items = [...selected.values()];
  for (const product of new Map(items.map(item => [item.product.id, item.product])).values()) {
    const lines = [...items, ...existing.filter(item => item.product.id === product.id)];
    let units = 0;
    for (const line of lines) {
      const option = line.setOption ? product.setOptions?.find(option => option.id === line.setOption!.id) : undefined;
      if ((line.setOption && (!option || option.unitsPerSet !== line.setOption.unitsPerSet)) || (!line.setOption && product.setOptions?.length)) {
        issues.push({ productId: product.id, reason: 'pack_changed' }); continue;
      }
      if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) issues.push({ productId: product.id, reason: 'quantity' });
      units += line.quantity * (option?.unitsPerSet ?? 1);
    }
    if (!Number.isSafeInteger(units) || units > product.stock || !Number.isSafeInteger(product.stock) || product.stock < 0) issues.push({ productId: product.id, reason: 'stock' });
  }
  // Reorder is atomic from the buyer's perspective: issues never produce a partial cart.
  return { items: issues.length ? [] : items, issues };
}

export function mergeReorderCart(existing: CartItem[], additions: CartItem[]): CartItem[] {
  const result = existing.map(line => ({ ...line }));
  for (const line of additions) {
    const index = result.findIndex(item => item.product.id === line.product.id && item.setOption?.id === line.setOption?.id);
    if (index === -1) result.push(line);
    else result[index] = { ...line, quantity: result[index].quantity + line.quantity };
  }
  return result;
}
