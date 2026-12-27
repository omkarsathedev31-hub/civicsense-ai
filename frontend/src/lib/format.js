export const STATUS = {
  SUBMITTED: { label: 'Submitted', tone: 'info' }, UNDER_REVIEW: { label: 'Under review', tone: 'info' }, ASSIGNED: { label: 'Assigned', tone: 'warn' },
  IN_PROGRESS: { label: 'In progress', tone: 'warn' }, RESOLVED: { label: 'Resolved', tone: 'ok' }, REOPENED: { label: 'Reopened', tone: 'danger' }, REJECTED: { label: 'Rejected', tone: 'neutral' },
};
export const PRIORITY = {
  CRITICAL: { label: 'Critical', tone: 'danger', colour: '#b3261e', letter: 'C' }, HIGH: { label: 'High', tone: 'warn', colour: '#b85c00', letter: 'H' },
  MEDIUM: { label: 'Medium', tone: 'info', colour: '#1f4f8f', letter: 'M' }, LOW: { label: 'Low', tone: 'neutral', colour: '#52635d', letter: 'L' },
};
export const PLACE = { MAIN_ROAD: 'Main road', SCHOOL_HOSPITAL: 'Near a school or hospital', MARKET: 'Market area', RESIDENTIAL: 'Residential area', OTHER: 'Other place' };
export const LANGUAGE = { en: 'English', hi: 'Hindi', mr: 'Marathi' };
export const ROLE = { CITIZEN: 'Citizen', OFFICER: 'Department officer', ADMIN: 'Administrator' };

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const date = (v) => (v ? dateFormat.format(new Date(v)) : '–');
export const dateTime = (v) => (v ? timeFormat.format(new Date(v)) : '–');

/** 5 h, 3.2 days, or "No data yet" when there is nothing to average. */
export function duration(hours) {
  if (hours == null) return 'No data yet';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  return hours < 48 ? `${Math.round(hours * 10) / 10} h` : `${Math.round((hours / 24) * 10) / 10} days`;
}
export const percent = (v) => (v == null ? 'No data yet' : `${Math.round(v)}%`);

/** Plain words for a deadline: "2 days left" or "3 h overdue". */
export function deadline(dueAt, now = Date.now()) {
  const hours = (new Date(dueAt) - now) / 3600_000;
  return hours >= 0 ? `${duration(hours)} left` : `${duration(-hours)} overdue`;
}
export function ago(v, now = Date.now()) {
  const hours = (now - new Date(v)) / 3600_000;
  return hours < 1 / 60 ? 'just now' : `${duration(hours)} ago`;
}
/** The after-repair method string from the AI service, in plain words. */
export const aiMethod = (m) => (m ?? '').split(' + ').filter(Boolean).map((part) => {
  if (part.startsWith('gemini:')) return `Gemini (${part.slice(7)})`;
  if (part === 'fallback:multilingual-keyword-rules') return 'built-in keyword rules (fallback, not a trained model)';
  if (part.startsWith('model:clip')) return 'CLIP image model (zero-shot)';
  return part.startsWith('fallback:') ? 'photo quality check only (no image model installed)' : part;
}).join('; ');
