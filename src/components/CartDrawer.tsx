import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../lib/cart';
import { inr } from '../lib/format';
import { lockScroll } from '../lib/smooth';
import { PlaceholderTee } from '../lib/placeholder';
import { nextBulkTier } from '../../shared/pricing';

/**
 * Slide-out mini cart. Opens when something is added, or from the header bag. It shows the lines, lets you change the
 * quantity, hints at the next bulk discount, and leads to checkout. The full /cart page is still there.
 */
export default function CartDrawer() {
  const { drawerOpen, closeDrawer, priced, count, subtotal, savings, listTotal, setQty, remove } = useCart();
  const loc = useLocation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => { closeDrawer(); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    lockScroll(drawerOpen);
    if (drawerOpen) {
      opener.current = document.activeElement;
      const t = window.setTimeout(() => closeRef.current?.focus(), 60);
      const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer(); };
      document.addEventListener('keydown', esc);
      return () => { window.clearTimeout(t); document.removeEventListener('keydown', esc); lockScroll(false); (opener.current as HTMLElement | null)?.focus?.(); };
    }
    return () => lockScroll(false);
  }, [drawerOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // one bulk hint per product, shown under its first line: pieces of that product across all sizes and colours
  const hints = useMemo(() => {
    const qty = new Map<string, number>(); const first = new Map<string, string>();
    for (const l of priced) { qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.quantity); if (!first.has(l.productId)) first.set(l.productId, l.variantId); }
    const out = new Map<string, { need: number; percent: number; have: number; goal: number }>();
    for (const [pid, q] of qty) {
      const line = priced.find((l) => l.productId === pid)!;
      const h = nextBulkTier({ discount_percent: line.discountPercent ?? 0, bulk_tiers: line.bulkTiers ?? [] }, q);
      if (h) out.set(first.get(pid)!, { ...h, have: q, goal: q + h.need });
    }
    return out;
  }, [priced]);

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div className="fixed inset-0 z-[70] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDrawer} aria-hidden />
          <motion.aside role="dialog" aria-modal="true" aria-label="Your cart"
            className="fixed right-0 top-0 z-[71] flex h-dvh w-full max-w-[26rem] flex-col border-l hairline bg-pearl shadow-lift"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 320 }}>
            <div className="flex items-center justify-between border-b hairline px-5 py-4">
              <h2 className="font-display text-[1.15rem] font-semibold tracking-tight">Your cart{count > 0 && <span className="ml-2 text-[15px] font-normal text-ink-500">({count} {count === 1 ? 'item' : 'items'})</span>}</h2>
              <button ref={closeRef} onClick={closeDrawer} aria-label="Close cart" className="grid h-10 w-10 place-items-center rounded-md transition-colors hover:bg-ink/5"><X size={20} /></button>
            </div>

            {priced.length === 0 ? (
              <div className="grid flex-1 place-content-center justify-items-center gap-3 px-8 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-cement-200 text-ink-600"><ShoppingBag size={24} strokeWidth={1.5} aria-hidden /></span>
                <p className="font-display text-lg font-semibold">Your cart is empty</p>
                <p className="text-[15px] text-ink-500">Find something you like in the shop.</p>
                <Link to="/shop" className="btn btn-primary mt-2">Browse the shop</Link>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y hairline overflow-y-auto px-5" data-lenis-prevent>
                  {priced.map((l) => {
                    const hint = hints.get(l.variantId);
                    const max = l.madeToOrder ? 500 : l.stock || 1;
                    return (
                      <li key={l.variantId} className="py-4">
                        <div className="flex gap-3.5">
                          <Link to={`/product/${l.slug}`} className="h-24 w-20 shrink-0 overflow-hidden rounded-md bg-cement-200">
                            {l.image ? <img src={l.image} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center p-2"><PlaceholderTee color={l.color} label={l.name} /></div>}
                          </Link>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <Link to={`/product/${l.slug}`} className="line-clamp-2 font-display text-[15px] font-semibold leading-snug hover:text-brand-600">{l.name}</Link>
                              <button onClick={() => remove(l.variantId)} aria-label={`Remove ${l.name}, ${l.color} ${l.size}`} className="-mr-1.5 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-ink-500 transition-colors hover:bg-ink/5 hover:text-brand-600"><Trash2 size={16} /></button>
                            </div>
                            <p className="mt-0.5 text-[14px] text-ink-500">{l.color} · {l.size}</p>
                            <div className="mt-2.5 flex items-center justify-between">
                              <div className="inline-flex items-center rounded-full border hairline">
                                <button onClick={() => (l.quantity > 1 ? setQty(l.variantId, l.quantity - 1) : remove(l.variantId))} aria-label={l.quantity > 1 ? 'Decrease quantity' : 'Remove item'} className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-ink/5"><Minus size={14} /></button>
                                <span className="min-w-[2rem] text-center text-[15px] font-medium tabular-nums" aria-live="polite">{l.quantity}</span>
                                <button onClick={() => setQty(l.variantId, l.quantity + 1)} disabled={l.quantity >= max} aria-label="Increase quantity" className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-ink/5 disabled:opacity-35"><Plus size={14} /></button>
                              </div>
                              <p className="text-right">
                                <span className="block font-display text-[15px] font-semibold tabular-nums">{inr(l.lineTotal)}</span>
                                {l.percent > 0 && <span className="block text-[13px] text-ink-400 line-through">{inr(l.price * l.quantity)}</span>}
                              </p>
                            </div>
                          </div>
                        </div>
                        {hint && (
                          <div className="mt-3 rounded-md bg-cement-200 px-3 py-2.5">
                            <p className="text-[14px] text-ink-700">Add <strong>{hint.need} more</strong> of this to get <strong className="text-emerald-700">{hint.percent}% off</strong></p>
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={hint.goal} aria-valuenow={hint.have} aria-label="Progress to the next bulk discount">
                              <motion.div className="h-full rounded-full bg-emerald-600" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (hint.have / hint.goal) * 100)}%` }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div className="border-t hairline bg-white px-5 pb-5 pt-4">
                  {savings > 0 && <div className="mb-1.5 flex justify-between text-[14px]"><span className="text-ink-500">List price</span><s className="text-ink-400 tabular-nums">{inr(listTotal)}</s></div>}
                  {savings > 0 && <div className="mb-1.5 flex justify-between text-[14px]"><span className="text-emerald-700">You save</span><span className="font-semibold text-emerald-700 tabular-nums">−{inr(savings)}</span></div>}
                  <div className="flex items-baseline justify-between"><span className="text-[15px] text-ink-600">Subtotal</span><span className="font-display text-xl font-semibold tabular-nums">{inr(subtotal)}</span></div>
                  <p className="mt-1.5 text-[13px] text-ink-500">Shipping is calculated at checkout.</p>
                  <Link to="/checkout" className="btn btn-primary mt-4 w-full">Checkout</Link>
                  <Link to="/cart" className="btn btn-ghost mt-2 w-full">View full cart</Link>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
