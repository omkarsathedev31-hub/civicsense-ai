import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors.js';

/** Validates one part of the request; the parsed result is placed in req.valid[part]. */
export const validate = (schema, part = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    throw badRequest('Please check the highlighted fields',
      result.error.issues.map((i) => ({ field: i.path.join('.') || i.keys?.join(', ') || '', message: i.message })));
  }
  req.valid = { ...req.valid, [part]: result.data };
  next();
};

/** Express param handler: a malformed id is simply "not found", never a database error. */
export const uuidParam = (_req, _res, next, value) => {
  if (!z.uuid().safeParse(value).success) throw notFound();
  next();
};

export const pageSchema = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
export const paged = (items, total, { page, limit }) => ({
  items, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
});
export const passwordSchema = z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters')
  .regex(/[a-z]/i, 'Include at least one letter').regex(/\d/, 'Include at least one number');
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(200));
export const phoneSchema = z.string().trim().regex(/^\+?[0-9 -]{7,18}$/, 'Enter a valid phone number');
