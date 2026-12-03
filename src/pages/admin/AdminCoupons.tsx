import { useEffect, useState } from 'react';
import { Ticket, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { CouponRow } from '../../lib/types';
import { dateFmt } from '../../lib/format';
import { Badge, EmptyState, PageHeader } from '../../components/app-ui';

/** A coupon's state at a glance: switched off, past its date, or all uses taken. */
function CouponState({ c }: { c: CouponRow }) {
  if (!c.is_active) return <Badge plain>Disabled</Badge>;
  if (c.expires_at && new Date(c.expires_at) < new Date()) return <Badge tone="warn" plain>Expired</Badge>;
  if (c.max_uses && c.used_count >= c.max_uses) return <Badge tone="danger" plain>Used up</Badge>;
  return <Badge tone="success" plain>Active</Badge>;
}

const blank = { code: '', kind: 'percent', value: '', min_order: '0', max_uses: '', expires_at: '' };
export default function AdminCoupons() {
  const [rows, setRows] = useState<CouponRow[]>([]); const [d, setD] = useState(blank); const [err, setErr] = useState('');
  const load = () => supabase.from('coupons').select('*').order('created_at', { ascending: false }).then(({ data }) => setRows((data ?? []) as CouponRow[]));
  useEffect(() => { load(); }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const { error } = await supabase.from('coupons').insert({ code: d.code.trim().toUpperCase(), kind: d.kind, value: Number(d.value), min_order: Number(d.min_order) || 0, max_uses: d.max_uses ? Number(d.max_uses) : null, expires_at: d.expires_at ? new Date(d.expires_at + 'T23:59:59').toISOString() : null });
    if (error) setErr(error.message.includes('duplicate') ? 'That code already exists.' : error.message); else { setD(blank); load(); }
  };
  return (
    <div><PageHeader title="Coupons" description="Customers enter a code at checkout. It applies after product discounts and is always re-checked on the server." />
      <form onSubmit={add} className="glass mt-5 grid gap-4 rounded-2xl p-5 sm:grid-cols-3">
        <div><label className="label" htmlFor="admincoupons-f1">Code *</label><input id="admincoupons-f1" required minLength={3} maxLength={30} className="field uppercase" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value })} /></div>
        <div><label className="label" htmlFor="admincoupons-f2">Type</label><select id="admincoupons-f2" className="field" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })}><option value="percent">Percent off</option><option value="flat">Flat ₹ off</option></select></div>
        <div><label className="label" htmlFor="coupon-value">Value * {d.kind === 'percent' ? '(1–90 %)' : '(₹)'}</label><input id="coupon-value" required type="number" min={1} max={d.kind === 'percent' ? 90 : undefined} step="0.5" className="field" value={d.value} onChange={(e) => setD({ ...d, value: e.target.value })} /></div>
        <div><label className="label" htmlFor="admincoupons-f3">Minimum order (₹)</label><input id="admincoupons-f3" type="number" min={0} className="field" value={d.min_order} onChange={(e) => setD({ ...d, min_order: e.target.value })} /></div>
        <div><label className="label" htmlFor="admincoupons-f4">Max uses (blank = unlimited)</label><input id="admincoupons-f4" type="number" min={1} className="field" value={d.max_uses} onChange={(e) => setD({ ...d, max_uses: e.target.value })} /></div>
        <div><label className="label" htmlFor="admincoupons-f5">Expires on (optional)</label><input id="admincoupons-f5" type="date" className="field" value={d.expires_at} onChange={(e) => setD({ ...d, expires_at: e.target.value })} /></div>
        <div className="sm:col-span-3"><button className="btn btn-primary">Create coupon</button> {err && <span role="alert" className="ml-3 text-sm text-red-600">{err}</span>}</div>
      </form>
      <div className="panel mt-6"><div className="tbl-wrap"><table className="tbl"><thead><tr><th>Code</th><th className="hidden sm:table-cell">Discount</th><th className="hidden md:table-cell">Min order</th><th className="hidden sm:table-cell">Used</th><th className="hidden md:table-cell">Expires</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
        {rows.map((c) => <tr key={c.id}><td className="font-semibold"><span className="mr-1.5">{c.code}</span><CouponState c={c} /><span className="mt-1 block text-[13px] font-normal text-ink-500 sm:hidden">{[`${c.kind === 'percent' ? `${c.value}%` : `₹${c.value}`} off`, c.min_order > 0 ? `min ₹${c.min_order}` : null, `${c.used_count}${c.max_uses ? ` of ${c.max_uses}` : ''} used`, c.expires_at ? `ends ${dateFmt(c.expires_at)}` : null].filter(Boolean).join(' · ')}</span><span className="hidden text-[13px] font-normal text-ink-500 sm:block md:hidden">{[c.min_order > 0 ? `min ₹${c.min_order}` : null, c.expires_at ? `ends ${dateFmt(c.expires_at)}` : null].filter(Boolean).join(' · ')}</span></td><td className="hidden sm:table-cell">{c.kind === 'percent' ? `${c.value}%` : `₹${c.value}`}</td><td className="hidden md:table-cell">₹{c.min_order}</td><td className="hidden sm:table-cell">{`${c.used_count}${c.max_uses ? ` / ${c.max_uses}` : ''}`}</td><td className="hidden md:table-cell">{c.expires_at ? dateFmt(c.expires_at) : '—'}</td>
          <td className="space-x-2 whitespace-nowrap text-right"><button className="btn btn-ghost btn-sm" onClick={async () => { await supabase.from('coupons').update({ is_active: !c.is_active }).eq('id', c.id); load(); }}>{c.is_active ? 'Disable' : 'Enable'}</button><button className="btn btn-dark btn-sm !px-3" aria-label={`Delete ${c.code}`} onClick={async () => { if (confirm(`Delete ${c.code}?`)) { await supabase.from('coupons').delete().eq('id', c.id); load(); } }}><Trash2 size={14} /></button></td></tr>)}
      </tbody></table></div>{rows.length === 0 && <EmptyState icon={<Ticket size={20} />} title="No coupons yet">Create one above and customers can use it at checkout.</EmptyState>}</div>
    </div>
  );
}
