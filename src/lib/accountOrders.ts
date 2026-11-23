import type { Order } from '../store/useStore';
export function filterAccountOrders(orders: Order[], memberId: string, search = '', status = 'all'): Order[] {
  const query = search.trim().toLocaleLowerCase();
  return orders.filter(order => order.memberId === memberId && (status === 'all' || (status === 'active' ? ['pending', 'processing', 'shipped'].includes(order.status) : status === 'unpaid' ? order.paymentStatus === 'unpaid' && order.status !== 'cancelled' : order.status === status)) && (!query || [order.id, order.poNumber, order.trackingNumber, ...order.items.flatMap(item => [item.product?.name, ...Object.values(item.product?.nameI18n || {})])].filter(Boolean).join(' ').toLocaleLowerCase().includes(query))).sort((a,b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}
export function formatRecordedAmount(amount: number, locale: string, currency = 'JPY'): string {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount); }
  catch { return `${currency} ${amount.toLocaleString()}`; }
}
