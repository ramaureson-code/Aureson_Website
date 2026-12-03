// Run with: npm run test:logic   (pure logic: pricing, coupons, shop filters)
import assert from 'node:assert/strict';
import { couponDiscount, effectivePercent, nextBulkTier, priceLines, unitPrice, type Coupon } from '../shared/pricing';
import { applyFilters, EMPTY_FILTERS, facets, fromParams, isNew, toParams, type Filters } from '../src/lib/shopFilter';
import type { Product } from '../src/lib/types';
import { amountInWords, gstBreakup } from '../shared/invoice';
import { isTamilNaduPincode, isValidPincode, parseEta } from '../shared/delivery';

let n = 0; const t = (name: string, fn: () => void) => { fn(); n++; console.log('ok -', name); };
const day = 86400000; const NOW = Date.parse('2026-10-24T00:00:00Z');

// ---- pricing ----
t('discount percent applies to unit price', () => assert.equal(unitPrice(500, 20), 400));
t('bulk tier beats a smaller product discount', () => assert.equal(effectivePercent({ discount_percent: 5, bulk_tiers: [{ min_qty: 30, percent: 12 }] }, 30), 12));
t('bulk tier not reached keeps product discount', () => assert.equal(effectivePercent({ discount_percent: 5, bulk_tiers: [{ min_qty: 30, percent: 12 }] }, 29), 5));
t('bulk tiers use quantity summed across sizes of the same product', () => {
  const r = priceLines([
    { productId: 'a', basePrice: 100, quantity: 20, discount_percent: 0, bulk_tiers: [{ min_qty: 30, percent: 10 }] },
    { productId: 'a', basePrice: 100, quantity: 10, discount_percent: 0, bulk_tiers: [{ min_qty: 30, percent: 10 }] },
    { productId: 'b', basePrice: 200, quantity: 1, discount_percent: 0, bulk_tiers: [] },
  ]);
  assert.deepEqual(r.lines.map((l) => l.unit), [90, 90, 200]); assert.equal(r.subtotal, 2900); assert.equal(r.listTotal, 3200);
});
t('discount is capped at 90%', () => assert.equal(effectivePercent({ discount_percent: 99, bulk_tiers: [] }, 1), 90));
t('next bulk tier: pieces still needed and the discount they unlock', () => {
  const r = { discount_percent: 0, bulk_tiers: [{ min_qty: 30, percent: 8 }, { min_qty: 100, percent: 15 }] };
  assert.deepEqual(nextBulkTier(r, 1), { need: 29, percent: 8 });
  assert.deepEqual(nextBulkTier(r, 29), { need: 1, percent: 8 });
  assert.deepEqual(nextBulkTier(r, 30), { need: 70, percent: 15 });     // first tier reached: point at the next one
  assert.equal(nextBulkTier(r, 100), null);                              // top tier reached
  assert.equal(nextBulkTier({ discount_percent: 0, bulk_tiers: [] }, 5), null);
  assert.equal(nextBulkTier({ discount_percent: 20, bulk_tiers: [{ min_qty: 30, percent: 8 }] }, 1), null); // a tier that is no better than the product discount is not worth advertising
});
const base: Coupon = { code: 'SAVE10', kind: 'percent', value: 10, min_order: 500, max_uses: 2, used_count: 0, expires_at: null, is_active: true };
t('percent coupon', () => assert.deepEqual(couponDiscount(base, 1000), { ok: true, amount: 100 }));
t('flat coupon never exceeds the subtotal', () => assert.equal(couponDiscount({ ...base, kind: 'flat', value: 5000, min_order: 0 }, 300).amount, 300));
t('coupon below min order rejected', () => assert.equal(couponDiscount(base, 400).ok, false));
t('coupon used up rejected', () => assert.equal(couponDiscount({ ...base, used_count: 2 }, 1000).ok, false));
t('expired coupon rejected', () => assert.equal(couponDiscount({ ...base, expires_at: '2020-01-01T00:00:00Z' }, 1000, new Date(NOW)).ok, false));
t('inactive coupon rejected', () => assert.equal(couponDiscount({ ...base, is_active: false }, 1000).ok, false));
t('unknown coupon rejected', () => assert.equal(couponDiscount(null, 1000).ok, false));

// ---- filters ----
const v = (size: string, color: string, stock: number) => ({ id: size + color, product_id: '', size, color, sku: null, price_override: null, stock });
const mk = (o: Partial<Product> & { slug: string }): Product => ({
  id: o.slug, name: o.slug, description: null, category_id: null, fabric: 'Cotton', gsm: 180, sleeve: null, price: 500, mrp: null, weight_grams: 250, min_order_qty: 1,
  made_to_order: false, image_urls: [], is_active: true, is_featured: false, categories: { name: 'Tees', slug: 'round-neck', body_part: 'upper' }, product_variants: [],
  long_description: null, highlights: [], details: {}, how_to_use: null, care_instructions: null, discount_percent: 0, bulk_tiers: [], offers: [], new_arrival: false,
  created_at: new Date(NOW - 90 * day).toISOString(), ...o,
});
const P = [
  mk({ slug: 'tee-black-m', price: 400, product_variants: [v('M', 'Black', 5), v('L', 'Red', 0)] }),
  mk({ slug: 'tank-white-s', price: 300, fabric: 'Polyester', categories: { name: 'Tank Tops', slug: 'tank-tops', body_part: 'upper' }, product_variants: [v('S', 'White', 3)], created_at: new Date(NOW - 5 * day).toISOString() }),
  mk({ slug: 'gym-short', price: 700, discount_percent: 20, categories: { name: 'Gym Shorts', slug: 'gym-shorts', body_part: 'lower' }, product_variants: [v('M', 'Black', 0), v('L', 'Navy', 2)] }),
  mk({ slug: 'track', price: 900, categories: { name: 'Track Pants', slug: 'tracks', body_part: 'lower' }, made_to_order: true, product_variants: [v('M', 'Grey', 0)], bulk_tiers: [{ min_qty: 30, percent: 10 }] }),
  mk({ slug: 'flagged-new', price: 350, new_arrival: true, product_variants: [v('M', 'Black', 1)] }),
];
const F = (o: Partial<Filters>): Filters => ({ ...EMPTY_FILTERS, ...o });
const slugs = (f: Partial<Filters>) => applyFilters(P, F(f), NOW).map((p) => p.slug).sort();

t('upper body', () => assert.deepEqual(slugs({ body: 'upper' }), ['flagged-new', 'tank-white-s', 'tee-black-m']));
t('lower body', () => assert.deepEqual(slugs({ body: 'lower' }), ['gym-short', 'track']));
t('category filter (multi)', () => assert.deepEqual(slugs({ cats: ['gym-shorts', 'tracks'] }), ['gym-short', 'track']));
t('price uses the discounted price (700 - 20% = 560)', () => { assert.deepEqual(slugs({ min: 500, max: 600 }), ['gym-short']); assert.deepEqual(slugs({ max: 350 }), ['flagged-new', 'tank-white-s']); });
t('size + colour must match the SAME variant', () => assert.deepEqual(slugs({ sizes: ['L'], colors: ['Black'] }), [])); // L exists only in Red/Navy
t('size M + Black matches (sold-out variants still match without the stock filter)', () => assert.deepEqual(slugs({ sizes: ['M'], colors: ['black'] }), ['flagged-new', 'gym-short', 'tee-black-m']));
t('size M + Black + in stock excludes the sold-out gym short', () => assert.deepEqual(slugs({ sizes: ['M'], colors: ['black'], inStock: true }), ['flagged-new', 'tee-black-m']));
t('in-stock honours the matching variant (L/Red has 0 stock)', () => assert.deepEqual(slugs({ sizes: ['L'], colors: ['Red'], inStock: true }), []));
t('in-stock keeps made-to-order items', () => assert.ok(slugs({ inStock: true }).includes('track')));
t('in-stock drops sold-out products', () => assert.ok(!slugs({ inStock: true, cats: ['gym-shorts'], sizes: ['M'] }).includes('gym-short')));
t('fabric filter is case-insensitive', () => assert.deepEqual(slugs({ fabrics: ['polyester'] }), ['tank-white-s']));
t('on offer = discount, bulk tier or offer text', () => assert.deepEqual(slugs({ onOffer: true }), ['gym-short', 'track']));
t('new arrivals = flag OR created within 30 days', () => { assert.deepEqual(slugs({ newOnly: true }), ['flagged-new', 'tank-white-s']); assert.equal(isNew(P[0], NOW), false); });
t('search words (all must match)', () => assert.deepEqual(slugs({ q: 'gym shorts' }), ['gym-short']));
t('sort low/high/discount', () => {
  assert.equal(applyFilters(P, F({ sort: 'low' }), NOW)[0].slug, 'tank-white-s');
  assert.equal(applyFilters(P, F({ sort: 'high' }), NOW)[0].slug, 'track');
  assert.equal(applyFilters(P, F({ sort: 'discount' }), NOW)[0].slug, 'gym-short');
});
t('combined: lower + on offer + in stock', () => assert.deepEqual(slugs({ body: 'lower', onOffer: true, inStock: true }), ['gym-short', 'track']));
t('facets', () => { const f = facets(P); assert.deepEqual(f.sizes, ['S', 'M', 'L']); assert.ok(f.colors.includes('Navy')); assert.equal(f.minPrice, 300); assert.equal(f.maxPrice, 900); });
t('URL round-trip', () => {
  const f = F({ cats: ['tracks'], body: 'lower', sizes: ['M', 'L'], min: 100, max: 900, inStock: true, onOffer: true, newOnly: true, sort: 'low', q: 'gym' });
  assert.deepEqual(fromParams(toParams(f)), f);
});
t('route category is merged in', () => assert.deepEqual(fromParams(new URLSearchParams(), 'hoodies').cats, ['hoodies']));

// ---- GST invoice ----
t('gst: intra-state splits into CGST + SGST', () => { const g = gstBreakup(1050, 5, 'Tamil Nadu', 'Tamil Nadu'); assert.equal(g.taxable, 1000); assert.equal(g.cgst, 25); assert.equal(g.sgst, 25); assert.equal(g.igst, 0); });
t('gst: inter-state uses IGST', () => { const g = gstBreakup(1050, 5, 'Kerala', 'Tamil Nadu'); assert.equal(g.igst, 50); assert.equal(g.cgst + g.sgst, 0); });
t('gst: odd amounts still add up to the total', () => { const g = gstBreakup(999, 5, 'Tamil Nadu', 'Tamil Nadu'); assert.equal(Math.round((g.taxable + g.cgst + g.sgst) * 100) / 100, 999); });
t('amount in words (Indian system)', () => { assert.equal(amountInWords(1234.5), 'Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only'); assert.equal(amountInWords(250000), 'Rupees Two Lakh Fifty Thousand Only'); assert.equal(amountInWords(0), 'Rupees Zero Only'); });

// ---- delivery check ----
t('pincode validation', () => { assert.ok(isValidPincode('641001')); assert.ok(!isValidPincode('041001')); assert.ok(!isValidPincode('64100')); });
t('Tamil Nadu pincode detection', () => { assert.ok(isTamilNaduPincode('641604')); assert.ok(isTamilNaduPincode('600001')); assert.ok(!isTamilNaduPincode('560001')); assert.ok(!isTamilNaduPincode('682001')); });
t('delivery ETA parsing with fallback', () => { assert.deepEqual(parseEta('3-5', { minDays: 1, maxDays: 2 }), { minDays: 3, maxDays: 5 }); assert.deepEqual(parseEta('soon', { minDays: 1, maxDays: 2 }), { minDays: 1, maxDays: 2 }); });
console.log(`\n${n} checks passed`);
