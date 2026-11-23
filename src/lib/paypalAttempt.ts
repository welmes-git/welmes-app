import type {CartItem} from '../store/useStore';
export interface PayPalAttempt {idempotencyKey?:string;orderId?:string;paypalOrderId?:string;cartSignature?:string}
export const paypalAttemptKey=(memberId:string)=>`welmes:paypal-attempt:${memberId}`;
export function checkoutCartSignature(cart:CartItem[]):string {
 return JSON.stringify(cart.map(item=>[item.product.id,item.setOption?.id??null,item.quantity]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
}
export function readPayPalAttempt(memberId:string):PayPalAttempt|null {
 try {
  const raw=localStorage.getItem(paypalAttemptKey(memberId));if(!raw||raw.length>32000)return null;
  const value=JSON.parse(raw);const valid=(s:unknown,max:number)=>typeof s==='string'&&s.length>0&&s.length<=max;
  if(!value||(!valid(value.idempotencyKey,80)&&!valid(value.orderId,100)))return null;
  return {idempotencyKey:valid(value.idempotencyKey,80)?value.idempotencyKey:undefined,orderId:valid(value.orderId,100)?value.orderId:undefined,paypalOrderId:valid(value.paypalOrderId,100)?value.paypalOrderId:undefined,cartSignature:valid(value.cartSignature,30000)?value.cartSignature:undefined};
 } catch {return null;}
}
export function savePayPalAttempt(memberId:string,attempt:PayPalAttempt):void {
 try {localStorage.setItem(paypalAttemptKey(memberId),JSON.stringify(attempt));}catch{/* Order history and the server remain authoritative when browser storage is unavailable. */}
}
export function clearPayPalAttempt(memberId:string):void {try{localStorage.removeItem(paypalAttemptKey(memberId));}catch{/* Optional local recovery cache. */}}
