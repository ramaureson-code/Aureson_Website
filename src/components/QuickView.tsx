import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Minus, Plus, X } from 'lucide-react';
import type { Product } from '../lib/types';
import { useCart } from '../lib/cart';
import { inr } from '../lib/format';
import { swatch } from '../lib/colors';
import { lockScroll } from '../lib/smooth';
import { track } from '../lib/analytics';
import { PlaceholderShorts, PlaceholderTee } from '../lib/placeholder';
import { effectivePercent, unitPrice } from '../../shared/pricing';

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', '5XL'];
const sizeRank = (s: string) => { const i = SIZE_ORDER.indexOf(s.toUpperCase()); return i < 0 ? 99 : i; };

/** Pick a colour and size and add to cart without leaving the shop. The full product page stays one click away. */
export default function QuickView({ p, open, onClose }: { p: Product; open: boolean; onClose: () => void }) {
  const { add } = useCart();
  const variants = p.product_variants ?? [];
  const colors = useMemo(() => [...new Set(variants.map((v) => v.color))], [variants]);
  const [color, setColor] = useState(colors[0] ?? ''); const [size, setSize] = useState(''); const [qty, setQty] = useState(p.min_order_qty || 1); const [msg, setMsg] = useState('');
  const dialog = useRef<HTMLDivElement>(null); const closeBtn = useRef<HTMLButtonElement>(null); const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    setColor(colors[0] ?? ''); setSize(''); setQty(p.min_order_qty || 1); setMsg('');
    opener.current = document.activeElement; lockScroll(true);
    const t = window.setTimeout(() => closeBtn.current?.focus(), 60);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab' || !dialog.current) return;                      // keep Tab inside the popup
      const f = [...dialog.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0]; const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { window.clearTimeout(t); document.removeEventListener('keydown', key); lockScroll(false); (opener.current as HTMLElement | null)?.focus?.(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const sizes = useMemo(() => variants.filter((v) => v.color === color).sort((a, b) => sizeRank(a.size) - sizeRank(b.size)), [variants, color]);
  const chosen = variants.find((v) => v.color === color && v.size === size);
  const base = Number(chosen?.price_override ?? p.price);
  const pct = effectivePercent(p, qty);
  const price = unitPrice(base, pct);
  const max = p.made_to_order ? 500 : chosen?.stock ?? 1;
  const photo = p.image_urls[0];
  const Art = p.categories?.body_part === 'lower' ? PlaceholderShorts : PlaceholderTee;
  const min = p.min_order_qty || 1;

  const submit = () => {
    if (!chosen) { setMsg(colors.length ? 'Please choose a size.' : 'This product has no sizes yet. Open the full page to enquire.'); return; }
    if (!p.made_to_order && chosen.stock < 1) { setMsg('This size is out of stock.'); return; }
    const line = { variantId: chosen.id, productId: p.id, slug: p.slug, name: p.name, size: chosen.size, color: chosen.color, price: base, discountPercent: Number(p.discount_percent) || 0, bulkTiers: p.bulk_tiers ?? [], image: photo ?? null, quantity: qty, stock: chosen.stock, madeToOrder: p.made_to_order, weightGrams: p.weight_grams, minQty: p.min_order_qty };
    track('add_to_cart', { value: price * qty, items: [{ id: p.id, name: p.name, price, quantity: qty }] });
    add(line);            // this also opens the mini cart
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[65] grid items-end justify-items-center sm:place-items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-ink/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden />
          <motion.div ref={dialog} role="dialog" aria-modal="true" aria-label={`Quick view: ${p.name}`}
            className="relative grid max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-xl bg-pearl shadow-lift sm:rounded-lg md:grid-cols-2" data-lenis-prevent
            initial={{ opacity: 0, y: 40, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.98 }} transition={{ type: 'spring', damping: 30, stiffness: 340 }}>
            <button ref={closeBtn} onClick={onClose} aria-label="Close quick view" className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow-gloss transition-colors hover:bg-white"><X size={19} /></button>

            <div className="relative aspect-[4/3] bg-cement-200 md:aspect-auto md:min-h-[26rem]">
              {photo
                ? <img src={photo} alt={p.name} className="absolute inset-0 h-full w-full object-cover" />
                : <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-cement-100 to-cement-200 p-10 md:p-14"><Art color={color || 'Red'} label={p.name} /></div>}
            </div>

            <div className="flex flex-col p-5 sm:p-6">
              {p.categories?.name && <p className="text-[13px] font-medium text-brand-600">{p.categories.name}</p>}
              <h2 className="mt-1 pr-10 font-display text-[1.35rem] font-semibold leading-snug tracking-tight">{p.name}</h2>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5">
                <span className="font-display text-2xl font-semibold tabular-nums">{inr(price)}</span>
                {(pct > 0 || (p.mrp && p.mrp > price)) && <span className="text-[15px] text-ink-400 line-through">{inr(pct > 0 ? base : Number(p.mrp))}</span>}
                {pct > 0 && <span className="chip btn-primary !text-white">-{Math.round(pct)}%</span>}
              </p>
              {(p.bulk_tiers?.length ?? 0) > 0 && <p className="mt-1.5 text-[14px] font-medium text-emerald-700">Bulk: {p.bulk_tiers[0].min_qty}+ pcs save {p.bulk_tiers[0].percent}%</p>}

              {colors.length > 0 && (
                <>
                  <p className="mt-5 text-[14px] font-medium">Colour: <span className="font-normal text-ink-600">{color}</span></p>
                  <div className="mt-2 flex flex-wrap gap-2.5" role="group" aria-label="Colour">
                    {colors.map((c) => (
                      <button key={c} type="button" onClick={() => { setColor(c); setSize(''); setMsg(''); }} aria-pressed={c === color} aria-label={c} title={c}
                        className={`h-9 w-9 rounded-full border-2 transition ${c === color ? 'scale-110 border-brand-500 shadow-red' : 'border-cement-300 shadow-gloss hover:scale-105'}`}
                        style={{ background: `linear-gradient(145deg, rgba(255,255,255,.35), transparent 60%), ${swatch(c)}` }} />
                    ))}
                  </div>
                  <p className="mt-4 text-[14px] font-medium">Size</p>
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Size">
                    {sizes.map((v) => {
                      const out = !p.made_to_order && v.stock < 1;
                      return (
                        <button key={v.id} type="button" disabled={out} onClick={() => { setSize(v.size); setMsg(''); setQty((q) => Math.max(min, Math.min(q, p.made_to_order ? 500 : v.stock))); }} aria-pressed={v.size === size}
                          title={out ? 'Out of stock' : undefined}
                          className={`min-w-[3rem] rounded-md border px-3 py-2 text-[15px] font-medium transition ${v.size === size ? 'border-ink bg-ink text-white' : out ? 'cursor-not-allowed border-cement-300 text-ink-400 line-through opacity-60' : 'border-ink/20 bg-white hover:border-ink'}`}>{v.size}</button>
                      );
                    })}
                  </div>
                  {chosen && !p.made_to_order && chosen.stock <= 10 && <p className="mt-2 text-[14px] font-medium text-brand-600">Only {chosen.stock} left in this size</p>}
                </>
              )}

              <div className="mt-5 flex items-center gap-3">
                <div className="inline-flex items-center rounded-full border hairline bg-white">
                  <button type="button" onClick={() => setQty((q) => Math.max(min, q - 1))} disabled={qty <= min} aria-label="Decrease quantity" className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-ink/5 disabled:opacity-35"><Minus size={15} /></button>
                  <span className="min-w-[2.5rem] text-center text-[16px] font-medium tabular-nums" aria-live="polite">{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max} aria-label="Increase quantity" className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-ink/5 disabled:opacity-35"><Plus size={15} /></button>
                </div>
                {min > 1 && <span className="text-[14px] text-ink-500">Minimum {min}</span>}
              </div>

              {msg && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-[14px] text-red-700">{msg}</p>}
              <button type="button" onClick={submit} className="btn btn-primary mt-5 w-full">Add to cart</button>
              <Link to={`/product/${p.slug}`} onClick={onClose} className="arrow-link mt-4 self-start">View full details <ArrowUpRight size={15} /></Link>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
