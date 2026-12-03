import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ChevronRight, ClipboardPlus, ExternalLink, FileText, Image as ImageIcon, LayoutDashboard, LogOut, Mail, Menu, MessageSquare, Package, Settings, ShoppingBag, Star, Tags, Ticket, UserCog, Video, X, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Brand } from '../../components/Header';
import { useAuth } from '../../lib/auth';
import Overview from './Overview';
import AdminProducts from './AdminProducts';
import AdminOrders from './AdminOrders';
import AdminEnquiries from './AdminEnquiries';
import AdminReviews from './AdminReviews';
import AdminSettings from './AdminSettings';
import AdminContent from './AdminContent';
import AdminBanners from './AdminBanners';
import AdminVideos from './AdminVideos';
import AdminCategories from './AdminCategories';
import AdminCoupons from './AdminCoupons';
import AdminStaff from './AdminStaff';
import AdminSubscribers from './AdminSubscribers';
import AdminManualOrder from './AdminManualOrder';

type Icon = LucideIcon;
interface Item { to: string; label: string; Icon: Icon; end?: boolean }
/** Same pages as before, grouped by the job they belong to. */
const GROUPS: { label?: string; items: Item[] }[] = [
  { items: [{ to: '/admin', label: 'Overview', Icon: LayoutDashboard, end: true }] },
  { label: 'Sales', items: [
    { to: '/admin/orders', label: 'Orders', Icon: ShoppingBag },
    { to: '/admin/new-order', label: 'New manual order', Icon: ClipboardPlus },
    { to: '/admin/coupons', label: 'Offers & coupons', Icon: Ticket },
  ] },
  { label: 'Catalogue', items: [
    { to: '/admin/products', label: 'Products', Icon: Package },
    { to: '/admin/categories', label: 'Categories', Icon: Tags },
    { to: '/admin/reviews', label: 'Reviews', Icon: Star },
  ] },
  { label: 'Website', items: [
    { to: '/admin/content', label: 'Site content', Icon: FileText },
    { to: '/admin/banners', label: 'Banners', Icon: ImageIcon },
    { to: '/admin/videos', label: 'Videos', Icon: Video },
  ] },
  { label: 'Customers', items: [
    { to: '/admin/enquiries', label: 'Enquiries', Icon: MessageSquare },
    { to: '/admin/subscribers', label: 'Newsletter', Icon: Mail },
    { to: '/admin/staff', label: 'Staff', Icon: UserCog },
  ] },
  { label: 'System', items: [{ to: '/admin/settings', label: 'Settings', Icon: Settings }] },
];
const ALL = GROUPS.flatMap((g) => g.items);

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin">
      {GROUPS.map((g, i) => (
        <div key={g.label ?? i} className={i === 0 ? '' : 'admin-group'}>
          {g.label && <p className="admin-group-label">{g.label}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, Icon, end }) => (
              <li key={to}><NavLink to={to} end={end} onClick={onNavigate} className="admin-link"><Icon size={17} strokeWidth={1.7} />{label}</NavLink></li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { signOut, profile } = useAuth();
  const { pathname } = useLocation();
  const current = ALL.find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)))?.label ?? 'Admin';
  const initials = (profile?.full_name || profile?.email || 'A').trim().slice(0, 2).toUpperCase();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div data-surface="admin" className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="admin-side hidden lg:block">
        <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-4 pb-5 pt-5">
          <Link to="/admin" className="px-2" aria-label="Admin overview"><Brand className="h-14" /></Link>
          <div className="mt-7 flex-1"><Nav /></div>
          <Link to="/" className="admin-link mt-6"><ExternalLink size={17} strokeWidth={1.7} />View store</Link>
        </div>
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="admin-side fixed left-0 top-0 z-50 flex h-dvh w-72 flex-col overflow-y-auto px-4 pb-5 pt-5" role="dialog" aria-modal="true" aria-label="Admin menu"
              style={{ boxShadow: 'var(--elev-3)' }} initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', damping: 32, stiffness: 320 }}>
              <div className="flex items-center justify-between px-2"><Brand className="h-10" /><button className="grid h-9 w-9 place-items-center rounded-md hover:bg-cement-100" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button></div>
              <div className="mt-6 flex-1"><Nav onNavigate={() => setOpen(false)} /></div>
              <Link to="/" className="admin-link mt-6"><ExternalLink size={17} strokeWidth={1.7} />View store</Link>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="min-w-0">
        <div className="admin-top">
          <button className="grid h-9 w-9 place-items-center rounded-md hover:bg-black/5 lg:hidden" onClick={() => setOpen(true)} aria-label="Open admin menu" aria-expanded={open}><Menu size={20} /></button>
          <nav className="crumbs" aria-label="Breadcrumb"><Link to="/admin" className="hidden transition-colors hover:text-ink sm:inline">Admin</Link><ChevronRight size={14} className="hidden sm:block" aria-hidden /><strong aria-current="page">{current}</strong></nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link to="/" className="btn btn-ghost btn-sm hidden sm:inline-flex"><ExternalLink size={14} />View store</Link>
            <div className="flex items-center gap-2.5" title={profile?.email ?? ''}>
              <span className="avatar" aria-hidden>{initials}</span>
              <span className="hidden max-w-[11rem] truncate text-[15px] text-ink-600 md:block">{profile?.email}</span>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => signOut()}><LogOut size={14} /><span className="hidden sm:inline">Sign out</span></button>
          </div>
        </div>
        <main className="mx-auto w-full max-w-[96rem] p-4 sm:p-8">
          <div key={pathname} className="ui-enter">
            <Routes>
              <Route index element={<Overview />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="enquiries" element={<AdminEnquiries />} />
              <Route path="reviews" element={<AdminReviews />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="coupons" element={<AdminCoupons />} />
              <Route path="content" element={<AdminContent />} />
              <Route path="banners" element={<AdminBanners />} />
              <Route path="videos" element={<AdminVideos />} />
              <Route path="new-order" element={<AdminManualOrder />} />
              <Route path="subscribers" element={<AdminSubscribers />} />
              <Route path="staff" element={<AdminStaff />} />
              <Route path="settings" element={<AdminSettings />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}
