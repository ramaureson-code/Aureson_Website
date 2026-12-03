import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, KeyRound, LogOut, Package } from 'lucide-react';
import { PageHero } from '../components/ui';
import { Feedback, Panel, PanelHead } from '../components/app-ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

export default function Account() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setName(profile?.full_name ?? ''); setPhone(profile?.phone ?? ''); }, [profile]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setMsg('');
    const { error } = await supabase.from('profiles').update({ full_name: name.trim().slice(0, 120), phone: phone.trim().slice(0, 20) }).eq('id', user!.id);
    setSaving(false);
    setMsg(error ? 'Could not save. Please try again.' : 'Profile saved ✓'); if (!error) refreshProfile();
  };
  const shown = (profile?.full_name || user?.email || 'A').trim();
  return (
    <>
      <PageHero eyebrow="Account" title="My account" />
      <div className="container-x grid items-start gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel>
          <PanelHead title="Your details" sub="Used to pre-fill delivery and order emails." />
          <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <div className="sm:col-span-2"><label className="label" htmlFor="acc-email">Email</label><input id="acc-email" className="field opacity-70" disabled value={user?.email ?? ''} /></div>
            <div><label className="label" htmlFor="n">Full name</label><input id="n" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
            <div><label className="label" htmlFor="p">Phone</label><input id="p" className="field" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button className="btn btn-primary" aria-busy={saving || undefined} disabled={saving}>Save changes</button>
              <Feedback msg={msg} />
            </div>
          </form>
        </Panel>

        <div className="space-y-6">
          <Panel pad>
            <div className="flex items-center gap-3">
              <span className="avatar !h-12 !w-12 !text-lg" aria-hidden>{shown.charAt(0).toUpperCase()}</span>
              <div className="min-w-0">
                <p className="truncate text-[17px] font-semibold">{profile?.full_name || 'Welcome'}</p>
                <p className="truncate text-sm text-ink-500">{user?.email}</p>
              </div>
            </div>
          </Panel>
          <Panel pad>
            <nav aria-label="Account" className="-m-2 space-y-0.5">
              <Link to="/orders" className="list-link"><Package size={18} aria-hidden />Orders &amp; tracking<ChevronRight size={16} className="chev" aria-hidden /></Link>
              <Link to="/reset-password" className="list-link"><KeyRound size={18} aria-hidden />Change password<ChevronRight size={16} className="chev" aria-hidden /></Link>
              <button type="button" onClick={() => signOut()} className="list-link w-full text-left"><LogOut size={18} aria-hidden />Sign out</button>
            </nav>
          </Panel>
        </div>
      </div>
    </>
  );
}
