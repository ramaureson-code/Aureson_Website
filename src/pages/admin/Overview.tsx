import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IndianRupee, Mail, MessageSquare, Package, ShoppingBag, TrendingUp } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { inr } from '../../lib/format';
import { Badge, EmptyState, PageHeader, Panel, PanelHead, Segmented, StatCard, StatusBadge } from '../../components/app-ui';

interface Ord { id: string; status: string; total: number; discount_total: number | null; coupon_code: string | null; created_at: string; source: string | null; order_items: { product_name: string; quantity: number; unit_price: number }[] }
interface Low { stock: number; size: string; color: string; products: { name: string; made_to_order: boolean } | null }
const COUNTED = ['paid', 'processing', 'shipped', 'delivered'];
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const dayLabel = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
/** ₹28k, ₹1.2L: short enough for an axis. */
const inrShort = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(1).replace(/\.0$/, '')}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : `₹${Math.round(n)}`);

/** Revenue per day. Drawn in HTML (not a scaled SVG) so its text stays a readable size on a phone. */
function BarChart({ data, fmt }: { data: { label: string; value: number }[]; fmt: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const [hi, setHi] = useState<number | null>(null);
  const step = Math.ceil(data.length / 7);
  const pct = hi === null ? 0 : ((hi + 0.5) / data.length) * 100;
  return (
    <div role="img" aria-label={`Revenue per day, highest ${fmt(max)}`}>
      <div className="flex gap-3">
        <div className="flex h-56 flex-col justify-between pb-0.5 text-right text-[12px] tabular-nums text-ink-500" aria-hidden>
          <span>{inrShort(max)}</span><span>{inrShort(max / 2)}</span><span>₹0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            {[0, 1, 2].map((i) => <div key={i} className={`border-t ${i === 2 ? 'border-line-strong' : 'border-line border-dashed'}`} style={{ borderColor: i === 2 ? 'var(--line-strong)' : 'var(--line)' }} />)}
          </div>
          <div className="relative grid h-56 items-end gap-[3px] sm:gap-1" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} onMouseLeave={() => setHi(null)}>
            {data.map((d, i) => (
              <div key={d.label} className="group relative flex h-full items-end" onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} onBlur={() => setHi(null)} tabIndex={0} aria-label={`${dayLabel(d.label)}: ${fmt(d.value)}`}>
                <div className="w-full rounded-t-[4px] transition-[background-color,opacity] duration-150" style={{ height: `${Math.max((d.value / max) * 100, d.value > 0 ? 2 : 0)}%`, background: hi === i ? '#8a2c2f' : '#b33d40', opacity: hi !== null && hi !== i ? 0.55 : d.value ? 1 : 0 }} />
                {d.value === 0 && <div className="absolute bottom-0 h-0.5 w-full rounded bg-cement-300" />}
              </div>
            ))}
          </div>
          {hi !== null && (
            <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-ink px-3 py-1.5 text-[13px] text-white" style={{ left: `clamp(4.5rem, ${pct}%, calc(100% - 4.5rem))`, boxShadow: 'var(--elev-2)' }}>
              {dayLabel(data[hi].label)} · <strong className="tabular-nums">{fmt(data[hi].value)}</strong>
            </div>
          )}
          <div className="mt-2 grid text-[12px] text-ink-500" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} aria-hidden>
            {data.map((d, i) => <span key={d.label} className="whitespace-nowrap text-center">{i % step === 0 ? dayLabel(d.label) : ''}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

const HBar = ({ rows, fmt }: { rows: { k: string; v: number }[]; fmt: (n: number) => string }) => {
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.k}>
          <div className="flex justify-between gap-3 text-[15px]"><span className="truncate">{r.k}</span><span className="shrink-0 font-semibold tabular-nums">{fmt(r.v)}</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-cement-200"><div className="h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${(r.v / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
};

export default function Overview() {
  const [days, setDays] = useState(30);
  const [orders, setOrders] = useState<Ord[] | null>(null); const [low, setLow] = useState<Low[]>([]);
  const [x, setX] = useState({ enquiries: 0, subs: 0, toFulfil: 0 });
  useEffect(() => {
    (async () => {
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const [o, e, s, f, l] = await Promise.all([
        supabase.from('orders').select('id,status,total,discount_total,coupon_code,created_at,source,order_items(product_name,quantity,unit_price)').gte('created_at', since).order('created_at', { ascending: false }).limit(2000),
        supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('subscribers').select('id', { count: 'exact', head: true }).eq('is_subscribed', true),
        supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['paid', 'processing']),
        supabase.from('product_variants').select('stock,size,color,products!inner(name,made_to_order,is_active)').lt('stock', 5).eq('products.made_to_order', false).eq('products.is_active', true).order('stock').limit(12),
      ]);
      setOrders((o.data ?? []) as unknown as Ord[]); setLow((l.data ?? []) as unknown as Low[]);
      setX({ enquiries: e.count ?? 0, subs: s.count ?? 0, toFulfil: f.count ?? 0 });
    })();
  }, [days]);

  const m = useMemo(() => {
    const paid = (orders ?? []).filter((o) => COUNTED.includes(o.status));
    const byDay = new Map<string, number>();
    for (let i = days - 1; i >= 0; i--) byDay.set(ymd(new Date(Date.now() - i * 86400000)), 0);
    for (const o of paid) { const k = ymd(new Date(o.created_at)); if (byDay.has(k)) byDay.set(k, (byDay.get(k) ?? 0) + Number(o.total)); }
    const prod = new Map<string, { qty: number; rev: number }>();
    for (const o of paid) for (const i of o.order_items) { const c = prod.get(i.product_name) ?? { qty: 0, rev: 0 }; c.qty += i.quantity; c.rev += i.quantity * Number(i.unit_price); prod.set(i.product_name, c); }
    const coupons = new Map<string, { n: number; off: number }>();
    for (const o of paid) if (o.coupon_code) { const c = coupons.get(o.coupon_code) ?? { n: 0, off: 0 }; c.n++; c.off += Number(o.discount_total ?? 0); coupons.set(o.coupon_code, c); }
    const status = new Map<string, number>(); for (const o of orders ?? []) status.set(o.status, (status.get(o.status) ?? 0) + 1);
    const revenue = paid.reduce((s, o) => s + Number(o.total), 0);
    return { paid, revenue, aov: paid.length ? revenue / paid.length : 0, manual: paid.filter((o) => o.source === 'manual').length, series: [...byDay].map(([label, value]) => ({ label, value })),
      topQty: [...prod].sort((a, b) => b[1].qty - a[1].qty).slice(0, 6).map(([k, v]) => ({ k, v: v.qty })), topRev: [...prod].sort((a, b) => b[1].rev - a[1].rev).slice(0, 6).map(([k, v]) => ({ k, v: v.rev })),
      coupons: [...coupons].sort((a, b) => b[1].n - a[1].n).slice(0, 6), status: [...status] };
  }, [orders, days]);

  const range = `Last ${days} days`;
  const cards = [
    { label: 'Revenue', value: inr(m.revenue), hint: range, icon: <IndianRupee size={18} />, primary: true },
    { label: 'Paid orders', value: String(m.paid.length), hint: range, icon: <ShoppingBag size={18} /> },
    { label: 'Average order', value: inr(Math.round(m.aov)), hint: 'Per paid order', icon: <TrendingUp size={18} /> },
    { label: 'To fulfil', value: String(x.toFulfil), hint: 'Paid or processing', icon: <Package size={18} />, to: '/admin/orders' },
    { label: 'New enquiries', value: String(x.enquiries), hint: 'Waiting for a reply', icon: <MessageSquare size={18} />, to: '/admin/enquiries' },
    { label: 'Subscribers', value: String(x.subs), hint: 'Confirmed by email', icon: <Mail size={18} />, to: '/admin/subscribers' },
  ];
  return (
    <div>
      <PageHeader title="Dashboard" description="How the shop is doing, and what needs attention."
        actions={<Segmented label="Date range" value={String(days)} onChange={(v) => setDays(Number(v))} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />} />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-6">
        {!orders ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel h-[7.5rem]" />) : cards.map((c, i) => (
          c.to ? <Link key={c.label} to={c.to} className="block focus-visible:rounded-[10px]"><StatCard label={c.label} value={c.value} hint={c.hint} icon={c.icon} delay={i * 40} /></Link>
            : <StatCard key={c.label} label={c.label} value={c.value} hint={c.hint} icon={c.icon} primary={c.primary} delay={i * 40} />
        ))}
      </div>

      {orders && (<>
        <Panel className="mt-6">
          <PanelHead title="Revenue per day" sub="Paid, processing, shipped and delivered orders" />
          <div className="p-5 sm:p-6">
            {m.paid.length === 0 ? <EmptyState title="No paid orders in this period yet">Revenue appears here as soon as an order is paid.</EmptyState> : <BarChart data={m.series} fmt={inr} />}
          </div>
        </Panel>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Panel><PanelHead title="Top products by units" /><div className="p-5 sm:p-6">{m.topQty.length ? <HBar rows={m.topQty} fmt={(n) => `${n} pcs`} /> : <EmptyState title="No sales yet" />}</div></Panel>
          <Panel><PanelHead title="Top products by revenue" /><div className="p-5 sm:p-6">{m.topRev.length ? <HBar rows={m.topRev} fmt={inr} /> : <EmptyState title="No sales yet" />}</div></Panel>
          <Panel>
            <PanelHead title="Coupon usage" action={<Link to="/admin/coupons" className="text-sm font-semibold text-brand-600 hover:underline">Manage coupons</Link>} />
            {m.coupons.length ? (
              <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Code</th><th className="num">Orders</th><th className="num">Discount given</th></tr></thead>
                <tbody>{m.coupons.map(([c, v]) => <tr key={c}><td className="font-semibold">{c}</td><td className="num">{v.n}</td><td className="num">{inr(v.off)}</td></tr>)}</tbody></table></div>
            ) : <EmptyState title="No coupons used in this period" action={<Link to="/admin/coupons" className="btn btn-ghost btn-sm">Create a coupon</Link>} />}
          </Panel>
          <Panel>
            <PanelHead title="Orders by status" />
            <div className="p-5 sm:p-6">
              {m.status.length ? (
                <ul className="flex flex-wrap gap-2.5">{m.status.map(([k, v]) => <li key={k} className="flex items-center gap-2"><StatusBadge status={k} /><span className="text-[15px] font-semibold tabular-nums">{v}</span></li>)}</ul>
              ) : <EmptyState title="No orders yet" />}
              {m.manual > 0 && <p className="mt-4 text-sm text-ink-500">{m.manual} of the paid orders were entered manually.</p>}
            </div>
          </Panel>
        </div>

        <Panel className="mt-6">
          <PanelHead title="Low stock" sub="Variants with fewer than 5 pieces left" action={<Link to="/admin/products" className="text-sm font-semibold text-brand-600 hover:underline">Manage products</Link>} />
          {low.length ? (
            <ul className="grid gap-px bg-[var(--line)] sm:grid-cols-2">
              {low.map((v, i) => (
                <li key={i} className="flex items-center justify-between gap-3 bg-white px-5 py-3.5 text-[15px]">
                  <span className="min-w-0 truncate">{v.products?.name} <span className="text-ink-500">({v.color} / {v.size})</span></span>
                  <Badge tone={v.stock === 0 ? 'danger' : v.stock <= 2 ? 'warn' : 'neutral'}>{v.stock === 0 ? 'Sold out' : `${v.stock} left`}</Badge>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="All variants are well stocked" />}
        </Panel>
      </>)}
    </div>
  );
}
