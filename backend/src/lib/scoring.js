/** Exposure by place type (0..1). A documented assumption, not measured footfall. */
export const PLACE_EXPOSURE = { SCHOOL_HOSPITAL: 1, MAIN_ROAD: 0.8, MARKET: 0.8, RESIDENTIAL: 0.5, OTHER: 0.3 };
const PLACE_LABEL = {
  SCHOOL_HOSPITAL: 'near a school or hospital', MAIN_ROAD: 'on a main road', MARKET: 'in a market area',
  RESIDENTIAL: 'in a residential area', OTHER: 'in another type of place',
};
export const IMPACT_WEIGHTS = { reports: 30, severity: 30, exposure: 25, time: 15 };

/** Community Impact Score (0..100) with the points of every factor. */
export function impactScore({ reporters, severity, placeType, hoursOpen }) {
  const days = hoursOpen / 24;
  const factors = [
    ['reports', Math.min(1, Math.log2(Math.max(1, reporters) + 1) / Math.log2(11)), `${reporters} independent citizen(s) reported this; full marks at 10`],
    ['severity', severity, `Issue severity ${Math.round(severity * 100)}%`],
    ['exposure', PLACE_EXPOSURE[placeType] ?? 0.3, `Estimated public exposure: ${PLACE_LABEL[placeType] ?? PLACE_LABEL.OTHER}`],
    ['time', Math.min(1, days / 30), `Unresolved for ${days.toFixed(1)} day(s); full marks at 30`],
  ].map(([factor, value, reason]) => ({
    factor, points: Math.round(value * IMPACT_WEIGHTS[factor] * 10) / 10, maxPoints: IMPACT_WEIGHTS[factor], reason,
  }));
  return { score: Math.round(factors.reduce((s, f) => s + f.points, 0) * 10) / 10, factors };
}

/** Allowed status changes. Assignment and citizen feedback use their own endpoints. */
export const TRANSITIONS = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['REJECTED'],
  ASSIGNED: ['IN_PROGRESS', 'UNDER_REVIEW', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED', 'UNDER_REVIEW'],
  RESOLVED: ['REOPENED'],
  REOPENED: ['UNDER_REVIEW', 'REJECTED'],
  REJECTED: ['UNDER_REVIEW'],
};
export const OPEN_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'];
export const PENDING_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'REOPENED'];
const RANK = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

/**
 * New SLA deadline after a priority change. Raising the priority gives the officer at most the new
 * allowance from now (never an instantly missed deadline); lowering it restarts from the SLA start.
 */
export function deadlineAfterPriorityChange({ oldPriority, newPriority, dueAt, slaStartAt, hours, now = new Date() }) {
  if (oldPriority === newPriority) return dueAt;
  const ms = hours * 3600_000;
  if (RANK[newPriority] > RANK[oldPriority]) return new Date(Math.min(+dueAt, +now + ms));
  return new Date(+slaStartAt + ms);
}

export const complaintCode = (number) => `CS-${String(number).padStart(6, '0')}`;
