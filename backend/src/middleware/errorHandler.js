import multer from 'multer';
import { ApiError } from '../lib/errors.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let { status, message, details } = err;
  if (err instanceof ApiError) {
    // already user-friendly
  } else if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 5 MB or smaller' : 'Too many files, or an unexpected file field';
  } else if (err.code === 'P2002') {
    [status, message] = [409, 'A record with the same value already exists'];
  } else if (err.code === 'P2025') {
    [status, message] = [404, 'Item not found'];
  } else if (err.type === 'entity.parse.failed') {
    [status, message] = [400, 'The request body is not valid JSON'];
  } else if (err.type === 'entity.too.large') {
    [status, message] = [413, 'The request is too large'];
  } else {
    console.error(`${req.method} ${req.path}`, err);
    [status, message, details] = [500, 'Something went wrong on the server', undefined];
  }
  res.status(status).json({ error: { message, ...(details && { details }) } });
}
