import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, MessageSquare } from 'lucide-react';
import { Badge, EmptyState, PageHeader, Panel, SearchField, Segmented, StatusBadge, TableSkeleton } from '../../components/app-ui';
import { supabase } from '../../lib/supabase';
import type { Enquiry } from '../../lib/types';
import { dateFmt } from '../../lib/format';

const ST = ['new', 'contacted', 'quoted', 'won', 'lost'] as const;

export default function AdminEnquiries() {
  const [rows, setRows] = useState<Enquiry[] | null>(null); const [type, setType] = useState('all'); const [status, setStatus] = useState('all'); const [search, setSearch] = useState(''); const [open, setOpen] = useState<string | null>(null);
  const load = () => supabase.from('enquiries').select('*').order('created_at', { ascending: false }).limit(300).then(({ data }) => setRows((data ?? []) as Enquiry[]));
  useEffect(() => { load(); }, []);
  const patch = async (id: string, p: Partial<Enquiry>) => { await supabase.from('enquiries').update(p).eq('id', id); load(); };
  const file = async (path: string) => { const { data } = await supabase.storage.from('enquiry-uploads').createSignedUrl(path, 300); if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener'); };
  const q = search.trim().toLowerCase();
  const inType = (r: Enquiry) => type === 'all' || r.type === type;
  const list = (rows ?? []).filter((r) => inType(r) && (status === 'all' || r.status === status)
    && (!q || [r.name, r.phone, r.email, r.company, r.message].some((x) => x?.toLowerCase().includes(q))));
  const nNew = (rows ?? []).filter((r) => r.status === 'new').length;
  const typeCount = (t: string) => (rows ?? []).filter((r) => t === 'all' || r.type === t).length;
  const statusCount = (s: string) => (rows ?? []).filter((r) => inType(r) && (s === 'all' || r.status === s)).length;
  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));
  return (
    <div>
      <PageHeader title="Enquiries" description={rows ? (nNew ? `${nNew} new ${nNew === 1 ? 'enquiry is' : 'enquiries are'} waiting for a reply.` : 'Custom, bulk and contact enquiries from the website.') : 'Custom, bulk and contact enquiries from the website.'} />
      <Panel>
        <div className="toolbar border-b p-4" style={{ borderColor: 'var(--line)' }}>
          <SearchField value={search} onChange={setSearch} placeholder="Search enquiries" />
          <Segmented label="Filter by type" value={type} onChange={setType} options={[{ value: 'all', label: 'All types', count: typeCount('all') }, { value: 'custom', label: 'Custom', count: typeCount('custom') }, { value: 'bulk', label: 'Bulk', count: typeCount('bulk') }, { value: 'contact', label: 'Contact', count: typeCount('contact') }]} />
          <Segmented label="Filter by status" value={status} onChange={setStatus} options={[{ value: 'all', label: 'Any status' }, ...ST.map((s) => ({ value: s as string, label: s.charAt(0).toUpperCase() + s.slice(1), count: statusCount(s) }))]} />
          {rows && <span className="result-count lg:ml-auto">{list.length} of {rows.length}</span>}
        </div>
        {!rows ? <TableSkeleton rows={6} /> : list.length === 0 ? (
          <EmptyState icon={<MessageSquare size={20} />} title={rows.length === 0 ? 'No enquiries yet' : 'No enquiries match'} action={(search || type !== 'all' || status !== 'all') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setType('all'); setStatus('all'); }}>Clear filters</button>}>
            {rows.length === 0 ? 'Enquiries from the custom, bulk and contact forms appear here.' : 'Try a different search or filter.'}
          </EmptyState>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Name</th><th>Type</th><th className="hidden md:table-cell">Phone</th><th className="hidden lg:table-cell num">Quantity</th><th className="hidden md:table-cell">Received</th><th>Status</th><th className="hidden w-10 sm:table-cell"><span className="sr-only">Details</span></th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <Fragment key={r.id}>
                    <tr className={`cursor-pointer ${open === r.id ? 'tbl-row-open' : ''}`} onClick={() => toggle(r.id)}>
                      <td><button type="button" className="text-left font-semibold hover:text-brand-600" aria-expanded={open === r.id} onClick={(e) => { e.stopPropagation(); toggle(r.id); }}>{r.name}</button>{r.company && <span className="block text-[13px] text-ink-500">{r.company}</span>}</td>
                      <td><Badge plain>{r.type.charAt(0).toUpperCase() + r.type.slice(1)}</Badge></td>
                      <td className="hidden whitespace-nowrap text-ink-600 md:table-cell">{r.phone}</td>
                      <td className="num hidden text-ink-600 lg:table-cell">{r.quantity ? `${r.quantity} pcs` : '—'}</td>
                      <td className="hidden whitespace-nowrap text-ink-600 md:table-cell">{dateFmt(r.created_at)}</td>
                      <td><StatusBadge status={r.status} kind="enquiry" /></td>
                      <td className="hidden text-ink-400 sm:table-cell"><ChevronDown size={16} className={`transition-transform duration-200 ${open === r.id ? 'rotate-180' : ''}`} aria-hidden /></td>
                    </tr>
                    {open === r.id && (
                      <tr className="tbl-row-open"><td colSpan={7}>
                        <div className="grid gap-6 py-3 md:grid-cols-2">
              <div className="text-sm text-ink-600"><p>📞 <a className="font-semibold text-brand-600" href={`https://wa.me/${r.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`} target="_blank" rel="noreferrer">{r.phone}</a>{r.email && <> · ✉ <a className="font-semibold text-brand-600" href={`mailto:${r.email}?subject=${encodeURIComponent('Your Aureson Apparels enquiry')}`}>{r.email}</a></>}</p>{r.company && <p>{r.company}</p>}
                <dl className="mt-2 grid grid-cols-2 gap-1">{Object.entries(r.details).map(([k, v]) => <div key={k}><dt className="text-xs uppercase text-ink-400">{k}</dt><dd>{String(v)}</dd></div>)}</dl>
                {r.message && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-cement-50/70 p-3">{r.message}</p>}
                {r.file_paths.map((p, i) => <button key={p} className="btn btn-ghost btn-sm mr-2 mt-3" onClick={() => file(p)}>Open file {i + 1}</button>)}</div>
              <div className="space-y-3"><div><label className="label" htmlFor="adminenquiries-f1">Status</label><select id="adminenquiries-f1" className="field" value={r.status} onChange={(e) => patch(r.id, { status: e.target.value as Enquiry['status'] })}>{ST.map((s) => <option key={s}>{s}</option>)}</select></div>
                <div><label className="label" htmlFor="adminenquiries-f2">Internal note</label><textarea id="adminenquiries-f2" className="field" rows={3} defaultValue={r.admin_note ?? ''} onBlur={(e) => e.target.value !== (r.admin_note ?? '') && patch(r.id, { admin_note: e.target.value || null })} /></div></div>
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
