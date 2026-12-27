import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { badRequest, conflict } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { OPEN_STATUSES } from '../lib/scoring.js';
import { allow, authenticate } from '../middleware/auth.js';
import { emailSchema, paged, pageSchema, passwordSchema, phoneSchema, uuidParam, validate } from '../middleware/validate.js';
import { ai } from '../services/ai.js';
import { audit } from '../services/audit.js';
import { publicUser } from './auth.js';

export const adminRouter = Router();
adminRouter.use(authenticate, allow('ADMIN'));
adminRouter.param('id', uuidParam);

/* ---------- Users ---------- */
const ROLES = ['CITIZEN', 'OFFICER', 'ADMIN'];
const name = z.string().trim().min(2, 'Enter the full name').max(100);

adminRouter.get('/users', validate(z.object({
  ...pageSchema, search: z.string().trim().max(100).optional(), role: z.enum(ROLES).optional(), active: z.enum(['true', 'false']).optional(),
}), 'query'), async (req, res) => {
  const { page, limit, search, role, active } = req.valid.query;
  const contains = { contains: search, mode: 'insensitive' };
  const where = { ...(role && { role }), ...(active && { isActive: active === 'true' }), ...(search && { OR: [{ name: contains }, { email: contains }] }) };
  const [rows, total] = await Promise.all([
    prisma.user.findMany({ where, include: { department: true, _count: { select: { complaints: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.user.count({ where }),
  ]);
  res.json(paged(rows.map((u) => ({ ...publicUser(u), complaintCount: u._count.complaints })), total, req.valid.query));
});

async function checkDepartment(role, departmentId) {
  if (role !== 'OFFICER') return null;
  const found = departmentId && (await prisma.department.findFirst({ where: { id: departmentId, isActive: true } }));
  if (!found) throw badRequest('Choose a department for the officer', [{ field: 'departmentId', message: 'Choose a department' }]);
  return departmentId;
}

adminRouter.post('/users', validate(z.strictObject({
  name, email: emailSchema, password: passwordSchema, phone: phoneSchema.optional(), role: z.enum(ROLES), departmentId: z.uuid().nullable().optional(),
})), async (req, res) => {
  const { password, departmentId, ...data } = req.valid.body;
  const user = await prisma.user.create({
    data: { ...data, departmentId: await checkDepartment(data.role, departmentId), passwordHash: await bcrypt.hash(password, 12) }, include: { department: true },
  });
  await audit(req, 'USER_CREATED', 'User', user.id, { role: user.role });
  res.status(201).json({ user: publicUser(user) });
});

adminRouter.patch('/users/:id', validate(z.strictObject({
  name: name.optional(), phone: phoneSchema.nullable().optional(), role: z.enum(ROLES).optional(), departmentId: z.uuid().nullable().optional(),
  isActive: z.boolean().optional(), password: passwordSchema.optional(),
})), async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.params.id } });
  const { password, ...data } = req.valid.body;
  if (user.id === req.user.id && (data.isActive === false || (data.role && data.role !== 'ADMIN'))) {
    throw conflict('You cannot deactivate or demote your own account');
  }
  const role = data.role ?? user.role;
  if (data.role || data.departmentId !== undefined) data.departmentId = await checkDepartment(role, data.departmentId ?? user.departmentId);
  const leaves = user.role === 'OFFICER' && (role !== 'OFFICER' || data.isActive === false || (data.departmentId && data.departmentId !== user.departmentId));
  if (leaves && (await prisma.complaintAssignment.count({ where: { officerId: user.id, isActive: true } }))) {
    throw conflict('This officer still has active assignments. Reassign them first.');
  }
  if (password) Object.assign(data, { passwordHash: await bcrypt.hash(password, 12), tokenVersion: { increment: 1 } });
  const updated = await prisma.user.update({ where: { id: user.id }, data, include: { department: true } });
  await audit(req, 'USER_UPDATED', 'User', user.id, { fields: Object.keys(req.valid.body) });
  res.json({ user: publicUser(updated) });
});

/* ---------- Departments ---------- */
const departmentFields = {
  code: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{1,30}$/, 'Use letters, numbers and underscores'), name: z.string().trim().min(3).max(100),
  description: z.string().trim().max(500).nullable().optional(), email: emailSchema.nullable().optional(), serviceLat: z.number().min(-90).max(90).nullable().optional(),
  serviceLng: z.number().min(-180).max(180).nullable().optional(), serviceKm: z.number().positive().max(200).nullable().optional(), categoryIds: z.array(z.uuid()).max(100).optional(),
};
const wholeArea = (b) => new Set([b.serviceLat, b.serviceLng, b.serviceKm].map((v) => v == null)).size === 1;
const areaMessage = 'Fill in latitude, longitude and radius together, or leave all three empty';
const withCategories = { categories: { select: { id: true, code: true, name: true } }, _count: { select: { users: true, complaints: true, fieldWorkers: true } } };

adminRouter.get('/departments', async (_req, res) => res.json({ items: await prisma.department.findMany({ include: withCategories, orderBy: { name: 'asc' } }) }));

adminRouter.post('/departments', validate(z.strictObject(departmentFields).refine(wholeArea, areaMessage)), async (req, res) => {
  const { categoryIds = [], ...data } = req.valid.body;
  const department = await prisma.department.create({ data: { ...data, categories: { connect: categoryIds.map((id) => ({ id })) } }, include: withCategories });
  await audit(req, 'DEPARTMENT_CREATED', 'Department', department.id);
  res.status(201).json({ department });
});

adminRouter.patch('/departments/:id', validate(z.strictObject({
  ...departmentFields, code: z.undefined().optional(), name: departmentFields.name.optional(), isActive: z.boolean().optional(),
}).refine(wholeArea, areaMessage)), async (req, res) => {
  const { categoryIds, ...data } = req.valid.body;
  if (data.isActive === false) {
    const open = await prisma.complaint.count({ where: { departmentId: req.params.id, status: { notIn: ['RESOLVED', 'REJECTED'] } } });
    if (open) throw conflict(`This department still has ${open} open complaint(s). Transfer or finish them first.`);
  }
  const department = await prisma.department.update({
    where: { id: req.params.id }, data: { ...data, ...(categoryIds && { categories: { set: categoryIds.map((id) => ({ id })) } }) }, include: withCategories,
  });
  await audit(req, 'DEPARTMENT_UPDATED', 'Department', department.id, req.valid.body);
  res.json({ department });
});

/* ---------- Categories and SLA ---------- */
const categoryFields = { name: z.string().trim().min(3).max(100), baseSeverity: z.number().min(0).max(1) };
adminRouter.get('/categories', async (_req, res) => res.json({ items: await prisma.category.findMany({ include: { _count: { select: { complaints: true } } }, orderBy: { name: 'asc' } }) }));
adminRouter.post('/categories', validate(z.strictObject({ code: departmentFields.code, ...categoryFields })), async (req, res) => {
  const category = await prisma.category.create({ data: req.valid.body });
  await audit(req, 'CATEGORY_CREATED', 'Category', category.id);
  res.status(201).json({ category });
});
adminRouter.patch('/categories/:id', validate(z.strictObject({ name: categoryFields.name.optional(), baseSeverity: categoryFields.baseSeverity.optional(), isActive: z.boolean().optional() })),
  async (req, res) => {
    const category = await prisma.category.update({ where: { id: req.params.id }, data: req.valid.body });
    await audit(req, 'CATEGORY_UPDATED', 'Category', category.id, req.valid.body);
    res.json({ category });
  });

adminRouter.get('/sla-policies', async (_req, res) => res.json({ items: await prisma.slaPolicy.findMany({ orderBy: { hours: 'asc' } }) }));
const hours = z.number().int().min(1).max(8760);
adminRouter.put('/sla-policies', validate(z.strictObject({ CRITICAL: hours, HIGH: hours, MEDIUM: hours, LOW: hours })
  .refine((b) => b.CRITICAL <= b.HIGH && b.HIGH <= b.MEDIUM && b.MEDIUM <= b.LOW, 'A higher priority must not have a longer deadline')), async (req, res) => {
  await prisma.$transaction(Object.entries(req.valid.body).map(([priority, h]) => prisma.slaPolicy.update({ where: { priority }, data: { hours: h } })));
  await audit(req, 'SLA_POLICY_UPDATED', 'SlaPolicy', null, req.valid.body);
  res.json({ items: await prisma.slaPolicy.findMany({ orderBy: { hours: 'asc' } }) });
});

/* ---------- Oversight ---------- */
adminRouter.get('/audit-logs', validate(z.object({ ...pageSchema, action: z.string().max(60).optional(), entityId: z.uuid().optional() }), 'query'), async (req, res) => {
  const { page, limit, action, entityId } = req.valid.query;
  const where = { ...(action && { action }), ...(entityId && { entityId }) };
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ where, include: { actor: { select: { name: true, role: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.auditLog.count({ where }),
  ]);
  res.json(paged(items, total, req.valid.query));
});

adminRouter.get('/system', async (_req, res) => {
  const [aiHealth, pendingAnalysis] = await Promise.all([ai.health(), prisma.complaint.count({ where: { aiStatus: 'PENDING', status: { in: OPEN_STATUSES } } })]);
  res.json({ ai: aiHealth, pendingAnalysis });
});

adminRouter.get('/contact-messages', validate(z.object(pageSchema), 'query'), async (req, res) => {
  const { page, limit } = req.valid.query;
  const [items, total] = await Promise.all([
    prisma.contactMessage.findMany({ orderBy: [{ handledAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'desc' }], skip: (page - 1) * limit, take: limit }), prisma.contactMessage.count(),
  ]);
  res.json(paged(items, total, req.valid.query));
});
adminRouter.patch('/contact-messages/:id/handled', async (req, res) => {
  const message = await prisma.contactMessage.update({ where: { id: req.params.id }, data: { handledAt: new Date() } });
  await audit(req, 'CONTACT_HANDLED', 'ContactMessage', message.id);
  res.json({ message });
});
