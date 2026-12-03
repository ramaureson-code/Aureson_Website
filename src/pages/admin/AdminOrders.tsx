import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, Plus, ShoppingBag } from 'lucide-react';
import { Badge, EmptyState, Feedback, PageHeader, Panel, SearchField, Segmented, StatusBadge, TableSkeleton } from '../../components/app-ui';
import { Link } from 'react-router-dom';
import { callFunction } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import type { Order, OrderStatus } from '../../lib/types';
import { dateFmt, inr, STATUS_LABEL } from '../../lib/format';

const customerWa = (o: Order) => {
  const d = o.shipping_address.phone.replace(/\D/g, '');
  const num = d.length === 10 ? `91${d}` : d;
  return `https://wa.me/${num}?text=${encodeURIComponent(`Hi ${o.shipping_address.name}, update on your Aureson order ${o.order_number}: ${STATUS_LABEL[o.status]}.`)}`;
};

const STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'expired'];

/** Turns database refusals into something an admin can act on. */
const updateError = (message: string) => {
  const m = /out_of_stock:(\d+)/.exec(message);
  if (m) return `Not enough stock to mark this order paid (${m[1]} available). Add stock in Products first.`;
  if (/permission denied/.test(message)) return 'Update failed: only status, courier, tracking and note can be changed here.';
  return 'Update failed (admin permission required).';
};

export default function AdminOrders() {
  const [rows, setRows] = useState<Order[] | null>(null); const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); const [open, setOpen] = useState<string | null>(null); const [msg, setMsg] = useState('');
  const load = () => supabase.from('orders').select('*, order_items(*), payments(status,razorpay_payment_id)').order('created_at', { ascending: false }).limit(200).then(({ data }) => setRows((data ?? []) as Order[]));
  useEffect(() => { load(); }, []);
  const update = async (id: string, patch: Partial<Order>) => {
    const { error } = await supabase.from('orders').update(patch).eq('id', id);
    setMsg(error ? updateError(error.message) : 'Saved ✓'); load();
  };
  const email = async (id: string) => {
    try { const r = await callFunction<{ sent: boolean }>('notify-order-status', { orderId: id }); setMsg(r.sent ? 'Email sent ✓' : 'No email sent (no customer email, status has no template, or mail not configured).'); } catch (ex) { setMsg((ex as Error).message); }
  };
  const q = search.trim().toLowerCase();
  const count = (s: string) => (rows ?? []).filter((o) => o.status === s).length;
  const list = (rows ?? []).filter((o) => (filter === 'all' || o.status === filter)
    && (!q || [o.order_number, o.shipping_address.name, o.contact_email, o.shipping_address.phone].some((x) => x?.toLowerCase().includes(q))));
  const options = [{ value: 'all', label: 'All', count: rows?.length ?? 0 }, ...STATUSES.filter((s) => count(s) > 0 || filter === s).map((s) => ({ value: s as string, label: STATUS_LABEL[s], count: count(s) }))];
  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));
  return (
    <div>
      <PageHeader title="Orders" description="Online and manual orders. Open an order to change its status, add tracking or email the customer."
        actions={<><Feedback msg={msg} /><Link to="/admin/new-order" className="btn btn-primary btn-sm"><Plus size={15} /> New manual order</Link></>} />
      <Panel>
        <div className="toolbar border-b p-4" style={{ borderColor: 'var(--line)' }}>
          <SearchField value={search} onChange={setSearch} placeholder="Search orders" />
          <Segmented label="Filter by status" value={filter} onChange={setFilter} options={options} />
          {rows && <span className="result-count sm:ml-auto">{list.length === rows.length ? `${rows.length} orders` : `${list.length} of ${rows.length}`}</span>}
        </div>
        {!rows ? <TableSkeleton rows={7} /> : list.length === 0 ? (
          <EmptyState icon={<ShoppingBag size={20} />} title={rows.length === 0 ? 'No orders yet' : 'No orders match'} action={(search || filter !== 'all') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setFilter('all'); }}>Clear filters</button>}>
            {rows.length === 0 ? 'Orders appear here as soon as a customer pays, or when you add one by hand.' : 'Try a different search or status.'}
          </EmptyState>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Order</th><th className="hidden sm:table-cell">Customer</th><th className="hidden md:table-cell">Date</th><th className="hidden lg:table-cell">Items</th><th className="num">Total</th><th>Status</th><th className="hidden w-10 sm:table-cell"><span className="sr-only">Details</span></th></tr></thead>
              <tbody>
                {list.map((o) => (
                  <Fragment key={o.id}>
                    <tr className={`cursor-pointer ${open === o.id ? 'tbl-row-open' : ''}`} onClick={() => toggle(o.id)}>
                      <td><button type="button" className="whitespace-nowrap text-left font-semibold hover:text-brand-600" aria-expanded={open === o.id} onClick={(e) => { e.stopPropagation(); toggle(o.id); }}>{o.order_number}</button>{o.source === 'manual' && <span className="ml-2 align-middle"><Badge tone="dark" plain>Manual</Badge></span>}<span className="block text-[13px] text-ink-500 sm:hidden">{o.shipping_address.name}</span></td>
                      <td className="hidden sm:table-cell"><span className="block">{o.shipping_address.name}</span><span className="block text-[13px] text-ink-500">{o.contact_email ?? o.shipping_address.phone}</span></td>
                      <td className="hidden whitespace-nowrap text-ink-600 md:table-cell">{dateFmt(o.created_at)}</td>
                      <td className="hidden text-ink-600 lg:table-cell">{o.order_items?.reduce((n, i) => n + i.quantity, 0) ?? 0} pcs</td>
                      <td className="num font-semibold">{inr(o.total)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="hidden text-ink-400 sm:table-cell"><ChevronDown size={16} className={`transition-transform duration-200 ${open === o.id ? 'rotate-180' : ''}`} aria-hidden /></td>
                    </tr>
                    {open === o.id && (
                      <tr className="tbl-row-open"><td colSpan={7}>
                        <div className="grid gap-6 py-3 md:grid-cols-2">
                <div className="text-sm"><p className="font-semibold">Ship to</p><p className="text-ink-500">{o.shipping_address.name}<br />{o.shipping_address.line1}{o.shipping_address.line2 ? `, ${o.shipping_address.line2}` : ''}<br />{o.shipping_address.city}, {o.shipping_address.state} {o.shipping_address.pincode}<br />{o.shipping_address.phone} · {o.contact_email}</p>
                  <p className="mt-3 font-semibold">Items</p><ul className="text-ink-500">{o.order_items?.map((i) => <li key={i.id}>{i.product_name} ({i.color}/{i.size}) × {i.quantity}</li>)}</ul>
                  {o.invoice_number && <p className="mt-2"><Link to={`/invoice/${o.id}`} className="font-semibold text-brand-600">Invoice {o.invoice_number}</Link></p>}
                  <p className="mt-2 text-ink-500">Method: {o.payment_method ?? 'razorpay'} · Payment: {o.payments?.[0]?.status ?? '—'} {o.payments?.[0]?.razorpay_payment_id ?? ''}</p>
                  <a className="btn btn-ghost btn-sm mt-3" target="_blank" rel="noreferrer" href={customerWa(o)}>WhatsApp customer</a></div>
                <div className="space-y-3">
                  <div><label className="label" htmlFor="adminorders-f1">Status</label><select id="adminorders-f1" className="field" value={o.status} onChange={(e) => update(o.id, { status: e.target.value as OrderStatus })}>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select><p className="mt-1 text-xs text-ink-500">Cancelled or refunded puts the stock back automatically.</p></div>
                  <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="adminorders-f2">Courier</label><input id="adminorders-f2" className="field" defaultValue={o.courier ?? ''} onBlur={(e) => e.target.value !== (o.courier ?? '') && update(o.id, { courier: e.target.value || null })} /></div>
                    <div><label className="label" htmlFor="adminorders-f3">Tracking no.</label><input id="adminorders-f3" className="field" defaultValue={o.tracking_number ?? ''} onBlur={(e) => e.target.value !== (o.tracking_number ?? '') && update(o.id, { tracking_number: e.target.value || null })} /></div></div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => email(o.id)}>Email customer this status</button>
                  <div><label className="label" htmlFor="adminorders-f4">Internal note</label><textarea id="adminorders-f4" className="field" rows={2} defaultValue={o.admin_note ?? ''} onBlur={(e) => e.target.value !== (o.admin_note ?? '') && update(o.id, { admin_note: e.target.value || null })} /></div>
                </div>
              </div>
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
