import { Link, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';

export function Spinner() {
  return (
    <div className="grid place-items-center py-24" role="status">
      <span className="sr-only">Loading</span>
      <div className="flex items-center gap-2" aria-hidden>
        {[0, 1, 2].map((i) => <span key={i} className="dot-bounce h-3 w-3 rounded-full bg-brand-500" style={{ animationDelay: `${i * 0.14}s` }} />)}
      </div>
    </div>
  );
}

const tickV = {
  enter: (d: number) => ({ y: `${d * 100}%`, opacity: 0 }),
  center: { y: '0%', opacity: 1 },
  exit: (d: number) => ({ y: `${-d * 100}%`, opacity: 0 }),
};
/** A number that slides to its new value: the old digit leaves one way, the new one enters from the other. */
export function Tick({ value }: { value: number }) {
  const prev = useRef(value);
  const dir = value >= prev.current ? 1 : -1;
  useEffect(() => { prev.current = value; }, [value]);
  return (
    <span className="relative inline-block overflow-hidden align-middle">
      <AnimatePresence initial={false} mode="popLayout" custom={dir}>
        <motion.span key={value} custom={dir} variants={tickV} initial="enter" animate="center" exit="exit"
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="inline-block">{value}</motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Page header, as on the reference site: small red label, large tight headline, one muted sentence. */
export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <section className="page-hero relative pb-8 pt-12 sm:pb-10 sm:pt-[4.5rem]">
      <div className="container-x">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
          {eyebrow && <p className="kicker">{eyebrow}</p>}
          <h1 className="display-page mt-5">{title}</h1>
          {children && <p className="lead mt-6 max-w-2xl">{children}</p>}
        </motion.div>
      </div>
    </section>
  );
}

export function ConfigNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="container-x mt-4">
      <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <strong>Setup needed:</strong> Supabase keys are not configured yet. Copy <code>.env.example</code> to <code>.env</code> and add your project URL and anon key (see README).
      </div>
    </div>
  );
}

/** UI guard only — real authorization is enforced by RLS and the Netlify functions. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth(); const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  return <>{children}</>;
}
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, profile, loading, isAdmin, profileMissing } = useAuth();
  if (loading || (user && !profile && !profileMissing)) return <Spinner />;
  if (!user) return <Navigate to="/staff-login" replace />;
  if (!profile) return (
    <div className="container-x py-24 text-center"><h1 className="h-display text-3xl">Account not set up</h1>
      <p className="mt-3 text-ink-500">You are signed in as <strong className="text-ink">{user.email}</strong>, but this account has no profile record, so admin access cannot be checked. The site owner needs to repair it (see &ldquo;Can&rsquo;t sign in?&rdquo; in the README).</p><Link to="/" className="btn btn-primary mt-6">Back to home</Link></div>
  );
  if (!isAdmin) return (
    <div className="container-x py-24 text-center"><h1 className="h-display text-3xl">Access denied</h1>
      <p className="mt-3 text-ink-500">This area is for authorised staff only. You are signed in as <strong className="text-ink">{user.email}</strong> (role: {profile.role}).</p><Link to="/" className="btn btn-primary mt-6">Back to home</Link></div>
  );
  return <>{children}</>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="glass mx-auto max-w-xl rounded-3xl p-10 text-center"><h2 className="font-display text-xl font-semibold">{title}</h2><div className="mt-2 text-sm text-ink-500">{children}</div></div>;
}

export function ProductSkeletons({ n = 8 }: { n?: number }) {
  return <>{Array.from({ length: n }).map((_, i) => <div key={i} className="skeleton aspect-[3/4]" />)}</>;
}
