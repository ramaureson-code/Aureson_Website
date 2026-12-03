import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Inbox, Search, X } from 'lucide-react';
import { STATUS_LABEL } from '../lib/format';

/**
 * Shared building blocks for the admin and the account area (styles live in src/app-ui.css).
 * One header, one panel, one stat card, one badge, one search box and one filter control, used everywhere.
 */

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="min-w-0"><h1 className="page-title">{title}</h1>{description && <p className="page-desc">{description}</p>}</div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Panel({ children, className = '', pad = false, interactive = false }: { children: ReactNode; className?: string; pad?: boolean; interactive?: boolean }) {
  return <section className={`panel ${pad ? 'panel-pad' : ''} ${interactive ? 'panel-interactive' : ''} ${className}`}>{children}</section>;
}
export function PanelHead({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return <div className="panel-head"><div><h2 className="panel-title">{title}</h2>{sub && <p className="panel-sub mt-0.5">{sub}</p>}</div>{action}</div>;
}

export function StatCard({ label, value, hint, icon, primary = false, delay = 0 }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; primary?: boolean; delay?: number }) {
  return (
    <div className={`stat ${primary ? 'stat-primary' : ''}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between gap-3">
        <p className="stat-label">{label}</p>
        {icon && <span className="stat-icon" aria-hidden>{icon}</span>}
      </div>
      <p className="stat-value">{value}</p>
      {hint && <p className="stat-hint">{hint}</p>}
    </div>
  );
}

export type Tone = 'neutral' | 'success' | 'warn' | 'danger' | 'info' | 'brand' | 'dark';
export function Badge({ tone = 'neutral', plain = false, children }: { tone?: Tone; plain?: boolean; children: ReactNode }) {
  return <span className={`badge ${tone === 'neutral' ? '' : `badge-${tone}`} ${plain ? 'badge-plain' : ''}`}>{children}</span>;
}

/** One colour per status, so Paid, Cancelled and Delivered stop looking the same. */
const ORDER_TONE: Record<string, Tone> = { pending_payment: 'warn', paid: 'success', processing: 'info', shipped: 'info', delivered: 'success', cancelled: 'danger', refunded: 'neutral', expired: 'neutral' };
const ENQUIRY_TONE: Record<string, Tone> = { new: 'brand', contacted: 'info', quoted: 'warn', won: 'success', lost: 'neutral' };
export function StatusBadge({ status, kind = 'order' }: { status: string; kind?: 'order' | 'enquiry' }) {
  if (kind === 'enquiry') return <Badge tone={ENQUIRY_TONE[status] ?? 'neutral'}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
  return <Badge tone={ORDER_TONE[status] ?? 'neutral'}>{STATUS_LABEL[status] ?? status}</Badge>;
}

export function SearchField({ value, onChange, placeholder = 'Search', label }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  return (
    <div className="search">
      <Search size={16} aria-hidden />
      <input className="field" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label ?? placeholder} />
      {value && <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-ink-500 transition-colors hover:bg-cement-100 hover:text-ink"><X size={14} /></button>}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.count !== undefined && <span className="seg-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden>{icon ?? <Inbox size={20} />}</span>
      <p className="empty-title">{title}</p>
      {children && <p className="empty-text">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Loading placeholder shaped like a table, so the page does not jump when the data arrives. */
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-px p-4" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skel h-11" style={{ opacity: 1 - i * 0.12 }} />)}
    </div>
  );
}

/** Save / error message with an icon. Errors are recognised by their wording, so existing messages keep working. */
export function Feedback({ msg }: { msg: string }) {
  if (!msg) return <span role="status" aria-live="polite" />;
  const bad = /fail|could not|denied|error|not enough|invalid|refused|unable|no email/i.test(msg);
  return (
    <span role={bad ? 'alert' : 'status'} aria-live="polite" className={`feedback ${bad ? 'feedback-err' : 'feedback-ok'}`} key={msg}>
      {bad ? <CircleAlert size={15} aria-hidden /> : <CircleCheck size={15} aria-hidden />}{msg.replace(/\s*✓\s*$/, '')}
    </span>
  );
}
