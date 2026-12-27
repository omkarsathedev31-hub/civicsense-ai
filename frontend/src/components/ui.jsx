import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, LoaderCircle, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { PRIORITY, STATUS } from '../lib/format.js';

const TONES = {
  info: 'bg-info-soft text-info', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger', neutral: 'bg-[#e9eeec] text-[#3c4b46]',
};
export const Badge = ({ tone = 'neutral', children }) => <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
export const StatusBadge = ({ status }) => <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
export const PriorityBadge = ({ priority }) => (
  <Badge tone={PRIORITY[priority].tone}>{priority === 'CRITICAL' && <AlertTriangle size={12} aria-hidden />}{PRIORITY[priority].label}</Badge>
);

export function Button({ variant = 'primary', busy, icon: Icon, children, className = '', type = 'button', disabled, ...props }) {
  return (
    <button type={type} className={`btn btn-${variant} ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : Icon && <Icon size={16} aria-hidden />}
      {children}
    </button>
  );
}

/** Label, hint and error wired to the control for screen readers. children receives the props for the control. */
export function Field({ label, hint, error, required, children, className = '' }) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}{!required && required !== undefined && <span className="font-normal text-muted"> (optional)</span>}</label>
      {children({ id, 'aria-describedby': described, 'aria-invalid': error ? true : undefined, required: required || undefined, className: 'field' })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
export const Select = ({ options, placeholder, ...props }) => (
  <select {...props}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </select>
);

const ICONS = { danger: AlertTriangle, warn: AlertTriangle, ok: CheckCircle2, info: Info };
export function Notice({ tone = 'info', children, className = '' }) {
  const Icon = ICONS[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm ${TONES[tone]} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden /><div className="min-w-0">{children}</div>
    </div>
  );
}

/** One place for the loading, error and empty states of every data view. */
export function Loadable({ query, empty, isEmpty, children }) {
  if (query.error) {
    return (
      <Notice tone="danger">
        <p>{query.error.message}</p>
        <button type="button" onClick={query.reload} className="mt-1 font-semibold underline">Try again</button>
      </Notice>
    );
  }
  if (!query.data) {
    return <div role="status" className="grid min-h-32 place-items-center text-muted"><span className="flex items-center gap-2 text-sm"><LoaderCircle className="animate-spin" size={18} aria-hidden />Loading…</span></div>;
  }
  if (empty && (isEmpty ? isEmpty(query.data) : !query.data.items?.length)) return <div className="px-6 py-12 text-center text-sm text-muted">{empty}</div>;
  return <div aria-busy={query.loading} className={query.loading ? 'opacity-60 transition-opacity' : undefined}>{children(query.data)}</div>;
}

export const PageHeader = ({ title, description, actions }) => (
  <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0"><h1 className="text-2xl font-bold">{title}</h1>{description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
);

export const Card = ({ title, description, action, children, className = '', flush }) => (
  <section className={`card min-w-0 ${className}`}>
    {title && (
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4">
        <div><h2 className="font-bold">{title}</h2>{description && <p className="text-sm text-muted">{description}</p>}</div>{action}
      </div>
    )}
    <div className={flush ? 'pt-3' : 'p-5'}>{children}</div>
  </section>
);

export function Pagination({ pagination, onPage }) {
  const { page, pages, total } = pagination;
  if (pages < 2) return <p className="border-t border-line px-4 py-3 text-sm text-muted">{total} {total === 1 ? 'result' : 'results'}</p>;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
      <span className="text-muted">Page {page} of {pages}, {total} results</span>
      <span className="flex gap-2">
        <Button variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next<ChevronRight size={16} aria-hidden /></Button>
      </span>
    </nav>
  );
}

/** Uses the native dialog element: focus trap, Escape key and background blocking come from the browser. */
export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto max-h-[90vh] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-surface p-0 text-ink backdrop:bg-black/50">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id={titleId} className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 hover:bg-page"><X size={20} aria-hidden /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
