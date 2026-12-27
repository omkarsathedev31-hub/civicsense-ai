import { Router } from 'express';
import { z } from 'zod';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { complaintCode, OPEN_STATUSES } from '../lib/scoring.js';
import { allow, authenticate } from '../middleware/auth.js';
import { paged, pageSchema, phoneSchema, uuidParam, validate } from '../middleware/validate.js';
import { audit } from '../services/audit.js';
import { findVisible, listInclude, toListItem } from '../services/complaints.js';
import { notify } from '../services/notify.js';

export const assignmentsRouter = Router();
assignmentsRouter.use(authenticate, allow('OFFICER', 'ADMIN'));

assignmentsRouter.post('/', validate(z.strictObject({
  complaintId: z.uuid(), officerId: z.uuid('Choose an officer'), fieldWorkerId: z.uuid().nullable().optional(), note: z.string().trim().max(1000).optional(),
})), async (req, res) => {
  const { complaintId, officerId, fieldWorkerId, note } = req.valid.body;
  const c = await findVisible(req.user, complaintId);
  if (!OPEN_STATUSES.includes(c.status)) throw conflict('Only open complaints can be assigned');
  const officer = await prisma.user.findFirst({ where: { id: officerId, role: 'OFFICER', isActive: true } });
  if (!officer?.departmentId) throw badRequest('Choose an active officer who belongs to a department');
  if (req.user.role === 'OFFICER' && officer.departmentId !== req.user.departmentId) throw forbidden('You can only assign officers of your own department');
  if (c.departmentId && officer.departmentId !== c.departmentId) throw conflict('This officer works in another department. Transfer the complaint first.');
  const worker = fieldWorkerId ? await prisma.fieldWorker.findFirst({ where: { id: fieldWorkerId, isActive: true, departmentId: officer.departmentId } }) : null;
  if (fieldWorkerId && !worker) throw badRequest("Choose an active field worker of the officer's department");
  const status = c.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'ASSIGNED';
  const text = `Assigned to ${officer.name}${worker ? `, field worker ${worker.name}` : ''}.`;
  const assignment = await prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({ where: { id: c.id, status: c.status }, data: { status, departmentId: officer.departmentId } });
    if (!count) throw conflict('Someone else has just updated this complaint. Reload the page and try again.');
    await tx.complaintAssignment.updateMany({ where: { complaintId: c.id, isActive: true }, data: { isActive: false, endedAt: new Date() } });
    const row = await tx.complaintAssignment.create({ data: { complaintId: c.id, officerId, fieldWorkerId: worker?.id, note, assignedById: req.user.id } });
    await tx.complaintStatusHistory.create({
      data: { complaintId: c.id, fromStatus: c.status, toStatus: status, changedById: req.user.id, note: note ? `${text} ${note}` : text },
    });
    const code = complaintCode(c.number);
    if (officerId !== req.user.id) await notify([officerId], { complaintId: c.id, title: `Complaint ${code} assigned to you`, message: c.title }, tx);
    if (status !== c.status) await notify([c.citizenId], { complaintId: c.id, title: `Complaint ${code}: assigned`, message: 'An officer has been assigned to your complaint.' }, tx);
    await audit(req, 'COMPLAINT_ASSIGNED', 'Complaint', c.id, { officerId, fieldWorkerId: worker?.id ?? null }, tx);
    return row;
  });
  res.status(201).json({ assignment });
});

assignmentsRouter.get('/my', validate(z.object(pageSchema), 'query'), async (req, res) => {
  const { page, limit } = req.valid.query;
  const where = { officerId: req.user.id, isActive: true };
  const [rows, total] = await Promise.all([
    prisma.complaintAssignment.findMany({
      where, include: { complaint: { include: listInclude }, fieldWorker: { select: { id: true, name: true, phone: true } } },
      orderBy: { complaint: { dueAt: 'asc' } }, skip: (page - 1) * limit, take: limit,
    }),
    prisma.complaintAssignment.count({ where }),
  ]);
  res.json(paged(rows.map((a) => ({ id: a.id, note: a.note, createdAt: a.createdAt, fieldWorker: a.fieldWorker, complaint: toListItem(a.complaint) })), total, req.valid.query));
});

/** People who can receive work in one department. */
assignmentsRouter.get('/candidates', validate(z.object({ departmentId: z.uuid().optional() }), 'query'), async (req, res) => {
  const departmentId = req.user.role === 'ADMIN' ? req.valid.query.departmentId : req.user.departmentId;
  if (req.user.role === 'OFFICER' && !departmentId) return res.json({ officers: [], fieldWorkers: [] });
  const where = { isActive: true, ...(departmentId && { departmentId }) };
  const [officers, fieldWorkers] = await Promise.all([
    prisma.user.findMany({ where: { ...where, role: 'OFFICER', departmentId: departmentId ?? { not: null } }, select: { id: true, name: true, departmentId: true }, orderBy: { name: 'asc' } }),
    prisma.fieldWorker.findMany({ where, select: { id: true, name: true, skill: true, departmentId: true }, orderBy: { name: 'asc' } }),
  ]);
  res.json({ officers, fieldWorkers });
});

export const fieldWorkersRouter = Router();
fieldWorkersRouter.use(authenticate, allow('OFFICER', 'ADMIN'));
fieldWorkersRouter.param('id', uuidParam);
const workerFields = {
  name: z.string().trim().min(2, 'Enter the name').max(100), phone: phoneSchema, skill: z.string().trim().max(100).nullable().optional(),
};

fieldWorkersRouter.get('/', async (req, res) => {
  if (req.user.role === 'OFFICER' && !req.user.departmentId) return res.json({ items: [] });
  const rows = await prisma.fieldWorker.findMany({
    where: req.user.role === 'OFFICER' ? { departmentId: req.user.departmentId } : {},
    include: { department: { select: { id: true, name: true } }, _count: { select: { assignments: { where: { isActive: true } } } } },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  });
  res.json({ items: rows.map(({ _count, ...w }) => ({ ...w, activeJobs: _count.assignments })) });
});

fieldWorkersRouter.post('/', validate(z.strictObject({ ...workerFields, departmentId: z.uuid().optional() })), async (req, res) => {
  const departmentId = req.user.role === 'OFFICER' ? req.user.departmentId : req.valid.body.departmentId;
  if (!departmentId || !(await prisma.department.findUnique({ where: { id: departmentId } }))) throw badRequest('Choose a department');
  const worker = await prisma.fieldWorker.create({ data: { ...req.valid.body, departmentId } });
  await audit(req, 'FIELD_WORKER_CREATED', 'FieldWorker', worker.id);
  res.status(201).json({ worker });
});

fieldWorkersRouter.patch('/:id', validate(z.strictObject({
  name: workerFields.name.optional(), phone: phoneSchema.optional(), skill: workerFields.skill, isActive: z.boolean().optional(),
})), async (req, res) => {
  const worker = await prisma.fieldWorker.findUnique({ where: { id: req.params.id } });
  if (!worker || (req.user.role === 'OFFICER' && worker.departmentId !== req.user.departmentId)) throw notFound('Field worker');
  const updated = await prisma.fieldWorker.update({ where: { id: worker.id }, data: req.valid.body });
  await audit(req, 'FIELD_WORKER_UPDATED', 'FieldWorker', worker.id, req.valid.body);
  res.json({ worker: updated });
});
