import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const SERIES = { created: '#008A73', resolved: '#D9730D' };
const axis = { stroke: '#dbe3df', tick: { fill: '#52635d', fontSize: 12 }, tickLine: false };
const tooltip = { contentStyle: { borderRadius: 8, border: '1px solid #dbe3df', fontSize: 13 }, labelStyle: { fontWeight: 700, color: '#14231f' }, itemStyle: { color: '#14231f' } };
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const shortDay = (d) => day.format(new Date(d));

/** Every chart can be switched to a table, so no value depends on sight or a mouse. */
function WithTable({ columns, rows, label, children }) {
  const [table, setTable] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setTable(!table)} aria-pressed={table} className="mb-2 text-xs font-semibold text-brand underline">{table ? 'Show chart' : 'Show as table'}</button>
      {table ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{label}</caption>
            <thead><tr>{columns.map((c) => <th key={c} scope="col" className="border-b border-line py-1.5 pr-3 text-left font-semibold">{c}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((v, i) => <td key={columns[i]} className="border-b border-line py-1.5 pr-3 tabular-nums">{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <div role="img" aria-label={`${label}. Use "Show as table" for the values.`}>{children}</div>}
    </div>
  );
}

export function TrendChart({ items }) {
  return (
    <WithTable label="Complaints received and resolved per day" columns={['Date', 'Received', 'Resolved']} rows={items.map((i) => [i.date, i.created, i.resolved])}>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={items} margin={{ left: -18, right: 12, top: 6 }}>
          <CartesianGrid vertical={false} stroke="#e8eeeb" />
          <XAxis dataKey="date" tickFormatter={shortDay} minTickGap={28} {...axis} />
          <YAxis allowDecimals={false} {...axis} axisLine={false} />
          <Tooltip labelFormatter={shortDay} {...tooltip} />
          <Legend iconType="plainline" formatter={(v) => <span style={{ color: '#14231f', fontSize: 13 }}>{v}</span>} />
          <Line name="Received" dataKey="created" stroke={SERIES.created} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
          <Line name="Resolved" dataKey="resolved" stroke={SERIES.resolved} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </WithTable>
  );
}

/** One measure, one colour. rows: [{ name, value }] */
export function BarList({ rows, measure }) {
  return (
    <WithTable label={measure} columns={['Name', measure]} rows={rows.map((r) => [r.name, r.value])}>
      <ResponsiveContainer width="100%" height={Math.max(120, rows.length * 42 + 10)}>
        <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 36 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={150} {...axis} axisLine={false} />
          <Tooltip cursor={{ fill: '#f3f6f5' }} {...tooltip} />
          <Bar name={measure} dataKey="value" fill={SERIES.created} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey="value" position="right" fill="#14231f" fontSize={12} fontWeight={600} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </WithTable>
  );
}
