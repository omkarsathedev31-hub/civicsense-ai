import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { prisma } from '../lib/prisma.js';
import { OPEN_STATUSES, PENDING_STATUSES } from '../lib/scoring.js';
import { allow, authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listInclude, toListItem, visibleTo } from '../services/complaints.js';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

const NIL = '00000000-0000-0000-0000-000000000000';
/** The SQL twin of visibleTo(): admins see everything, officers their department, citizens their own reports. */
const scopeSql = (u) => {
  if (u.role === 'ADMIN') return Prisma.sql`TRUE`;
  return u.role === 'OFFICER' ? Prisma.sql`c."departmentId" = ${u.departmentId ?? NIL}::uuid` : Prisma.sql`c."citizenId" = ${u.id}::uuid`;
};
const list = (values) => Prisma.join(values.map((v) => Prisma.sql`${v}::"ComplaintStatus"`));
const OPEN = list(OPEN_STATUSES);
const METRICS = Prisma.sql`
  COUNT(c.id)::int AS total,
  COUNT(c.id) FILTER (WHERE c.status IN (${list(PENDING_STATUSES)}))::int AS pending,
  COUNT(c.id) FILTER (WHERE c.status = 'IN_PROGRESS')::int AS "inProgress",
  COUNT(c.id) FILTER (WHERE c.status = 'RESOLVED')::int AS resolved,
  COUNT(c.id) FILTER (WHERE c.status = 'REJECTED')::int AS rejected,
  COUNT(c.id) FILTER (WHERE c.priority = 'CRITICAL' AND c.status IN (${OPEN}))::int AS critical,
  COUNT(c.id) FILTER (WHERE c.status IN (${OPEN}) AND c."dueAt" < (now() AT TIME ZONE 'UTC'))::int AS overdue,
  (AVG(EXTRACT(EPOCH FROM c."resolvedAt" - c."createdAt")) FILTER (WHERE c.status = 'RESOLVED') / 3600)::float AS "avgResolutionHours",
  (100.0 * COUNT(c.id) FILTER (WHERE c.status = 'RESOLVED' AND c."resolvedAt" <= c."dueAt")
    / NULLIF(COUNT(c.id) FILTER (WHERE c.status = 'RESOLVED'), 0))::float AS "slaCompliance"`;

analyticsRouter.get('/overview', async (req, res) => {
  const [m] = await prisma.$queryRaw`SELECT ${METRICS} FROM "Complaint" c WHERE ${scopeSql(req.user)}`;
  const byStatus = await prisma.complaint.groupBy({ by: ['status'], where: visibleTo(req.user), _count: true });
  const byPriority = await prisma.complaint.groupBy({ by: ['priority'], where: { AND: [visibleTo(req.user), { status: { in: OPEN_STATUSES } }] }, _count: true });
  res.json({
    ...m, byStatus: byStatus.map((r) => ({ status: r.status, count: r._count })), openByPriority: byPriority.map((r) => ({ priority: r.priority, count: r._count })),
  });
});

const staff = allow('OFFICER', 'ADMIN');

analyticsRouter.get('/categories', staff, async (req, res) => {
  res.json({
    items: await prisma.$queryRaw`
      SELECT k.code, k.name, ${METRICS} FROM "Category" k LEFT JOIN "Complaint" c ON c."categoryId" = k.id AND ${scopeSql(req.user)}
      GROUP BY k.id ORDER BY total DESC, k.name`,
  });
});

analyticsRouter.get('/departments', staff, async (req, res) => {
  const only = req.user.role === 'ADMIN' ? Prisma.sql`TRUE` : Prisma.sql`d.id = ${req.user.departmentId ?? NIL}::uuid`;
  res.json({
    items: await prisma.$queryRaw`
      SELECT d.id, d.code, d.name, d."isActive", ${METRICS},
        COALESCE(SUM(c."reopenCount"), 0)::int AS reopened,
        COUNT(c.id) FILTER (WHERE c."citizenConfirmedAt" IS NOT NULL)::int AS confirmed
      FROM "Department" d LEFT JOIN "Complaint" c ON c."departmentId" = d.id WHERE ${only} GROUP BY d.id ORDER BY total DESC, d.name`,
  });
});

analyticsRouter.get('/trends', staff, validate(z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }), 'query'), async (req, res) => {
  const { days } = req.valid.query;
  const tz = config.timezone;
  const items = await prisma.$queryRaw`
    WITH d AS (
      SELECT generate_series((now() AT TIME ZONE ${tz})::date - ${days - 1}::int, (now() AT TIME ZONE ${tz})::date, interval '1 day')::date AS day
    ), created AS (
      SELECT ((c."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz})::date AS day, COUNT(*)::int AS n FROM "Complaint" c WHERE ${scopeSql(req.user)} GROUP BY 1
    ), resolved AS (
      SELECT ((h."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz})::date AS day, COUNT(*)::int AS n
      FROM "ComplaintStatusHistory" h JOIN "Complaint" c ON c.id = h."complaintId"
      WHERE h."toStatus" = 'RESOLVED' AND h."fromStatus" IS DISTINCT FROM 'RESOLVED' AND ${scopeSql(req.user)} GROUP BY 1
    )
    SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COALESCE(created.n, 0) AS created, COALESCE(resolved.n, 0) AS resolved
    FROM d LEFT JOIN created USING (day) LEFT JOIN resolved USING (day) ORDER BY d.day`;
  res.json({ days, timezone: tz, items });
});

analyticsRouter.get('/sla', staff, async (req, res) => {
  const open = { AND: [visibleTo(req.user), { status: { in: OPEN_STATUSES } }] };
  const now = new Date();
  const soon = new Date(+now + 24 * 3600_000);
  const query = (dueAt) => prisma.complaint.findMany({ where: { ...open, dueAt }, include: listInclude, orderBy: { dueAt: 'asc' }, take: 50 });
  const [overdue, dueSoon, overdueCount, dueSoonCount, policies] = await Promise.all([
    query({ lt: now }), query({ gte: now, lte: soon }), prisma.complaint.count({ where: { ...open, dueAt: { lt: now } } }),
    prisma.complaint.count({ where: { ...open, dueAt: { gte: now, lte: soon } } }), prisma.slaPolicy.findMany({ orderBy: { hours: 'asc' } }),
  ]);
  res.json({ overdueCount, dueSoonCount, overdue: overdue.map(toListItem), dueSoon: dueSoon.map(toListItem), policies });
});
