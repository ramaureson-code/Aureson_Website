import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Heart, LogOut, Menu, Package, Shield, ShoppingBag, User, X } from 'lucide-react';
import { lockScroll, scrollToId } from '../lib/smooth';
import { useCart } from '../lib/cart';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/content';
import SearchBox from './SearchBox';
import { useWishlist } from '../lib/wishlist';

/** Main navigation, as on the reference site. Bulk orders is the header button; the rest live in the drawer and footer. */
interface NavDef { to: string; label: string; end?: boolean; section?: string }
const NAV: NavDef[] = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop', label: 'Shop' },
  { to: '/', label: 'What we do', section: 'services' }, // a section of the home page, not a page of its own
  { to: '/custom-tshirts', label: 'Customized T-shirts' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];
const MORE = [
  { to: '/bulk-enquiry', label: 'Bulk orders' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/faq', label: 'FAQs' },
];

/** True while the element with this id is in the middle of the screen (used to highlight its nav item). */
function useSectionInView(id: string, enabled: boolean) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!enabled) { setInView(false); return; }
    let io: IntersectionObserver | undefined; let timer = 0; let tries = 0;
    const attach = () => {
      const el = document.getElementById(id);
      if (!el) { if (tries++ < 40) timer = window.setTimeout(attach, 100); return; }   // the page may still be mounting
      io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '-35% 0px -55% 0px' });
      io.observe(el);
    };
    attach();
    return () => { io?.disconnect(); window.clearTimeout(timer); };
  }, [id, enabled]);
  return inView;
}

/** True once the page has been scrolled a little. Two thresholds, so the header does not flicker around the edge. */
function useScrolled() {
  const [s, setS] = useState(false);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const y = window.scrollY; setS((v) => (v ? y > 8 : y > 56)); }); };
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
  }, []);
  return s;
}

/** The full logo (mark + "Aureson / Be sportive"), or the owner's own logo from Admin -> Site content. */
export function Brand({ className = 'h-14 sm:h-[4.5rem]' }: { className?: string; light?: boolean }) {
  const site = useSite();
  const src = site.logo && site.logo !== '/logo-mark.png' ? site.logo : '/logo.png';
  return (
    <Link to="/" className="inline-flex shrink-0 items-center" aria-label="Aureson Apparels home">
      <img src={src} alt="Aureson — Be sportive" width={900} height={699} className={`${className} w-auto`} />
    </Link>
  );
}

const iconBtn = 'relative grid h-10 w-10 place-items-center rounded-md text-ink transition-colors hover:bg-ink/5';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { count, bump, openDrawer } = useCart();
  const scrolled = useScrolled();
  const wish = useWishlist();
  const { user, isAdmin, signOut } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setOpen(false); setMenu(false); }, [loc.pathname, loc.hash]);
  const onHome = loc.pathname === '/';
  const servicesInView = useSectionInView('services', onHome);
  /** Home is lit only while "What we do" is off screen, so the two never look active together. */
  const lit = (n: NavDef, routerActive: boolean) => (n.section ? onHome && servicesInView : n.to === '/' ? routerActive && !servicesInView : routerActive);
  /** On the home page the section is reached by scrolling; from any other page the link opens the home page at the section. */
  const jump = (id: string) => (e: React.MouseEvent) => {
    setOpen(false);
    if (!onHome) return;
    e.preventDefault();
    if (loc.hash !== '#' + id) nav({ pathname: '/', hash: '#' + id }); else scrollToId(id);
  };
  useEffect(() => { lockScroll(open); return () => lockScroll(false); }, [open]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', esc); };
  }, []);
  const out = async () => { await signOut(); nav('/'); };

  return (
    <header className={`sticky top-0 z-40 border-b hairline bg-pearl transition-shadow duration-300 ${scrolled ? 'shadow-[0_8px_24px_-18px_rgba(31,36,48,.35)]' : ''}`}>
      <div className={`mx-auto flex w-full max-w-[90rem] items-center gap-4 px-4 transition-[height] duration-300 ease-out motion-reduce:transition-none sm:px-8 lg:px-14 ${scrolled ? 'h-[3.75rem] sm:h-[4.5rem]' : 'h-[4.75rem] sm:h-[6.25rem]'}`}>
        <Brand className={`transition-[height] duration-300 ease-out motion-reduce:transition-none ${scrolled ? 'h-10 sm:h-12' : 'h-14 sm:h-[4.5rem]'}`} />
        <nav className="ml-auto hidden h-full items-stretch gap-8 lg:flex" aria-label="Main">
          {NAV.map((n) => {
            const cls = (on: boolean) => `nav-link relative flex items-center text-[15px] transition-colors ${on ? 'text-brand-500' : 'text-ink hover:text-brand-500'}`;
            const bar = <motion.span layoutId="nav-underline" className="absolute inset-x-0 bottom-0 h-px bg-brand-500" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />;
            if (n.section) {
              const on = lit(n, false);
              return <Link key={n.label} to={{ pathname: '/', hash: '#' + n.section }} onClick={jump(n.section)} className={cls(on)} aria-current={on ? 'location' : undefined}>{n.label}{on && bar}</Link>;
            }
            return (
              <NavLink key={n.label} to={n.to} end={n.end} className={({ isActive }) => cls(lit(n, isActive))}>
                {({ isActive }) => (<>{n.label}{lit(n, isActive) && bar}</>)}
              </NavLink>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-12">
          <SearchBox buttonClass="!h-10 !w-10 !border-0 !bg-transparent !p-0 hover:!bg-ink/5" />
          <div className="relative" ref={menuRef}>
            {user ? (
              <button className={iconBtn} onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu" aria-label="Account menu"><User size={20} strokeWidth={1.6} /></button>
            ) : (
              <Link to="/login" className={iconBtn} aria-label="Sign in"><User size={20} strokeWidth={1.6} /></Link>
            )}
            <AnimatePresence>
              {menu && user && (
                <motion.div role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}
                  className="absolute right-0 mt-3 w-56 rounded-md border hairline bg-white p-1.5 shadow-lift">
                  <Link role="menuitem" to="/account" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm hover:bg-cement-100"><User size={15} /> My account</Link>
                  <Link role="menuitem" to="/orders" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm hover:bg-cement-100"><Package size={15} /> Orders & tracking</Link>
                  <Link role="menuitem" to="/wishlist" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm hover:bg-cement-100"><Heart size={15} /> Wishlist{wish.count > 0 && <span className="ml-auto text-xs text-ink-500">{wish.count}</span>}</Link>
                  {isAdmin && <Link role="menuitem" to="/admin" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-brand-600 hover:bg-cement-100"><Shield size={15} /> Admin dashboard</Link>}
                  <button role="menuitem" onClick={out} className="flex w-full items-center gap-2.5 rounded px-3 py-2 text-sm hover:bg-cement-100"><LogOut size={15} /> Sign out</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <Link to="/cart" className={iconBtn} aria-label={`Cart, ${count} items`}
            onClick={(e) => { if (loc.pathname === '/cart' || loc.pathname === '/checkout' || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openDrawer(); }}>
            <ShoppingBag size={20} strokeWidth={1.6} />
            {count > 0 && (
              <motion.span key={bump} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                className="absolute right-0.5 top-0.5 grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-brand-500 px-1 text-[12px] font-bold text-white">{count}</motion.span>
            )}
          </Link>
          <Link to="/bulk-enquiry" className="btn btn-ghost btn-sm ml-5 hidden !border-ink !px-4 !py-3 !text-[13px] lg:inline-flex">Get a bulk quote <ArrowUpRight size={14} /></Link>
          <button className={`${iconBtn} lg:hidden`} onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}><Menu size={22} strokeWidth={1.6} /></button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="fixed right-0 top-0 z-50 flex h-dvh w-[86%] max-w-sm flex-col border-l hairline bg-pearl p-6" role="dialog" aria-modal="true" aria-label="Menu"
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 300 }}>
              <div className="mb-6 flex items-center justify-between"><Brand className="h-12" /><button className={iconBtn} onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
              <nav className="flex flex-1 flex-col overflow-y-auto" aria-label="Menu">
                {NAV.map((n) => {
                  const cls = (on: boolean) => `border-b hairline py-3.5 font-display text-xl font-semibold tracking-tight ${on ? 'text-brand-500' : 'text-ink'}`;
                  return n.section
                    ? <Link key={n.label} to={{ pathname: '/', hash: '#' + n.section }} onClick={jump(n.section)} className={cls(lit(n, false))}>{n.label}</Link>
                    : <NavLink key={n.label} to={n.to} end={n.end} className={({ isActive }) => cls(lit(n, isActive))}>{n.label}</NavLink>;
                })}
                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-ink-600">
                  {MORE.map((n) => <Link key={n.to} to={n.to} className="hover:text-brand-500">{n.label}</Link>)}
                </div>
              </nav>
              <div className="mt-4 grid gap-2 border-t hairline pt-4">
                <Link to="/bulk-enquiry" className="btn btn-primary">Get a bulk quote <ArrowUpRight size={15} /></Link>
                {user ? (<>
                  <Link to="/account" className="btn btn-ghost">My account</Link>
                  <Link to="/orders" className="btn btn-ghost">Orders & tracking</Link>
                  {isAdmin && <Link to="/admin" className="btn btn-dark">Admin dashboard</Link>}
                  <button className="btn btn-ghost" onClick={out}>Sign out</button>
                </>) : <Link to="/login" className="btn btn-ghost">Sign in / Register</Link>}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
