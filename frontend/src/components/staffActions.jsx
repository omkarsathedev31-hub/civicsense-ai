import { useState } from 'react';
import { api } from '../lib/api.js';
import { PRIORITY, STATUS } from '../lib/format.js';
import { useAction, useApi } from '../lib/hooks.js';
import { Button, Field, Loadable, Modal, Notice, Select } from './ui.jsx';

const Actions = ({ busy, error, onClose, label, disabled, variant }) => (
  <>{error && <Notice tone="danger">{error.message}</Notice>}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy} disabled={disabled} variant={variant}>{label}</Button></div></>
);

export function AssignDialog({ complaint, onClose, onDone }) {
  const people = useApi('/assignments/candidates', { departmentId: complaint.department?.id });
  const [form, setForm] = useState({ officerId: complaint.officer?.id ?? '', fieldWorkerId: '', note: '' });
  const { busy, error, run } = useAction();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => api.post('/assignments', { complaintId: complaint.id, officerId: form.officerId, fieldWorkerId: form.fieldWorkerId || null, note: form.note || undefined }))) onDone();
  };
  return (
    <Modal title="Assign the work" onClose={onClose}>
      <Loadable query={people}>
        {(d) => {
          const department = d.officers.find((o) => o.id === form.officerId)?.departmentId;
          return (
            <form onSubmit={submit} className="space-y-5">
              {!d.officers.length && <Notice tone="warn">This department has no active officer. An administrator can add one under Users.</Notice>}
              <Field label="Responsible officer">{(p) => <Select {...p} placeholder="Choose an officer" options={d.officers.map((o) => [o.id, o.name])} value={form.officerId} onChange={set('officerId')} />}</Field>
              <Field label="Field worker" required={false}>{(p) => <Select {...p} placeholder="No field worker yet" options={d.fieldWorkers.filter((w) => !department || w.departmentId === department).map((w) => [w.id, w.skill ? `${w.name} (${w.skill})` : w.name])} value={form.fieldWorkerId} onChange={set('fieldWorkerId')} />}</Field>
              <Field label="Instructions" required={false} hint="The citizen can read this in the history">{(p) => <textarea {...p} rows={3} maxLength={1000} value={form.note} onChange={set('note')} />}</Field>
              <Actions busy={busy} error={error} onClose={onClose} label="Assign" disabled={!form.officerId} />
            </form>
          );
        }}
      </Loadable>
    </Modal>
  );
}

export function TransferDialog({ complaint, onClose, onDone }) {
  const query = useApi(`/complaints/${complaint.id}/recommended-departments`);
  const [departmentId, setDepartmentId] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const submit = async (e) => { e.preventDefault(); const r = await run(() => api.patch(`/complaints/${complaint.id}`, { departmentId, note })); if (r) onDone(r.data); };
  return (
    <Modal title="Transfer to another department" onClose={onClose}>
      <Loadable query={query}>
        {(d) => (
          <form onSubmit={submit} className="space-y-5">
            <div className="rounded-lg bg-page p-3 text-sm"><h3 className="font-semibold">Recommended for this category and location</h3>{d.recommended.length ? <ul className="mt-1 list-disc space-y-1 pl-5">{d.recommended.map((r) => <li key={r.id}><strong>{r.name}</strong>{r.id === d.currentId && ' (current)'}. {r.reason}.</li>)}</ul> : <p className="text-muted">No department handles this category yet.</p>}</div>
            <Field label="New department">{(p) => <Select {...p} placeholder="Choose a department" options={d.all.filter((x) => x.id !== d.currentId).map((x) => [x.id, x.name])} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} />}</Field>
            <Field label="Reason" error={error?.fields.note}>{(p) => <textarea {...p} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
            <Actions busy={busy} error={error} onClose={onClose} label="Transfer" disabled={!departmentId || !note.trim()} />
          </form>
        )}
      </Loadable>
    </Modal>
  );
}

const VERB = { UNDER_REVIEW: 'Move to review', IN_PROGRESS: 'Start work', REJECTED: 'Reject', REOPENED: 'Reopen' };
export const verb = (status) => VERB[status] ?? STATUS[status].label;

export function StatusDialog({ complaint, status, onClose, onDone }) {
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const needsNote = ['REJECTED', 'REOPENED'].includes(status);
  const submit = async (e) => { e.preventDefault(); if (await run(() => api.patch(`/complaints/${complaint.id}`, { status, note: note || undefined }))) onDone(); };
  return (
    <Modal title={`${verb(status)}: ${complaint.code}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <Field label={needsNote ? 'Reason' : 'Note'} required={needsNote} hint="The citizen can read this in the history" error={error?.fields.note}>{(p) => <textarea {...p} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        <Actions busy={busy} error={error} onClose={onClose} label={verb(status)} variant={status === 'REJECTED' ? 'danger' : 'primary'} disabled={needsNote && !note.trim()} />
      </form>
    </Modal>
  );
}

export function CorrectDialog({ complaint, onClose, onDone }) {
  const categories = useApi('/public/categories');
  const [form, setForm] = useState({ priority: complaint.priority, categoryCode: complaint.category.code });
  const { busy, error, run } = useAction();
  const change = { ...(form.priority !== complaint.priority && { priority: form.priority }), ...(form.categoryCode !== complaint.category.code && { categoryCode: form.categoryCode }) };
  const submit = async (e) => { e.preventDefault(); if (await run(() => api.patch(`/complaints/${complaint.id}`, change))) onDone(); };
  return (
    <Modal title="Correct category or priority" onClose={onClose}>
      <Loadable query={categories}>
        {(d) => (
          <form onSubmit={submit} className="space-y-5">
            <Field label="Category">{(p) => <Select {...p} options={d.items.map((c) => [c.code, c.name])} value={form.categoryCode} onChange={(e) => setForm({ ...form, categoryCode: e.target.value })} />}</Field>
            <Field label="Priority" hint="A priority set by hand is no longer changed by the AI. The deadline is recalculated.">{(p) => <Select {...p} options={Object.entries(PRIORITY).map(([k, v]) => [k, v.label])} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />}</Field>
            <Actions busy={busy} error={error} onClose={onClose} label="Save" disabled={!Object.keys(change).length} />
          </form>
        )}
      </Loadable>
    </Modal>
  );
}
