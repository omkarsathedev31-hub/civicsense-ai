import { AlertTriangle, Images, Layers, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ago, date, deadline, duration, PRIORITY, STATUS } from '../lib/format.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { Loadable, Pagination, PriorityBadge, Select, StatusBadge } from './ui.jsx';

export const Deadline = ({ item }) => {
  if (item.status === 'RESOLVED') return <span className="text-muted">Finished {date(item.resolvedAt)}</span>;
  if (item.status === 'REJECTED') return <span className="text-muted">–</span>;
  return item.overdue ? <span className="inline-flex items-center gap-1 font-semibold text-danger"><AlertTriangle size={14} aria-hidden />{deadline(item.dueAt)}</span> : <span>{deadline(item.dueAt)}</span>;
};

/** A table on wide screens, cards on phones. */
export function ComplaintList({ items, base, staff }) {
  return (
    <>
      <div className="hidden relative overflow-x-auto md:block">
        <table className="w-full min-w-[46rem]">
          <thead className="border-y border-line bg-page"><tr>{['Complaint', 'Category', 'Status', 'Priority', 'Deadline', staff ? 'Officer' : 'Reported'].map((h) => <th key={h} scope="col" className="table-head">{h}</th>)}</tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0 hover:bg-page">
                <td className="cell max-w-72">
                  <Link to={`${base}/${c.id}`} className="link line-clamp-2">{c.title}</Link>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">{c.code}{c.grouped && <span className="inline-flex items-center gap-1"><Layers size={12} aria-hidden />Similar reports</span>}{c.imageCount > 0 && <span className="inline-flex items-center gap-1"><Images size={12} aria-hidden />{c.imageCount}<span className="sr-only"> photos</span></span>}</span>
                </td>
                <td className="cell">{c.category.name}</td>
                <td className="cell"><StatusBadge status={c.status} /></td>
                <td className="cell"><PriorityBadge priority={c.priority} /><span className="mt-1 block text-xs text-muted">Impact {Math.round(c.impactScore)}</span></td>
                <td className="cell whitespace-nowrap"><Deadline item={c} /></td>
                <td className="cell whitespace-nowrap">{staff ? c.officer?.name ?? <span className="text-muted">Not assigned</span> : ago(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line border-t border-line md:hidden">
        {items.map((c) => (
          <li key={c.id} className="p-4">
            <Link to={`${base}/${c.id}`} className="link">{c.title}</Link>
            <p className="mt-0.5 text-xs text-muted">{c.code}, {c.category.name}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><StatusBadge status={c.status} /><PriorityBadge priority={c.priority} /><Deadline item={c} /></div>
          </li>
        ))}
      </ul>
    </>
  );
}

const SORTS = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['deadline', 'Nearest deadline'], ['priority', 'Highest priority'], ['impact', 'Highest impact']];

/** Search, filters, sorting and pages; everything is done by the backend. */
export function ComplaintBrowser({ url = '/complaints', base, staff, initial = {}, extra, empty = 'No complaints match these filters.' }) {
  const [f, setF] = useState({ search: '', status: '', priority: '', category: '', sort: 'newest', ...initial });
  const [page, setPage] = useState(1);
  const search = useDebounced(f.search);
  const categories = useApi('/public/categories');
  const query = useApi(url, { ...f, search, page, limit: 15 });
  const set = (key) => (e) => { setF({ ...f, [key]: e.target.value }); setPage(1); };
  const filter = (key, label, options, placeholder) => <Select aria-label={label} className="field !w-auto" options={options} placeholder={placeholder} value={f[key] ?? ''} onChange={set(key)} />;
  return (
    <section className="card">
      <div className="flex flex-wrap gap-2 p-4">
        <div className="relative min-w-52 flex-1"><Search size={16} aria-hidden className="absolute left-3 top-3 text-muted" /><input type="search" aria-label="Search complaints" placeholder="Search title, address or CS number" className="field pl-9" value={f.search} onChange={set('search')} maxLength={100} /></div>
        {filter('status', 'Status', [['OPEN', 'All open'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])], 'Any status')}
        {filter('priority', 'Priority', Object.entries(PRIORITY).map(([k, v]) => [k, v.label]), 'Any priority')}
        {filter('category', 'Category', (categories.data?.items ?? []).map((c) => [c.code, c.name]), 'Any category')}
        {extra?.({ f, set })}
        {filter('sort', 'Sort by', SORTS)}
      </div>
      <Loadable query={query} empty={empty}>{(d) => <><ComplaintList items={d.items} base={base} staff={staff} /><Pagination pagination={d.pagination} onPage={setPage} /></>}</Loadable>
    </section>
  );
}

/** The six headline numbers. Every value comes from GET /api/analytics/overview. */
export function Metrics({ data }) {
  const tiles = [
    ['Total complaints', data.total], ['Pending', data.pending, 'Waiting for work to start'], ['In progress', data.inProgress], ['Resolved', data.resolved],
    ['Critical and open', data.critical, null, data.critical > 0], ['Average resolution time', duration(data.avgResolutionHours), data.overdue ? `${data.overdue} overdue now` : null],
  ];
  return (
    <dl className="card grid grid-cols-2 divide-line max-lg:[&>div]:border-b max-lg:[&>div]:border-line sm:grid-cols-3 lg:grid-cols-6 lg:divide-x">
      {tiles.map(([label, value, note, alert]) => (
        <div key={label} className="flex flex-col p-4">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className={`mt-1 font-bold leading-tight ${typeof value === 'number' ? 'text-3xl' : 'text-xl'} ${alert ? 'text-danger' : ''}`}>{value}{note && <span className="mt-1 block text-xs font-normal text-muted">{note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
