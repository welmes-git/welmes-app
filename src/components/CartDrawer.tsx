import { currentChoice, supplyStatus } from '../lib/supplyPolicy';
import {smilyCartPricing} from '../lib/smilyPricing';
import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cartQuoteMatches, requestCartQuote } from '../lib/cartQuote';
import { quoteOrder, type OrderQuote } from '../lib/db';
import { buyerSupportEnabled, useBuyerSupport } from '../lib/buyerSupport';
import { supportCopy } from '../content/supportCopy';
import { brandDisplayName } from '../lib/brandDisplay';
import { useStore } from '../store/useStore';
import { useCurrency } from '../context/CurrencyContext';
import { X, Plus, Minus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { localizedName } from '../lib/productName';
import ProductImage from './ProductImage';
import SupplyConfirmationNotice from './SupplyConfirmationNotice';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const memberId = useStore(state => state.currentUser?.id);
  // Scope asynchronous quote state to this opening and this member.
  return isOpen ? <OpenCartDrawer key={memberId ?? 'guest'} onClose={onClose} /> : null;
}

function OpenCartDrawer({ onClose }: Pick<CartDrawerProps, 'onClose'>) {
  const [returnFocus] = useState(() => typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const { cart, cartLoading, cartError, syncCart, currentUser, isAuthenticated, removeFromCart, updateCartQuantity, clearCart } = useStore();
  const { formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const [result, setResult] = useState<{ cart: typeof cart; quote?: OrderQuote } | null>(null);
  const [retry, setRetry] = useState(0);
  const memberId = currentUser?.id;
  const canQuote = isAuthenticated && (currentUser?.status === 'approved' || currentUser?.isAdmin === true);

  useEffect(() => {
    if (!canQuote || !memberId || !cart.length) return;
    let active = true;
    void requestCartQuote(memberId, cart, {}, quoteOrder).then(
      ({ quote }) => { if (active) setResult({ cart, quote }); },
      () => { if (active) setResult({ cart }); },
    );
    return () => { active = false; };
  }, [canQuote, memberId, cart, retry]);

  const quote = canQuote && result?.cart === cart && cartQuoteMatches(result.quote, cart) ? result.quote : null;
  const quoteError = canQuote && result?.cart === cart && !quote;
  const priceText = (value: number | undefined) => value === undefined ? '—' : formatPrice(value);

  const pricing=smilyCartPricing(cart);
  const total=quote?.subtotal;
  const itemQuoteLine=(item:typeof cart[number])=>quote?.lines.find(line=>line.productId===item.product.id&&(line.setOptionId??undefined)===item.setOption?.id);
  const itemPrice=(item:typeof cart[number])=>itemQuoteLine(item)?.unitPrice;
  const itemUnitsPerSet=(item:typeof cart[number])=>{
    const line=itemQuoteLine(item);
    const units=line ? line.units/line.quantity : undefined;
    return units&&Number.isInteger(units)?units:item.setOption?.unitsPerSet;
  };


  return (
    <DialogPrimitive.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
      {/* Backdrop */}
        <DialogPrimitive.Overlay
          className="fixed inset-0 bg-[rgba(51,51,51,0.5)] z-50"
        />

      {/* Drawer */}
      <DialogPrimitive.Content
        aria-modal="true"
        aria-describedby={undefined}
        onCloseAutoFocus={event => { event.preventDefault(); if (returnFocus?.isConnected) returnFocus.focus(); }}
        className="fixed top-0 right-0 h-full w-full max-w-[400px] bg-canvas shadow-hover z-50 flex flex-col translate-x-0"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between p-4 border-b border-line">
          <div className="flex items-center gap-2">
            <ShoppingBag size={20} />
            <DialogPrimitive.Title asChild><h2 className="font-serif text-[22px] font-normal leading-8 text-ink-700">{t('cart.title')}</h2></DialogPrimitive.Title>
            <span className="text-[13px] tabular-nums text-ink-500">
              ({t('cart.items', { count: cart.reduce((s, i) => s + i.quantity, 0) })})
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label={t('common.close')}
            className="w-8 h-8 flex items-center justify-center text-ink-700 hover:bg-sunken rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {!cartLoading && cart.length > 0 && <SupplyConfirmationNotice onBeforeOpen={onClose} context={{items:cart.map(item=>({id:item.product.id,label:localizedName(item.product,i18n.language),quantity:item.quantity,optionId:item.setOption?.id,unitsPerSet:item.setOption?.unitsPerSet,totalUnits:item.quantity*(item.setOption?.unitsPerSet ?? 1),variant:item.setOption?.description,jan:item.product.jan}))}} />}
          {cartLoading ? (
            <p role="status" className="py-12 text-center text-sm text-ink-500">{t('common.loading')}</p>
          ) : cartError && cart.length === 0 ? (
            <div role="alert" className="py-12 text-center text-sm">
              <p>{t('common.error')}</p>
              <button type="button" onClick={() => { void syncCart(); }} className="mt-3 underline">{t('home.retryProducts')}</button>
            </div>
          ) : cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <ShoppingBag size={48} className="text-line-strong mb-4" />
              <p className="text-[14px] text-ink-700 mb-2">{t('cart.empty')}</p>
              <p className="text-[12px] text-ink-500">{t('cart.emptyDesc')}</p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {cart.map((item) => (
                <div
                  key={`${item.product.id}-${item.setOption?.id ?? 'solo'}`}
                  className="flex gap-3 py-4 first:pt-0"
                >
                  <ProductImage
                    src={item.product.image}
                    use="thumbnail"
                    width={70}
                    height={70}
                    alt={localizedName(item.product, i18n.language)}
                    fallbackSrc="https://placehold.co/70x70/f0f0f0/999?text=IMG"
                    className="w-[70px] h-[70px] shrink-0 object-cover rounded-md border border-line bg-canvas"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11.5px] text-ink-500">
                      {brandDisplayName(item.product.brand, i18n.language)}
                    </p>
                    <p className="text-[12.5px] font-medium text-ink-700 truncate">
                      {localizedName(item.product, i18n.language)}
                    </p>
                    <p className="text-xs text-ink-500">{t('supply.'+(currentChoice(item.product,item.setOption?.id || '')?.status ?? supplyStatus(item.product)))}</p>
                    {item.setOption && (
                      <p className="text-[11px] text-ink-500 truncate">
                        <span className="font-bold text-ink-900">{item.setOption.id}</span> · {item.setOption.description}
                      </p>
                    )}
                    <p className="text-[15px] font-bold tabular-nums text-ink-900 mt-1">
                      {priceText(itemPrice(item))}
                      <span className="text-[11px] text-ink-500 font-normal ml-1">
                        {item.setOption ? `/ set (${itemUnitsPerSet(item)}pcs)` : '/ unit'}
                      </span>
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <div className="inline-flex overflow-hidden rounded-md border border-line-strong">
                        <button
                          onClick={() =>
                            item.quantity > 1
                              ? updateCartQuantity(
                                  item.product.id,
                                  item.quantity - 1,
                                  item.setOption?.id
                                )
                              : removeFromCart(item.product.id, item.setOption?.id)
                          }
                          className="w-7 h-7 flex items-center justify-center text-ink-700 hover:bg-sunken"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-9 h-7 flex items-center justify-center border-x border-line-strong text-[13px] font-medium tabular-nums text-ink-900">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            updateCartQuantity(
                              item.product.id,
                              item.quantity + 1,
                              item.setOption?.id
                            )
                          }
                          className="w-7 h-7 flex items-center justify-center text-ink-700 hover:bg-sunken"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product.id, item.setOption?.id)}
                        aria-label={t('common.delete')}
                        className="text-ink-500 hover:text-ink-900 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && !cartLoading && (
          <div className="shrink-0 p-4 bg-canvas border-t border-line">
            {canQuote && <Link to="/quotations" onClick={onClose} className="mb-3 flex h-10 w-full items-center justify-center border border-line rounded-sm text-sm">{t('rfq.title',{defaultValue:'Quotations'})}</Link>}
            {buyerSupportEnabled && <button type="button" onClick={()=>{onClose();useBuyerSupport.getState().show({items:cart.map(item=>({id:item.product.id,label:localizedName(item.product,i18n.language),brand:brandDisplayName(item.product.brand,i18n.language),quantity:item.quantity,optionId:item.setOption?.id,unitsPerSet:item.setOption?.unitsPerSet,totalUnits:item.quantity*(item.setOption?.unitsPerSet ?? 1),variant:item.setOption?.description,jan:item.product.jan}))});}} className="w-full mb-3 border border-line rounded-sm h-10 text-sm">{(supportCopy[i18n.language] || supportCopy.en).quote}</button>}
            {quote&&pricing.base>0&&<div className="mb-3 text-xs leading-5 text-ink-500"><p>{t('smilyPricing.applied',{percent:pricing.percent})}</p>{pricing.next>0&&<p>{t('smilyPricing.next',{amount:formatPrice(pricing.next)})}</p>}</div>}
            {canQuote&&!quote&&!quoteError&&<p role="status" className="mb-3 text-sm text-ink-500">{t('common.loading')}</p>}
            {(cartError||quoteError)&&<div role="alert" className="mb-3 text-sm"><p>{t('common.error')}</p><button type="button" onClick={()=>{if(cartError){void syncCart();}else{setResult(null);setRetry(value=>value+1);}}} className="mt-1 underline">{t('home.retryProducts')}</button></div>}
            <div className="flex justify-between items-center mb-3">
              <span className="text-[14px] text-ink-500">{t('cart.total')}</span>
              <span className="text-[18px] font-medium tabular-nums text-ink-700">
                {priceText(total)}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={clearCart}
                className="flex-1 h-11 border border-line-strong rounded-lg text-[13px] font-bold text-ink-700 hover:bg-sunken transition-colors"
              >
                {t('common.delete')}
              </button>
              <Link
                to="/checkout"
                onClick={onClose}
                className="flex-1 h-11 flex items-center justify-center bg-ink-700 text-white rounded-lg text-[13px] hover:bg-ink-900 transition-colors"
              >
                {t('cart.checkout')}
              </Link>
            </div>
          </div>
        )}
      </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
