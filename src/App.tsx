import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { currentTheme } from './lib/theme';
import Header from './components/Header';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';
import WhatsAppButton from './components/WhatsAppButton';
import BackToTop from './components/BackToTop';
import { ConfigNotice, RequireAdmin, RequireAuth, Spinner } from './components/ui';
import { fetchSetting } from './lib/api';
import Intro from './components/Intro';
import Analytics from './lib/analytics';
import { useSeo, type SeoProps } from './lib/seo';
import Cursor from './components/Cursor';
import { RouteCurtain, ScrollProgress } from './components/PageChrome';
import { scrollToId, startSmooth, stopSmooth, toTop } from './lib/smooth';
import { useState } from 'react';

import Home from './pages/Home';
const Shop = lazy(() => import('./pages/Shop'));
const Services = lazy(() => import('./pages/Services'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const CustomTshirts = lazy(() => import('./pages/CustomTshirts'));
const BulkEnquiry = lazy(() => import('./pages/BulkEnquiry'));
const Reviews = lazy(() => import('./pages/Reviews'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Faq = lazy(() => import('./pages/Faq'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderSuccess = lazy(() => import('./pages/OrderSuccess'));
const Account = lazy(() => import('./pages/Account'));
const Orders = lazy(() => import('./pages/Orders'));
const AuthPages = lazy(() => import('./pages/AuthPages'));
const Policies = lazy(() => import('./pages/Policies'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const Invoice = lazy(() => import('./pages/Invoice'));
const NewsletterStatus = lazy(() => import('./pages/NewsletterStatus'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));

// Pages without their own SEO block get a title here (so the tab never shows the previous page's title).
const ROUTE_SEO: Record<string, SeoProps> = {
  '/about': { title: 'About us', description: 'Aureson Apparels is a Tiruppur knitwear maker: quality tees, gym wear and custom team apparel.' },
  '/contact': { title: 'Contact us' }, '/faq': { title: 'FAQs' }, '/reviews': { title: 'Customer reviews' },
  '/custom-tshirts': { title: 'Custom T-shirts', description: 'Custom printed and embroidered T-shirts for teams, schools and brands. Upload your design and get a quotation on WhatsApp.' },
  '/shipping-policy': { title: 'Shipping policy' }, '/returns-policy': { title: 'Returns & refunds' }, '/privacy-policy': { title: 'Privacy policy' }, '/terms': { title: 'Terms & conditions' },
  '/cart': { title: 'Your cart', noindex: true }, '/account': { title: 'My account', noindex: true }, '/orders': { title: 'Orders & tracking', noindex: true },
  '/login': { title: 'Sign in', noindex: true }, '/register': { title: 'Create account', noindex: true }, '/forgot-password': { title: 'Reset password', noindex: true }, '/reset-password': { title: 'Reset password', noindex: true }, '/staff-login': { title: 'Staff login', noindex: true },
};
function SeoFor(p: SeoProps) { useSeo(p); return null; }
function RouteSeo() {
  const { pathname } = useLocation(); const p = ROUTE_SEO[pathname];
  return p ? <SeoFor key={pathname} {...p} path={pathname} /> : null;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  // an address like /#services scrolls to that section; any other page change goes to the top
  useEffect(() => { if (hash) scrollToId(decodeURIComponent(hash.slice(1))); else toTop(); }, [pathname, hash]);
  return null;
}

/** Thin bar above the header: the announcement (Admin -> Settings) on the left, a custom-order link on the right. */
function Announcement() {
  const [text, setText] = useState<string | null>('From Tiruppur, with craft. Custom apparel enquiries from 30 pieces.');
  useEffect(() => {
    fetchSetting<{ text: string; enabled: boolean }>('announcement').then((v) => { if (v) setText(v.enabled ? v.text : null); }).catch(() => undefined);
  }, []);
  if (!text) return null;
  return (
    <div className="announce bg-cement-200 text-ink">
      <div className="mx-auto flex h-8 w-full max-w-[90rem] items-center justify-between gap-4 px-4 text-[13px] sm:px-8 lg:px-14">
        <span className="truncate">{text}</span>
        <Link to="/custom-tshirts" className="hidden shrink-0 items-center gap-2 hover:text-brand-500 sm:inline-flex">Let's create together <ArrowRight size={13} /></Link>
      </div>
    </div>
  );
}

/** The studio look (the reference site) is calm: no brand intro, page curtain, custom cursor or scroll bar. */
const CALM = currentTheme() === 'studio';

export default function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  useEffect(() => { if (isAdmin) stopSmooth(); else startSmooth(); return () => stopSmooth(); }, [isAdmin]);
  return (
    <div className="flex min-h-dvh flex-col">
      {!isAdmin && !CALM && <Intro />}
      {!isAdmin && !CALM && <Cursor />}
      <Analytics />
      {!CALM && <ScrollProgress />}
      {!isAdmin && !CALM && <RouteCurtain routeKey={location.pathname} />}
      <ScrollToTop />
      <RouteSeo />
      {!isAdmin && <Announcement />}
      {!isAdmin && <Header />}
      {!isAdmin && <CartDrawer />}
      {!isAdmin && <ConfigNotice />}
      <main className="flex-1">
        {/* Route change: silver curtain wipe (RouteCurtain) + content rise. Opacity/transform only, so no layout shift. */}
          <motion.div key={isAdmin ? 'admin' : location.pathname}
            initial={{ opacity: 0, y: CALM ? 8 : 24 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: CALM ? 0.45 : 0.7, delay: CALM ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <Suspense fallback={<Spinner />}>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Services />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/shop/:category" element={<Shop />} />
                <Route path="/product/:slug" element={<ProductDetail />} />
                <Route path="/custom-tshirts" element={<CustomTshirts />} />
                <Route path="/bulk-enquiry" element={<BulkEnquiry />} />
                <Route path="/reviews" element={<Reviews />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/faq" element={<Faq />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
                <Route path="/order-success/:id" element={<RequireAuth><OrderSuccess /></RequireAuth>} />
                <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
                <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/invoice/:id" element={<RequireAuth><Invoice /></RequireAuth>} />
                <Route path="/newsletter" element={<NewsletterStatus />} />
                <Route path="/login" element={<AuthPages mode="login" />} />
                <Route path="/register" element={<AuthPages mode="register" />} />
                <Route path="/forgot-password" element={<AuthPages mode="forgot" />} />
                <Route path="/reset-password" element={<AuthPages mode="reset" />} />
                <Route path="/staff-login" element={<AuthPages mode="staff" />} />
                <Route path="/shipping-policy" element={<Policies kind="shipping" />} />
                <Route path="/returns-policy" element={<Policies kind="returns" />} />
                <Route path="/privacy-policy" element={<Policies kind="privacy" />} />
                <Route path="/terms" element={<Policies kind="terms" />} />
                <Route path="/cookies" element={<Policies kind="cookies" />} />
                <Route path="/admin/*" element={<RequireAdmin><AdminLayout /></RequireAdmin>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </motion.div>
      </main>
      {!isAdmin && <Footer />}
      {!isAdmin && <WhatsAppButton />}
      {!isAdmin && <BackToTop />}
    </div>
  );
}
